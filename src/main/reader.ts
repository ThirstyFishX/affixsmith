import { Worker } from 'node:worker_threads'
import type { Line } from '../core/gem-line.ts'
import { T } from '../core/lang.ts'

/** A reward row. The place is in picture heights; text: what was read, the surest first. */
export interface ReadRow { x0: number; y0: number; x1: number; y1: number; text: string[] }
/** rows: from top to bottom; empty if the list isn't on screen. */
export type Reading = { rows: ReadRow[] } | { error: string }
/** The languages of the game the app can read. */
export type GameLang = 'en' | 'tr'
const MAX_SIDE = 1440, WAIT = 15_000

/** Reads the single picture taken in the window, in a separate thread. The picture isn't written anywhere. */
export function readPicture(file: string, dir: string, raw: unknown, game: GameLang = 'en'): Promise<Reading> {
  const p = raw as { width?: unknown; height?: unknown; data?: unknown } | null, { width, height, data } = p ?? {}
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || !Number.isInteger(width) || !Number.isInteger(height) || (width as number) < 200 || (height as number) < 200 || (width as number) > MAX_SIDE || (height as number) > MAX_SIDE || data.length !== (width as number) * (height as number) * 4) return Promise.resolve({ error: T('the picture was no good', 'resim okunamadı') })
  return inThread<Reading>(file, { dir, game, picture: { width, height, data } })
}
/** Reads a few lines of text that were cut out of the picture in the window: the names a support gem could have. Nothing is written anywhere. */
export function readLines(file: string, dir: string, raw: unknown, game: GameLang = 'en'): Promise<{ texts: string[] } | { error: string }> {
  const fits = (l: Partial<Line> | null): boolean => !!l && l.gray instanceof Uint8Array && Number.isInteger(l.width) && Number.isInteger(l.height) && l.width! > 0 && l.height! > 0 && l.width! <= 4000 && l.height! <= 200 && l.gray.length === l.width! * l.height!
  if (!Array.isArray(raw) || !raw.length || raw.length > 12 || !raw.every(fits)) return Promise.resolve({ error: T('the picture was no good', 'resim okunamadı') })
  return inThread<{ texts: string[] } | { error: string }>(file, { dir, game, lines: raw })
}
function inThread<R>(file: string, workerData: object): Promise<R | { error: string }> {
  return new Promise((done) => {
    const worker = new Worker(file, { workerData }), end = (r: R | { error: string }) => { clearTimeout(timer); done(r); void worker.terminate() }
    const timer = setTimeout(() => end({ error: T('it took too long', 'okuma uzun sürdü') }), WAIT)
    worker.on('message', end)
    worker.on('error', (e) => end({ error: String(e) }))
    worker.on('exit', () => end({ error: T('it stopped halfway', 'okuma yarıda kaldı') }))
  })
}
