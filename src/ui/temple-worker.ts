import type { Picture } from '../core/plates.ts'
import { readConsole, refsOf, type Mark, type Seen } from '../core/temple/look.ts'

/** Reads one picture of the Temple Console. It runs in its own thread, so nothing freezes, and its memory is free again afterwards. */
export interface TempleAsk { picture: Picture; /** The rooms' icons, as webp in base64. */ icons: Record<string, string> }
export interface TempleSaid { seen: Seen | null; why: string }
const scope = self as unknown as { onmessage: (e: { data: TempleAsk }) => void; postMessage: (m: TempleSaid) => void }
async function markOf([id, b]: [string, string]): Promise<Mark> {
  const all = await createImageBitmap(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'image/webp' })), size = Math.min(all.width, all.height), ctx = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(all, 0, 0); all.close()
  return { id: id as Mark['id'], size, px: ctx.getImageData(0, 0, size, size).data }
}
scope.onmessage = async ({ data }) => {
  let why = ''
  try { const refs = refsOf(await Promise.all(Object.entries(data.icons).map(markOf))), seen = readConsole(data.picture, refs, (s) => { why = s }); scope.postMessage({ seen, why }) } catch (e) { scope.postMessage({ seen: null, why: (e as Error).message }) }
}
