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

const HOUR = 3_600_000, DAY = 20 * HOUR, WEEK = 7 * 24 * HOUR, GAME = 'pages-game.json'
interface Game { version: string; /** When the pages were first downloaded for this version. */ since: number }
const gameOf = (dir: string): Game | null => { try { return JSON.parse(fs.readFileSync(path.join(dir, GAME), 'utf8')) as Game } catch { return null } }
/**
 * How old the pages on disk may be. Those from before a patch are old, however young the files are: it's the version they were downloaded for
 * that counts, not the one of the data that is out. poe2db goes on correcting its lists after a patch, so for a week even the pages that hardly
 * ever change are asked for once a day.
 */
export function agesFor(dir: string, version: string | null, now = Date.now()): MaxAge {
  const game = gameOf(dir)
  if (version && game?.version !== version) return { repoe: 0, pages: HOUR, currencyPages: HOUR }
  return { repoe: 0, pages: DAY, currencyPages: game && now - game.since < WEEK ? DAY : WEEK }
}
/** Every page on disk is from this version of the game now. */
export function pagesFrom(dir: string, version: string, now = Date.now()): void {
  if (gameOf(dir)?.version !== version) fs.writeFileSync(path.join(dir, GAME), JSON.stringify({ version, since: now } satisfies Game))
}

const LESS = 'less.json'
/**
 * The new data has less of something than what is out (what), although the game is the same: poe2db may have given a page from yesterday. So the
 * data that is out stays for a day; by then every page has been asked for again, and if it still says so, it's true. true: wait.
 */
export function waitsForMore(dir: string, what: string | null, now = Date.now()): boolean {
  const file = path.join(dir, LESS)
  if (!what) { fs.rmSync(file, { force: true }); return false }
  let was: { what: string; since: number } | null = null
  try { was = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { /* the first time */ }
  if (was?.what === what && now >= was.since) return now - was.since < DAY + HOUR
  fs.writeFileSync(file, JSON.stringify({ what, since: now }))
  return true
}

/**
 * Slow downloader with a compressed cache on disk, for the two data sites only. Used by the data workflow and by
 * `npm run data`, never by the app itself. RePoE is asked with an ETag (nothing is sent if nothing changed); poe2db pages are
 * fetched one after the other with a pause in between.
 */
export function createSource(dir: string, age: MaxAge, onProgress: (file: string) => void = () => {}) {
  const stats = { downloaded: 0, unchanged: 0, /** Pages the site did not answer for: their copies on disk were used, if there are any. */ stale: 0 }
  /** A site that answers 403/429 or stops answering is not asked again in this run; the copies on disk are used. */
  const refused = new Set<string>(), failed = new Map<string, number>()
  const maxAge = (url: string, file: string) => url.startsWith(REPOE) ? age.repoe : CURRENCY_PAGE.test(file) ? age.currencyPages : age.pages

  /** whole: does the text have what the page is for? An answer without it is no answer, and never takes the place of a good copy. */
  async function get(url: string, file: string, whole: (text: string) => boolean = () => true): Promise<string | null> {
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
        const t = r.ok ? await r.text() : null, good = t !== null && (url.startsWith(REPOE) ? t !== '' : /<\/html>/i.test(t) && whole(t))
        if (good || r.status === 304 || r.status === 404) failed.delete(host)
        if (r.status === 304) { stats.unchanged++; fs.utimesSync(f, new Date(), new Date()); return saved() }
        if (r.status === 404) return null
        if (good) {
          save(t)
          const tag = r.headers.get('etag')
          if (tag) fs.writeFileSync(tagFile, tag)
          stats.downloaded++
          if (url.startsWith(P2DB)) await sleep(PAUSE_MS)
          return t
        }
        if (t && !have) return t // nothing better on disk, and the next run asks again
        last = r.ok ? 'an empty page' : `HTTP ${r.status}`
        if (r.status === 403 || r.status === 429) refused.add(host)
      } catch (e) { last = String(e) }
      failed.set(host, (failed.get(host) ?? 0) + 1)
      if (failed.get(host)! >= GIVE_UP) refused.add(host)
    }
    stats.stale++
    if (have) return saved() // an old copy is better than no data
    throw new Error(`could not download ${url} (${last})`)
  }
  return { get, stats }
}
