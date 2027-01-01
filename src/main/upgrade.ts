import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DATA_URL, REPO_URL, newer } from '../core/brand.ts'
import { RELEASE_FILE, SETUP, readRelease, type Release } from '../data/release.ts'
import { askAgain, type Wire } from './wire.ts'

/**
 * New versions of the app itself. The setup comes from the project's own release on GitHub and is only started if its size and
 * checksum are the announced ones. Nothing is downloaded or installed while the game is open, unless the player presses the button.
 * Each version gets one attempt: if the old version is still here afterwards, the window only links to the download from then on.
 */
export type Step = 'none' | 'out' | 'getting' | 'ready' | 'starting'
export interface UpgradeState { version: string | null; step: Step; /** This copy can install it by itself. */ self: boolean; percent: number }
interface Memo { version: string; sha256: string; size: number; /** Downloaded and checked. */ ready: boolean; /** How often the finished file was not the announced one. */ wrong: number; /** The setup was started, or the file was wrong twice. */ tried: boolean; /** Open the window again after the update. */ show: boolean }

/** What came isn't what was announced. Twice is enough for a version. */
class WrongFile extends Error {}
/** ASK: how often the number of the newest version is looked up, a file of a few hundred bytes. EVERY: how often a download that failed is tried again by itself; that one is over 100 MB. */
const ASK = 15 * 60_000, EVERY = 3_600_000, AGAIN = 30_000, STALL = 30_000
/** The window has to be hidden and the game closed for this long before a version installs itself. */
export const QUIET = 5 * 60_000

