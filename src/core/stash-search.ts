import type { Affix, Dataset, ModDef } from './types.ts'

/**
 * Text for the search box of the stash and the shops: tick the mods you want and the ones you don't, and the game lights up what fits.
 *
 * What the box can do: a text in quotes has to be somewhere on the item, "a|b" is one of the two, "!a|b" none of them, and several texts in
 * quotes all have to fit. It takes 250 characters since 0.5.0, and it looks at the detailed description, the one Ctrl+Alt+C copies: a rolled
 * number stands there with its range, "207(200-240)%". So a mod is found by its words, never by its number. Each gets the shortest piece of its
 * line that is on nothing else an item of that kind can have.
 */
export const LIMIT = 250
/** One mod the way it stands on an item. The tiers of it are one wish. */
export interface Wish { id: string; side: Affix | null; /** In English, "#" for numbers. */ lines: string[]; /** What finds it. null: the game writes it in words that aren't known. */ find: string | null; /** Other mods the same piece finds, because their line contains this one. */ also: string[] }
/** The game's own words, when it doesn't run in English. */
export interface Tongue { /** Lines of a mod, "#" for numbers -> the ways the game writes them. */ line(en: string): string[]; /** Labels and flags. */ text(en: string): string | null }

const NUM = /[+-]?(?:\{\d+\}|\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)|\d+(?:\.\d+)?)/g
export const hash = (s: string): string => s.replace(NUM, '#')
/** What a Waystone mod pays. The game adds these up at the top of the Waystone and doesn't write them next to the mod. */
const PAID = /^(?:#% more (?:Waystones found in Area|Pack size|Rarity of Items found in this Area|Magic and Rare Monsters)|Monsters have #% more Effectiveness|Rare Monsters have #% more chance of Monster Modifiers)$/
/** What else stands on items: the words around the mods, and what a piece must not hit by accident. */
const AROUND = ['Prefix Modifier', 'Suffix Modifier', 'Implicit Modifier', 'Unique Modifier', 'Desecrated Prefix Modifier', 'Desecrated Suffix Modifier', 'Fractured Prefix Modifier', 'Crafted Suffix Modifier', 'Corruption Enhancement', 'Item Class', 'Rarity: Normal Magic Rare Unique', 'Item Level', 'Requires: Level Str Dex Int',
  'Corrupted', 'Mirrored', 'Unidentified', 'Sanctified', 'augmented', 'implicit', 'Quality', 'Sockets', 'Grants Skill: Level', 'Armour', 'Evasion Rating', 'Energy Shield', 'Block chance', 'Physical Damage', 'Elemental Damage', 'Critical Hit Chance', 'Attacks per Second', 'Reload Time', 'Weapon Range', 'Spirit', 'Charm Slots', 'Limited to', 'Radius',
  'Waystone Tier', 'Revives Available', 'Item Rarity', 'Pack Size', 'Monster Rarity', 'Monster Effectiveness', 'Waystone Drop Chance', 'Can be used in a Map Device', 'Can be used in a personal Map Device to add modifiers to a Map', 'uses remaining', 'Place into an allocated Jewel Socket on the Passive Skill Tree Right click to remove from the Socket',
  'This item can be placed on the Relic Altar at the start of a Trial of the Sekhemas']
/** The number doesn't change what a line is about: "an additional Shrine" and "2 additional Shrines" are one wish. */
const about = (line: string): string => line.replace(/\ban\b/g, '#').replace(/(?<=# (?:additional|extra|buried|Additional) .*)s\b/g, '')
const fold = (s: string): string => s.replace(/İ/g, 'i').toLowerCase()

/** The mods that can be on an item of these pools, one wish for all tiers. */
function wanted(ds: Dataset, pools: Iterable<number>): { id: string; side: Affix | null; lines: string[]; ways: string[][]; names: string[] }[] {
  const out = new Map<string, { id: string; side: Affix | null; lines: string[]; ways: string[][]; names: string[] }>()
  for (const p of pools) {
    const pool = ds.pools[p]!
    for (const i of [...pool.normal.map(([m]) => m), ...pool.desecrated, ...pool.bloodmark]) {
      const m: ModDef = ds.mods[i]!, all = hash(m.x).split('\n'), lines = all.filter((l) => !PAID.test(l)), id = `${m.t}|${lines.map(about).join('|')}`, was = out.get(id)
      if (!lines.length) continue
      if (!was) out.set(id, { id, side: m.t, lines, ways: [lines], names: [m.n] })
      else { was.names.push(m.n); if (!was.ways.some((w) => w.join() === lines.join())) was.ways.push(lines) }
    }
  }
  return [...out.values()]
}

/** Pieces of a text that are made of letters only, longer ones later. A short piece could be part of an item's made-up name. */
const SHORTEST = 6, LONGEST = 34
function pieces(line: string, turkish: boolean): string[] {
  const out = new Map<string, number>()
  for (const run of fold(line).match(/\p{L}+(?: \p{L}+)*/gu) ?? []) for (let from = 0; from < run.length; from++) for (let to = from + SHORTEST; to <= Math.min(run.length, from + LONGEST); to++) {
    const s = run.slice(from, to)
    if (s.startsWith(' ') || s.endsWith(' ')) continue
    const whole = (from === 0 || run[from - 1] === ' ' ? 0 : 1) + (to === run.length || run[to] === ' ' ? 0 : 1)
    // Which of ı, i, İ and I the game takes for the same letter isn't known, and neither is what it does with ğ and Ğ: such pieces come last
    out.set(s, s.length + whole + (s.includes(' ') ? 0 : 1) + (turkish && /[^a-hj-z ]/.test(s) ? 40 : 0))
  }
  return [...out].sort((a, b) => a[1] - b[1]).map(([s]) => s)
}

/** All mods an item of these pools can have, and what finds each of them. extra: other texts that can be on such an item, in English. */
export function wishes(ds: Dataset, pools: Iterable<number>, extra: string[], tongue: Tongue | null): Wish[] {
  const list = wanted(ds, pools), own = (l: string): string[] => (tongue ? tongue.line(l) : [l]), word = (s: string): string[] => { const t = tongue?.text(s); return t ? [s, t] : [s] }
  /** Per wish: the ways the game writes its lines. */
  const texts = list.map((w) => w.ways.map((lines) => lines.flatMap(own).map(fold)))
  const around = [...AROUND.flatMap(word), ...extra].map(fold), names = list.map((w) => w.names.map(fold))
  return list.map((w, at) => {
    const mine = texts[at]!, unknown = mine.some((l) => !l.length), same = new Set(mine.flat())
    if (unknown) return { id: w.id, side: w.side, lines: w.lines, find: null, also: [] }
    let best: { s: string; also: number[] } | null = null
    // It has to be in every way the game writes this mod
    const line = tongue ? w.ways[0]!.map(own) : null, alike = (s: string): boolean => (line ? w.ways.every((ls) => ls.some((l) => { const t = own(l).map(fold); return t.length > 0 && t.every((x) => x.includes(s)) })) : mine.every((ls) => ls.some((l) => l.includes(s))))
    // Some mods are called what their line says ("Hulking Form"). If nothing else is left, that will do: the name only stands on an item that has the mod
    for (const called of [false, true]) if (!best) for (const s of new Set(mine[0]!.flatMap((l) => pieces(l, !!tongue)))) {
      if (!alike(s) || around.some((t) => t.includes(s)) || names.some((n, i) => (!called || i !== at) && n.some((t) => t.includes(s)))) continue
      const also = texts.flatMap((o, i) => (i !== at && o.some((ls) => ls.some((l) => l.includes(s) && !same.has(l))) ? [i] : []))
      if (!best || also.length < best.also.length) best = { s, also }
      if (!also.length) break
    }
    return { id: w.id, side: w.side, lines: w.lines, find: best?.s ?? null, also: best ? best.also.map((i) => list[i]!.lines.join('\n')) : [] }
  })
}

/** Kinds of items that have mods to look for, the ones people sort through most first. Time-Lost jewels are a kind of their own: next to theirs, no line of a plain jewel would stand alone. */
export interface Kind { id: string; pools: number[]; /** Names of the bases. */ names: string[] }
export function kindsOf(ds: Dataset): Kind[] {
  const out = new Map<string, { pools: Set<number>; names: string[] }>()
  for (const [n, b] of Object.entries(ds.bases)) { const id = kindOf(n, b.c), k = out.get(id) ?? out.set(id, { pools: new Set(), names: [] }).get(id)!; k.pools.add(b.p); k.names.push(n) }
  const first = ['Waystones', 'Tablet', 'Relics'], at = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length)
  return [...out].map(([id, k]) => ({ id, pools: [...k.pools], names: k.names })).sort((a, b) => at(a.id) - at(b.id))
}
export const kindOf = (base: string, cls: string): string => (base.startsWith('Time-Lost') ? 'Time-Lost Jewels' : cls)

/** The Turkish game's own words, turned around: English line -> what stands on the item. */
export function tongueOf(t: { lines: Record<string, string>; texts: Record<string, string>; unsure?: string[] }): Tongue {
  const lines = new Map<string, Set<string>>(), texts = new Map(Object.entries(t.texts).map(([own, en]) => [en.toLowerCase(), own])), put = (en: string, own: string) => { const k = hash(en).toLowerCase(); (lines.get(k) ?? lines.set(k, new Set()).get(k)!).add(own.replace(/¤/g, '#')) }
  for (const [own, en] of Object.entries(t.lines)) { const a = own.split('\n'), b = en.split('\n'); if (a.length === b.length) b.forEach((l, i) => put(l, a[i]!)) }
  const unsure = new Set(t.unsure)
  // The game left about every third line in English
  return { line: (en) => [...(lines.get(en.toLowerCase()) ?? (unsure.has(en) ? [] : [en]))], text: (en) => texts.get(en.toLowerCase()) ?? null }
}

/** A number from `min` on, for the search box: 85 -> (8[5-9]|9[0-9]|[1-9][0-9][0-9]). Only what guides to the box describe: brackets, "|" and round brackets. No number ends it, so whatever comes before must be its start. */
export function atLeast(min: number): string {
  const d = String(Math.max(0, Math.floor(min))).split('').map(Number), any = '[0-9]', some = (a: number) => (a === 9 ? '9' : a === 0 ? any : `[${a}-9]`)
  if (d.length === 1 && d[0] === 0) return any
  const out: string[] = []
  for (let i = d.length - 1; i >= 0; i--) { const last = i === d.length - 1, a = last ? d[i]! : d[i]! + 1; if (a <= 9) out.push(d.slice(0, i).join('') + some(a) + any.repeat(d.length - 1 - i)) }
  for (let n = d.length + 1; n <= 3; n++) out.push(`[1-9]${any.repeat(n - 1)}`)
  return out.length > 1 ? `(${out.join('|')})` : out[0]!
}
/** Whole numbers from..to, up to 19; what follows has to end the number. */
const between = (from: number, to: number): string => {
  const set = (a: number, b: number) => (a === b ? String(a) : `[${a}-${b}]`), out: string[] = []
  if (to >= 10) out.push(`1${set(Math.max(from, 10) - 10, to - 10)}`)
  if (from <= 9) out.push(set(from, Math.min(to, 9)))
  return out.length > 1 ? `(${out.join('|')})` : out[0]!
}

/** The numbers at the top of a Waystone. sign: the game writes a plus in front, and the Turkish one a percent sign too. */
export const WAYSTONE = [['Waystone Drop Chance', true], ['Pack Size', true], ['Item Rarity', true], ['Monster Rarity', true], ['Monster Effectiveness', true], ['Revives Available', false]] as const
export const TIERS = 16
export interface Search {
  want: string[]
  not: string[]
  /** All of `want`, or one of them. */
  all: boolean
  /** Label at the top of the item -> the least it has to say. */
  least: Record<string, number>
  /** Tiers of a Waystone. */
  tier: [from: number, to: number] | null
  /** null: doesn't matter. */
  corrupted: boolean | null
}
export const EMPTY: Search = { want: [], not: [], all: false, least: {}, tier: null, corrupted: null }

/** The text for the search box. `want` and `not` are ids of wishes; one that can't be found any more is left out. */
export function textOf(s: Search, list: Wish[], tongue: Tongue | null): string {
  const find = (ids: string[]) => [...new Set(ids.flatMap((id) => list.find((w) => w.id === id)?.find ?? []))], word = (en: string) => fold(tongue?.text(en) ?? en), out: string[] = []
  const not = find(s.not), want = find(s.want).filter((x) => !not.includes(x))
  if (s.corrupted === false) not.push(word('Corrupted'))
  if (not.length) out.push(`!${not.join('|')}`)
  if (want.length) out.push(...(s.all ? want : [want.join('|')]))
  if (s.tier && (s.tier[0] > 1 || s.tier[1] < TIERS)) out.push(`${tongue ? 'kademe' : 'tier'} ${between(...s.tier)}[)]`) // "Waystone (Tier 15)": the bracket ends the number, and only the name has one right after it
  for (const [label, sign] of WAYSTONE) { const n = s.least[label]; if (n && n > 0) out.push(`${tail(word(label))}: ${sign ? (tongue ? '..' : '.') : ''}${atLeast(n)}`) }
  if (s.corrupted) out.push(word('Corrupted'))
  return out.map((x) => `"${x}"`).join(' ')
}
/** The end of a label is enough: a colon follows it. For "Monster Rarity" and "Item Rarity" the last letter of the word before it, too, in both languages. */
const tail = (label: string): string => (/rarity$/i.test(label) ? label.slice(-8) : /nadirliği$/.test(label) ? label.slice(-11) : label.slice(-6)).trimStart()
