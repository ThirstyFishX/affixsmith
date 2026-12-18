#!/usr/bin/env node
/**
 * Writes the text of a release: node scripts/release-notes.mjs v0.13.0 notes.md
 * The downloads come first, then docs/releases/<version>.md if there is one, then everything from the app's own "What's new" page.
 * Fails if the tag, package.json and the newest changelog entry don't name the same version.
 */
import fs from 'node:fs'
import { CHANGELOG } from '../src/ui/changelog.ts'

const REPO = 'https://github.com/ThirstyFishX/affixsmith'
const [tag = '', out = 'notes.md'] = process.argv.slice(2), file = (p) => new URL(`../${p}`, import.meta.url)
const { version } = JSON.parse(fs.readFileSync(file('package.json'), 'utf8')), latest = CHANGELOG[0]
const wanted = /^v(\d+\.\d+\.\d+)(?:-[\w.]+)?$/.exec(tag)?.[1]
if (!wanted) throw new Error(`"${tag}" is not a version tag like v1.2.3`)
if (wanted !== version || wanted !== latest.version) throw new Error(`versions differ: tag ${wanted}, package.json ${version}, changelog ${latest.version}`)

const own = file(`docs/releases/${version}.md`)
// Pictures point to the tag, so an old release keeps its own pictures.
const text = fs.existsSync(own) ? `${fs.readFileSync(own, 'utf8').trim().replaceAll('/raw/TAG/', `/raw/${tag}/`)}\n\n` : ''
const body = `${text}### What's new in ${version}\n\n${latest.items.map((t) => `- ${t}`).join('\n')}`
const get = (name) => `[**${name}**](${REPO}/releases/download/${tag}/${name})`
fs.writeFileSync(out, `| Download | |
|---|---|
| ${get(`Affixsmith-Setup-${version}.exe`)} | Installs the app for your Windows user. No admin rights needed. |
| ${get(`Affixsmith-${version}-win-x64.zip`)} | Runs without installing: unpack it anywhere and start \`Affixsmith.exe\`. |

${body}

### If Windows warns you

The files aren't signed, so SmartScreen may stop the first start: click **More info**, then **Run anyway**. They were built from this tag by the [Release workflow](${REPO}/actions/workflows/release.yml) on GitHub, and \`SHA256SUMS.txt\` holds their checksums.
`)
console.log(`${out}: ${version}, ${text ? 'own text and ' : ''}${latest.items.length} changes`)
