/** Thread that reads a single picture and closes: it only uses memory and processor during that time and never goes online. */
import fs from 'node:fs'
import path from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'
import { gunzipSync } from 'node:zlib'
import createCore from 'tesseract.js-core/tesseract-core-simd-lstm.js'
import { findPlates, textOf, type Picture, type Plate } from '../core/plates.ts'
import { unsure } from '../core/rewards.ts'
import type { GameLang, ReadRow } from './reader.ts'

async function read({ dir, picture, game }: { dir: string; picture: Picture; game: GameLang }): Promise<ReadRow[]> {
  const plates = findPlates(picture)
  if (!plates.length) return []
  const core = await createCore({ wasmBinary: fs.readFileSync(path.join(dir, 'reader.wasm')), print: () => {}, printErr: () => {} }), api = new core.TessBaseAPI()
  const model = game === 'tr' ? 'tur' : 'eng'
  core.FS.writeFile(`./${model}.traineddata`, gunzipSync(fs.readFileSync(path.join(dir, `${model}.gz`))))
  api.Init(null, model, 1)
  api.SetVariable('tessedit_pageseg_mode', '7') // a single line
  api.SetVariable('user_defined_dpi', '300')
  const look = (p: Plate, again: boolean): string => {
    const t = textOf(picture, p, again), m = 10, W = t.width + 2 * m, H = t.height + 2 * m, page = new Uint8Array(W * H).fill(255)
    for (let y = 0; y < t.height; y++) page.set(t.gray.subarray(y * t.width, (y + 1) * t.width), (y + m) * W + m)
    core.FS.writeFile('/input', Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), page]))
    api.SetImageFile(1, 0)
    api.Recognize(null)
    return api.GetUTF8Text().trim()
  }
  return plates.map((p) => {
    const first = look(p, false), text = unsure(first, api.MeanTextConf()) ? [look(p, true), first] : [first], H = picture.height
    return { x0: p.x0 / H, y0: p.y0 / H, x1: p.x1 / H, y1: p.y1 / H, text }
  })
}
read(workerData).then((rows) => parentPort!.postMessage({ rows }), (e: unknown) => parentPort!.postMessage({ error: e instanceof Error ? e.message : String(e) }))
