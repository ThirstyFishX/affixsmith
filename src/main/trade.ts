import fs from 'node:fs'
import { RIGHTS, createGuard, type Kind } from '../core/guard.ts'
import { bulkBody, goodCode, readOffer, type Offer } from '../core/bulk.ts'
import { BULK_SEED, FETCH_SEED, SEARCH_SEED, askedWait, learn, readyAt, spend, type Limits } from '../core/limits.ts'
import { readListing, type Answer, type BulkAnswer, type Found, type Listing, type Problem, type TradeState } from '../core/listings.ts'
import { BULK_PAGE, TRADE_PAGE, goodLeague } from '../core/market.ts'

/**
 * İlanları uygulamanın içinde listeler. Kullandığı üç adres (search, fetch, exchange) GGG'nin belgelerinde YOKTUR; pazar sitesinin
 * kendi sayfası ve benzer araçlar kullanır. Kullanıcı bunu bilerek istedi. Bu yüzden burada değişmeyecek kurallar:
 *  - İstek yalnızca kullanıcının tıklamasıyla atılır: bir arama + ilk on ilan; sonraki onluk yine tıklamayla. Tıklamayı
 *    pencere değil ana süreç görür (gesture); penceredeki bir hata kendi başına arama başlatamaz.
 *  - Orb gibi yığınların ilanları tek istekle gelir (exchange). Gövdesini pencere değil core/bulk.ts kurar ve bu istek de
 *    arama sayılır: aynı tavandan yer, kendine ayrı bir hak açmaz.
 *  - Zamanlayıcı, kendiliğinden yenileme, yeniden deneme, canlı izleme yoktur.
 *  - Sitenin yazdığı sınırın dörtte üçünde durulur (core/limits.ts); ayrıca sınırdan bağımsız kendi tavanı vardır (core/guard.ts).
 *  - Site reddederse her seferinde daha uzun susulur; reddedilen aramanın aynısı yeniden gönderilmez.
 *  - Aynı arama bir dakika içinde yeniden sorulmaz, eldeki ilanlar gösterilir.
 *  - İstek uygulamanın kendi adıyla atılır. Site doğrulama isterse geçilmeye çalışılmaz, durulur.
 *  - Satıcıya mesaj atma ve hideout'a gitme istekleri gönderilmez.
 *  - Giriş YOKTUR: istekte çerez veya hesap bilgisi bulunmaz, site yalnızca IP adresini görür.
 *  - Diske yalnızca arama sayacı (istek zamanları) yazılır; arama, ilan veya satıcı bilgisi yazılmaz.
 */
export const API = 'https://www.pathofexile.com/api/trade2/'
const PAGE = 10, SAME_MS = 60_000, RUNS = 12

