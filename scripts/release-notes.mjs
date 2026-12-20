#!/usr/bin/env node
/**
 * Writes the text of a release: node scripts/release-notes.mjs v0.13.0 notes.md
 * Everything from the app's own "What's new" page, then docs/releases/<version>.md if there is one, then a link to the commits.
 * Fails if the tag, package.json and the newest changelog entry don't name the same version.
 */
import { execFileSync } from 'node:child_process'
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
const text = fs.existsSync(own) ? `${fs.readFileSync(own, 'utf8').trim().replace(/\/(raw|blob)\/TAG\//g, `/$1/${tag}/`)}\n\n` : ''
const fixed = latest.items.filter((t) => /^Fixed: /.test(t)), list = (items) => items.map((t) => `- ${t}`).join('\n')
// The release before this one; the first one shows its whole history.
const before = CHANGELOG.map((x) => `v${x.version}`).slice(1).find((v) => { try { execFileSync('git', ['rev-parse', '-q', '--verify', `refs/tags/${v}`], { stdio: 'ignore' }); return true } catch { return false } })
fs.writeFileSync(out, `## What's Changed

${list(latest.items.filter((t) => !fixed.includes(t)))}
${fixed.length ? `\n### Fixes\n\n${list(fixed.map((t) => t.slice(7).replace(/^./, (c) => c.toUpperCase())))}\n` : ''}
${text}**If Windows warns you:** the files aren't signed, so SmartScreen may stop the first start. Click **More info**, then **Run anyway**. They were built from this tag by the [Release workflow](${REPO}/actions/workflows/release.yml) on GitHub, and \`SHA256SUMS.txt\` holds their checksums.

Something not right? [Open an issue](${REPO}/issues/new/choose).

**Full Changelog**: ${before ? `${REPO}/compare/${before}...${tag}` : `${REPO}/commits/${tag}`}
`)
console.log(`${out}: ${version}, ${text ? 'own text and ' : ''}${latest.items.length} changes`)
