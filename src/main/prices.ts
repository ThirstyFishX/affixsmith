import fs from 'node:fs'
import path from 'node:path'
import { HOUR, priceBook, readDigest, type Digest, type PriceBook } from '../core/price.ts'
import { locale } from '../core/lang.ts'
import { saveFile } from './save-file.ts'

/**
 * Downloads the "Currency Exchange" summaries that GGG documents and that need no login (pathofexile.com/developer/docs/reference).
 * Each hour's summary is asked for once and kept. No cookies or account data are sent, and no other GGG address is used.
 */
export const PRICE_URL = 'https://web.poecdn.com/api/currency-exchange/poe2/'
/** Hours taken backwards at the first launch, and hours kept on disk. */
const FIRST = 12, KEEP = 24
/** Time given for the summary to be published after the hour closes. */
const GRACE_MS = 5 * 60_000
const PAUSE_MS = 1000, RETRY_MS = 30 * 60_000
/** An hour that broke off: first wait, longest wait, and how many of them are accepted in one go. */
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
        else if (!digests.some((x) => x.id === id)) try { const x = JSON.parse(fs.readFileSync(file(id), 'utf8')) as Digest; if (x.id !== id || !Array.isArray(x.trades)) throw new Error('not a summary'); digests.push(x) } catch { fs.rmSync(file(id), { force: true }) }
      }
      digests = digests.filter((x) => x.id >= lastClosed() - KEEP * HOUR)
    } catch (e) { d.log(`prices: couldn't read the cache (${String(e)})`) }
  }

  /** null if no answer comes or it breaks off; that hour is tried again, each time after a longer wait. */
  async function download(id: number): Promise<{ ok: boolean; status: number; after: string | null; text: string } | null> {
    try {
      const r = await d.fetch(PRICE_URL + id)
      const out = { ok: r.ok, status: r.status, after: r.headers.get('retry-after'), text: r.ok ? await r.text() : '' }
      skip.delete(id)
      return out
    } catch (e) {
      const tries = (skip.get(id)?.tries ?? 0) + 1
      skip.set(id, { tries, until: d.now() + Math.min(SKIP_MAX_MS, SKIP_MS * 2 ** (tries - 1)) })
      d.log(`prices: summary of ${new Date(id * 1000).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })} didn't arrive (${e instanceof Error ? e.message : String(e)}), skipped`)
      return null
    }
  }

  /** Asks for the missing hours, newest first, with pauses. If the site refuses it doesn't insist; one hour that breaks off doesn't hold up the others. */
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
        // An hour without a summary answers 404 (the document says an empty list; both are handled). The last hour will be published
        // soon, an older one probably never
        const none = () => { skip.set(id, { tries: 1, until: d.now() + (i ? SKIP_MAX_MS : SKIP_MS) }); if (i) misses++ }
        if (r.status === 404) { none(); continue }
        if (!r.ok) {
          const after = Number(r.after)
          quietUntil = d.now() + Math.max(RETRY_MS, after > 0 ? after * 1000 : 0)
          throw new Error(`HTTP ${r.status}`)
        }
        if (r.text.length > MAX_BYTES) throw new Error('answer too large')
        const x = readDigest(id, JSON.parse(r.text))
        if (!x) { none(); continue }
        digests.push(x); got++
        saveFile(file(id), JSON.stringify(x))
        if (got === 1) d.onChange() // show something as soon as the first hour is here
      }
    } catch (e) {
      quietUntil = Math.max(quietUntil, d.now() + RETRY_MS)
      d.log(`prices: not received (${e instanceof Error ? e.message : String(e)})`)
    } finally {
      busy = false
      if (got) { d.log(`prices: hourly summaries received: ${got}`); d.onChange() }
    }
  }
  return {
    refresh,
    book: (league: string): PriceBook | null => (enabled ? priceBook(digests, league) : null),
    enable(on: boolean): void { enabled = on; if (on) { load(); void refresh() } d.onChange() },
    /** The summary is published on the hour; checking often shows a new hour within a few minutes. The same hour is never asked for twice, and if none is missing nothing is sent. */
    start(on: boolean): void { enabled = on; if (on) load(); setTimeout(() => void refresh(), 4000); setInterval(() => void refresh(), 2 * 60_000) },
  }
}