export interface TradeDeps {
  fetch: (url: string, init: { method: 'GET' | 'POST'; body?: string }) => Promise<{ status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>
  now: () => number
  /** Kullanıcı az önce gerçekten bir şeye bastı mı; her basış bir kez sayılır. */
  gesture: () => boolean
  log: (s: string) => void
  /** Sayaç burada saklanır; uygulamayı kapatıp açmak sınırı aşmanın yolu olmasın. */
  file: string
  onState: (s: TradeState) => void
}

interface Run { no: number; key: string; at: number; id: string; league: string; total: number; /** Henüz istenmeyenler. */ ids: string[]; list: Listing[] }
interface Offers extends Omit<Run, 'ids' | 'list'> { list: Offer[] }
/** Sitenin ayrı saydığı adresler; emniyet açısından toplu ilan da bir aramadır. */
type Place = Kind | 'exchange'
const kindOf = (p: Place): Kind => (p === 'exchange' ? 'search' : p)

export function createTrade(d: TradeDeps) {
  let book: Record<Place, Limits> = { search: SEARCH_SEED(), fetch: FETCH_SEED(), exchange: BULK_SEED() }, busy = false, no = 0
  /** Son aramalar, yalnızca bellekte; aynısı istenirse siteye gidilmez. */
  let runs: Run[] = [], offers: Offers[] = []
  /** Site toplu ilanı girişsiz vermiyorsa bu oturumda bir daha sorulmaz. */
  let closed = false
  const refused = new Map<string, string>()
  let saved: any
  try { saved = JSON.parse(fs.readFileSync(d.file, 'utf8')) } catch (e) { saved = (e as { code?: string }).code === 'ENOENT' ? undefined : null }
  const fine = (l: Limits) => Array.isArray(l?.tiers) && l.tiers.length > 0 && l.tiers.every((t) => t.max > 0 && t.window > 0 && Array.isArray(t.hits)) && Number.isFinite(l.until)
  const capped = (l: Limits): Limits => ({ ...l, until: Math.min(l.until, d.now() + 86_400_000) })
  if (fine(saved?.search) && fine(saved?.fetch)) book = { search: capped(saved.search), fetch: capped(saved.fetch), exchange: fine(saved?.exchange) ? capped(saved.exchange) : BULK_SEED() } // 0.10.0 toplu ilanı bilmiyordu
  const guard = createGuard(saved === undefined ? undefined : saved?.guard ?? null, d.now())

  const ready = (kind: Place, now: number) => Math.max(readyAt(book[kind], now), guard.readyAt(kindOf(kind), now))
  const state = (): TradeState => { const now = d.now(); return { until: Math.max(ready('search', now), ready('fetch', now)), bulk: ready('exchange', now), resting: guard.resting(now), lock: guard.lock(now), rights: guard.rights(now) } }
  const keep = () => { try { fs.writeFileSync(d.file, JSON.stringify({ ...book, guard: guard.state(d.now()) })) } catch { /* diske yazılamasa da bellekte sayılır */ } d.onState(state()) }
  const wait = (until: number): Problem => ({ why: 'wait', until, text: 'Arama sınırı doldu.' })

  async function ask(kind: Place, url: string, body?: string): Promise<{ data: any } | (Problem & { status?: number })> {
    const at = ready(kind, d.now())
    if (at) return wait(at)
    book = { ...book, [kind]: spend(book[kind], d.now()) }; guard.spend(kindOf(kind), d.now()); keep()
    let r: Awaited<ReturnType<TradeDeps['fetch']>>, text: string
    try { r = await d.fetch(url, body === undefined ? { method: 'GET' } : { method: 'POST', body }); text = await r.text() } catch (e) {
      guard.noAnswer(d.now()); keep()
      d.log(`pazar: yanıt yok (${e instanceof Error ? e.name : 'hata'})`)
      return { why: 'error', text: 'Siteden yanıt gelmedi. İnternetini denetle.' }
    }
    const get = (n: string) => r.headers.get(n), now = d.now()
    book = { ...book, [kind]: learn(book[kind], get, now) }
    // 429 üç türlüdür: GGG'nin sınırı (x-rate-limit başlıkları), Cloudflare'in süreli engeli (yalnızca retry-after), tarayıcı doğrulaması (ikisi de yok)
    const json = /json/i.test(get('content-type') ?? ''), ours = !!get('x-rate-limit-rules'), after = get('retry-after')
    const check = !!get('cf-mitigated') || (r.status === 429 ? !ours && !after : !json && r.status < 500)
    if (check || (r.status >= 300 && r.status < 500)) guard.fault(now, check || [401, 403, 429].includes(r.status) ? Math.max(RIGHTS.lock, r.status === 429 ? askedWait(after, now) : 0) : 0)
    else if (r.status !== 200) guard.noAnswer(now)
    else guard.fine()
    keep()
    d.log(`pazar: ${kind} ${r.status}, sınır ${get('x-rate-limit-rules') ?? 'yazmıyor'} ${(get('x-rate-limit-rules') ?? '').split(',').map((x) => get(`x-rate-limit-${x.trim()}-state`) ?? '').join(' | ')}`)
    if (check) return { why: 'check', text: 'Site bu aramada tarayıcı doğrulaması istedi; uygulama bunu geçmeye çalışmaz. Aramayı sitede aç.' }
    if (r.status === 429) return wait(ready(kind, d.now()))
    let data: any
    try { data = JSON.parse(text) } catch { return { why: 'error', text: 'Sitenin yanıtı okunamadı.' } }
    if (r.status === 401 || r.status === 403) return { why: 'error', status: r.status, text: 'Site bu aramayı kabul etmedi. Aramayı sitede aç.' }
    if (/too complex/i.test(data?.error?.message ?? '')) return { why: 'error', status: r.status, text: 'Site bu kadar çok filtreyi girişsiz aramada kabul etmiyor. Birkaç filtreyi kapat ya da aramayı sitede aç.' }
    if (r.status !== 200 || data?.error) return { why: 'error', status: r.status, text: `Site aramayı kabul etmedi: ${String(data?.error?.message ?? r.status).slice(0, 160)}` }
    return { data }
  }

  /** Aramanın sıradaki on ilanı. */
  async function page(s: Run): Promise<{ list: Listing[]; problem?: Problem }> {
    const ids = s.ids.slice(0, PAGE)
    if (!ids.length) return { list: [] }
    const a = await ask('fetch', `${API}fetch/${ids.join(',')}?query=${encodeURIComponent(s.id)}`)
    if ('why' in a) return { list: [], problem: a }
    s.ids = s.ids.slice(PAGE)
    const list = (Array.isArray(a.data?.result) ? a.data.result : []).map(readListing).filter((x: Listing | null): x is Listing => !!x)
    s.list = [...s.list, ...list]
    return { list }
  }
  const found = (s: Run, p: { list: Listing[]; problem?: Problem }): Found => ({ ok: true, at: s.at, no: s.no, total: s.total, left: s.ids.length, ...p })

  type No = { ok: false } & Problem
  async function alone<T>(work: () => Promise<T>): Promise<T | No> {
    if (busy) return { ok: false, why: 'error', text: 'Önceki arama sürüyor.' }
    busy = true
    try { return await work() } finally { busy = false }
  }
  const noClick = (): No => { d.log('pazar: tıklama olmadan arama istendi, atılmadı'); return { ok: false, why: 'error', text: 'Arama yalnızca senin basmanla başlar. Yeniden bas.' } }
  return {
    state,
    search: (league: unknown, query: unknown): Promise<Answer> => alone(async (): Promise<Answer> => {
      if (!goodLeague(league)) return { ok: false, why: 'error', text: 'Lig adı geçersiz.' }
      let body: string
      try { const q = JSON.parse(String(query).slice(0, 20_000)); if (!q?.query) throw new Error(); body = JSON.stringify({ query: q.query, sort: { price: 'asc' } }) } catch { return { ok: false, why: 'error', text: 'Arama hazırlanamadı.' } }
      const key = `${league.trim()}\n${body}`, same = runs.find((r) => r.key === key && d.now() - r.at < SAME_MS), no4 = refused.get(key)
      if (same) { // ilanları gelmediyse yalnızca onlar istenir, arama yinelenmez
        if (same.list.length || !same.ids.length) return found(same, { list: same.list })
        const at = ready('fetch', d.now())
        return at ? { ok: false, ...wait(at) } : d.gesture() ? found(same, await page(same)) : noClick()
      }
      if (no4) return { ok: false, why: 'error', text: no4 }
      const at = ready('search', d.now())
      if (at) return { ok: false, ...wait(at) }
      if (!d.gesture()) return noClick()
      const a = await ask('search', `${API}search/poe2/${encodeURIComponent(league.trim())}`, body)
      if ('why' in a) { if (a.status && a.status < 500 && a.status !== 401 && a.status !== 403) refused.set(key, a.text); return { ok: false, why: a.why, text: a.text, ...(a.until ? { until: a.until } : {}) } }
      const id = a.data?.id, ids = (Array.isArray(a.data?.result) ? a.data.result : []).filter((x: unknown) => typeof x === 'string' && /^[\w-]{8,128}$/.test(x))
      if (typeof id !== 'string' || !/^[\w=-]{1,2000}$/.test(id)) return { ok: false, why: 'error', text: 'Sitenin yanıtı okunamadı.' }
      const run: Run = { no: ++no, key, at: d.now(), id, league: league.trim(), total: Number(a.data?.total) || ids.length, ids, list: [] }
      runs = [run, ...runs.filter((r) => r.key !== key)].slice(0, RUNS)
      return found(run, await page(run))
    }),
    /** Yığınlanan eşyanın satıcıları; code, eşyanın sitedeki kodudur. Tek istek, devamı yoktur. */
    bulk: (league: unknown, code: unknown): Promise<BulkAnswer> => alone(async (): Promise<BulkAnswer> => {
      if (!goodLeague(league)) return { ok: false, why: 'error', text: 'Lig adı geçersiz.' }
      if (!goodCode(code)) return { ok: false, why: 'error', text: 'Bu eşya toplu satılmıyor.' }
      const key = `${league.trim()}\n${code}`, same = offers.find((r) => r.key === key && d.now() - r.at < SAME_MS), no4 = refused.get(key)
      if (same) return { ok: true, at: same.at, no: same.no, total: same.total, list: same.list }
      if (closed) return { ok: false, why: 'error', text: 'Site satıcı listesini girişsiz vermiyor. Sitede açabilirsin.' }
      if (no4) return { ok: false, why: 'error', text: no4 }
      const at = ready('exchange', d.now())
      if (at) return { ok: false, ...wait(at) }
      if (!d.gesture()) return noClick()
      const a = await ask('exchange', `${API}exchange/poe2/${encodeURIComponent(league.trim())}`, JSON.stringify(bulkBody(code)))
      if ('why' in a) {
        if (a.status === 401 || a.status === 403) closed = true
        else if (a.status && a.status < 500) refused.set(key, a.text)
        return { ok: false, why: a.why, text: a.text, ...(a.until ? { until: a.until } : {}) }
      }
      const id = a.data?.id, rows = a.data?.result
      if (typeof id !== 'string' || !/^[\w=-]{1,2000}$/.test(id) || !rows || typeof rows !== 'object') return { ok: false, why: 'error', text: 'Sitenin yanıtı okunamadı.' }
      const list = Object.values(rows).slice(0, 200).map(readOffer).filter((x): x is Offer => !!x)
      const run: Offers = { no: ++no, key, at: d.now(), id, league: league.trim(), total: Math.max(Number(a.data?.total) || 0, list.length), list }
      offers = [run, ...offers.filter((r) => r.key !== key)].slice(0, RUNS)
      return { ok: true, at: run.at, no: run.no, total: run.total, list }
    }),
    more: (n: unknown): Promise<Answer> => alone(async (): Promise<Answer> => {
      const run = runs.find((r) => r.no === n)
      if (!run) return { ok: false, why: 'error', text: 'Bu arama eskidi, yeniden ara.' }
      const at = run.ids.length ? ready('fetch', d.now()) : 0
      if (at) return { ok: false, ...wait(at) }
      return run.ids.length && !d.gesture() ? noClick() : found(run, await page(run))
    }),
    /** Aramanın resmi sitedeki adresi. */
    page: (n: unknown): string | null => {
      const at = (base: string, r: { league: string; id: string }) => `${base}${encodeURIComponent(r.league)}/${encodeURIComponent(r.id)}`, r = runs.find((x) => x.no === n), o = offers.find((x) => x.no === n)
      return r ? at(TRADE_PAGE, r) : o ? at(BULK_PAGE, o) : null
    },
  }
}
