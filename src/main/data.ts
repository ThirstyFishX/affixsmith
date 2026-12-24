import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { DATA_URL } from '../core/brand.ts'
import { adoptNames } from '../core/coverage.ts'
import type { Dataset } from '../core/types.ts'
import { SCHEMA } from '../data/build.ts'
import { summaryOf, type Changes } from '../data/compare.ts'
import { DATA_FILE, MAX_PACKED, VERSION_FILE, isBetter, readVersion } from '../data/remote.ts'
import type { SoloInput } from '../data/solo-worker.ts'
import type { UpdateInput, UpdateMessage } from '../data/update-worker.ts'
import { saveFile } from './save-file.ts'
import { askAgain, type Send } from './wire.ts'

/** Set by scripts/build.mjs: a private build that may build its own data (src/data/solo-worker.ts). */
declare const SOLO: boolean

/** The data line at the bottom of the window and the "new data" note. */
export interface DataState { checking: boolean; checkedAt: string | null; error: string | null; /** Latest released version of the app. */ latest: string | null; /** Last real change and its time; stays as a note until the user has seen it. */ news: (Changes & { at: string }) | null }

const EVERY_MS = 3_600_000
/** Pressing "Check now" again and again does not start a new check. */
const AGAIN_MS = 30_000
const bundled = () => path.join(app.getAppPath(), 'data', 'craft-data.json')
const own = () => path.join(app.getPath('userData'), 'craft-data.json')
const stampFile = () => path.join(app.getPath('userData'), 'data-check.json')
const head = (f: string) => { const { schema, builtAt, made } = JSON.parse(fs.readFileSync(f, 'utf8')) as Dataset; return { schema, builtAt, ...(made ? { made } : {}) } }

/** Downloaded data is used if it is newer than the data that came with the app, has the same format and wasn't built by older code. */
function currentFile(): string {
  try {
    const mine = head(own())
    if (mine.schema === SCHEMA && isBetter(mine, head(bundled()))) return own()
  } catch { /* nothing downloaded yet, or broken */ }
  return bundled()
}
export function readData(): string {
  const file = currentFile(), text = fs.readFileSync(file, 'utf8')
  return file === bundled() ? text : adoptNames(JSON.parse(fs.readFileSync(bundled(), 'utf8')), text)
}

export function createUpdater(d: { send: Send; log: (s: string) => void; onState: (s: DataState) => void; onNewData: () => void }) {
  let state: DataState = { checking: false, checkedAt: null, error: null, latest: null, news: null }
  try { const s = JSON.parse(fs.readFileSync(stampFile(), 'utf8')) as Partial<DataState>; state = { ...state, checkedAt: s.checkedAt ?? null, latest: s.latest ?? null, news: s.news && 'version' in s.news ? s.news : null } } catch { /* first run */ }
  const set = (p: Partial<DataState>) => { state = { ...state, ...p }; d.onState(state) }
  async function get(file: string, max: number): Promise<Buffer> {
    const r = await d.send(DATA_URL + file, { signal: AbortSignal.timeout(60_000), cache: 'no-store' })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const b = Buffer.from(await r.arrayBuffer())
    if (b.length > max) throw new Error('answer too large')
    return b
  }
  const work = (file: string, input: UpdateInput | SoloInput) => new Promise<Changes | null>((done, fail) => {
    const worker = new Worker(path.join(app.getAppPath(), 'dist', file), { workerData: input })
    worker.on('message', (m: UpdateMessage) => { if ('failed' in m) fail(new Error(m.failed)); else done(m.changes) })
    worker.on('error', fail); worker.on('exit', () => fail(new Error('the updater stopped halfway')))
  })

  // Not the computer's clock: if that was wrong at the start and is put right later, the next checks would wait for it
  let startedAt = -Infinity, fails = 0
  async function check(): Promise<void> {
    if (state.checking || performance.now() - startedAt < AGAIN_MS) return
    startedAt = performance.now()
    set({ checking: true })
    try {
      const file = currentFile(), published = await get(VERSION_FILE, 10_000).catch((e: Error) => { if (SOLO && e.message === 'HTTP 404') return null; throw e })
      const v = published && readVersion(published.toString('utf8'))
      const changes = !v ? await work('solo-worker.cjs', { cacheDir: path.join(app.getPath('userData'), 'data-cache'), currentFile: file, outFile: own() })
        : isBetter(v, head(file)) ? await work('update-worker.cjs', { packed: await get(DATA_FILE, MAX_PACKED), sha256: v.sha256, currentFile: file, outFile: own() }) : null
      const at = new Date().toISOString()
      d.log(`data${v ? '' : ' (built here)'}: ${changes ? `updated, ${summaryOf(changes)}` : 'up to date'}`)
      fails = 0
      set({ checking: false, checkedAt: at, error: null, latest: v?.app ?? null, ...(changes ? { news: { ...changes, at } } : {}) })
      if (changes) d.onNewData()
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e)
      d.log(`data: not updated (${why})`); fails++
      set({ checking: false, error: why })
    }
    try { saveFile(stampFile(), JSON.stringify({ checkedAt: state.checkedAt, latest: state.latest, news: state.news })) } catch { /* only informative */ }
  }
  return {
    state: () => state,
    check: () => void check(),
    /** Shortly after the start and then every hour. One small file is asked for; the data itself only when it is newer. */
    start(): void { setTimeout(() => void check(), 15_000); setInterval(() => { if (performance.now() - startedAt >= askAgain(fails, EVERY_MS)) void check() }, 60_000) },
  }
}
