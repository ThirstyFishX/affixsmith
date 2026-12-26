import fs from 'node:fs'
import { createGuard, type Kind, type Lock } from '../core/guard.ts'
import { bulkBody, goodCode, readOffer, type Offer } from '../core/bulk.ts'
import { BULK_SEED, FETCH_SEED, SEARCH_SEED, askedWait, learn, othersToo, readyAt, spend, type Limits } from '../core/limits.ts'
import { readListing, type Answer, type BulkAnswer, type Found, type Listing, type Problem, type TradeState } from '../core/listings.ts'
import { goodLeague } from '../core/market.ts'
import { saveFile } from './save-file.ts'
import { BULK_PAGE, TRADE_PAGE } from './site.ts'
import { T } from '../core/lang.ts'

/**
 * Lists the results inside the app. The three addresses it uses (search, fetch, exchange) are NOT in GGG's documents; the market site's
 * own page and similar tools use them. Using them anyway is a deliberate choice, so these rules stay as they are:
 *  - A request is only sent when the user clicks: one search + the first ten listings; the next ten take another click. The click is seen
 *    by the main process, not by the window (gesture); a bug in the window can't start a search on its own.
 *  - Listings of stackable items like orbs come in one request (exchange). Its body is made by core/bulk.ts, not by the window, and this
 *    request counts as a search too: it uses up the same ceiling and doesn't get its own allowance.
 *  - No timer, no refreshing on its own, no retries, no live watching.
 *  - A press on another item doesn't wait for the search before it: that one's listings aren't asked for anymore. No more than two are on their way.
 *  - Searches and listings together stay below 30 in five minutes, because the site closes the connection for ten minutes there without saying so (BOTH in core/guard.ts).
 *  - It stops at nine tenths of the limit the site reports, at three quarters or earlier if others on the same connection are searching (core/limits.ts); it also has a ceiling of its own that
 *    doesn't depend on that limit (core/guard.ts).
 *  - Each time the site says no, the silence gets longer; a search that was refused, for whatever reason, is not sent again.
 *  - The same search isn't asked again within a minute, the listings at hand are shown.
 *  - Requests carry the app's own name. If the site wants a browser check, the app doesn't try to get past it, it stops.
 *  - It never sends requests that message a seller or travel to a hideout.
 *  - There is NO login: no cookies or account data in the requests, the site only sees the IP address.
 *  - Only the search counter (times of the requests) is written to disk; no searches, listings or sellers.
 */
export const API = 'https://www.pathofexile.com/api/trade2/'
const PAGE = 10, SAME_MS = 60_000, RUNS = 12, AT_ONCE = 2

