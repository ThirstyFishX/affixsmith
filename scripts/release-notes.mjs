#!/usr/bin/env node
/**
 * Writes the text of a release from the changelog of the app: node scripts/release-notes.mjs v0.13.0 notes.md
 * Fails if the tag, package.json and the newest changelog entry don't name the same version.
 */
import fs from 'node:fs'
import { CHANGELOG } from '../src/ui/changelog.ts'

const [tag = '', out = 'notes.md'] = process.argv.slice(2)
const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')), latest = CHANGELOG[0]
const wanted = /^v(\d+\.\d+\.\d+)(?:-[\w.]+)?$/.exec(tag)?.[1]
if (!wanted) throw new Error(`"${tag}" is not a version tag like v1.2.3`)
if (wanted !== version || wanted !== latest.version) throw new Error(`versions differ: tag ${wanted}, package.json ${version}, changelog ${latest.version}`)
fs.writeFileSync(out, `${latest.items.map((t) => `- ${t}`).join('\n')}

### Which file?
- **Affixsmith-Setup-${version}.exe** installs the app for your Windows user. No admin rights needed.
- **Affixsmith-${version}-win-x64.zip** runs without installing: unpack it anywhere and start \`Affixsmith.exe\`.

The files aren't signed, so Windows SmartScreen may warn you on the first start: **More info**, then **Run anyway**. They are built from this tag by the [Release workflow](https://github.com/ThirstyFishX/affixsmith/actions/workflows/release.yml); \`SHA256SUMS.txt\` holds their checksums.
`)
console.log(`${out}: ${version}, ${latest.items.length} changes`)
