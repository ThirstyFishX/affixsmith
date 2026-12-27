#!/usr/bin/env node
/**
 * Builds data/craft-data.json, the data that ships with the app: npm run data [-- --fresh] [-- --guide]
 * Without --fresh the files in .cache/ are used again. --guide: the words of the campaign guide (src/data/guide-text.ts) fit the game
 * again, so what PoE2DB lists for the areas now is what later patches are compared with.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDataset } from '../src/data/build.ts'
import { allSights } from '../src/data/guide.ts'
import { createSource } from '../src/data/source.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'data', 'craft-data.json')
const fresh = process.argv.includes('--fresh')
const source = createSource(path.join(root, '.cache'), { repoe: fresh ? 0 : Infinity, pages: fresh ? 0 : Infinity, currencyPages: fresh ? 0 : Infinity })
if (process.argv.includes('--guide')) {
  const sights = await allSights(source.get, 6)
  fs.writeFileSync(path.join(root, 'src', 'data', 'guide-sights.ts'), `/** Written by "npm run data -- --guide": bosses and places of each campaign area when the guide was last checked. */\nexport const SIGHTS: Record<string, string[]> = {\n${Object.entries(sights).map(([a, l]) => `  ${JSON.stringify(a)}: ${JSON.stringify(l)},\n`).join('')}}\n`)
  console.log(`${Object.keys(sights).length} areas written to src/data/guide-sights.ts; run again without --guide`)
  process.exit(0)
}
const ds = await buildDataset(source.get, console.log, fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null)
fs.writeFileSync(out, JSON.stringify(ds))
console.log(`${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${source.stats.downloaded} files downloaded`)