export interface TradeDeps {
  fetch: (url: string, init: { method: 'GET' | 'POST'; body?: string }) => Promise<{ status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>
  now: () => number
  /** Did the user really press something just now; each press counts once. */
  gesture: () => boolean
  log: (s: string) => void
  /** The counter is kept here, so restarting the app isn't a way around the limit. */
  file: string
  onState: (s: TradeState) => void
  /** The search is answered, its first listings are still on the way: how many there are. */
  onTotal?: (total: number) => void
  /** The user agreed to listings inside the app. Asked once before the first search, can be taken back in the settings. */
  allowed: () => boolean
}

interface Run { no: number; key: string; at: number; id: string; league: string; total: number; /** Not asked for yet. */ ids: string[]; list: Listing[] }
interface Offers extends Omit<Run, 'ids' | 'list'> { list: Offer[] }
/** Addresses the site counts separately; for the safety net a bulk listing is a search too. */
type Place = Kind | 'exchange'
const kindOf = (p: Place): Kind => (p === 'exchange' ? 'search' : p)

/** For the log: how many filters a search has, not which ones. A refusal can be understood that way without knowing the item. */
const shape = (body: string): string => { const s = (JSON.parse(body) as { query?: { stats?: { type?: string; value?: { min?: number }; filters?: unknown[] }[] } }).query?.stats; return Array.isArray(s) && s.length ? s.map((g) => `${g?.type === 'count' ? `${Number(g.value?.min)} of ` : 'all '}${Array.isArray(g?.filters) ? g.filters.length : 0} mods`).join(' + ') : 'no mods' }
export function createTrade(d: TradeDeps) {
  let book: Record<Place, Limits> = { search: SEARCH_SEED(), fetch: FETCH_SEED(), exchange: BULK_SEED() }, no = 0
  /** Searches on their way, by what they ask for, and the one the player pressed last. */
  const flights = new Map<string, Promise<unknown>>(), open: Record<Place, number> = { search: 0, fetch: 0, exchange: 0 }
  let latest = ''
  /** The last searches, in memory only; asking for the same one again sends nothing to the site. */
  let runs: Run[] = [], offers: Offers[] = []
  /** If the site doesn't give bulk listings without a login, it isn't asked again in this session. */
  let closed = false
  const refused = new Map<string, Pick<Problem, 'text' | 'complex'>>()
  let saved: any
  try { saved = JSON.parse(fs.readFileSync(d.file, 'utf8')) } catch (e) { saved = (e as { code?: string }).code === 'ENOENT' ? undefined : null }
  const fine = (l: Limits) => Array.isArray(l?.tiers) && l.tiers.length > 0 && l.tiers.every((t) => t.max > 0 && t.window > 0 && Array.isArray(t.hits) && (t.theirs === undefined || Array.isArray(t.theirs))) && Number.isFinite(l.until)
  /** If the clock was set back, what is now in the future counts as sent now. Once and for good: otherwise it would stay "now" until the clock is there again. */
  const past = (list: number[]): number[] => { const now = d.now(); return list.map((t) => Math.min(t, now)) }
  const capped = (l: Limits): Limits => ({ tiers: l.tiers.map((t) => ({ ...t, hits: past(t.hits), ...(t.theirs ? { theirs: past(t.theirs) } : {}) })), until: Math.min(l.until, d.now() + 86_400_000) })
  if (fine(saved?.search) && fine(saved?.fetch)) book = { search: capped(saved.search), fetch: capped(saved.fetch), exchange: fine(saved?.exchange) ? capped(saved.exchange) : BULK_SEED() } // 0.10.0 didn't know bulk listings
  const guard = createGuard(saved === undefined ? undefined : saved?.guard ?? null, d.now())

  const ready = (kind: Place, now: number) => Math.max(readyAt(book[kind], now), guard.readyAt(kindOf(kind), now))
  /** What the site said when it refused, for the screen that counts down. */
  let last = ''
  /** A longer wait that isn't of the player's own making, so the screen can say why. */
  const crowd = (now: number): Lock | null => { const until = readyAt(book.search, now); return until - now > 60_000 && othersToo(book.search, now) ? { until, why: 'others' } : null }
  const state = (): TradeState => { const now = d.now(), lock = guard.lock(now) ?? crowd(now); return { until: Math.max(ready('search', now), ready('fetch', now)), bulk: ready('exchange', now), resting: guard.resting(now), allowed: d.allowed(), lock: lock && { ...lock, ...(lock.why === 'site' && last ? { text: last } : {}) }, rights: guard.rights(now) } }
  const keep = () => { try { saveFile(d.file, JSON.stringify({ ...book, guard: guard.state(d.now()) })) } catch { /* still counted in memory */ } d.onState(state()) }
  /** The screen may have counted down to an earlier time, so it is told again. */
  const wait = (until: number): Problem => { d.onState(state()); return { why: 'wait', until, text: T('Search limit reached.', 'Arama sınırı doldu.') } }

  async function ask(kind: Place, url: string, body?: string): Promise<{ data: any; /** When it was sent. */ at: number } | (Problem & { status?: number })> {
    const at = ready(kind, d.now())
    if (at) return wait(at)
    const asked = d.now()
    book = { ...book, [kind]: spend(book[kind], asked) }; guard.spend(kindOf(kind), asked); keep()
    let r: Awaited<ReturnType<TradeDeps['fetch']>>, text: string
    open[kind]++
    try { r = await d.fetch(url, body === undefined ? { method: 'GET' } : { method: 'POST', body }); text = await r.text() } catch (e) {
      guard.noAnswer(d.now()); keep()
      d.log(`market: no answer in ${Math.round(d.now() - asked)} ms (${e instanceof Error ? e.name : 'error'})`)
      return { why: 'error', text: T("The site didn't answer. Check your internet connection.", 'Siteden yanıt gelmedi. İnternetini denetle.') }
    } finally { open[kind]-- }
    const get = (n: string) => r.headers.get(n), now = d.now()
    book = { ...book, [kind]: learn(book[kind], get, now, open[kind]) }
    // A 429 comes in three kinds: GGG's limit (x-rate-limit headers), a timed block by Cloudflare (retry-after only), a browser check
    // (neither of them)
    const json = /json/i.test(get('content-type') ?? ''), ours = !!get('x-rate-limit-rules'), after = get('retry-after')
    /** The address itself is gone or closed. Seen on 18 December 2026, a week after PoE2 got its own trade site: 405 and no limit headers. */
    const closed = !json && !ours && !get('cf-mitigated') && [404, 405, 410].includes(r.status)
    const check = !closed && (!!get('cf-mitigated') || (r.status === 429 ? !ours && !after : !json && r.status < 500))
    /** Refused in front of GGG's own limits, for a time it names itself: too many requests from this connection in a short time, see BOTH in guard.ts. */
    const front = r.status === 429 && !ours && !!after && !check
    const silent = guard.resting(now)
    if (r.status === 429 && (ours || front) && !check) guard.limited(now, Math.max(askedWait(after, now), book[kind].until - now), front) // the header with the state of the limits may name a longer wait
    else if (check || (r.status >= 300 && r.status < 500)) guard.fault(now, check || closed || [401, 403, 429].includes(r.status), r.status === 429 ? askedWait(after, now) : 0)
    else if (r.status !== 200) guard.noAnswer(now)
    else guard.fine(now)
    const said = check ? T('The trade site wants to check that you are human. The app stops there and doesn\'t try to get past it.', 'Pazar sitesi insan olduğunu denetlemek istiyor. Uygulama burada durur, geçmeye çalışmaz.')
      : closed ? T("The trade site isn't taking searches from apps at this address right now. It's not about you: there was no account in the request, and the site didn't mention a limit.", 'Pazar sitesi şu anda bu adresten uygulama araması kabul etmiyor. Seninle ilgili değil: istekte hesap bilgisi yoktu, site bir sınırdan da söz etmedi.')
      : front ? T('The trade site itself paused your connection: too many searches came from it in a short time. It chose how long, and the app sends nothing until then. Your account has nothing to do with it.', 'Bağlantına bu arayı pazar sitesi verdi: kısa sürede çok arama geldi. Süreyi o belirledi, uygulama o zamana kadar hiç istek göndermez. Hesabınla ilgisi yok.') : ''
    if (said || !silent) last = said // the answer to another search, sent before the refusal, doesn't wipe the reason
    keep()
    d.log(`market: ${kind} ${r.status} in ${Math.round(now - asked)} ms, limit ${get('x-rate-limit-rules') ?? 'not given'} ${(get('x-rate-limit-rules') ?? '').split(',').map((x) => get(`x-rate-limit-${x.trim()}-state`) ?? '').join(' | ')}${kind === 'search' && body ? `, asked for ${shape(body)}` : ''}${r.status === 200 ? '' : `; ${get('content-type') ?? 'no type'}, ${get('server') ?? 'no server'}${get('cf-mitigated') ? ', browser check' : ''}, wait ${after ?? 'not given'}, “${(/<title>([^<]{0,60})/i.exec(text)?.[1] ?? (json ? /"message"\s*:\s*"([^"]{0,90})/.exec(text)?.[1] : '') ?? '').trim()}”`}`)
    if (check || closed) return { why: 'check', text: said }
    if (r.status === 429) return wait(ready(kind, d.now()))
    let data: any
    try { data = JSON.parse(text) } catch { return { why: 'error', text: T("Couldn't read the site's answer.", 'Sitenin yanıtı okunamadı.') } }
    if (r.status === 401 || r.status === 403) return { why: 'error', status: r.status, text: T("The site didn't accept this search. Open it on the site instead.", 'Site bu aramayı kabul etmedi. Aramayı sitede aç.') }
    if (/too complex/i.test(data?.error?.message ?? '')) return { why: 'error', status: r.status, complex: true, text: T("The site doesn't accept this many filters without a login. Turn off a few or open the search on the site.", 'Site bu kadar çok filtreyi girişsiz aramada kabul etmiyor. Birkaç filtreyi kapat ya da aramayı sitede aç.') }
    if (r.status !== 200 || data?.error) return { why: 'error', status: r.status, text: T(`The site didn't accept the search: ${String(data?.error?.message ?? r.status).slice(0, 160)}`, `Site aramayı kabul etmedi: ${String(data?.error?.message ?? r.status).slice(0, 160)}`) }
    return { data, at: asked }
  }

  /** The next ten listings of the search. */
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

  /** Nothing found: the player doesn't lose a search over it. */
  const free = (at: number): void => { guard.free(at, d.now()); keep() }

  type No = { ok: false } & Problem
  const running = (): No => ({ ok: false, why: 'error', text: T('The last search is still running.', 'Önceki arama sürüyor.') })
  /** Starts a search. Until it's answered the same one isn't sent again, see there(). */
  function fly<A>(key: string, work: () => Promise<A>): Promise<A> {
    latest = key
    const p = work().finally(() => flights.delete(key))
    flights.set(key, p)
    return p
  }
  /** The same search, if it's on its way: the player gets its answer. */
  const there = (key: string): Promise<unknown> | undefined => { const p = flights.get(key); if (p) latest = key; return p }
  const off = (): No => ({ ok: false, why: 'error', text: T('Listings inside the app are turned off. You can turn them on in the settings.', 'Uygulamanın içinde ilan listesi kapalı. Ayarlardan açabilirsin.') })
  const noClick = (): No => { d.log('market: search without a click, not sent'); return { ok: false, why: 'error', text: T('A search only starts when you click or press a key yourself. Try again.', 'Arama yalnızca senin basmanla başlar. Yeniden bas.') } }
  return {
    state,
    search: async (league: unknown, query: unknown): Promise<Answer> => {
      if (!d.allowed()) return off()
      if (!goodLeague(league)) return { ok: false, why: 'error', text: T("That league name isn't valid.", 'Lig adı geçersiz.') }
      let body: string
      try { const q = JSON.parse(String(query).slice(0, 20_000)); if (!q?.query) throw new Error(); body = JSON.stringify({ query: q.query, sort: { price: 'asc' } }) } catch { return { ok: false, why: 'error', text: T("Couldn't prepare the search.", 'Arama hazırlanamadı.') } }
      const key = `${league.trim()}\n${body}`, flying = there(key) as Promise<Answer> | undefined
      if (flying) return flying
      const same = runs.find((r) => r.key === key && d.now() - r.at < SAME_MS), no4 = refused.get(key)
      if (same) { // if its listings didn't come, only those are asked for, the search isn't repeated
        if (same.list.length || !same.ids.length) { latest = key; return found(same, { list: same.list }) }
        const at = ready('fetch', d.now())
        return at ? { ok: false, ...wait(at) } : flights.size >= AT_ONCE ? running() : d.gesture() ? fly(key, async () => found(same, await page(same))) : noClick()
      }
      if (no4) return { ok: false, why: 'error', ...no4 }
      const at = ready('search', d.now())
      if (at) return { ok: false, ...wait(at) }
      if (flights.size >= AT_ONCE) return running()
      if (!d.gesture()) return noClick()
      return fly(key, async (): Promise<Answer> => {
        const a = await ask('search', `${API}search/poe2/${encodeURIComponent(league.trim())}`, body)
        if ('why' in a) { if (a.status && a.status < 500 && a.status !== 401 && a.status !== 403) refused.set(key, { text: a.text, ...(a.complex ? { complex: true } : {}) }); return { ok: false, why: a.why, text: a.text, ...(a.complex ? { complex: true } : {}), ...(a.until ? { until: a.until } : {}) } }
        const id = a.data?.id, ids = (Array.isArray(a.data?.result) ? a.data.result : []).filter((x: unknown) => typeof x === 'string' && /^[\w-]{8,128}$/.test(x))
        if (typeof id !== 'string' || !/^[\w=-]{1,2000}$/.test(id)) return { ok: false, why: 'error', text: T("Couldn't read the site's answer.", 'Sitenin yanıtı okunamadı.') }
        const run: Run = { no: ++no, key, at: d.now(), id, league: league.trim(), total: Number(a.data?.total) || ids.length, ids, list: [] }
        runs = [run, ...runs.filter((r) => r.key !== key)].slice(0, RUNS)
        if (!run.total) free(a.at)
        if (latest !== key) return { ok: false, why: 'error', text: T('You went on to another item.', 'Başka bir iteme geçtin.') } // coming back to it within a minute only asks for its listings
        if (ids.length) d.onTotal?.(run.total)
        return found(run, await page(run))
      })
    },
    /** Sellers of a stackable item; code is its code on the site. One request, nothing after it. */
    bulk: async (league: unknown, code: unknown): Promise<BulkAnswer> => {
      if (!d.allowed()) return off()
      if (!goodLeague(league)) return { ok: false, why: 'error', text: T("That league name isn't valid.", 'Lig adı geçersiz.') }
      if (!goodCode(code)) return { ok: false, why: 'error', text: T("This item isn't sold in bulk.", 'Bu eşya toplu satılmıyor.') }
      const key = `${league.trim()}\n${code}`, flying = there(key) as Promise<BulkAnswer> | undefined
      if (flying) return flying
      const same = offers.find((r) => r.key === key && d.now() - r.at < SAME_MS), no4 = refused.get(key)
      if (same) { latest = key; return { ok: true, at: same.at, no: same.no, total: same.total, list: same.list } }
      if (closed) return { ok: false, why: 'error', text: T("The site doesn't give the seller list without a login. You can open it on the site.", 'Site satıcı listesini girişsiz vermiyor. Sitede açabilirsin.') }
      if (no4) return { ok: false, why: 'error', ...no4 }
      const at = ready('exchange', d.now())
      if (at) return { ok: false, ...wait(at) }
      if (flights.size >= AT_ONCE) return running()
      if (!d.gesture()) return noClick()
      return fly(key, async (): Promise<BulkAnswer> => {
        const a = await ask('exchange', `${API}exchange/poe2/${encodeURIComponent(league.trim())}`, JSON.stringify(bulkBody(code)))
        if ('why' in a) {
          if (a.status === 401 || a.status === 403) closed = true
          else if (a.status && a.status < 500) refused.set(key, { text: a.text })
          return { ok: false, why: a.why, text: a.text, ...(a.until ? { until: a.until } : {}) }
        }
        const id = a.data?.id, rows = a.data?.result
        if (typeof id !== 'string' || !/^[\w=-]{1,2000}$/.test(id) || !rows || typeof rows !== 'object') return { ok: false, why: 'error', text: T("Couldn't read the site's answer.", 'Sitenin yanıtı okunamadı.') }
        const list = Object.values(rows).slice(0, 200).map(readOffer).filter((x): x is Offer => !!x)
        const run: Offers = { no: ++no, key, at: d.now(), id, league: league.trim(), total: Math.max(Number(a.data?.total) || 0, list.length), list }
        offers = [run, ...offers.filter((r) => r.key !== key)].slice(0, RUNS)
        if (!run.total) free(a.at)
        return { ok: true, at: run.at, no: run.no, total: run.total, list }
      })
    },
    more: async (n: unknown): Promise<Answer> => {
      if (!d.allowed()) return off()
      const run = runs.find((r) => r.no === n)
      if (!run) return { ok: false, why: 'error', text: T('This search is too old, search again.', 'Bu arama eskidi, yeniden ara.') }
      const at = run.ids.length ? ready('fetch', d.now()) : 0
      if (at) return { ok: false, ...wait(at) }
      if (!run.ids.length) return found(run, { list: [] })
      return flights.size ? running() : d.gesture() ? fly(`more ${run.no}`, async () => found(run, await page(run))) : noClick()
    },
    /** Address of the search on the official site. */
    page: (n: unknown): string | null => {
      const at = (base: string, r: { league: string; id: string }) => `${base}${encodeURIComponent(r.league)}/${encodeURIComponent(r.id)}`, r = runs.find((x) => x.no === n), o = offers.find((x) => x.no === n)
      return r ? at(TRADE_PAGE, r) : o ? at(BULK_PAGE, o) : null
    },
  }
}
