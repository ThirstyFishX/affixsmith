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
import { changesOf, lessThan, rejectReason, rejectStale, sameData, summaryOf } from '../src/data/compare.ts'
import { handsNeeded, untranslated } from '../src/data/hands.ts'
import { DATA_FILE, VERSION_FILE, readVersion, sha256 } from '../src/data/remote.ts'
import { agesFor, createSource, pagesFrom, waitsForMore } from '../src/data/source.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), cache = path.join(root, '.cache')
const out = process.argv[2], force = process.argv.includes('--force')
if (!out) throw new Error('usage: node scripts/publish-data.mjs <folder> [--force]')
const dataFile = path.join(out, DATA_FILE), versionFile = path.join(out, VERSION_FILE), app = process.env.APP_VERSION || null

const old = fs.existsSync(dataFile) ? { data: JSON.parse(gunzipSync(fs.readFileSync(dataFile)).toString('utf8')), version: readVersion(fs.readFileSync(versionFile, 'utf8')) } : null
const shipped = JSON.parse(fs.readFileSync(path.join(root, 'data', 'craft-data.json'), 'utf8')), prev = old?.data ?? shipped
const version = (await createSource(cache, { repoe: 0, pages: Infinity, currencyPages: Infinity }).get(`${REPOE}version.txt`, 'repoe/version.txt'))?.trim()
const source = createSource(cache, agesFor(cache, version ?? null))
const next = await buildDataset(source.get, () => {}, prev)
console.log(`game ${next.gameVersion}, ${source.stats.downloaded} files downloaded, ${source.stats.unchanged} unchanged, ${source.stats.stale} the site did not answer for`)

const bad = rejectReason(prev, next) ?? (source.stats.stale ? rejectStale(prev, next) : null)
if (bad && !force) { console.error(`::error::The new data looks incomplete and was not published (${bad}).`); process.exit(1) }
if (!source.stats.stale && version === next.gameVersion) pagesFrom(cache, version) // otherwise some are still the old ones, and the next run asks again
const less = old && !force && prev.gameVersion === next.gameVersion ? lessThan(prev, next) : null, waits = waitsForMore(cache, less)
if (waits) console.log(`::warning::The data that is out stays for now, there is less in the new one: ${less}. If the site still says so tomorrow, it goes out then.`)
const same = waits || (!!old && sameData(old.data, next) && old.version.made === next.made)
if (same && old.version.app === app) { console.log('nothing changed'); process.exit(0) }
fs.mkdirSync(path.dirname(dataFile), { recursive: true })
if (!same) fs.writeFileSync(dataFile, gzipSync(JSON.stringify(next), { level: 9 }))
fs.writeFileSync(versionFile, `${JSON.stringify({ schema: next.schema, builtAt: same ? old.version.builtAt : next.builtAt, made: same ? old.version.made : next.made, gameVersion: next.gameVersion, sha256: sha256(fs.readFileSync(dataFile)), app }, null, 2)}\n`)
const what = same ? `app ${app}` : old ? summaryOf(changesOf(prev, next)) : 'first version'
console.log(what)
// A patch brought something that is kept by hand: the data is published all the same, and the workflow fails once so that GitHub tells the owner what needs a look
let hands = []
try {
  if (!same) hands = handsNeeded(prev, next, Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data', 'troop-looks.json'), 'utf8'))), shipped)
  const words = same ? [] : untranslated(prev, next, JSON.parse(fs.readFileSync(path.join(root, 'data', 'game-turkish.json'), 'utf8')))
  if (words.length) console.log(`no Turkish name (scripts/game-turkish.mjs), fine if it's the same in both languages: ${words.join(', ')}`)
} catch (e) { hands = [`the check itself failed: ${e instanceof Error ? e.message : e}`] }
for (const h of hands) console.log(`by hand: ${h}`)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `hands=${hands.join(' | ').replace(/\s+/g, ' ').slice(0, 3000)}\n`)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `message=${what.replace(/\s+/g, ' ')}\n`)
