/**
 * Builds the craft data on this PC, the way the data workflow does for everybody. Only in builds made with
 * AFFIXSMITH_SOLO=1 while the repository is private: the published data can't be downloaded then. Released builds don't
 * contain this file, so they never ask the source sites for their pages.
 */
import fs from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import type { Dataset } from '../core/types.ts'
import { REPOE, buildDataset } from './build.ts'
import { changesOf, rejectReason, sameData } from './compare.ts'
import { createSource } from './source.ts'
import type { UpdateMessage } from './update-worker.ts'

export interface SoloInput { cacheDir: string; currentFile: string; outFile: string }
const HOUR = 3_600_000, DAY = 24 * HOUR
const input = workerData as SoloInput
const send = (m: UpdateMessage) => parentPort!.postMessage(m)

async function run(): Promise<void> {
  const current = JSON.parse(fs.readFileSync(input.currentFile, 'utf8')) as Dataset
  const version = await createSource(input.cacheDir, { repoe: 0, pages: Infinity, currencyPages: Infinity }).get(`${REPOE}version.txt`, 'repoe/version.txt')
  const patched = version !== null && version.trim() !== current.gameVersion
  // Without a patch the sites are asked once a day at most, and pages that rarely change once a week.
  if (!patched && Date.now() - Date.parse(current.builtAt) < DAY) return send({ changes: null })
  const source = createSource(input.cacheDir, patched ? { repoe: 0, pages: HOUR, currencyPages: HOUR } : { repoe: 0, pages: DAY, currencyPages: 7 * DAY })
  // A short break after every page, so the CPU isn't busy in one go while the game runs.
  const next = await buildDataset(async (url, file) => { const t = await source.get(url, file); await new Promise((r) => setTimeout(r, 60)); return t }, () => {}, current)
  const bad = rejectReason(current, next)
  if (bad) return send({ failed: `incomplete data (${bad})` })
  fs.writeFileSync(`${input.outFile}.tmp`, JSON.stringify(next))
  fs.renameSync(`${input.outFile}.tmp`, input.outFile)
  send({ changes: sameData(current, next) ? null : changesOf(current, next) })
}
run().catch((e: unknown) => send({ failed: e instanceof Error ? e.message : String(e) }))
