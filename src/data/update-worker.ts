/** Unpacks and checks new craft data on its own thread, so the app doesn't freeze meanwhile. */
import fs from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import type { Changes } from './compare.ts'
import { accept } from './remote.ts'

export interface UpdateInput { packed: Uint8Array; sha256: string; currentFile: string; outFile: string }
export type UpdateMessage = { changes: Changes | null } | { failed: string }

const input = workerData as UpdateInput
const send = (m: UpdateMessage) => parentPort!.postMessage(m)
try {
  const { text, changes } = accept(JSON.parse(fs.readFileSync(input.currentFile, 'utf8')), input.packed, input.sha256)
  fs.writeFileSync(`${input.outFile}.tmp`, text)
  fs.renameSync(`${input.outFile}.tmp`, input.outFile)
  send({ changes })
} catch (e) { send({ failed: e instanceof Error ? e.message : String(e) }) }
