import icons from '../../data/temple-icons.json'
import { T } from '../core/lang.ts'
import { noPicture, shoot } from './shoot.ts'
import type { TempleAsk, TempleSaid } from './temple-worker.ts'

const WAIT_MS = 10_000
/** The Temple key was pressed: one picture of the game is taken and read on this computer, then it is dropped. */
export async function scanTemple(source: string): Promise<TempleSaid & { /** Nothing could be looked at. */ error?: string }> {
  const [picture] = await shoot(source, 1600, (w) => [{ x: 0, w }]).catch(() => [])
  if (!picture) return { seen: null, why: 'no picture', error: noPicture() }
  const w = new Worker('temple-worker.js')
  try {
    return await new Promise<TempleSaid>((done, no) => {
      const timer = setTimeout(() => no(new Error(T('it took too long', 'okuma uzun sürdü'))), WAIT_MS)
      w.onmessage = ({ data }: MessageEvent<TempleSaid>) => { clearTimeout(timer); done(data) }
      w.onerror = () => { clearTimeout(timer); no(new Error(T('it stopped halfway', 'okuma yarıda kaldı'))) }
      w.postMessage({ picture, icons } satisfies TempleAsk, [picture.data.buffer as ArrayBuffer])
    })
  } catch (e) { return { seen: null, why: 'failed', error: (e as Error).message } } finally { w.terminate() }
}
/** A line for the log: how much was read, not what it was. */
export const templeLog = (s: TempleSaid): string => (s.seen ? `temple: ${s.seen.board.filter(Boolean).length} places, ${s.seen.hand.length} cards, ${s.seen.unclear.length + s.seen.unsure} not certain` : `no temple (${s.why})`)
