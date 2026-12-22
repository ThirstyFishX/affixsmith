#!/usr/bin/env node
/** Puts the word lists of src/turkish into one file for the app: node scripts/turkish.mjs */
import fs from 'node:fs'
const DIR = new URL('../src/turkish/', import.meta.url)
export const read = (file, exact = false) => {
  const out = {}
  for (const [i, raw] of fs.readFileSync(new URL(file, DIR), 'utf8').split(/\r?\n/).entries()) {
    const l = raw.trim()
    if (!l || l.startsWith('//')) continue
    const at = l.indexOf(' = ')
    if (at < 0) throw new Error(`${file}:${i + 1}: no " = " in: ${l}`)
    const key = exact ? l.slice(0, at) : l.slice(0, at).trim().toLowerCase(), v = l.slice(at + 3).trim()
    if (out[key] !== undefined && out[key] !== v) throw new Error(`${file}:${i + 1}: written twice: ${key}`)
    out[key] = v
  }
  return out
}
const lines = () => {
  const out = {}
  for (const f of fs.readdirSync(DIR).filter((f) => /^lines.*\.txt$/.test(f)).sort())
    for (const [k, v] of Object.entries(read(f))) { if (out[k] !== undefined && out[k] !== v) throw new Error(`${f}: written twice: ${k}`); out[k] = v }
  return out
}
/** names.txt: English = ours | the game's. */
const names = () => {
  const out = {}, groups = {}
  let group = ''
  for (const raw of fs.readFileSync(new URL('names.txt', DIR), 'utf8').split(/\r?\n/)) {
    const l = raw.trim()
    if (l.startsWith('// ')) group = l.slice(3)
    if (!l || l.startsWith('//')) continue
    const at = l.indexOf(' = '), [ours, game] = l.slice(at + 3).split(' | ')
    out[l.slice(0, at)] = [ours, game]; (groups[group] ??= []).push(l.slice(0, at))
  }
  return { out, groups }
}
/** Everything the window needs to speak Turkish. */
export const words = () => {
  const { out, groups } = names(), whole = read('whole.txt', true), affixes = {}, twice = new Set()
  // The words of Magic names come from the table that reads a Turkish game (scripts/game-turkish.mjs)
  for (const [tr, list] of Object.entries(JSON.parse(fs.readFileSync(new URL('../../data/game-turkish.json', DIR), 'utf8')).affixes)) for (const en of list) { if (affixes[en]) twice.add(en); affixes[en] = tr.replace(/(^|[ -])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr')).replace(/ Ve /g, ' ve ') }
  for (const en of twice) delete affixes[en]
  // The troops of Conquerors, as the Turkish game calls them (scripts/troop-looks.mjs)
  const data = (f) => JSON.parse(fs.readFileSync(new URL(`../../data/${f}.json`, DIR), 'utf8')), looks = data('troop-looks')
  for (const t of data('craft-data').troops ?? []) if (looks[t.id]?.tr) out[t.n] ??= [looks[t.id].tr]
  return {
    lines: { stats: read('stats.txt'), conditions: read('conditions.txt'), lines: lines(), subjects: read('subjects.txt'), skills: Object.fromEntries((groups.skills ?? []).map((n) => [n, out[n][0]])) },
    names: { names: Object.fromEntries(Object.entries(out).map(([n, [ours]]) => [n, ours])), official: Object.fromEntries(Object.entries(out).filter(([, x]) => x[1]).map(([n, x]) => [n, x[1]])), terms: read('terms.txt', true), whole, affixes },
  }
}