export function createUpgrade(d: {
  wire: Wire; dir: string; version: string; now: () => number; log: (s: string) => void
  /** This copy came from the setup and its folder can be written to. */
  installed: () => boolean
  on: () => boolean; gameOpen: () => boolean; /** The window is hidden. */ away: () => boolean
  /** Starts the setup; resolves once it runs. */
  run: (setup: string) => Promise<void>
  quit: () => void; onState: (s: UpgradeState) => void
  stall?: number
  /** Another place for new versions. plain: its files are locked. */
  from?: { note: string; file: (version: string) => string; read: (text: string) => Release; /** How long the note can be. */ long: number; plain?: (version: string, piece: Uint8Array, at: number) => Uint8Array }
}) {
  const memoFile = path.join(d.dir, 'update.json'), part = path.join(d.dir, 'setup.part'), exe = path.join(d.dir, SETUP)
  let memo = load(), release: Release | null = null, getting: { stop: AbortController; byHand: boolean } | null = null
  let running: Promise<boolean> | null = null, pressing: Promise<'ok' | 'page' | 'failed'> | null = null
  let lastCheck = -Infinity, fails = 0, lastTry = -Infinity, quietSince: number | null = null, asking = false
  let state: UpgradeState = { version: null, step: 'none', self: false, percent: 0 }

  function load(): Memo | null {
    try {
      const m = JSON.parse(fs.readFileSync(memoFile, 'utf8')) as Memo, r = readRelease(JSON.stringify({ version: m.version, setup: m }))
      return r.setup && { version: r.version, ...r.setup, ready: m.ready === true, wrong: Number(m.wrong) || 0, tried: m.tried === true, show: m.show === true }
    } catch { return null }
  }
  const drop = (...files: string[]) => { for (const f of files) try { fs.rmSync(f, { force: true }) } catch { /* right after an update the setup is still running; tick() removes it */ } }
  const tidy = () => { if (!memo && fs.existsSync(exe)) drop(exe) }
  const forget = () => { drop(part, exe, memoFile); memo = null }
  const save = () => { fs.mkdirSync(d.dir, { recursive: true }); fs.writeFileSync(memoFile, JSON.stringify(memo)) }
  /** Not the announced file, or gone: a virus scanner takes it away, for example. Twice is enough for a version. */
  const spoiled = () => { if (!memo) return; drop(part, exe); memo.ready = false; memo.wrong++; memo.tried = memo.wrong > 1; keep() }
  const keep = () => { try { save() } catch { /* asked again later */ } }
  const sizeOf = (f: string) => { try { return fs.statSync(f).size } catch { return 0 } }
  const set = (p: Partial<UpgradeState>) => { const next = { ...state, ...p }; if (JSON.stringify(next) !== JSON.stringify(state)) d.onState(state = next) }
  const can = () => !!release?.setup && !memo?.tried && d.installed()
  const why = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 120)

  async function hashOf(file: string): Promise<string> {
    const h = createHash('sha256')
    for await (const chunk of fs.createReadStream(file, { highWaterMark: 1 << 20 })) h.update(chunk as Buffer)
    return h.digest('hex')
  }
  function settle(): void {
    if (!release) return // not asked yet
    if (!newer(release.version, d.version)) { if (memo) forget(); release = null; return set({ version: null, step: 'none', self: false, percent: 0 }) }
    // Another version came out, or this one was taken back: what was downloaded isn't used anymore
    if (memo && (memo.version !== release.version || (release.setup && memo.sha256 !== release.setup.sha256))) forget()
    if (memo && !release.setup) { drop(part, exe); memo.ready = false; keep() }
    if (memo?.ready && state.step !== 'starting' && sizeOf(exe) !== memo.size) spoiled()
    if (state.step !== 'starting') set({ version: release.version, self: can(), step: getting ? 'getting' : memo?.ready && can() ? 'ready' : 'out' })
  }
  async function ask(ms: number): Promise<boolean> {
    try {
      const r = await d.wire(d.from?.note ?? DATA_URL + RELEASE_FILE, { signal: AbortSignal.timeout(ms), cache: 'no-store' })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      release = (d.from?.read ?? readRelease)((await r.text()).slice(0, d.from?.long ?? 2000)); settle()
      return true
    } catch (e) { d.log(`new version: couldn't ask (${why(e)})`); return false }
  }
  async function check(): Promise<void> {
    if (d.now() - lastCheck < AGAIN) return
    lastCheck = d.now()
    fails = await ask(30_000) ? 0 : fails + 1
  }

  async function receive(version: string, url: string, size: number, stop: AbortController): Promise<void> {
    let have = sizeOf(part)
    if (have > size) { drop(part); have = 0 }
    if (have === size) return
    const headers: Record<string, string> = have ? { Range: `bytes=${have}-` } : {}
    let timer: NodeJS.Timeout | undefined, file: fs.promises.FileHandle | undefined, reader: ReadableStreamDefaultReader<Uint8Array> | undefined
    const stopped = new Promise<never>((_ok, no) => { if (stop.signal.aborted) no(stop.signal.reason); else stop.signal.addEventListener('abort', () => no(stop.signal.reason), { once: true }) }), alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(new Error('the download stopped')), d.stall ?? STALL) }
    stopped.catch(() => {})
    try {
      alive() // a site that takes the question and never says anything has to end, too
      const r = await Promise.race([d.wire.where(url, headers).then((to) => { alive(); return d.wire(to, { headers, signal: stop.signal, cache: 'no-store' }) }), stopped])
      if (r.status === 200) have = 0
      else if (r.status !== 206 || !r.headers.get('content-range')?.startsWith(`bytes ${have}-`)) throw new Error(`HTTP ${r.status}`)
      if (!r.body) throw new Error('empty answer')
      file = await fs.promises.open(part, have ? 'a' : 'w'); reader = r.body.getReader()
      for (;;) {
        alive()
        const { done, value } = await Promise.race([reader.read(), stopped])
        if (done) break
        if ((have += value.length) > size) throw new WrongFile('the file is larger than announced')
        await file.write(d.from?.plain ? d.from.plain(version, value, have - value.length) : value)
        set({ percent: Math.floor((have / size) * 20) * 5 })
      }
    } finally { clearTimeout(timer); void reader?.cancel().catch(() => {}); await file?.close() }
    if (have !== size) throw new Error('the download was cut short')
  }
  /** Downloads and checks the setup, once at a time. An interrupted download goes on where it stopped. true: it's here. */
  const get = (byHand: boolean): Promise<boolean> => (running ??= download(byHand).finally(() => { running = null }))
  async function download(byHand: boolean): Promise<boolean> {
    if (!release?.setup) return false
    const { version, setup } = release, mine = getting = { stop: new AbortController(), byHand }
    lastTry = d.now()
    let over = false
    try {
      if (!memo) { forget(); memo = { version, ...setup, ready: false, wrong: 0, tried: false, show: false } }
      save(); set({ step: 'getting', percent: 0 })
      d.log(`new version: downloading ${version}`)
      await receive(version, d.from?.file(version) ?? `${REPO_URL}/releases/download/v${version}/${SETUP}`, setup.size, mine.stop)
      if (await hashOf(part) !== setup.sha256) throw new WrongFile('the file is not the announced one')
      drop(exe); fs.renameSync(part, exe); memo.ready = true; save()
      d.log(`new version: ${version} is ready`)
      over = true
    } catch (e) {
      if (e instanceof WrongFile) spoiled()
      d.log(`new version: not downloaded (${why(mine.stop.signal.aborted ? mine.stop.signal.reason : e)})`)
    }
    getting = null; settle()
    return over && !!memo?.ready
  }
  /** Asked once more right before a version is installed: one that was taken back in the meantime stays away. */
  async function still(ready: () => boolean): Promise<boolean> {
    if (asking) return false
    asking = true
    try { return await ask(4000) && !!memo?.ready && can() && ready() } finally { asking = false }
  }
  /** true: the setup runs and the app is closing. */
  async function install(show: boolean): Promise<boolean> {
    if (!memo?.ready || !can() || state.step === 'starting') return false
    set({ step: 'starting' })
    try {
      if (await hashOf(exe) !== memo.sha256) { spoiled(); throw new Error('the file has changed') }
      memo.tried = true; memo.show = show; save() // before it starts: whatever happens now, this version is not tried again
      d.log(`new version: installing ${memo.version}`)
      await d.run(exe)
    } catch (e) {
      d.log(`new version: not installed (${why(e)})`)
      set({ step: 'out' }); settle()
      return false
    }
    d.quit()
    return true
  }

  /** Whatever is still missing, one after the other, so that the answer is the real one: also when the app was downloading it by itself already. */
  async function byButton(): Promise<'ok' | 'page' | 'failed'> {
    if (d.from && !release && !await ask(30_000)) return 'failed'
    settle() // is the downloaded file still there?
    if (!can()) return 'page'
    if (getting) getting.byHand = true
    if (!memo?.ready && !await get(true)) return can() ? 'failed' : 'page'
    if (!await still(() => true)) return can() ? 'failed' : 'page'
    return await install(true) ? 'ok' : 'failed'
  }

  return {
    state: () => state,
    check: () => void check(),
    /**
     * Before anything else of the app starts. 'leaving': a version that was already downloaded is being installed, the app closes.
     * Otherwise `updated` says whether this start comes from an update, and whether the window was open before it.
     */
    async atStart(byHand: boolean): Promise<'leaving' | { updated: boolean; show: boolean }> {
      const before = memo, stay = { updated: false, show: false }
      if (!before) return stay
      if (!newer(before.version, d.version)) {
        forget()
        if (before.tried) d.log(`updated to ${d.version}`)
        return { updated: before.tried, show: before.show }
      }
      if (before.tried) { if (before.ready) { d.log(`new version: ${before.version} didn't install`); before.ready = false; drop(exe, part); try { save() } catch { /* tries to clean up again next time */ } } return stay }
      if (!before.ready || !d.installed() || !d.on() || d.gameOpen() || !await still(() => true)) return stay
      return await install(byHand) ? 'leaving' : stay
    },
    /** Every half minute. */
    tick(): void {
      const game = d.gameOpen()
      tidy()
      if (getting && !getting.byHand && (game || !d.on())) { lastTry = -Infinity; getting.stop.abort(new Error(game ? 'the game is open' : 'switched off')) }
      if (d.now() - lastCheck >= askAgain(fails, ASK)) void check()
      if (game || !d.away()) quietSince = null
      else quietSince ??= d.now()
      if (game || !d.on() || !can()) return
      if (state.step === 'out' && d.now() - lastTry >= EVERY) void get(false)
      else if (state.step === 'ready' && quietSince !== null && d.now() - quietSince >= QUIET) { quietSince = d.now(); void still(() => d.on() && !d.gameOpen() && d.away()).then((ok) => ok && install(false)) } // no answer: again after the same time
    },
    /** The button in the window. 'page': this copy can't do it, the download page has to open instead. */
    press: (): Promise<'ok' | 'page' | 'failed'> => (pressing ??= byButton().finally(() => { pressing = null })),
    /** The player switched it on or off. */
    changed: settle,
  }
}
