import { kindsOnSite } from '../data/trade-kinds.ts'
import { everyLine, lineStats } from '../data/trade-lines.ts'
import type { Gem } from './gems.ts'
import { asRange, withoutNote } from './note.ts'
import { bareSkill } from './skill.ts'
import type { BaseDef, Dataset, Item, ItemMod, ModDef, Rarity } from './types.ts'

/** The lines every Tablet has. */
const USES = /^\d+ uses? remaining$/, ADDS = /^(?:Adds .+ to a Map|Empowers the Map Boss of a Map)$/
const SEP = /^-{4,}$/
const RARITIES: Rarity[] = ['Normal', 'Magic', 'Rare', 'Unique']
const RUNE = /\s*\((?:added )?rune\)\s*$/i
/** What the game writes behind a word that was chosen from a list: "Legacy of Sulphur(...)", "Legacy of Sulphur(Amethyst-Topaz)". */
const CHOICE = /(?<=[a-z'’])\((?:\.{3}|…|[A-Z][^()\d]*-[A-Z][^()\d]*)\)/g
const LINE_TAG = /\s*\((fractured|desecrated|crafted|implicit|rune|added rune|enchant|unscalable value)\)\s*$/i

export type ParseResult =
  | { ok: true; item: Item }
  /** not-item: text that isn't an item. language: an item, but not in English. unsupported: an item, but not a base that can be crafted. */
  | { ok: false; why: 'not-item' | 'language' | 'unsupported'; detail?: string; /** unsupported: the names to look up a price with, and how many are in the stack. */ names?: string[]; stack?: number; /** Gem level. */ level?: number; /** "Area Level: 75" on what opens an area. */ area?: number; gem?: Gem; /** An unidentified Unique: its base. */ unknown?: string }

/** Turns numbers and ranges into one symbol, so "+72(70-84) to maximum Life" and "+(70-84) to maximum Life" become the same. */
export function template(text: string): string {
  return text
    .replace(/[—–]/g, '-')
    .replace(/-?\d+(?:\.\d+)?\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/g, '¤')
    .replace(/\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/g, '¤')
    .replace(/\d+(?:\.\d+)?/g, '¤')
    .replace(/[+-]¤/g, '¤')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** The rolled values in the line (without the ranges in brackets). Of a changed value, "39(50-50)", the one the mod gives. */
function rolled(text: string): number[] {
  return [...text.replace(/-?\d+(?:\.\d+)?\((-?\d+(?:\.\d+)?)-\1\)/g, '$1').replace(/\([^)]*\)/g, '').matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Math.abs(Number(m[0])))
}

const templateCache = new WeakMap<ModDef, string>()
function modTemplate(m: ModDef): string {
  let t = templateCache.get(m)
  if (t === undefined) templateCache.set(m, (t = template(m.x.split('\n').join(' '))))
  return t
}
/** A Waystone mod without its reward lines, the ones the site has no number for. The game stopped copying those: they are only in the bonuses at the top. Other mods: null. */
const ownCache = new WeakMap<ModDef, { x: string; t: string } | null>()
function ownPart(m: ModDef): { x: string; t: string } | null {
  let o = ownCache.get(m)
  if (o === undefined) { const x = m.h?.includes(0) && m.h.some(Boolean) ? m.x.split('\n').filter((_, i) => m.h![i] !== 0).join('\n') : null; ownCache.set(m, (o = x === null ? null : { x, t: template(x.replace(/\n/g, ' ')) })) }
  return o
}

/** The ranges written in a text, lower end first: "207(200-240)% increased" -> "200-240". */
const spans = (x: string): string => [...x.matchAll(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g)].map((r) => [Math.abs(Number(r[1])), Math.abs(Number(r[2]))].sort((a, b) => a - b).join('-')).join(' ')
/** How far the rolled value is from the ranges in the mod's text (0 = all inside). */
function distance(x: string, values: number[]): number {
  const ranges = [...x.matchAll(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)/g)].map((r) =>
    r[3] !== undefined ? [Number(r[3]), Number(r[3])] : [Math.abs(Number(r[1])), Math.abs(Number(r[2]))].sort((a, b) => a - b),
  )
  return ranges.reduce((sum, [lo, hi], i) => {
    const v = values[i]
    if (v === undefined) return sum + 1
    return sum + (v < lo! ? lo! - v : v > hi! ? v - hi! : 0)
  }, 0)
}

/** Every mod that can be on this base, whatever put it there. */
export function candidatesOf(ds: Dataset, base: BaseDef): ModDef[] {
  const pool = ds.pools[base.p]!
  return [...new Set([...pool.normal.map((x) => x[0]), ...Object.values(pool.unlock).flat(), ...pool.desecrated, ...pool.breach, ...pool.genesis, ...pool.bloodmark, ...pool.guaranteed.map((x) => x[1])])].map((i) => ds.mods[i]!)
}

/** The mod of the list that fits these lines best, and how far off the rolls are from its ranges. */
function nearest(list: ModDef[], mod: Pick<ItemMod, 'affix' | 'name' | 'lines'>): { m: ModDef; off: number } | null {
  const all = mod.lines.join(' '), text = template(all), values = rolled(all), written = spans(all)
  const right = list.filter((m) => !mod.affix || m.t === mod.affix), whole = right.filter((m) => modTemplate(m) === text)
  let hits = whole.length ? whole.map((m) => ({ m, x: m.x, off: distance(m.x, values) })) : right.flatMap((m) => { const o = ownPart(m); return o?.t === text ? [{ m, x: o.x, off: distance(o.x, values) }] : [] })
  const named = mod.name ? hits.filter((h) => h.m.n === mod.name) : []
  if (named.length) hits = named
  return hits.map((h) => ({ ...h, off: h.off + (written && spans(h.x) !== written ? 1e-6 : 0) })).sort((a, b) => a.off - b.off)[0] ?? null // 15 is in 10-15 and in 15-20: the copy says which
}
/** Links a line on the item to a mod in the data: by the text first, then by the name, last by the value range. The "Tier" number isn't trusted. */
export function resolve(ds: Dataset, candidates: ModDef[], mod: Pick<ItemMod, 'affix' | 'name' | 'lines'>): ModDef | null {
  const own = nearest(candidates, mod)
  // A Tier 16 Waystone keeps the mods it had before it was raised, so the mods of its own tier may not fit the roll or the range
  const any = !own || (own.off && ownPart(own.m)) ? nearest(ds.mods, mod) : null
  return (any && (!own || any.off < own.off) ? any : own)?.m ?? null
}

function findBase(ds: Dataset, raw: string, cls: string, exact: boolean): { name: string; def: BaseDef } | null {
  const name = raw.replace(/^(?:(?:Superior|Exceptional|Vestigial)\s+)+/, '')
  const direct = ds.bases[raw] ?? ds.bases[name]
  if (direct) return { name: ds.bases[raw] ? raw : name, def: direct }
  if (exact) return null
  // Name of a Magic item: "<prefix> <base> <suffix>" -> the longest base name in it
  let best: { name: string; def: BaseDef } | null = null
  for (const [b, def] of Object.entries(ds.bases)) {
    if (def.c !== cls || (best && b.length <= best.name.length)) continue
    if (` ${name} `.includes(` ${b} `)) best = { name: b, def }
  }
  return best
}

/** What gem crafting looks at. */
const gemOf = (lines: string[], level: string | undefined): Gem => ({ level: level ? Number(level) : null, quality: Number(lines.map((l) => /^Quality: \+?(\d+)%/.exec(l)?.[1]).find(Boolean) ?? 0), sockets: lines.find((l) => l.startsWith('Sockets: '))?.match(/\bG\b/g)?.length ?? 0, corrupted: lines.some((l) => l === 'Corrupted' || l === 'Twice Corrupted') })

export function parseItem(ds: Dataset, text: string): ParseResult {
  // A range across zero is written "(-40-+40)": without the plus it reads like every other range
  const lines = asRange(withoutNote(text)).replace(/\r/g, '').replace(/\(([+-]?[\d.]+)-\+?(-?[\d.]+)\)/g, (_, a: string, b: string) => `(${a.replace('+', '')}-${b})`).split('\n').map((l) => l.trim().replace(/\s+[—–-]\s+Unscalable Value$/i, '').replace(CHOICE, '')) // the game's note that nothing raises this value
  while (lines.length && !lines[0]) lines.shift()
  if (!lines.some((l) => SEP.test(l))) return { ok: false, why: 'not-item' }
  if (lines[0] === 'Rarity: Gem') lines.unshift('Item Class: Skill Gems') // some copies of a gem come without this line
  const cls = /^Item Class: (.+)$/.exec(lines[0] ?? '')?.[1]
  if (!cls) return /^[^:]{2,30}[:：] ?\S/.test(lines[0] ?? '') && /^[^:]{2,30}[:：] ?\S/.test(lines[1] ?? '') ? { ok: false, why: 'language' } : { ok: false, why: 'not-item' }
  const rarity = /^Rarity: (.+)$/.exec(lines[1] ?? '')?.[1] as Rarity

  const sections: string[][] = [[]]
  for (const l of lines) SEP.test(l) ? sections.push([]) : l && sections.at(-1)!.push(l)
  const head = sections[0]!.slice(2)
  const level = lines.map((l) => /^(?:Gem )?Level: (\d+)/.exec(l)?.[1]).find(Boolean), stack = Number(/^Stack Size: ([\d.,]+)/m.exec(lines.join('\n'))?.[1]?.replace(/[.,]/g, '')) || 1
  const area = lines.map((l) => /^Area Level: (\d+)/.exec(l)?.[1]).find(Boolean)
  const unidentified = lines.some((l) => /^Unidentified(?: \(|$)/.test(l))
  const other = (detail: string): ParseResult => ({ ok: false, why: 'unsupported', detail, stack, ...(level ? { level: Number(level) } : {}), ...(area ? { area: Number(area) } : {}), ...(rarity === 'Unique' && unidentified && head[0] ? { unknown: head[0] } : {}), ...((rarity as string) === 'Gem' ? { gem: gemOf(lines, level) } : {}), names: head.flatMap((n) => (level ? [`${n} (Level ${level})`, n] : [n])) })
  if (!RARITIES.includes(rarity)) return other(cls)
  const has = (s: string) => lines.includes(s)
  const titled = head.length >= 2
  const baseLine = (titled ? head[1] : head[0]) ?? ''
  const found = findBase(ds, baseLine, cls, titled || rarity === 'Normal')
  if (!found) return other(`${cls}: ${baseLine}`)

  const item: Item = {
    cls, rarity, name: head[0] ?? '', base: found.name, baseDef: found.def,
    ilvl: Number(lines.map((l) => /^Item Level: (\d+)/.exec(l)?.[1]).find(Boolean) ?? 0),
    corrupted: has('Corrupted') || has('Twice Corrupted'), twice: has('Twice Corrupted'), sanctified: has('Sanctified'), mirrored: has('Mirrored'),
    unidentified, hiddenTier: Number(lines.map((l) => /^Unidentified \(Tier (\d+)\)$/.exec(l)?.[1]).find(Boolean) ?? 0), foreseeing: has('Foreseeing'), detailed: lines.some((l) => /^\{.*Modifier.*\}$/.test(l)), mods: [],
    sockets: (lines.map((l) => /^Sockets: (.+)$/.exec(l)?.[1]).find(Boolean)?.match(/\S/g) ?? []).length,
    runes: lines.filter((l) => RUNE.test(l)).map((l) => l.replace(RUNE, '')),
    quality: quality(lines), props: [], extras: [],
  }
  const ilvlAt = sections.findIndex((s) => s.some((l) => l.startsWith('Item Level:')))
  item.props = sections.slice(1, Math.max(1, ilvlAt)).flat().filter((l) => /^[A-Z][^{}]*: \S/.test(l) && !/^(Sockets|Quality)\b/.test(l)).map((l) => l.replace(/ \((augmented|unmet)\)/g, ''))
  item.extras = extras(sections.slice(ilvlAt + 1))

  const candidates = candidatesOf(ds, found.def)
  item.mods = item.detailed ? parseDetailed(sections.slice(1)) : parseBasic(ds, candidates, sections.slice(1), item.rarity === 'Unique')
  for (const m of item.mods) if (m.affix && !m.pending && !m.def) m.def = resolve(ds, candidates, m)
  return { ok: true, item }
}

function quality(lines: string[]): Item['quality'] {
  for (const l of lines) {
    const m = /^Quality(?: \(([^)]+)\))?: \+?(\d+)%/.exec(l)
    if (m) return { value: Number(m[2]), type: m[1] ?? null }
  }
  return null
}

/** Effects that are not mods: "Grants Skill: …", (enchant) lines and whatever is under a { … Enhancement } header. */
function extras(sections: string[][]): string[] {
  const out: string[] = []
  for (const sec of sections) {
    let under = false
    for (const l of sec) {
      if (/^\{.*\}$/.test(l)) under = /Enhancement/i.test(l)
      else if (under || /^Grants Skill: /.test(l) || /\(enchant\)\s*$/i.test(l)) out.push(bareSkill(l.replace(/\s*\(enchant\)\s*$/i, '')))
    }
  }
  return out
}

export function blank(): ItemMod {
  return { kind: 'other', affix: null, name: null, tier: null, lines: [], fractured: false, desecrated: false, crafted: false, pending: false, def: null }
}

/** Copy with headers like `{ Fractured Prefix Modifier "Hale" (Tier: 8) — Life }`. */
function parseDetailed(sections: string[][]): ItemMod[] {
  const out: ItemMod[] = []
  for (const sec of sections) {
    let cur: ItemMod | null = null
    for (const line of sec) {
      const h = /^\{\s*(.*?)\s*\}$/.exec(line)
      if (h && /Enhancement/i.test(h[1]!)) { cur = null; continue } // enchant; extras() reads it
      if (h) {
        const label = h[1]!.split('"')[0]!
        cur = blank()
        cur.kind = /\bPrefix\b/i.test(label) ? 'prefix' : /\bSuffix\b/i.test(label) ? 'suffix' : /Implicit/i.test(label) ? 'implicit' : /Unique/i.test(label) ? 'unique' : 'other'
        cur.affix = cur.kind === 'prefix' ? 'p' : cur.kind === 'suffix' ? 's' : null
        cur.name = /"([^"]+)"/.exec(h[1]!)?.[1] ?? null
        cur.tier = Number(/\((?:Tier|Rank): (\d+)\)/.exec(h[1]!)?.[1]) || null
        cur.fractured = /\bFractured\b/i.test(label)
        cur.desecrated = /\bDesecrated\b/i.test(label)
        cur.crafted = /\bCrafted\b/i.test(label)
        cur.pending = /Unrevealed|(?:Forge|Blood)mark\b/i.test(h[1]!)
        // A fractured mod without a tier is a Forgemark too: Fracturing Orb doesn't remove the tier
        cur.league = !cur.pending && (/\bCoW\b|Conquerors of Wraeclast|Bloodforged/i.test(h[1]!) || (cur.fractured && !!cur.affix && cur.tier === null))
        out.push(cur)
        continue
      }
      if (!cur && /\(implicit\)$/i.test(line)) { cur = { ...blank(), kind: 'implicit' }; out.push(cur) } // an implicit without its header
      if (!cur || /^\(.*\)$/.test(line) || RUNE.test(line)) continue // reminder text or a rune
      addLine(cur, line)
    }
  }
  return out
}

