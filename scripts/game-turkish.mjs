/**
 * Builds data/game-turkish.json: what a Turkish game writes when an item is copied, and what an English one writes for the same.
 * Sources: the game's own strings as collected in kadircelebi/mrw-overlay-poe2 (MIT, THIRD-PARTY-NOTICES.md) and poe2db.tw, where the same
 * page exists in both languages. Lines are kept as patterns with their numbers taken out, because the two languages put them in different places.
 * Run: node scripts/game-turkish.mjs   (downloads only what isn't in .cache yet, one page at a time)
 */
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { foldTurkish, patternOf } from '../src/core/from-turkish.ts'
import { template } from '../src/core/parse.ts'
import { hash } from '../src/core/stash-search.ts'
import { lineStats } from '../src/data/trade-lines.ts'

const EN = '.cache/p2db/', EN2 = '.cache/p2db-en/', TR = '.cache/p2db-tr/', TABLE = '.cache/mrw/tr.json', OUT = 'data/game-turkish.json'
const HEAD = { 'User-Agent': 'affixsmith-data (+https://github.com/ThirstyFishX/affixsmith)' }
const load = async (url, file) => {
  if (fs.existsSync(file)) return
  const r = await fetch(url, { headers: HEAD, signal: AbortSignal.timeout(60_000) })
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  fs.writeFileSync(file, await r.text())
  await new Promise((ok) => setTimeout(ok, 1300))
}
for (const d of [TR, '.cache/mrw/']) fs.mkdirSync(d, { recursive: true })
await load('https://raw.githubusercontent.com/kadircelebi/mrw-overlay-poe2/main/internal/overlay/data/locale/tr.json', TABLE)
for (const f of fs.readdirSync(EN)) { const p = f.replace(/\.html(\.gz)?$/, ''); await load(`https://poe2db.tw/tr/${p}`, `${TR}${p}.html`) }

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')), table = JSON.parse(fs.readFileSync(TABLE, 'utf8'))
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : fs.existsSync(`${f}.gz`) ? gunzipSync(fs.readFileSync(`${f}.gz`)).toString('utf8') : null)
const plain = (s) => String(s ?? '').replace(/<br\s*\/?>/g, '\n').replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, '').replace(/&(?:ndash|mdash);|[—–]/g, '-').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;|’/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&([a-zA-Z]+);/g, (m, n) => ({ ouml: 'ö', uuml: 'ü', ccedil: 'ç', Ouml: 'Ö', Uuml: 'Ü', Ccedil: 'Ç', acirc: 'â', icirc: 'î', ucirc: 'û', lt: '<', gt: '>' })[n] ?? m).replace(/[ \t]+/g, ' ').trim()
/** The data of a page's table of mods. */
function modsView(page) {
  const at = page.indexOf('ModsView({')
  if (at < 0) return null
  let depth = 0, quoted = false
  for (let i = at + 9; i < page.length; i++) {
    const c = page[i]
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false } else if (c === '"') quoted = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return JSON.parse(page.slice(at + 9, i + 1))
  }
  return null
}

/** Turkish pattern -> English pattern -> how often it was seen. A number is "{0}", "{1}" … in the order of the Turkish line. */
const lines = new Map(), names = new Map(), affixes = new Map(), stat = { pages: 0, bad: 0 }
const count = (map, from, to, n = 1) => { const m = map.get(from) ?? map.set(from, new Map()).get(from); m.set(to, (m.get(to) ?? 0) + n) }
/** weight: how sure the pair is. The table of one mod is the same mod in both languages; the game's own strings come next; on a card the lines can stand in another order. */
function line(tr, en, weight) {
  tr = tr.replace(/\.$/, ''); en = en.replace(/\.$/, '')
  if (!tr || !en || tr === en) return
  const a = patternOf(tr), b = patternOf(en), left = a.v.map((x, i) => [x, i]), bare = (x) => x.replace(/^[+-]/, '').replace(/\((-?[\d.]+)-(-?[\d.]+)\)/, (_, p, q) => `(${[Number(p), Number(q)].sort((m, n) => m - n).join('~')})`) // "reduced" ranges are written the other way round in one of the two
  if (a.v.length !== b.v.length) { stat.bad++; return }
  const at = b.v.map((x) => { let k = left.findIndex((y) => y[0] === x); if (k < 0) k = left.findIndex((y) => bare(y[0]) === bare(x)); return k < 0 ? -1 : left.splice(k, 1)[0][1] })
  if (at.includes(-1)) { stat.bad++; return }
  let k = 0
  count(lines, foldTurkish(a.p), b.p.replace(/¤/g, () => `{${at[k++]}}`), weight)
}
const both = (tr, en, weight) => { const a = plain(tr).split('\n').map((x) => x.trim()).filter(Boolean), b = plain(en).split('\n').map((x) => x.trim()).filter(Boolean); if (a.length === b.length) a.forEach((x, i) => line(x, b[i], weight)); if (a.length !== b.length || a.length > 1) line(a.join('\n'), b.join('\n'), weight) }

