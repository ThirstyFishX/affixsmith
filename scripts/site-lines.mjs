/**
 * Rebuilds src/data/trade-lines.ts and src/data/trade-kinds.ts: which filters the trade site has. Run it when a league adds lines.
 *   node scripts/site-lines.mjs <stats.ndjson>   (renderer/public/data/en/stats.ndjson of Exiled Exchange 2, MIT)
 * The site itself is never asked.
 */
import fs from 'node:fs'
import { template } from '../src/core/parse.ts'

const from = process.argv[2]
if (!from) throw new Error('Which stats.ndjson?')
const day = fs.statSync(from).mtime.toISOString().slice(0, 10)
const stats = fs.readFileSync(from, 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l)).flatMap((d) => d.stats ?? [d]).filter((s) => s.trade?.ids)
const data = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const pattern = (m) => template(m.string.replace(/#/g, '1').replace(/\n/g, ' '))
const ours = new Set([...Object.keys(data.uniqueLines), ...data.mods.flatMap((m) => m.x.split('\n').map(template))])

const words = new Set(), open = new Set(), at = new Map()
for (const s of stats) for (const m of s.matchers) {
  const line = m.string.replace(/\n/g, ' '), key = pattern(m)
  if (line.includes('#')) open.add(key)
  else if (/\d/.test(line) && !/^Grants Skill|DNT/.test(line)) words.add(key)
  const numbers = [...line.matchAll(/#|\d+(?:\.\d+)?/g)].map((x) => x[0]), holes = numbers.flatMap((y, i) => (y === '#' ? [i] : []))
  if (holes.length && holes.length < numbers.length) (at.get(key) ?? at.set(key, new Set()).get(key)).add(holes.join())
}
for (const key of open) words.delete(key)

const BIT = { rune: 1, implicit: 2, enchant: 4, explicit: 8 }, rows = new Map(), skills = new Map(), KINDS = ['explicit', 'fractured', 'desecrated'], kinds = new Map()
for (const s of stats) {
  for (const [kind, bit] of Object.entries(BIT)) for (const id of s.trade.ids[kind] ?? []) {
    const hash = /^\w+\.stat_(\d+)$/.exec(id)?.[1]
    if (!hash) continue // a filter with options to pick from
    for (const m of s.matchers) {
      const key = pattern(m), row = `${Number(hash).toString(36)}${m.negate ? '-' : ''} ${key}`
      if (kind === 'explicit' && (ours.has(key) || /dnt/.test(key))) continue // the game data already knows it
      rows.set(row, (rows.get(row) ?? 0) | bit)
    }
  }
  KINDS.forEach((kind, i) => { for (const id of s.trade.ids[kind] ?? []) { const h = /\.stat_(\d+)$/.exec(id)?.[1]; if (h) kinds.set(h, (kinds.get(h) ?? 0) | (1 << i)) } })
  for (const id of s.trade.ids.skill ?? []) { const n = /^Grants Skill: (?:Level # )?(.+)$/.exec(s.ref)?.[1]; if (n && /^skill\.\w+$/.test(id)) skills.set(n, id.slice(6)) }
}
const used = new Set([...rows.keys()].map((r) => r.slice(r.indexOf(' ') + 1)).concat([...ours]))
const asked = [...at].filter(([k, v]) => v.size === 1 && used.has(k)).map(([k, v]) => `${[...v][0]} ${k}`).sort()
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '_'), regular = [...skills].filter(([n, id]) => slug(n) === id).map(([n]) => n).sort(), odd = [...skills].filter(([n, id]) => slug(n) !== id).sort()

/** Puts new text between two marks of a source file. */
const put = (file, parts) => {
  const url = new URL(`../src/data/${file}`, import.meta.url)
  let text = fs.readFileSync(url, 'utf8').replace(/\r\n/g, '\n').replace(/(Source: Exiled Exchange 2 \(MIT\), )[\d-]+/, `$1${day}`)
  for (const [start, end, body] of parts) { const a = text.indexOf(start), b = text.indexOf(end, a + start.length); if (a < 0 || b < 0) throw new Error(`${file}: ${start}`); text = text.slice(0, a + start.length) + body + text.slice(b) }
  fs.writeFileSync(url, text)
}
const raw = (list) => `\n${list.join('\n').replace(/[\\`$]/g, '\\$&')}\n`
put('trade-lines.ts', [
  ['const LINES = `', '`\n', raw([...rows].map(([k, b]) => { const i = k.indexOf(' '); return `${k.slice(0, i)}${k[i - 1] === '-' ? '' : '+'}${b} ${k.slice(i + 1)}` }).sort())],
  ['const WORDS = new Set(`', '`.trim()', raw([...words].filter((k) => used.has(k)).sort())],
  ['const ASKED = new Map(`', '`.trim()', raw(asked)],
  ['const SLUGS = new Set(', '.split(', JSON.stringify(regular.join('|'))],
  ['const ODD: Record<string, string> = ', '\n', JSON.stringify(Object.fromEntries(odd))],
])
put('trade-kinds.ts', [["const KNOWN = new Map('", "'", [...kinds].map(([h, b]) => Number(h).toString(36) + b).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).join(' ')]])
console.log(`${rows.size} lines (${[...rows.values()].filter((b) => b & 8).length} of them explicit), ${words.size} with a fixed number, ${asked.length} with several, ${skills.size} skills, ${kinds.size} stats`)
