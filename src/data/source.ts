import fs from 'node:fs'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { ID } from '../core/brand.ts'
import { P2DB, REPOE } from './build.ts'

/** A file older than this (ms) is asked for again. */
export interface MaxAge { repoe: number; pages: number; currencyPages: number }

/** Says which program is asking. */
const UA = `${ID}-data`
const PAUSE_MS = 1500
/** After this many failures in a row the site is left alone for this run. */
const GIVE_UP = 6
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const CURRENCY_PAGE = /(Essence|Alloy|Runeforging|Reforging_Bench|Liquid_Emotions|Runeshape)/

/**
 * Slow downloader with a compressed cache on disk, for the two data sites only. Used by the data workflow and by
 * `npm run data`, never by the app itself. RePoE is asked with an ETag (nothing is sent if nothing changed); poe2db pages are
 * fetched one after the other with a pause in between.
 */
export function createSource(dir: string, age: MaxAge, onProgress: (file: string) => void = () => {}) {
  const stats = { downloaded: 0, unchanged: 0, stale: 0 }
  /** A site that answers 403/429 or stops answering is not asked again in this run; the copies on disk are used. */
  const refused = new Set<string>(), failed = new Map<string, number>()
  const maxAge = (url: string, file: string) => url.startsWith(REPOE) ? age.repoe : CURRENCY_PAGE.test(file) ? age.currencyPages : age.pages

  async function get(url: string, file: string): Promise<string | null> {
    if (!url.startsWith(REPOE) && !url.startsWith(P2DB)) throw new Error(`address not allowed: ${url}`)
    const plain = path.join(dir, file), f = `${plain}.gz`, tagFile = `${plain}.etag`
    const save = (t: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, gzipSync(t)); fs.renameSync(`${f}.tmp`, f) }
    const saved = () => gunzipSync(fs.readFileSync(f)).toString('utf8')
    const have = fs.existsSync(f)
    const limit = maxAge(url, file) // 0: always ask
    if (have && limit > 0 && Date.now() - fs.statSync(f).mtimeMs < limit) return saved()
    const host = new URL(url).host
    if (refused.has(host) && have) { stats.stale++; return saved() }
    onProgress(file)
    const etag = have && fs.existsSync(tagFile) ? fs.readFileSync(tagFile, 'utf8') : null
    let last = ''
    for (let i = 0; i < 3 && !refused.has(host); i++) {
      if (i) await sleep(5000 * i)
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA, ...(etag ? { 'If-None-Match': etag } : {}) }, signal: AbortSignal.timeout(60_000) })
        if (r.ok || r.status === 304 || r.status === 404) failed.delete(host)
        if (r.status === 304) { stats.unchanged++; fs.utimesSync(f, new Date(), new Date()); return saved() }
        if (r.status === 404) return null
        if (r.ok) {
          const t = await r.text()
          save(t)
          const tag = r.headers.get('etag')
          if (tag) fs.writeFileSync(tagFile, tag)
          stats.downloaded++
          if (url.startsWith(P2DB)) await sleep(PAUSE_MS)
          return t
        }
        last = `HTTP ${r.status}`
        if (r.status === 403 || r.status === 429) refused.add(host)
      } catch (e) { last = String(e) }
      failed.set(host, (failed.get(host) ?? 0) + 1)
      if (failed.get(host)! >= GIVE_UP) refused.add(host)
    }
    if (have) { stats.stale++; return saved() } // an old copy is better than no data
    throw new Error(`could not download ${url} (${last})`)
  }
  return { get, stats }
}