function addLine(mod: ItemMod, raw: string): void {
  let line = raw
  for (let t = LINE_TAG.exec(line); t; t = LINE_TAG.exec(line)) {
    const tag = t[1]!.toLowerCase()
    if (tag === 'fractured') mod.fractured = true
    if (tag === 'desecrated') mod.desecrated = true
    if (tag === 'crafted') mod.crafted = true
    line = line.slice(0, t.index)
  }
  if (/Unrevealed|Forgemark|Bloodmark|^Desecrated (?:Prefix|Suffix)$/i.test(line)) mod.pending = true
  mod.lines.push(line)
}

const known = new WeakMap<Dataset, Map<string, number[]>>()
/** The lines of all prefixes and suffixes that the site has as plain mods, too. Some Uniques roll mods like that: Heart of the Well, for example. */
function modLines(ds: Dataset): Map<string, number[]> {
  const have = known.get(ds)
  if (have) return have
  const out = new Map<string, number[]>(), add = (line: string, h: number) => { if (!h || !kindsOnSite(h).includes('explicit')) return; const key = template(line), list = out.get(key); if (!list) out.set(key, [h]); else if (!list.includes(h)) list.push(h) }
  for (const m of ds.mods) { const lines = m.x.split('\n'); if (m.h?.length === lines.length) lines.forEach((l, i) => add(l, m.h![i]!)); else if (m.h?.length === 1) add(lines.join(' '), m.h[0]!) }
  known.set(ds, out)
  return out
}
/** Every line a Unique can have that the site can be asked for. */
export const uniquePatterns = (ds: Dataset): string[] => [...new Set([...Object.keys(ds.uniqueLines), ...everyLine('explicit'), ...modLines(ds).keys()])]
/** The site's filters for a line that isn't a known prefix or suffix: what the game data says about Uniques, what the site has itself, and the same line as a prefix or suffix. Several can share their words; what fits the item is up to market.ts. */
export const ownStats = (ds: Dataset, pattern: string): number[] => [...new Set([...ds.uniqueLines[pattern] ?? [], ...lineStats(pattern, 'explicit'), ...modLines(ds).get(pattern) ?? []])]

