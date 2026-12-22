#!/usr/bin/env node
/**
 * Builds the craft data once for every copy of the app. The "Craft data" workflow runs it a few times a day:
 *
 *   node scripts/publish-data.mjs <folder of the data branch> [--force]
 *
 * poe2db is asked slowly, one page at a time, and at most once a day unless the game was patched. Nothing is written if
 * nothing changed. If the new data looks incomplete the run fails and the old data stays; --force accepts it anyway.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { REPOE, buildDataset } from '../src/data/build.ts'
import { changesOf, rejectReason, sameData, summaryOf } from '../src/data/compare.ts'
import { handsNeeded, untranslated } from '../src/data/hands.ts'
import { DATA_FILE, VERSION_FILE, readVersion, sha256 } from '../src/data/remote.ts'
import { createSource } from '../src/data/source.ts'

const HOUR = 3_600_000, root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), cache = path.join(root, '.cache')
const out = process.argv[2], force = process.argv.includes('--force')
if (!out) throw new Error('usage: node scripts/publish-data.mjs <folder> [--force]')
const dataFile = path.join(out, DATA_FILE), versionFile = path.join(out, VERSION_FILE), app = process.env.APP_VERSION || null

const old = fs.existsSync(dataFile) ? { data: JSON.parse(gunzipSync(fs.readFileSync(dataFile)).toString('utf8')), version: readVersion(fs.readFileSync(versionFile, 'utf8')) } : null
const prev = old?.data ?? JSON.parse(fs.readFileSync(path.join(root, 'data', 'craft-data.json'), 'utf8'))
const version = (await createSource(cache, { repoe: 0, pages: Infinity, currencyPages: Infinity }).get(`${REPOE}version.txt`, 'repoe/version.txt'))?.trim()
const patched = !!version && version !== prev.gameVersion
const source = createSource(cache, patched ? { repoe: 0, pages: HOUR, currencyPages: HOUR } : { repoe: 0, pages: 20 * HOUR, currencyPages: 7 * 24 * HOUR })
const next = await buildDataset(source.get, () => {})
console.log(`game ${next.gameVersion}, ${source.stats.downloaded} files downloaded, ${source.stats.unchanged} unchanged, ${source.stats.stale} taken from the cache because the site did not answer`)

const same = !!old && sameData(old.data, next), bad = rejectReason(prev, next)
if (bad && !force) { console.error(`::error::The new data looks incomplete and was not published (${bad}).`); process.exit(1) }
if (same && old.version.app === app) { console.log('nothing changed'); process.exit(0) }
fs.mkdirSync(path.dirname(dataFile), { recursive: true })
if (!same) fs.writeFileSync(dataFile, gzipSync(JSON.stringify(next), { level: 9 }))
fs.writeFileSync(versionFile, `${JSON.stringify({ schema: next.schema, builtAt: same ? old.version.builtAt : next.builtAt, gameVersion: next.gameVersion, sha256: sha256(fs.readFileSync(dataFile)), app }, null, 2)}\n`)
const what = same ? `app ${app}` : old ? summaryOf(changesOf(prev, next)) : 'first version'
console.log(what)
// A patch brought something that is kept by hand: the data is published all the same, and the workflow fails once so that GitHub tells the owner what needs a look
let hands = []
try {
  if (!same) hands = handsNeeded(prev, next, Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data', 'troop-looks.json'), 'utf8'))))
  const words = same ? [] : untranslated(prev, next, JSON.parse(fs.readFileSync(path.join(root, 'data', 'game-turkish.json'), 'utf8')))
  if (words.length) console.log(`no Turkish name (scripts/game-turkish.mjs), fine if it's the same in both languages: ${words.join(', ')}`)
} catch (e) { hands = [`the check itself failed: ${e instanceof Error ? e.message : e}`] }
for (const h of hands) console.log(`by hand: ${h}`)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `hands=${hands.join(' | ').replace(/\s+/g, ' ').slice(0, 3000)}\n`)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `message=${what.replace(/\s+/g, ' ')}\n`)
