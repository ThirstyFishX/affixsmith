/**
 * Writes app.json, the file that tells every installed copy about the newest version (src/data/release.ts).
 * Usage: node scripts/announce.mjs <folder> <version> <setup file> [--hold]
 * --hold: the app only shows a link to the download and doesn't install this version by itself.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { RELEASE_FILE, readRelease } from '../src/data/release.ts'

const [folder, version, setup] = process.argv.slice(2).filter((a) => !a.startsWith('--')), hold = process.argv.includes('--hold')
if (!folder || !version || !setup) throw new Error('usage: node scripts/announce.mjs <folder> <version> <setup file> [--hold]')
const file = fs.readFileSync(setup), next = { version, setup: hold ? null : { sha256: createHash('sha256').update(file).digest('hex'), size: file.length } }
const text = `${JSON.stringify(next, null, 2)}\n`
if (JSON.stringify(readRelease(text)) !== JSON.stringify(next)) throw new Error('the app would not accept this file')
fs.writeFileSync(path.join(folder, RELEASE_FILE), text)
console.log(`${version}${hold ? ', only as a link' : `, ${file.length} bytes, ${next.setup.sha256}`}`)