/**
 * Lines without headers as mods: of all the ways to split them, the one whose rolls fit the ranges best. "110% increased Armour" and "+180 to
 * maximum Life" are two mods, because the one that gives both never rolls that high. If two ways fit as well, it's the one with fewer mods.
 */
function split(candidates: ModDef[], lines: string[]): ItemMod[] {
  const own = lines.map((l) => { const m = blank(); addLine(m, l); return m }), best: { off: number; mods: ItemMod[] }[] = []
  best[lines.length] = { off: 0, mods: [] }
  for (let i = lines.length - 1; i >= 0; i--) {
    const { pending, fractured, desecrated, crafted, lines: [text] } = own[i]!, side = !pending ? null : /Prefix/i.test(text!) ? 'p' : /Suffix/i.test(text!) ? 's' : null, after = best[i + 1]!
    best[i] = pending ? { off: after.off, mods: [{ ...own[i]!, affix: side, kind: side === 'p' ? 'prefix' : side === 's' ? 'suffix' : 'other', desecrated: !!side && /Desecrated/i.test(text!) }, ...after.mods] } : { off: after.off + 1e6, mods: after.mods } // a line nobody knows is left out
    for (let n = 1; !pending && n <= 3 && i + n <= lines.length; n++) {
      const part = own.slice(i, i + n)
      if (part.some((m) => m.pending || m.fractured !== fractured || m.desecrated !== desecrated || m.crafted !== crafted)) break
      const mod: ItemMod = { ...own[i]!, lines: part.flatMap((m) => m.lines) }, fit = nearest(candidates, mod), rest = best[i + n]!
      if (!fit?.m.t || rest.off + fit.off + 1e-3 >= best[i]!.off) continue
      best[i] = { off: rest.off + fit.off + 1e-3, mods: [{ ...mod, def: fit.m, affix: fit.m.t, kind: fit.m.t === 'p' ? 'prefix' : 'suffix', name: fit.m.n }, ...rest.mods] }
    }
  }
  return best[0]!.mods
}

/** Copy without headers: matched by the text alone. A Unique's lines are its own, never a prefix or suffix. */
function parseBasic(ds: Dataset, candidates: ModDef[], sections: string[][], unique: boolean): ItemMod[] {
  const out: ItemMod[] = []
  const from = sections.findIndex((s) => s.some((l) => l.startsWith('Item Level:')))
  const implicit: ItemMod = { ...blank(), kind: 'implicit' }
  for (const sec of sections.slice(from + 1)) {
    const lines: string[] = []
    for (const l of sec) {
      if (/\(implicit\)$/i.test(l) || USES.test(l) || ADDS.test(l)) addLine(implicit, l) // what a Tablet does stands without its "(implicit)" in this kind of copy
      else if (/\((?:rune|added rune|enchant)\)$/i.test(l)) continue
      else if (!unique) lines.push(l)
      else if (ownStats(ds, template(l)).length) { const mod: ItemMod = { ...blank(), kind: 'unique' }; addLine(mod, l); out.push(mod) }
    }
    out.push(...split(candidates, lines))
  }
  return implicit.lines.length ? [implicit, ...out] : out
}
