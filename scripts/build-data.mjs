#!/usr/bin/env node
/**
 * Builds data/craft-data.json, the data that ships with the app: npm run data [-- --fresh]
 * Without --fresh the files in .cache/ are used again.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDataset } from '../src/data/build.ts'
import { createSource } from '../src/data/source.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'data', 'craft-data.json')
const fresh = process.argv.includes('--fresh')
const source = createSource(path.join(root, '.cache'), { repoe: fresh ? 0 : Infinity, pages: fresh ? 0 : Infinity, currencyPages: fresh ? 0 : Infinity })
const ds = await buildDataset(source.get, console.log)
fs.writeFileSync(out, JSON.stringify(ds))
console.log(`${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${source.stats.downloaded} files downloaded`)
