/**
 * Rebuilds src/data/trade-lines.ts, src/data/trade-kinds.ts and src/data/trade-choices.ts: which filters the trade site has. Run it when a league adds lines.
 *   node scripts/site-lines.mjs <stats.ndjson> <trade-stats.json>
 * The first is renderer/public/data/en/stats.ndjson of Exiled Exchange 2 (MIT), the second data/poe2/en/trade-stats.json of Sidekick (MIT).
 * The site itself is never asked.
 * After patch 1.0.1 neither of them was new enough. The new filters came from calc/gamedata/trade.json of poe2-synergy-finder (MIT), the site's
 * own list of 2026-12-24, and were added to what was there. Before you run this again, make sure that both files are newer than that; the tests
 * for 1.0.1 (test/socketed.test.ts) fail if something got lost.
 */
import fs from 'node:fs'
import { template } from '../src/core/parse.ts'

const [, , from, list] = process.argv
if (!from || !list) throw new Error('Which stats.ndjson, and which trade-stats.json?')
const dayOf = (f) => fs.statSync(f).mtime.toISOString().slice(0, 10), day = dayOf(from)
const stats = fs.readFileSync(from, 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l)).flatMap((d) => d.stats ?? [d]).filter((s) => s.trade?.ids)
const data = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const pattern = (m) => template(m.string.replace(/#/g, '1').replace(/\n/g, ' '))

// Filters with a choice of their own, "stat_264262054|13": the list of the site says exactly which ones there are, in which kind
const CHOICE_KINDS = ['explicit', 'fractured', 'desecrated', 'crafted', 'enchant'], choices = new Map(), granted = new Map()
const each = (x) => { if (Array.isArray(x)) x.forEach(each); else if (x && typeof x === 'object') { if (typeof x.id === 'string') choice(x); else Object.values(x).forEach(each) } }
const choice = ({ id, text }) => {
  const skill = /^skill\.(\w+)$/.exec(id)?.[1], name = /^Grants Skill: (?:Level # )?(.+)$/.exec(text ?? '')?.[1]
  if (skill && name) { granted.set(name, [...(granted.get(name) ?? []), skill]); return }
  const m = /^(\w+)\.stat_(\d+)\|(\d+)$/.exec(id)
  if (!m) return
  const bit = CHOICE_KINDS.indexOf(m[1])
  if (bit < 0) throw new Error(`A kind nobody knows: ${id}`)
  const group = choices.get(m[2]) ?? choices.set(m[2], new Map()).get(m[2]), key = `${m[3]} ${pattern({ string: text })}`
  group.set(key, (group.get(key) ?? 0) | (1 << bit))
}
each(JSON.parse(fs.readFileSync(list, 'utf8')))
if (!choices.size) throw new Error('No filters with a choice in that list')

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

const BIT = { rune: 1, implicit: 2, enchant: 4, explicit: 8 }, rows = new Map(), skills = new Map(), KINDS = ['explicit', 'fractured', 'desecrated', 'crafted'], kinds = new Map()
for (const s of stats) {
  // The site counts in the direction of its own text (ref). A few are named by the wording for values below zero, "#% reduced Flask Charges used": there "increased" is the opposite
  const turned = !!s.matchers.find((m) => m.string === s.ref)?.negate
  for (const [kind, bit] of Object.entries(BIT)) for (const id of s.trade.ids[kind] ?? []) {
    const hash = /^\w+\.stat_(\d+)$/.exec(id)?.[1]
    if (!hash || choices.has(hash)) continue // the site only knows it together with a choice
    for (const m of s.matchers) {
      const key = pattern(m), row = `${Number(hash).toString(36)}${!!m.negate !== turned ? '-' : ''} ${key}`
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
const twins = [...granted].filter(([, ids]) => ids.length > 1).sort()

/** Puts new text between two marks of a source file. */
const put = (file, parts, on = day) => {
  const url = new URL(`../src/data/${file}`, import.meta.url)
  let text = fs.readFileSync(url, 'utf8').replace(/\r\n/g, '\n').replace(/(Source: [^\n]*\(MIT\), )[\d-]+/, `$1${on}`)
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
  ['const TWINS: Record<string, string[]> = ', '\n', JSON.stringify(Object.fromEntries(twins))],
])
put('trade-kinds.ts', [["const KNOWN = new Map('", "'", [...kinds].map(([h, b]) => Number(h).toString(36) + b.toString(16)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).join(' ')]])
/** What all texts of a group start and end with is written once: "allocates *". */
const shared = (all) => { const cut = (f) => { let n = 0; while (all.every((t) => t.length > n && f(t, n) === f(all[0], n))) n++; return n }, a = cut((t, i) => t[i]), b = Math.min(cut((t, i) => t[t.length - 1 - i]), Math.min(...all.map((t) => t.length)) - a - 1); return [all[0].slice(0, a), b > 0 ? all[0].slice(-b) : ''] }
put('trade-choices.ts', [['const CHOICES = `', '`\n', raw([...choices].sort(([a], [b]) => a - b).flatMap(([hash, group]) => {
  const all = [...group].map(([k, bits]) => [...k.split(/ (.*)/s).slice(0, 2), bits]), [head, tail] = shared(all.map((x) => x[1]))
  return [`=${Number(hash).toString(36)} ${head}*${tail}`, ...all.map(([n, t, bits]) => `${n} ${bits} ${t.slice(head.length, t.length - tail.length)}`).sort((a, b) => parseInt(a) - parseInt(b))]
}))]], dayOf(list))
console.log(`${[...choices.values()].reduce((s, g) => s + g.size, 0)} choices of ${choices.size} stats`)
console.log(`${rows.size} lines (${[...rows.values()].filter((b) => b & 8).length} of them explicit), ${words.size} with a fixed number, ${asked.length} with several, ${skills.size} skills, ${kinds.size} stats`)