/** The upper part of a card: "Limit: 1" and "3 Saniye Boyunca 60 Can Geri Kazandırır". Only what can stand on an item in the bag. */
const heads = new Map()
function property(tr, en) {
  const a = /^([^:\d]+?):+ +([^a-z]*)$/i.exec(tr), b = /^([^:\d]+): +([^a-z]*)$/i.exec(en)
  if (a && b && a[2] === b[2]) count(heads, foldTurkish(a[1]), b[1])
  else if (/^(?:Consumes|Currently has|Lasts|Recovers) .*\d/.test(en)) line(tr, en.replace(/ Second$/, ' Seconds'), 1e2)
}

for (const f of fs.readdirSync(TR)) {
  const e = read(EN2 + f) ?? read(EN + f), t = read(TR + f)
  if (!e || !t) continue
  stat.pages++
  const en = modsView(e), tr = modsView(t)
  if (en && tr) for (const k of Object.keys(en)) if (Array.isArray(en[k])) en[k].forEach((m, i) => {
    const x = tr[k]?.[i]
    if (!x || x.Level !== m.Level || String(x.ModFamilyList) !== String(m.ModFamilyList) || x.Code !== m.Code) return
    both(x.str, m.str, 1e6)
    if (x.Name && m.Name) count(affixes, foldTurkish(plain(x.Name)), plain(m.Name))
  })
  // Item cards: the same card in both languages, if it has the same lines
  const cards = (s) => { const out = new Map(); for (const c of s.split('<div class="col">').slice(1)) { const key = /href="(?:\/(?:us|tr)\/)?([^"#?]+)"/.exec(c)?.[1]; if (key) (out.get(key) ?? out.set(key, []).get(key)).push([...c.matchAll(/<div class="(explicitMod|implicitMod|enchantMod|runeMod|fracturedMod|property)">([\s\S]*?)<\/div>/g)]) } return out }
  const a = cards(t)
  for (const [key, list] of cards(e)) list.forEach((c, i) => { const x = a.get(key)?.[i]; if (x?.length === c.length) c.forEach((m, j) => { if (x[j][1] !== m[1]) return; if (m[1] === 'property') property(plain(x[j][2]).trim(), plain(m[2]).trim()); else both(x[j][2], m[2], 1) }) })
}
// The table has one number at most in a line, written "#"
for (const [t, e] of table.stats) { const n = (s) => s.replace(/#/g, '987654'); line(n(t), n(e), 1e3); const a = t.split('\n'), b = e.split('\n'); if (a.length === b.length && a.length > 1) a.forEach((x, i) => line(n(x), n(b[i]), 1e2)) }

/** Of two English lines with the same Turkish one, the one the app knows comes first, then the more common. */
const known = new Set([...ds.mods.flatMap((m) => [...m.x.split('\n'), m.x.split('\n').join(' ')]).map(template), ...Object.keys(ds.uniqueLines)])
const isKnown = (p) => { const t = template(p.replace(/\{\d+\}/g, '1').replace(/\n/g, ' ')); return known.has(t) || ['explicit', 'implicit', 'rune', 'enchant'].some((k) => lineStats(t, k).length > 0) }
// A pair that was only seen on cards counts if its English side is a line of an item, and its Turkish side isn't a line of the English game
const sure = (n) => (n >= 1e2 ? 1 : 0), best = (m) => [...m].sort((a, b) => sure(b[1]) - sure(a[1]) || Number(isKnown(b[0])) - Number(isKnown(a[0])) || b[1] - a[1])[0][0]
const out = { from: table.source.replace(/;.*/, ''), texts: {}, lines: {}, names: {}, uniques: {}, affixes: {}, classes: {} }
for (const [k, m] of lines) { if ([...m.values()].some(sure)) continue; for (const e of [...m.keys()]) if (!isKnown(e) || /^Grants Skill/.test(e) || /\b(?:increased|reduced|faster|slower)\b/.test(k)) m.delete(e); if (!m.size) lines.delete(k) }
if (process.argv[2]) fs.writeFileSync(process.argv[2], [...lines].filter(([, m]) => ![...m.values()].some(sure)).map(([k, m]) => `${k} || ${[...m].map((x) => x.join(' ×')).join(' || ')}`).join('\n')) // only seen on cards: to read through
for (const [k, m] of [...lines].sort()) out.lines[k] = best(m)
for (const [t, e] of table.names.item.concat(table.names.gem)) if (t !== e) count(names, foldTurkish(t), e, ds.bases[e] ? 10 : 1)
for (const [k, m] of [...names].sort()) out.names[k] = best(m)
for (const [t, e] of table.names.unique) if (t !== e) out.uniques[foldTurkish(t)] = e
// Uniques the table doesn't have: the Turkish page links to them by their English name
const slug = (n) => n.replace(/ /g, '_').replace(/'/g, ''), bySlug = new Map(Object.keys(ds.uniqueArt).map((n) => [slug(n), n])), had = new Set(table.names.unique.map(([, e]) => e))
for (const f of fs.readdirSync(TR)) for (const m of (read(TR + f) ?? '').matchAll(/href="(?:\/tr\/)?([^"#?]+)"[^>]*><span class="uniqueName">([^<]+)<\/span>/g)) { const e = bySlug.get(plain(decodeURIComponent(m[1]))), t = plain(m[2]).trim(); if (e && !had.has(e) && t && t !== e) out.uniques[foldTurkish(t)] ??= e }
for (const [k, m] of [...affixes].sort()) if (![...m.keys()].every((x) => foldTurkish(x) === k)) out.affixes[k] = [...m.keys()].sort()
const link = (s) => new Map([...s.matchAll(/<a[^>]*class="[^"]*ItemClasses[^"]*"[^>]*href="(?:\/\w+\/)?([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], plain(m[2])])), enItems = link(read(`${EN2}Items.html`) ?? ''), trItems = link(read(`${TR}Items.html`) ?? '')
for (const [k, t] of trItems) { const e = enItems.get(k); if (e && e !== t) out.classes[foldTurkish(t)] = e }
for (const [t, e] of Object.values(table.texts).map(([e, t]) => [t, e])) if (t !== e && !/[{]/.test(t)) out.texts[foldTurkish(t.replace(/[\s:—]+$|^[\s—]+/g, ''))] = e.replace(/[\s:—]+$|^[\s—]+/g, '')
for (const [k, m] of [...heads].sort()) out.texts[k] ??= best(m)
// The table has this word as a pattern, because a tier can follow it: "Tanımlanmamış (Kademe 3)"
out.texts[foldTurkish(/[^\^(\\]+/.exec(table.patterns.UNIDENTIFIED[1])[0])] = 'Unidentified'
// On none of these pages (poe2db.tw/tr/Prosperos_Coin)
out.classes.sikke = 'Coin'; out.names["prospero'nun sikkesi"] = "Prospero's Coin"
// What has no Turkish here is a line the game left in English, if the Turkish pages show it that way. The others are neither: nobody may take their words for what stands on an item
const english = hash(fs.readdirSync(TR).map((f) => plain((read(TR + f) ?? '').replace(/\\"/g, '"').replace(/\\\//g, '/').replace(/\\u201[34]/g, '-'))).join('\n')).toLowerCase(), done = new Set(Object.values(out.lines).flatMap((e) => hash(e).toLowerCase().split('\n')))
out.unsure = [...new Set(ds.mods.flatMap((m) => hash(m.x).split('\n')))].filter((l) => !done.has(l.toLowerCase()) && !english.includes(l.toLowerCase())).sort()
// Some names were added for a patch before the pages of the table had them. What is known stays
if (fs.existsSync(OUT)) { const was = JSON.parse(fs.readFileSync(OUT, 'utf8')); for (const k of ['names', 'uniques', 'affixes', 'classes']) out[k] = Object.fromEntries(Object.entries({ ...was[k], ...out[k] }).sort(([a], [b]) => (a < b ? -1 : 1))) }
fs.writeFileSync(OUT, JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + '\n')
console.log(`${stat.pages} pages, ${stat.bad} pairs left out; ${Object.entries(out).map(([k, v]) => `${k} ${typeof v === 'string' ? v : Object.keys(v).length}`).join(', ')}; ${(fs.statSync(OUT).size / 1024) | 0} KB`)
