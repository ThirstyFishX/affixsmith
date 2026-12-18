import fs from 'node:fs'
import path from 'node:path'
import { HOUR, priceBook, readDigest, type Digest, type PriceBook } from '../core/price.ts'

/**
 * GGG'nin belgelediği, giriş istemeyen "Currency Exchange" özetlerini indirir (pathofexile.com/developer/docs/reference).
 * Her saatin özeti bir kez istenir ve saklanır. Çerez veya hesap bilgisi gönderilmez, başka hiçbir GGG adresine gidilmez.
 */
export const PRICE_URL = 'https://web.poecdn.com/api/currency-exchange/poe2/'
/** İlk açılışta geriye doğru alınan ve diskte tutulan saat sayısı. */
const FIRST = 12, KEEP = 24
/** Saat kapandıktan sonra özetin yayınlanması için tanınan süre. */
const GRACE_MS = 5 * 60_000
const PAUSE_MS = 1000, RETRY_MS = 30 * 60_000
/** Yarıda kalan saat: ilk bekleme, en uzun bekleme ve tek seferde göze alınan yarım kalma sayısı. */
const SKIP_MS = 10 * 60_000, SKIP_MAX_MS = 120 * 60_000, MISSES = 2
const MAX_BYTES = 20_000_000

export interface PriceDeps {
  dir: string
  fetch: (url: string) => Promise<{ ok: boolean; status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>
  now: () => number
  wait: (ms: number) => Promise<unknown>
  log: (s: string) => void
  onChange: () => void
}

export function createPrices(d: PriceDeps) {
  let digests: Digest[] = [], busy = false, quietUntil = 0, enabled = true
  const skip = new Map<number, { tries: number; until: number }>()
  const file = (id: number) => path.join(d.dir, `${id}.json`)
  const lastClosed = () => Math.floor((d.now() - GRACE_MS) / 1000 / HOUR) * HOUR - HOUR

  function load(): void {
    try {
      fs.mkdirSync(d.dir, { recursive: true })
      for (const f of fs.readdirSync(d.dir)) {
        const id = Number(/^(\d+)\.json$/.exec(f)?.[1])
        if (!id) continue
        if (id < lastClosed() - KEEP * HOUR) fs.rmSync(file(id), { force: true })
        else if (!digests.some((x) => x.id === id)) try { digests.push(JSON.parse(fs.readFileSync(file(id), 'utf8'))) } catch { fs.rmSync(file(id), { force: true }) }
      }
      digests = digests.filter((x) => x.id >= lastClosed() - KEEP * HOUR)
    } catch (e) { d.log(`fiyat: önbellek okunamadı (${String(e)})`) }
  }

  /** Yanıt gelmezse veya yarıda kalırsa null; o saat giderek seyrekleşen aralıklarla yeniden denenir. */
  async function download(id: number): Promise<{ ok: boolean; status: number; after: string | null; text: string } | null> {
    try {
      const r = await d.fetch(PRICE_URL + id)
      const out = { ok: r.ok, status: r.status, after: r.headers.get('retry-after'), text: r.ok ? await r.text() : '' }
      skip.delete(id)
      return out
    } catch (e) {
      const tries = (skip.get(id)?.tries ?? 0) + 1
      skip.set(id, { tries, until: d.now() + Math.min(SKIP_MAX_MS, SKIP_MS * 2 ** (tries - 1)) })
      d.log(`fiyat: ${new Date(id * 1000).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} özeti inmedi (${e instanceof Error ? e.message : String(e)}), atlandı`)
      return null
    }
  }

  /** Eksik saatleri yeniden eskiye, aralıklı ister. Site reddederse üstelemez; yarıda kalan tek bir saat diğerlerini engellemez. */
  async function refresh(): Promise<void> {
    if (busy || !enabled || d.now() < quietUntil) return
    busy = true
    let got = 0, misses = 0
    try {
      load()
      for (const id of skip.keys()) if (id < lastClosed() - KEEP * HOUR) skip.delete(id)
      for (let i = 0; i < FIRST && enabled && misses < MISSES; i++) {
        const id = lastClosed() - i * HOUR
        if (digests.some((x) => x.id === id) || d.now() < (skip.get(id)?.until ?? 0)) continue
        if (got || misses) await d.wait(PAUSE_MS)
        const r = await download(id)
        if (!r) { misses++; continue }
        // Özeti olmayan saat 404 döner (belgede boş liste yazıyor; ikisi de tanınır). Son saat yakında yayınlanır, eskisi büyük ihtimalle hiç.
        const none = () => { skip.set(id, { tries: 1, until: d.now() + (i ? SKIP_MAX_MS : SKIP_MS) }); if (i) misses++ }
        if (r.status === 404) { none(); continue }
        if (!r.ok) {
          const after = Number(r.after)
          quietUntil = d.now() + Math.max(RETRY_MS, after > 0 ? after * 1000 : 0)
          throw new Error(`HTTP ${r.status}`)
        }
        if (r.text.length > MAX_BYTES) throw new Error('yanıt fazla büyük')
        const x = readDigest(id, JSON.parse(r.text))
        if (!x) { none(); continue }
        digests.push(x); got++
        fs.writeFileSync(file(id), JSON.stringify(x))
        if (got === 1) d.onChange() // ilk saat gelir gelmez göster
      }
    } catch (e) {
      quietUntil = Math.max(quietUntil, d.now() + RETRY_MS)
      d.log(`fiyat: alınamadı (${e instanceof Error ? e.message : String(e)})`)
    } finally {
      busy = false
      if (got) { d.log(`fiyat: ${got} saatlik özet alındı`); d.onChange() }
    }
  }
  return {
    refresh,
    book: (league: string): PriceBook | null => (enabled ? priceBook(digests, league) : null),
    enable(on: boolean): void { enabled = on; if (on) { load(); void refresh() } d.onChange() },
    /** Özet saat başında yayınlanır; sık bakmak yeni saati birkaç dakikada gösterir. Aynı saat iki kez istenmez; eksik saat yoksa istek hiç atılmaz. */
    start(on: boolean): void { enabled = on; if (on) load(); setTimeout(() => void refresh(), 4000); setInterval(() => void refresh(), 2 * 60_000) },
  }
}
