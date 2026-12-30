import { ARMOURS, WEAPONS, affixes, poolOf, slots } from './engine.ts'
import { candidatesOf, ownStats, uniquePatterns, template } from './parse.ts'
import type { Gem } from './gems.ts'
import { gemOn, isSkill, skillOf } from './skill.ts'
import { LESS } from '../data/trade-hash.ts'
import { askedKinds } from '../data/trade-kinds.ts'
import { isCounted, siteIds } from '../data/trade-choices.ts'
import { askedNumbers, everyLine, lineStats, onlyWords, skillStats } from '../data/trade-lines.ts'
import type { Listing, ListingMod } from './listings.ts'
import { usualOf } from './origin.ts'
import { typed } from './scrub.ts'
import { TOTALS, siteId, totalFor, type Total } from './totals.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef, Rarity } from './types.ts'

/**
 * Prepares the market search: the filters from the item, and from the filters the search body. The search itself is done by
 * src/main/trade.ts, and src/main/site.ts turns the same body into the address for "Open on site".
 */
export const goodLeague = (l: unknown): l is string => typeof l === 'string' && /^[\p{L}\p{N} '().:-]{1,60}$/u.test(l.trim())

/** item_class -> category on the site. */
const CATEGORY: Record<string, string> = {
  Amulet: 'accessory.amulet', Ring: 'accessory.ring', Belt: 'accessory.belt', 'Body Armour': 'armour.chest', Boots: 'armour.boots', Gloves: 'armour.gloves', Helmet: 'armour.helmet',
  Quiver: 'armour.quiver', TowerShield: 'armour.shield', Targe: 'armour.shield', CrestShield: 'armour.shield', Buckler: 'armour.buckler', Focus: 'armour.focus',
  Bow: 'weapon.bow', Claw: 'weapon.claw', Dagger: 'weapon.dagger', 'One Hand Axe': 'weapon.oneaxe', 'One Hand Mace': 'weapon.onemace', 'One Hand Sword': 'weapon.onesword', Sceptre: 'weapon.sceptre',
  Staff: 'weapon.staff', TrapTool: 'weapon.trap', 'Two Hand Axe': 'weapon.twoaxe', 'Two Hand Mace': 'weapon.twomace', 'Two Hand Sword': 'weapon.twosword', Wand: 'weapon.wand', Warstaff: 'weapon.warstaff',
  Crossbow: 'weapon.crossbow', Spear: 'weapon.spear', Flail: 'weapon.flail', Talisman: 'weapon.talisman', Jewel: 'jewel', Map: 'map.waystone', TowerAugmentation: 'map.tablet', Relic: 'sanctum.relic', UtilityFlask: 'flask.charm',
}
/** The classes with a category, worn things first. */
export const CLASSES: readonly string[] = Object.keys(CATEGORY)
/** A class without a category is searched by base name only. These are known to have none. */
export const BY_NAME: ReadonlySet<string> = new Set(['LifeFlask', 'ManaFlask', 'Coin'])
export const hasCategory = (item: Pick<Item, 'baseDef'>) => !!CATEGORY[item.baseDef!.k]

export type RowKind = 'mod' | 'sum' | 'stat' | 'base'
export interface Row {
  id: string
  kind: RowKind
  label: string
  side: Affix | null
  /** Stat filters; if there are several, any one of them is enough. */
  ids: string[]
  /** When the kind of the mod doesn't matter, any one of these is enough. */
  any: string[]
  /** Filters that are not stats: [group, field]. */
  path?: [string, string]
  /** The item doesn't have this itself; the value is only where a search for it would start. */
  absent?: true
  /** A line added to the search by hand: the lowest and the highest it rolls. */ reach?: [low: number, high: number]
  /** The value on the item; null means it only has to be there. */
  value: number | null
  /** `value` is what the item would have with 20% quality; this is what it has now. */
  now?: number
  /** The site keeps the value with the opposite sign ("35% reduced" = -35). */
  flip: boolean
  /** The line has a minus: "-10% to Fire Resistance". Its value is kept without it. */
  minus?: true
  mark?: 'fractured' | 'desecrated' | 'crafted' | 'enchant' | 'rune' | 'implicit' | 'skill'
  /** On a Unique: the range the value rolls in. */
  span?: [low: number, high: number]
  /** On a Unique: every copy has this line as it is. Only known if the game wrote the ranges into the text. */
  fixed?: true
  /** On a Unique: every other copy has this line with another value, always the same one. A Vaal Orb changed it on this one, for example. */
  changed?: true
  mod?: ItemMod
  /** Lines the site counts (a Legacy on Mageblood): all the mods with this line. The value is how many there are. */
  copies?: ItemMod[]
  /** On a total row: the mods that add up to it. */
  parts?: ItemMod[]
}

const RANGE = /\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/
const shown = (line: string) => line.replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1')
/** Every number of a line without its sign, with the range the advanced copy writes next to the ones that can roll; "-12(-15--10)" rolls from 10 to 15. */
const numbersOf = (line: string) => [...line.matchAll(/-?(\d+(?:\.\d+)?)(?:\((-?[\d.]+)-(-?[\d.]+)\))?/g)].map((m) => { const n = Number(m[1]), s = m[0][0] === '-' ? -1 : 1, a = s * Number(m[2]), b = s * Number(m[3]), rolls = m[2] !== undefined; return { n, minus: s < 0, rolls, low: rolls ? Math.min(a, b) : n, high: rolls ? Math.max(a, b) : n } })
/** Which numbers of the line the site asks for: both of "5 to 12", otherwise the ones that can roll, or the only one there is. */
function askedOf(line: string, def: string | null): readonly number[] {
  const all = numbersOf(line), known = askedNumbers(template(line)), pair = /\d+(?:\.\d+)? to -?\d/.exec(shown(line))
  if (known && known.every((i) => i < all.length)) return known
  if (pair) { const i = numbersOf(shown(line).slice(0, pair.index)).length; return [i, i + 1] }
  const rolls = all.flatMap((x, i) => (x.rolls ? [i] : []))
  if (rolls.length) return rolls
  const slots = def === null ? [] : [...def.matchAll(/\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)|\d+(?:\.\d+)?/g)].map((m) => RANGE.test(m[0])), picked = slots.length === all.length ? slots.flatMap((on, i) => (on ? [i] : [])) : []
  return picked.length ? picked : all.length === 1 ? [0] : []
}
const round = (n: number) => Math.round(n * 100) / 100
const average = (line: string, at: readonly number[], of: 'n' | 'low' | 'high') => { const all = numbersOf(line); return round(at.reduce((s, i) => s + all[i]![of], 0) / at.length) }
/** The number to search for in a line; null if it has none, or several and nothing says which one counts. */
function valueOf(line: string, def: string | null): number | null {
  const at = askedOf(line, def)
  return at.length ? average(line, at, 'n') : null
}
/** Whether that number is negative. Two lines have their minus in the words of the site: "-# seconds to base Energy Shield Recharge delay". */
const hasMinus = (line: string): boolean => { const at = askedOf(line, null)[0]; return at !== undefined && numbersOf(line)[at]!.minus && !/^-\S+ seconds? to /.test(line) }
/** The range that number can roll in. */
function spanOf(line: string): [number, number] | undefined {
  const at = askedOf(line, null)
  if (!at.length) return undefined
  const low = average(line, at, 'low'), high = average(line, at, 'high')
  return low < high ? [low, high] : undefined
}
const tidy = (l: string) => l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '')

/** Things you want little of, so "reduced", "less" and a minus are good there: "-40 Physical Damage taken", "25% reduced Charges per use". */
const LOW = /\btaken\b|\bcosts?\b|\bon you\b|against you|Requirements?\b|Charges (?:per use|used)|Penalty|Slowing Potency|\bEnem|\bMonsters\b|\bBosses\b|\bTraps\b|applies -|timer|seconds? to Cooldown|Prices|Detonation Time|Life Loss/i
/** What a row asks for. The site keeps some values with the opposite sign, and so it does with a minus that's good to have; any other negative value keeps its sign, -28 to Fire Resistance is simply less than +10. */
function reading(line: string, def: string | null, opposite: boolean): Pick<Row, 'value' | 'flip' | 'minus' | 'span'> {
  const n = valueOf(line, def), minus = hasMinus(line), span = spanOf(line)
  if (minus && n !== null && !LOW.test(line)) return { value: -n || 0, flip: opposite, ...(span ? { span: [-span[1] || 0, -span[0] || 0] } : {}) }
  return { value: n, flip: opposite !== minus, ...(minus ? { minus } : {}), ...(span ? { span } : {}) }
}
/** Without the range: only a Unique's own lines are measured by it. */
const plainReading = (line: string, def: string | null, opposite: boolean) => { const { span: _, ...r } = reading(line, def, opposite); return r }

const weapon = (k: string) => WEAPONS.has(k), armour = (k: string) => ARMOURS.has(k), is = (...of: string[]) => (k: string) => of.includes(k), not = (f: (k: string) => boolean) => (k: string) => !f(k), shield = is('TowerShield', 'Targe', 'CrestShield', 'Buckler')
/**
 * Lines with the same words but a filter of their own per item class: on a weapon "increased Attack Speed" counts for that weapon only.
 * Asking for the wrong one finds nothing. Source: Exiled Exchange 2 (MIT).
 */
const FITS: Record<number, (k: string) => boolean> = {
  210067635: weapon, 681332047: not(weapon), 2933846633: weapon, 3146310524: not(weapon), 691932474: weapon, 803737631: not(weapon), 2375316951: weapon, 587431675: not(weapon),
  4052037485: armour, 3489782002: not(armour), 3484657501: armour, 809229260: not(armour), 53045048: armour, 2144192055: not(armour), 1062208444: armour, 2866361420: not(armour), 124859000: armour, 2106365538: not(armour), 2481353198: armour, 4147897060: not(armour),
  2582079000: is('Belt'), 1416292992: not(is('Belt')), 3984865854: is('Sceptre'), 1416406066: not(is('Sceptre')), 1256719186: is('LifeFlask', 'ManaFlask'), 2541588185: is('UtilityFlask'), 1030153674: shield, 1604736568: not(is('TowerShield')),
  3217704906: is('Focus'), 2886964002: is('Staff'), 586295982: is('Wand'), 2819922232: is('Staff'), 1727490735: is('Wand'),
}
/** Lines that differ in a number the pattern leaves out, or that belong to one Unique each. */
const SAYS: Record<number, RegExp> = { 889691035: /per 10 Dex/, 720908147: /per 20 Dex/, 4283407333: /all Skills/, 448592698: /all \d+ \w* ?Skills/ }
const OWNER: Record<number, string> = { 1464727508: 'Sandstorm Visage', 2080373320: 'Vestige of Darkness' }
/** Leaves only the filters that fit this item; if none is known to fit, all of them stay and any one is enough. */
function fitting(hashes: number[], item: Item, line: string): number[] {
  if (hashes.length < 2) return hashes
  const k = item.baseDef!.k, left = hashes.filter((h) => { const n = Math.abs(h); return (FITS[n]?.(k) ?? true) && (SAYS[n]?.test(line) ?? true) && (OWNER[n] ?? item.name) === item.name })
  return left.length ? left : hashes
}

/** The lines of a mod, joined where the site has one filter for two or three of them ("... when you kill an" / "enemy affected by ..."). */
function joined(ds: Dataset, lines: string[], statsOf = (pattern: string) => ownStats(ds, pattern)): { line: string; stats: number[] }[] {
  const out: { line: string; stats: number[] }[] = []
  for (let i = 0; i < lines.length; ) {
    const n = [3, 2].find((k) => i + k <= lines.length && statsOf(template(lines.slice(i, i + k).join(' '))).length) ?? 1, line = lines.slice(i, i + n).join(' ')
    out.push({ line, stats: statsOf(template(line)) })
    i += n
  }
  return out
}

/** The lines of the runes, a sentence the game splits in two as one line. */
export const runeLines = (ds: Dataset, item: Item): { line: string; stats: number[] }[] => joined(ds, item.runes, (p) => lineStats(p, 'rune'))

/** The filters of the first kind in the list. */
const sameKind = (any: string[]): string[] => any.filter((id) => id.startsWith(`${any[0]!.split('.')[0]}.`))

function modRows(defText: ModDef, lines: string[], own: string, mod: ItemMod | undefined, key: string): Row[] {
  let h = defText.h, dx = defText.x.split('\n')
  if (!h) return []
  if (h.length !== lines.length && h.includes(0)) { const all = h; dx = dx.filter((_, i) => all[i]); h = h.filter(Boolean) } // a Waystone copied without its reward lines
  const one = h.length !== lines.length
  return (one ? [lines.join(' ')] : lines).flatMap((l, i): Row[] => {
    const hash = h[i]
    if (!hash) return [] // 0: a line the site has no filter for
    const any = askedKinds(hash, own).flatMap((k) => siteIds(k, hash, template(l)))
    if (!any.length) return []
    return [{ id: `${key}:${i}`, kind: 'mod', label: tidy(l), side: defText.t, ids: sameKind(any), any, ...plainReading(l, one ? null : dx[i] ?? null, hash < 0), ...(own === 'explicit' || own === 'sanctum' ? {} : { mark: own as NonNullable<Row['mark']> }), ...(mod ? { mod } : {}) }]
  })
}

/** The number of a line to compare with the same line on another item. */
export const numberIn = (line: string): number | null => { const n = valueOf(line, null) ?? numbersOf(line)[0]?.n; return n === undefined ? null : hasMinus(line) ? -n : n }
const RESIST = /^[+-]?\d+% to (?:all Elemental|Fire|Cold|Lightning|Fire and Cold|Fire and Lightning|Cold and Lightning|(?:Fire|Cold|Lightning) and Chaos) Resistances?$/
const num = (s: string | undefined) => (s === undefined ? 0 : Number(s))
/**
 * The site compares DPS and defences as they would be with 20% quality, whatever the item has now. The game's words are "1% more per quality",
 * so nothing else on the item matters. closed: it can't get quality any more.
 */
const lift = (quality: number, closed: boolean): number => (closed || quality >= 20 ? 1 : 1.2 / (1 + quality / 100))
/** Properties that quality raises. */
export const RAISED: ReadonlySet<string> = new Set(['dps', 'pdps', 'ar', 'ev', 'es'])
const propIn = (props: string[], name: string): number => num(/: \+?([\d.]+)/.exec(props.find((p) => p.startsWith(`${name}: `)) ?? '')?.[1])
/** DPS and defences with 20% quality. */
export function raised(props: string[], quality: number, closed: boolean): Record<string, number> {
  const more = lift(quality, closed), w = weaponStats({ props }, more)
  return Object.fromEntries(Object.entries({ dps: w?.dps ?? 0, pdps: w?.pdps ?? 0, ar: propIn(props, 'Armour') * more, ev: propIn(props, 'Evasion Rating') * more, es: propIn(props, 'Energy Shield') * more }).flatMap(([id, v]) => (v ? [[id, Math.round(v)]] : [])))
}
/** Damage per second from the "Physical Damage: 35-58" lines. more: what quality would add to the physical part. */
export function weaponStats(item: Pick<Item, 'props'>, more = 1): { aps: number; pdps: number; edps: number; dps: number; crit: number } | null {
  const line = (name: string) => item.props.filter((p) => p.startsWith(`${name}: `)).join(', ')
  const avg = (t: string) => [...t.matchAll(/(\d+)-(\d+)/g)].reduce((s, m) => s + (num(m[1]) + num(m[2])) / 2, 0)
  const aps = num(/([\d.]+)/.exec(line('Attacks per Second'))?.[1])
  if (!aps) return null
  const pdps = avg(line('Physical Damage')) * aps * more, edps = ['Elemental', 'Fire', 'Cold', 'Lightning'].reduce((s, e) => s + avg(line(`${e} Damage`)), 0) * aps, chaos = avg(line('Chaos Damage')) * aps
  return { aps, pdps: Math.round(pdps), edps: Math.round(edps), dps: Math.round(pdps + edps + chaos), crit: num(/([\d.]+)/.exec(line('Critical Hit Chance'))?.[1]) }
}

/** What the card adds under a weapon's own lines. One kind of damage is enough if that's all there is. */
export function dpsLines(props: string[]): string[] {
  const w = weaponStats({ props })
  return w && w.dps ? [`DPS: ${w.dps}`, ...(w.pdps && w.pdps < w.dps ? [`Physical DPS: ${w.pdps}`] : []), ...(w.edps && w.edps < w.dps ? [`Elemental DPS: ${w.edps}`] : [])] : []
}

/** Properties of a Waystone and their filters on the site, in the game's order. Two filters kept the id of an older property. */
const WAYSTONE: Record<string, string> = { map_bonus: 'Waystone Drop Chance', map_iir: 'Item Rarity', map_packsize: 'Pack Size', map_rare_monsters: 'Monster Rarity', map_magic_monsters: 'Monster Effectiveness' }
/** A filter that asks for the number as it is. The bonuses of a Waystone are rolled, so they may be lower like a mod. */
export const asIs = (r: Row): boolean => r.kind === 'base' && !(r.id in WAYSTONE)
export const WAYSTONE_FILTERS: readonly string[] = ['map_tier', 'map_revives', ...Object.keys(WAYSTONE)]

/** All search rows an item gives. */
/** A total of the item, and how many lines add to it. */
function totalRow(item: Item, t: Total): { row: Row; own: string[] } {
  const own = item.mods.filter((m) => m.kind !== 'other').flatMap((mod) => mod.lines.map((line) => ({ mod, line, n: t.of(line) }))).filter((x) => x.n), ids = [siteId(t)]
  return { own: own.map((x) => shown(x.line)), row: { id: t.id, kind: 'sum', label: t.label, side: null, ids, any: ids, value: own.reduce((s, x) => s + x.n, 0), flip: false, parts: [...new Set(own.map((x) => x.mod))].filter((m) => t.id !== 'res' || !m.lines.some((l) => / and Chaos Res/.test(l))) } } // the elements say nothing about Chaos, so such a mod keeps its own row
}
/** On armour these are the item's own defences, and those have a row. */
const apart = (item: Item, t: Total): boolean => !t.worn || !ARMOURS.has(item.baseDef!.k)

/** The sections of the Market window in the game, in its words: [row, words, about how high it goes, name on the site if the row has another]. The choices without a number are in `MORE`. */
export const SECTIONS: readonly { name: string; group: string; asks: readonly (readonly [id: string, label: string, top: number, site?: string])[] }[] = [
  { name: 'Type Filters', group: 'type_filters', asks: [['ilvl', 'Item Level', 82], ['quality', 'Item Quality', 20]] },
  { name: 'Equipment Filters', group: 'equipment_filters', asks: [['damage', 'Damage', 500], ['aps', 'Attacks per Second', 2], ['crit', 'Critical Chance', 15], ['dps', 'Damage per Second', 600], ['pdps', 'Physical DPS', 500], ['edps', 'Elemental DPS', 500], ['reload_time', 'Reload Time', 1], ['ar', 'Armour', 1000], ['ev', 'Evasion', 1000], ['es', 'Energy Shield', 500], ['ward', 'Runic Ward', 300], ['block', 'Block', 30], ['spirit', 'Spirit', 200], ['rune_sockets', 'Augmentable Sockets', 3], ['all_sockets', 'Total Augment Sockets', 3, 'total_augment_sockets']] },
  { name: 'Requirements', group: 'req_filters', asks: [['lvl', 'Level', 80], ['str', 'Strength', 200], ['dex', 'Dexterity', 200], ['int', 'Intelligence', 200]] },
  { name: 'Endgame Filters', group: 'map_filters', asks: [['map_tier', 'Waystone Tier', 16], ['map_packsize', 'Waystone Packsize', 50], ['map_magic_monsters', 'Monster Effectiveness', 50], ['map_iir', 'Waystone IIR', 100], ['map_rare_monsters', 'Monster Rarity', 100], ['map_revives', 'Waystone Revives', 6], ['map_bonus', 'Waystone Drop Chance', 200]] },
  { name: 'Miscellaneous', group: 'misc_filters', asks: [['area_level', 'Area Level', 80], ['unidentified_tier', 'Unidentified Tier', 5]] },
  { name: 'Trade Filters', group: 'trade_filters', asks: [['price', 'Buyout Price', 100], ['fee', 'Gold Fee', 5000]] },
]
/** The choices of that window that are neither a number nor one of the marks: `Form.more` holds what was picked, '' is what the site does without it. */
export const MORE = {
  rarity: 'type_filters/rarity', hint: 'map_filters/ultimatum_hint', identified: 'misc_filters/identified', desecrated: 'misc_filters/desecrated', crafted: 'misc_filters/crafted', currency: 'trade_filters/price', listed: 'trade_filters/indexed', collapse: 'trade_filters/collapse',
} as const
export type More = { [K in keyof typeof MORE]?: string }

export function marketRows(ds: Dataset, item: Item): Row[] {
  const rows: Row[] = []
  const single = (id: string, kind: string, h: number[], l: string, more: Partial<Row>) => { const ids = h.flatMap((x) => siteIds(kind, x, template(l))); if (ids.length || more.ids?.length) rows.push({ id, kind: 'mod', label: tidy(l), side: null, ids, any: ids, ...plainReading(l, null, h.every((x) => x < 0)), ...(onlyWords(template(l)) ? { value: null } : {}), ...more }) }
  affixes(item).forEach((m, i) => {
    if (m.pending) return
    const own = m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : item.baseDef!.k === 'Relic' ? 'sanctum' : 'explicit', known = m.def ? modRows(m.def, m.lines, own, m, `m${i}`) : []
    if (known.length || own === 'sanctum' || own === 'crafted') { rows.push(...known); return }
    // A mod the game data doesn't have yet, or has no number for: its words are enough if the site has them
    joined(ds, m.lines).forEach(({ line, stats }, n) => { if (stats.length) { const any = [...new Set(fitting(stats, item, line).flatMap((h) => askedKinds(h, own).flatMap((k) => siteIds(k, h, template(line)))))]; if (any.length) single(`m${i}:${n}`, own, stats, line, { mod: m, side: m.affix, ids: sameKind(any), any, ...(own === 'explicit' ? {} : { mark: own }) }) } })
  })
  if (item.rarity === 'Unique') item.mods.filter((m) => m.kind === 'unique').forEach((m, i) => joined(ds, m.lines).forEach(({ line: l, stats: h }, n) => {
    if (!h.length) return
    const same = rows.find((r) => r.copies && r.label === tidy(l))
    if (same) { same.copies!.push(m); same.value = same.copies!.length; return }
    if (h.some((x) => siteIds('explicit', x, template(l)).some(isCounted))) { single(`u${i}:${n}`, 'explicit', h, l, { mod: m, copies: [m], value: 1, fixed: true }); return }
    single(`u${i}:${n}`, 'explicit', fitting(h, item, l), l, { mod: m, ...(spanOf(l) ? { span: reading(l, null, false).span! } : usualOf([l]).length ? { changed: true } : item.detailed ? { fixed: true } : {}) })
  }))
  // What isn't a mod of its own: runes, implicits and granted skills. Never switched on by themselves, but they can be picked.
  runeLines(ds, item).forEach(({ line: l, stats: h }, i) => { if (h.length) single(`r${i}`, 'rune', fitting(h, item, l), l, { mark: 'rune' }) })
  item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines).forEach((l, i) => { const h = lineStats(template(l), 'implicit'); if (h.length) single(`i${i}`, 'implicit', fitting(h, item, l), l, { mark: 'implicit' }) })
  item.extras.forEach((l, i) => { const s = isSkill(l) ? skillOf(l) : null, ids = s ? skillStats(s[1]) : []; if (s && ids.length) rows.push({ id: `k${i}`, kind: 'mod', label: l, side: null, ids, any: ids, value: s[0], flip: false, mark: 'skill' }) })
  const enchants = poolOf(ds, item).corrupted.map((i) => ds.mods[i]!)
  item.extras.forEach((l, i) => {
    const def = enchants.find((m) => template(m.x.replace(/\n/g, ' ')) === template(l))
    if (def) rows.push(...modRows(def, [l], 'enchant', undefined, `e${i}`))
    else { const h = lineStats(template(l), 'enchant'); if (h.length) single(`e${i}`, 'enchant', fitting(h, item, l), l, { mark: 'enchant' }) }
  })

  for (const t of TOTALS) {
    const { row, own } = totalRow(item, t)
    // A single mod says the same as its total, and has a row already
    if (row.value && (t.alone || own.length > 1) && (t.needs ?? []).every((re) => own.some((l) => re.test(l))) && apart(item, t)) rows.push(row)
  }

  const up = raised(item.props, item.quality?.value ?? 0, item.corrupted || item.mirrored || item.sanctified)
  const stat = (id: string, label: string, value: number, group = 'equipment_filters') => { if (value) rows.push({ id, kind: group === 'equipment_filters' && id !== 'rune_sockets' ? 'stat' : 'base', label, side: null, ids: [], any: [], path: [group, id], value: round(value), flip: false, ...(up[id] && up[id] !== round(value) ? { value: up[id], now: round(value) } : {}) }) }
  const w = weaponStats(item), prop = (name: string) => propIn(item.props, name)
  if (w) { stat('dps', 'Total DPS', w.dps); stat('pdps', 'Physical DPS', w.pdps); stat('edps', 'Elemental DPS', w.edps); stat('aps', 'Attacks per Second', w.aps); stat('crit', 'Critical Hit Chance (%)', w.crit) }
  stat('ar', 'Armour', prop('Armour')); stat('ev', 'Evasion Rating', prop('Evasion Rating')); stat('es', 'Energy Shield', prop('Energy Shield')); stat('ward', 'Runic Ward', prop('Runic Ward')); stat('block', 'Block Chance (%)', prop('Block chance') || prop('Block Chance')); stat('spirit', 'Spirit', prop('Spirit'))
  const uses = item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines).concat(item.extras).map((l) => /^(\d+) uses? remaining/.exec(l)?.[1]).find(Boolean)
  if (uses) rows.push({ id: 'uses', kind: 'base', label: 'Uses remaining', side: null, ids: ['pseudo.pseudo_number_of_uses_remaining'], any: ['pseudo.pseudo_number_of_uses_remaining'], value: Number(uses), flip: false })
  if (item.baseDef!.k === 'Map' && !item.typed) { stat('map_tier', 'Waystone Tier', prop('Waystone Tier') || num(/\(Tier (\d+)\)/.exec(item.base)?.[1]), 'map_filters'); stat('map_revives', 'Revives Available', prop('Revives Available'), 'map_filters') }
  for (const [id, name] of Object.entries(WAYSTONE)) stat(id, `${name} (%)`, prop(name), 'map_filters')
  stat('unidentified_tier', 'Unidentified Tier', item.unidentified ? item.hiddenTier ?? 0 : 0, 'misc_filters')
  if (item.typed) { // it has no values yet, but everything the game's Market window has can be asked for
    for (const s of SECTIONS) for (const [id, label, top, site] of s.asks) rows.push({ id, kind: s.group === 'equipment_filters' && !/sockets$/.test(id) ? 'stat' : 'base', label, side: null, ids: [], any: [], path: [s.group, site ?? id], value: null, flip: false, absent: true, reach: [0, top] })
    const count = (id: string, label: string, site: string, side: Affix | null) => rows.push({ id, kind: 'base', label, side, ids: [`pseudo.pseudo_number_of_${site}`], any: [`pseudo.pseudo_number_of_${site}`], value: null, flip: false, absent: true, reach: [0, side ? 3 : 20] })
    if (item.rarity !== 'Unique') { count('empty_p', 'Empty Prefix Modifiers', 'empty_prefix_mods', 'p'); count('empty_s', 'Empty Suffix Modifiers', 'empty_suffix_mods', 's') }
    if (item.baseDef!.k === 'TowerAugmentation') count('uses', 'Uses remaining', 'uses_remaining', null)
    return rows
  }
  stat('ilvl', 'Item Level', item.ilvl, 'type_filters'); stat('quality', 'Quality (%)', item.quality?.value ?? 0, 'type_filters'); stat('rune_sockets', 'Sockets', WEAPONS.has(item.baseDef!.k) || ARMOURS.has(item.baseDef!.k) ? Math.max(1, item.sockets) : 0)
  if (!item.sockets) for (const r of rows) if (r.id === 'rune_sockets') r.absent = true
  if (item.rarity !== 'Unique' && !item.unidentified) {
    const s = slots(item)
    for (const [a, name] of [['p', 'prefix'], ['s', 'suffix']] as const) if (s[a].max) rows.push({ id: `empty_${a}`, kind: 'base', label: `Empty ${name === 'prefix' ? 'Prefix' : 'Suffix'} Modifiers`, side: a, ids: [`pseudo.pseudo_number_of_empty_${name}_mods`], any: [`pseudo.pseudo_number_of_empty_${name}_mods`], value: Math.max(1, s[a].open), flip: false })
  }
  return rows
}

/** Names of the item's own properties for the filters that aren't stats. */
const PROPS: Record<string, RegExp> = { dps: /^DPS: /, pdps: /^Physical DPS: /, edps: /^Elemental DPS: /, aps: /^Attacks per Second: /, crit: /^Critical Hit Chance: /, ar: /^Armour: /, ev: /^Evasion Rating: /, es: /^Energy Shield: /, ward: /^Runic Ward: /, block: /^Block chance: /i, spirit: /^Spirit: /, quality: /^Quality\b/, map_tier: /^Waystone Tier: /, map_revives: /^Revives Available: /, ...Object.fromEntries(Object.entries(WAYSTONE).map(([id, name]) => [id, new RegExp(`^${name}: `)])) }
/** Can this value be read from a listing? The others can only be asked of the site. */
export const inListing = (r: Row): boolean => r.id === 'ilvl' || r.id === 'rune_sockets' || r.id in PROPS
/** What a listing has for a search row; null if it can't be told. */
export function valueIn(l: Pick<Listing, 'ilvl' | 'sockets' | 'props' | 'mods' | 'raised'>, r: Row): number | null {
  if (r.id === 'ilvl') return l.ilvl
  if (r.copies) return l.mods.filter((m) => wants(new Set(r.any), m)).length || null
  if (r.id === 'rune_sockets') return l.sockets
  const total = totalFor(r)
  if (total) return l.mods.filter((m) => m.kind !== 'rune' && m.kind !== 'enchant').reduce((s, m) => s + total.of(m.text), 0) || null
  if (r.path && RAISED.has(r.id) && l.raised?.[r.id]) return l.raised[r.id]!
  if (r.path) { const p = l.props.find((x) => PROPS[r.id]?.test(x)); return p ? num(/([\d.]+)(?!.*\d)/.exec(p.replace(/ \(.*\)/, ''))?.[1]) : null }
  const less = (t: string) => /\b(?:reduced|less)\b/.test(t), all = l.mods.filter((m) => wants(new Set(r.any), m)).flatMap((m) => { const n = numberIn(m.text); return n === null ? [] : [less(m.text) === less(r.label) ? n : -n] })
  return all.length ? round(all.reduce((a, b) => a + b, 0) * (r.minus ? -1 : 1)) : null
}
/** A value of this row the way it is meant: 10 of "10% reduced Attribute Requirements" is -10. */
export const signed = (r: Row, v: number): number => (r.minus || /\breduced\b/.test(r.label) ? -v : v)
/** Is this line of a listing one of these stat filters? The kind counts too: a rune's line isn't the mod with the same words. */
export const wants = (ids: Set<string>, m: ListingMod): boolean => (m.kind === 'skill' ? skillStats(skillOf(m.text)?.[1] ?? '').some((id) => ids.has(id)) : !!m.stat && ids.has(m.stat))
/** A row's name short enough for the head of a column: "+1 to Level of all Spell Skills" -> "Level of all Spell Skills". */
export const headOf = (r: Row): string => (r.mark === 'skill' ? skillOf(r.label)?.[1] ?? r.label : r.label.replace(/ \(%\)$/, '').replace(/[+-]?(?:\d+(?:\.\d+)?|#)%?/g, '').replace(/^Adds\s+to\s+/, 'Added ').replace(/^.*\b(?:increased|reduced)\s+/, '').replace(/^\s*(?:to|total)\s+/, '').replace(/\bmaximum\b/, 'max').replace(/\s+/g, ' ').trim())

/** The targeted mods; the value asked for is the lowest of the chosen tier. */
export const targetRows = (targets: ModDef[]): Row[] => targets.flatMap((t, i) => {
  const low = t.x.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a: string, b: string) => String(Math.min(Math.abs(Number(a)), Math.abs(Number(b)))))
  const own = t.id.startsWith('Abyss') ? 'desecrated' : 'explicit'
  return modRows(t, low.split('\n'), own, undefined, `t${i}`).map((r, n) => ({ ...r, value: plainReading(low.split('\n')[n] ?? low, t.x.split('\n')[n] ?? null, false).value }))
})

const SPAN = /\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/g
/** "(10-15)% increased Damage per 10 Strength" -> "#% increased Damage per 10 Strength": only what rolls becomes a "#". A tier can also be a plain number: "+1 to Level of all Skills". */
const open = (line: string): string => tidy(/^Adds /.test(line) ? line.replace(SPAN, '#').replace(/\d+(?:\.\d+)?/g, '#') : SPAN.test(line) ? line.replace(SPAN, '#') : line.replace(/\d+(?:\.\d+)?/, '#'))
/**
 * Every line a prefix or suffix can have, once each: on this base, or on every base of its class. The lines of a hybrid mod stand alone,
 * the way the site searches them. The item's own lines are among them.
 */
export function addable(ds: Dataset, item: Item, wholeClass: boolean): Row[] {
  const radius = (n: string) => n.startsWith('Time-Lost'), bases = wholeClass ? Object.entries(ds.bases).filter(([n, b]) => b.c === item.baseDef!.c && radius(n) === radius(item.base)).map(([, b]) => b) : [item.baseDef!]
  const pools = new Map(bases.map((b) => [b.p, b])), out = new Map<string, Row>()
  for (const def of new Set([...pools.values()].flatMap((b) => candidatesOf(ds, b)))) for (const row of def.t ? targetRows([def]) : []) {
    const lines = def.x.split('\n'), line = def.h!.length === lines.length ? lines[Number(row.id.split(':')[1])]! : lines.join(' '), label = open(line)
    const spans = [...line.matchAll(SPAN)].map(([t]) => [...t.matchAll(/\d+(?:\.\d+)?/g)].map((n) => Number(n[0])).sort((a, b) => a - b) as [number, number])
    const key = `${label} ${row.ids.map((id) => id.split('.')[1]).join()}`, was = out.get(key), own: Row['reach'] = spans.length === 1 && !/^Adds /.test(line) ? spans[0]! : spans.length || row.value === null || /^Adds /.test(line) ? undefined : [row.value, row.value], reach: Row['reach'] = own && was?.reach ? [Math.min(own[0], was.reach[0]), Math.max(own[1], was.reach[1])] : own ?? was?.reach
    const both = (a: string[], b: string[] = []) => [...new Set([...b, ...a])] // a line that comes as a desecrated mod too counts either way
    out.set(key, { ...row, id: `t+${key}`, label, value: row.value === null ? null : 0, absent: true, ids: both(row.ids, was?.ids), any: both(row.any, was?.any), side: was?.side ?? row.side, ...(reach ? { reach } : {}) })
  }
  return [...out.values()]
}

/** The words the game writes with a capital letter, from the lines of all mods and the names of skills. */
const capitals = new WeakMap<Dataset, Map<string, string>>()
function written(ds: Dataset, pattern: string): string {
  let words = capitals.get(ds)
  if (!words) {
    const seen = new Map<string, number>(), all = new Map<string, string>()
    for (const m of ds.mods) for (const [w] of m.x.matchAll(/(?<=[a-z,%)] )[A-Za-z]+/g)) seen.set(w.toLowerCase(), (seen.get(w.toLowerCase()) ?? 0) + (/^[A-Z]/.test(w) ? 1 : -1))
    for (const [w, n] of seen) if (n > 0) all.set(w, w[0]!.toUpperCase() + w.slice(1))
    capitals.set(ds, words = all)
  }
  const named = (n: string) => n.replace(/(^|[ (-])(?!of |the |and |to |in |on )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
  const line = pattern.replace(/^(¤ to level of all )(.+)( skills)$/, (_, a: string, n: string, b: string) => a + named(n) + b).replace(/^(allocates |legacy of )(.+)$/, (_, a: string, n: string) => a + named(n)).replace(/[a-z]+/g, (w) => words.get(w) ?? w)
  return line.replace(/¤/g, '#').replace(/^# to (?!#)/, '+# to ').replace(/^[a-z]/, (c) => c.toUpperCase())
}
/** The filters of the site for these lines in one kind, in its words, once per filter. */
function siteLines(ds: Dataset, item: Item, kind: 'explicit' | 'implicit' | 'enchant' | 'rune', lines: string[]): Row[] {
  const out = new Map<string, Row & { good: number }>()
  for (const p of lines) {
    const h = fitting(kind === 'explicit' ? ownStats(ds, p) : lineStats(p, kind), item, p), ids = [...new Set(h.flatMap((x) => siteIds(kind, x, p)))]
    if (!ids.length) continue
    // One filter can have several ways to say it: "increased" before "reduced", and the one with a number before the one without
    const key = ids.join(), good = (h.every((x) => x > 0) ? 2 : 0) + (p.includes('¤') ? 1 : 0), was = out.get(key)
    if (was && was.good >= good) continue
    const counted = ids.some(isCounted), r = plainReading(p.replace(/¤/g, '1'), null, h.every((x) => x < 0))
    out.set(key, { id: `t+u${key}`, kind: 'mod', label: written(ds, p), side: null, ids, any: ids, flip: r.flip, value: counted || !p.includes('¤') || onlyWords(p) ? null : 0, absent: true, ...(kind === 'explicit' ? {} : { mark: kind }), good })
  }
  return [...out.values()].map(({ good: _, ...r }) => r)
}
/** Every line a Unique can have, for one whose own lines aren't known because nobody copied it. */
export const addableUnique = (ds: Dataset, item: Item): Row[] => siteLines(ds, item, 'explicit', uniquePatterns(ds))
/** What an item can have besides its mods: implicits, enchantments, the lines of runes, and the skills it grants. */
export const addableBesides = (ds: Dataset, item: Item): Row[] => [
  ...(['implicit', 'enchant', 'rune'] as const).flatMap((k) => siteLines(ds, item, k, everyLine(k))),
  ...Object.keys(ds.skillArt).flatMap((n): Row[] => { const ids = skillStats(n); return ids.length ? [{ id: `t+k${n}`, kind: 'mod', label: `Grants Skill: ${n}`, side: null, ids, any: ids, value: 0, flip: false, absent: true, mark: 'skill' }] : [] }),
]

/** The other totals somebody may look for: the ones the item can roll lines for, and that have no row yet. rows: its own rows, lines: what `addable` found. */
export function addableTotals(item: Item, rows: Row[], lines: Row[]): Row[] {
  const texts = lines.map((r) => r.label.replace(/#/g, '1'))
  return TOTALS.filter((t) => apart(item, t) && !rows.some((r) => r.id === t.id) && (t.needs ?? [/./]).every((re) => texts.some((l) => re.test(l) && t.of(l)))).map((t) => { const { parts: _, ...row } = totalRow(item, t).row; return { ...row, id: `t+${t.id}`, ...(row.value ? {} : { absent: true }) } })
}

/** Only listings you can buy at once: the others are often old, or the seller doesn't answer. */
const SALE = 'securable'
/** quick: with the values on the item, this is how a search starts; wide: with the tolerance taken off; base: without the mods on it; goal: the targeted mods. */
export type Preset = 'quick' | 'wide' | 'base' | 'goal'
/** How a search starts. margin: how much lower the values may be, in percent; 0: an exact search. A white item to craft on has no values: it's worth what its base and its item level are. */
export const firstWay = (item: Item, margin: number): Preset => (item.rarity === 'Normal' && !!CATEGORY[item.baseDef!.k] && !/^(?:Map|TowerAugmentation|Relic|UtilityFlask)$/.test(item.baseDef!.k) ? 'base' : margin ? 'wide' : 'quick')
export interface Edit { on: boolean; min: string; max: string }
/** What an item can be besides Corrupted, with the site's name for it. */
const MARKS = { mirrored: 'mirrored', fractured: 'fractured_item', sanctified: 'sanctified', twice: 'twice_corrupted', cultivated: 'mutated', unrevealed: 'veiled', foreseeing: 'foreseeing' } as const
export type Mark = keyof typeof MARKS
export const marks = Object.keys(MARKS) as Mark[]
/** What only a Corrupted item can be. */
export const DEEPER: readonly Mark[] = ['twice', 'cultivated']
/** The app doesn't tell these from a listing, so either answer is asked of the site. */
export const UNSEEN: readonly Mark[] = [...DEEPER, 'foreseeing']
/** true: only such items, false: none of them, null or missing: it doesn't matter. */
export type Marks = { [K in Mark]?: boolean | null }
export interface Form extends Marks {
  league: string
  /** type: only this base; class: every base of this item class. */
  scope: 'type' | 'class'
  rarity: 'any' | Lowercase<Rarity>
  /** null: it doesn't matter. Only Market search asks that way. */
  corrupted: boolean | null
  /** Choices only Market search has. */
  more?: More
}
const isFractured = (item: Item): boolean => item.mods.some((m) => m.fractured)
/** A mod that is still to be revealed; a Forgemark or a Bloodmark isn't one. */
export const hasHidden = (item: Item): boolean => item.mods.some((m) => m.pending && !m.lines.some((l) => /(?:Forge|Blood)mark/i.test(l)))
/** Where a search starts: a copy of an item nobody can change sells for less, so Mirrored ones stay out. same: the search wants the same as the item is. */
export const marksOf = (item: Item, same: boolean): Required<Marks> => ({
  mirrored: item.mirrored ? same || null : item.rarity === 'Normal' || item.rarity === 'Unique' ? null : false, fractured: (same && isFractured(item)) || null, sanctified: (same && item.sanctified) || null,
  twice: (same && item.twice) || null, unrevealed: (same && hasHidden(item)) || null, foreseeing: (same && item.foreseeing) || null, cultivated: null, // an item doesn't say it was cultivated, as far as is known
})
/**
 * What a search asks for besides its rows. The rarity is that of the item: a mod has another price on a Magic item than on a Rare one. An exact search wants everything else the
 * item is as well, and for a white or a Magic one, which is bought to craft on, the same base. only: the search is about a single mod of the item, so the base doesn't matter.
 */
export function formOf(item: Item, preset: Preset, only = false): Omit<Form, 'league'> {
  if (item.typed) return { scope: item.typed.what === 'class' ? 'class' : 'type', rarity: 'any', corrupted: false, ...marksOf(item, false) }
  const exact = preset === 'quick' && !only, own = preset === 'quick' || preset === 'wide', rarity = item.rarity.toLowerCase() as Lowercase<Rarity>
  return {
    scope: preset === 'base' || (exact && item.rarity !== 'Rare') || !hasCategory(item) || item.unidentified ? 'type' : 'class',
    rarity: preset === 'base' ? 'normal' : item.unidentified || (own && item.rarity !== 'Unique') ? rarity : 'any', corrupted: own && item.corrupted, ...marksOf(item, exact),
  }
}
/** The player wants a Fractured item and theirs isn't: then the locked mod may be any of the chosen ones. */
export const anyFractured = (rows: Row[], f: Form): boolean => f.fractured === true && !rows.some((r) => r.mod?.fractured)
/** Whole numbers are rounded up: +3 levels stays 3 with a tolerance of 10%. */
export const lowered = (v: number, tolerance: number): string => { const x = v - Math.abs(v) * tolerance / 100; return String(Number.isInteger(v) ? Math.ceil(x - 1e-9) || 0 : round(x)) }

/** On a Unique the tolerance is a part of the range, not of the value: 97 from 80-100 with 10% asks for 95. A perfect roll stays perfect. */
export function loosened(r: Pick<Row, 'value' | 'span' | 'fixed' | 'mark'>, tolerance: number): string {
  const v = r.value!
  if (r.fixed || r.mark === 'rune' || r.mark === 'skill' || r.mark === 'implicit') return String(v) // not rolled by chance
  if (!r.span) return lowered(v, tolerance)
  const [low, high] = r.span, x = v - (high - low) * tolerance / 100
  return v >= high || v <= low ? String(v) : String(Math.max(low, [v, low, high].every(Number.isInteger) ? Math.floor(x + 1e-9) : round(x)))
}

/** Lines that are worse the higher they roll: "Favours at Ritual Altars in Area costs 15% increased Tribute". */
const COST = /^(?:\d\S*% chance to be inflicted with Bleeding|\d\S*% increased (?:Attribute Requirements|Charges per use|(?:Charm|Flask) Charges used|.+ on You$)|.*\bcosts? \d\S*% increased Tribute|\d\S*% more Damage taken)/i
export const lowerIsBetter = (r: Pick<Row, 'label' | 'minus'>): boolean => !r.minus && (/% (?:reduced|less)\b/.test(r.label) ? !LOW.test(r.label) : COST.test(r.label))
/** The fields a row starts with: from its value up, or for a cost up to its value. */
export function fieldsOf(r: Row, tolerance: number): Pick<Edit, 'min' | 'max'> {
  if (r.value === null) return { min: '', max: '' }
  // What quality would add is worked out here, and the site rounds it a little differently
  if (!lowerIsBetter(r)) return { min: loosened(r, r.now === undefined ? tolerance : Math.max(tolerance, 0.5)), max: '' }
  const most = r.value + (r.span ? r.span[1] - r.span[0] : Math.abs(r.value)) * tolerance / 100, top = r.span ? Math.min(r.span[1], most) : most
  return { min: '', max: String(r.fixed ? r.value : Number.isInteger(r.value) ? Math.floor(top + 1e-9) : round(top)) }
}

/** Lines that end up in the damage and the defences of the item itself. */
export const HITS = /^(?:[\d.]+% increased Physical Damage|Adds [\d.]+ to [\d.]+ (?:Physical|Fire|Cold|Lightning|Chaos) Damage)$/
const SPEED = /^[\d.]+% increased Attack Speed$/
export const DEFENCE = /^(?:\+[\d.]+ to (?:maximum )?|[\d.]+% increased )(?:(?:, | and )?(?:Armour|Evasion Rating|Evasion|Energy Shield))+$/
const DEFENCES: [id: string, name: string][] = [['ar', 'Armour'], ['ev', 'Evasion'], ['es', 'Energy Shield']]
/**
 * Buyers look at totals, not at the mods that make them up: at the DPS of a weapon, the defences of an armour piece and the resistances
 * together. Returns the totals a mod goes into; none: it is searched for itself. all: the chosen mods.
 */
export function totalsOf(rows: Row[], r: Row, all: Row[]): Row[] {
  const at = (id: string) => rows.find((x) => x.id === id), dps = at('dps')
  if (RESIST.test(r.label) && !r.mark) return [at('res')].filter((x) => !!x)
  if (dps && all.some((x) => HITS.test(x.label)) && (HITS.test(r.label) || SPEED.test(r.label))) return [[at('pdps'), at('edps')].find((x) => x && x.value! >= dps.value! * 0.7) ?? dps]
  if (/^[\d.]+% increased Runic Ward$/.test(r.label)) return [at('ward')].filter((x) => !!x)
  return DEFENCE.test(r.label) ? DEFENCES.flatMap(([id, name]) => (r.label.includes(name) ? at(id) ?? [] : [])) : []
}
/** How many filters a search starts with. Adding one later costs no search, taking one away does. That's also why the item level, the sockets and the quality aren't among them: with all of that at once most good Rares would find nothing. */
const START = 4

/** A Notable put on with Liquid Emotions. Whoever buys the item can put on another, so it only narrows a search when the player picks it. */
const isAnoint = (r: Row): boolean => r.mark === 'enchant' && /^Allocates /.test(r.label)

/** Which rows start switched on for each preset. worth: 2 and up for a mod that's good here, the best ones highest; 1 for a weak one, 0 for one that isn't worth searching. */
export function presetEdits(rows: Row[], preset: Preset, tolerance: number, worth: (r: Row) => number): Record<string, Edit> {
  // The good mods, filled up to three with weak ones; a useless mod isn't searched because it would skew the price. An item
  // with nothing but useless mods gets a single one: all of them at once would find nothing. The mods of a Waystone only make it harder,
  // it's bought for its tier and what it yields.
  const loose = (r: Row) => r.mark === 'rune' || r.mark === 'implicit' || r.mark === 'skill' || isAnoint(r), rolls = rows.filter((r) => r.mod?.kind === 'unique' && !r.fixed && !r.changed && r.value !== null)
  const mods = rows.filter((r) => r.kind === 'mod' && !r.id.startsWith('t') && !loose(r) && r.mod?.kind !== 'unique'), best = [...mods].sort((a, b) => worth(b) - worth(a)), top = best.filter((r) => worth(r) >= 2), rest = best.filter((r) => worth(r) > 0 && worth(r) < 2)
  const some = [...top, ...rest.slice(0, Math.max(0, 3 - top.length))], tier = rows.find((r) => r.id === 'map_tier' && !r.absent), yields = rows.filter((r) => r.id in WAYSTONE).sort((a, b) => b.value! - a.value!)
  const picked = tier ? yields.slice(0, preset === 'wide' || preset === 'quick' ? 2 : undefined) : some.length ? some : mods.slice(0, 1)
  // Each total takes one place, however many mods are in it; the more good ones, the higher it stands
  const places = new Map<string, { list: Row[]; w: number }>()
  for (const r of picked) { const t = totalsOf(rows, r, picked), list = t.length ? t : [r]; const key = list.map((x) => `${x.mark ?? ''}${x.ids.join() || x.id}`).join(' '); const was = places.get(key); places.set(key, { list: [...new Set([...(was?.list ?? []), ...list])], w: was ? was.w + (worth(r) >= 2 ? 0.25 : 0) : worth(r) }) }
  const keep = new Set([...places.values()].sort((a, b) => b.w - a.w).slice(0, preset === 'wide' || preset === 'quick' ? START : undefined).flatMap((x) => x.list))
  // A Unique: its name says enough. If only a few of its values can roll, those too; with more, you pick the ones that matter.
  if (rolls.length <= 3 || !rolls.some((r) => r.span)) for (const r of rolls.slice(0, 3)) keep.add(r)
  // Several of the same Legacy are what a Mageblood is bought for
  for (const r of rows) if (r.copies && r.copies.length > 1) keep.add(r)
  // A Waystone is worth what its tier is worth: only the same tier is a comparison
  if (tier && preset !== 'base' && preset !== 'goal') keep.add(tier)
  // Nothing else is known about what isn't identified
  for (const r of rows) if (r.id === 'unidentified_tier' && !r.absent && preset !== 'goal') keep.add(r)
  // Half of a line would find worse items than this one: +110 to maximum Life next to the +46 of a mod for Armour and Life is +156
  for (const r of [...keep]) for (const x of twinsOf(rows, r)) keep.add(x)
  const pay = preset === 'quick' ? 0 : tolerance
  return Object.fromEntries(rows.map((r) => {
    const goal = r.id.startsWith('t')
    const on = preset === 'goal' ? goal : preset === 'base' ? ['ilvl', 'rune_sockets'].includes(r.id) && (r.id !== 'rune_sockets' || (r.value ?? 0) > 1) : keep.has(r)
    return [r.id, { on, ...(r.value !== null && (goal || asIs(r)) ? { min: String(r.value), max: r === tier ? String(r.value) : '' } : fieldsOf(r, pay)) }]
  }))
}

/** The numbers in the fields of a row, the way they stand on the card. */
export const rangeIn = (e: Edit): { min?: number; max?: number } => range(e, false)
const range = (e: Edit, flip: boolean): { min?: number; max?: number } => {
  let min = typed(e.min), max = typed(e.max)
  if (flip) [min, max] = [max === undefined ? undefined : -max, min === undefined ? undefined : -min]
  return { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) }
}

/** Totals that stand in for a single mod, so that it counts from every kind of line. Life and mana aren't here: their totals also count Strength and Intelligence. */
const SINGLE: [id: string, stat: number, line: RegExp][] = [
  ['fire_resistance', 3372524247, /% to (?=.*\b(Fire|all Elemental)\b).*Resistance/], ['cold_resistance', 4220027924, /% to (?=.*\b(Cold|all Elemental)\b).*Resistance/],
  ['lightning_resistance', 1671376347, /% to (?=.*\b(Lightning|all Elemental)\b).*Resistance/], ['chaos_resistance', 2923486259, /% to (?=.*\bChaos\b).*Resistance/],
  ['strength', 4080418644, /^[+-]?\d.* to (?=.*\b(Strength|all Attributes)\b)/], ['dexterity', 3261801346, /^[+-]?\d.* to (?=.*\b(Dexterity|all Attributes)\b)/], ['intelligence', 328541901, /^[+-]?\d.* to (?=.*\b(Intelligence|all Attributes)\b)/],
]
/** The total that says the same as this row; only if nothing else on the item adds to it, because then both have the same value. */
function totalOf(item: Item, r: Row): string | null {
  const t = r.kind === 'mod' && r.mod ? SINGLE.find(([, stat]) => r.ids[0]!.endsWith(`.stat_${stat}`)) : undefined
  return t && [...item.mods.flatMap((m) => m.lines), ...item.runes, ...item.extras].filter((l) => t[2].test(shown(l))).length === 1 ? `pseudo.pseudo_total_${t[0]}` : null
}
/** The same total on a listing, from every kind of line; null: this row isn't searched as a total. */
export function anyTotalIn(item: Item, r: Row, mods: ListingMod[]): number | null {
  const add = (of: (t: string) => number) => mods.reduce((s, m) => s + of(shown(m.text)), 0) || null
  const sum = totalFor(r)
  if (sum) return add(sum.of)
  const t = totalOf(item, r) && SINGLE.find(([, stat]) => r.ids[0]!.endsWith(`.stat_${stat}`))
  return t ? add((x) => (t[2].test(x) ? numberIn(x) ?? 0 : 0)) : null
}

const adds = (r: Row): boolean => r.kind === 'mod' && !r.id.startsWith('t') && !r.copies && r.mod?.kind !== 'unique' && r.value !== null
/** This row, and the others that are one line with it on every listing: two mods with the same stat (Rarity as a prefix and as a suffix) are added up there. */
export const twinsOf = (rows: Row[], r: Row): Row[] => rows.filter((x) => x === r || (adds(x) && adds(r) && x.mark === r.mark && x.ids.join() === r.ids.join()))
/**
 * The rows that are switched on, as the site counts them. Mods with the same line are one filter for the sum: asked one by one, an item with
 * only one of them would do. One that lowers what the other raises is taken off.
 */
export function chosenRows(rows: Row[], edits: Record<string, Edit>): { row: Row; edit: Edit }[] {
  const out: { row: Row; edit: Edit }[] = [], sum = (a: string, b: string): string => { const x = typed(a), y = typed(b); return x === undefined ? b : y === undefined ? a : String(round(x + y)) }
  const less = (a: string, b: string): string => { const x = typed(a), y = typed(b); return x === undefined || y === undefined ? '' : String(round(x - y)) }
  for (const r of rows) {
    const e = edits[r.id]
    if (!e?.on) continue
    const twin = out.find((x) => twinsOf(rows, r).some((t) => t.id === x.row.id))
    if (!twin) { out.push({ row: r, edit: e }); continue }
    const same = twin.row.flip === r.flip
    twin.row = { ...twin.row, value: round(twin.row.value! + (same ? r.value! : -r.value!)) }
    twin.edit = same ? { on: true, min: sum(twin.edit.min, e.min), max: twin.edit.max && e.max ? sum(twin.edit.max, e.max) : '' } : { on: true, min: less(twin.edit.min, e.max), max: less(twin.edit.max, e.min) }
  }
  return out
}

/**
 * The search body the site accepts in ?q=. Every row that is switched on ends up in it. guest: the app's own search without a login.
 * The usual way to accept several kinds of a mod is one "any of these" group for each mod, but the site refuses that many groups from
 * guests as "too complex", even one next to a group of plain filters. So as soon as one row needs it, all of it goes into a single group:
 * every kind of every chosen mod, and at least as many hits as there are rows. An item has a mod in one kind only, so that many hits
 * means all of them are there.
 */
export function buildQuery(item: Item, rows: Row[], edits: Record<string, Edit>, f: Form): { query: object; sort: object } {
  const lists: object[][] = []
  const filters: Record<string, { filters: Record<string, unknown> }> = {}
  const put = (group: string, key: string, v: unknown) => { (filters[group] ??= { filters: {} }).filters[key] = v }
  const chosen = chosenRows(rows, edits), loose = anyFractured(rows, f)
  for (const { row: r, edit: e } of chosen) {
    const value = range(e, r.flip)
    if (r.path) { if (Object.keys(value).length) put(r.path[0], r.path[1], value); continue }
    const total = r.any.length > 1 && !(f.fractured && r.mark === 'fractured') ? totalOf(item, r) : null, ids = total ? [total] : loose ? r.any.filter((id) => r.ids.includes(id) || id.startsWith('fractured.')) : r.ids
    const list = ids.map((id) => ({ id, ...(Object.keys(value).length ? { value } : {}) }))
    lists.push(list)
  }
  const unique = item.rarity === 'Unique'
  if (f.scope === 'class' && !unique && hasCategory(item)) put('type_filters', 'category', { option: CATEGORY[item.baseDef!.k] })
  if (!unique && f.rarity !== 'any') put('type_filters', 'rarity', { option: f.rarity })
  else if (!unique) put('type_filters', 'rarity', { option: 'nonunique' })
  else if (item.unidentified) put('type_filters', 'rarity', { option: 'unique' }) // its name isn't known, and the site refuses a name it doesn't have
  for (const m of marks) if (typeof f[m] === 'boolean' && (f.corrupted !== false || !DEEPER.includes(m))) put('misc_filters', MARKS[m], { option: String(f[m]) })
  if (item.unidentified) put('misc_filters', 'identified', { option: 'false' }) // what it hides is what it's sold for
  // Nothing can be corrupted once it's Sanctified, and it isn't known what the site answers here for such an item
  if (f.corrupted !== null && (f.corrupted || f.sanctified !== true)) put('misc_filters', 'corrupted', { option: String(f.corrupted) })
  for (const [k, v] of Object.entries(f.more ?? {}) as [keyof More, string][]) {
    const [group, id] = MORE[k].split('/') as [string, string]
    if (v) put(group, id, { ...(filters[group]?.filters[id] as object | undefined), option: v }) // a price has its currency next to its numbers
    if (k === 'rarity' && v === 'any') { delete filters[group]!.filters[id]; if (!Object.keys(filters[group]!.filters).length) delete filters[group] }
  }
  return {
    query: {
      status: { option: SALE }, ...(unique && !item.unidentified ? { name: item.name } : {}), ...(unique || f.scope === 'type' || !hasCategory(item) ? { type: item.base } : {}),
      stats: [{ ...(lists.some((l) => l.length > 1) ? { type: 'count', value: { min: lists.length } } : { type: 'and' }), filters: lists.flat() }], ...(Object.keys(filters).length ? { filters } : {}),
    },
    sort: { price: 'asc' },
  }
}

/** What a gem is searched with. corrupted: null takes both. */
export interface GemForm { level: Edit; quality: Edit; sockets: Edit; corrupted: boolean | null }
/** A gem to compare with: at least its level, and Corrupted only if it is too. The rest only counts once you pick it. */
export const gemForm = (level: number | null, gem?: Pick<Gem, 'quality' | 'sockets' | 'corrupted'>): GemForm => {
  const edit = (v: number, on = false): Edit => ({ on, min: v ? String(v) : '', max: '' })
  return { level: edit(level ?? 0, !!level), quality: edit(gem?.quality ?? 0), sockets: edit(gem?.sockets ?? 0), corrupted: gem && level ? gem.corrupted : null }
}

/** Search for something that can't be crafted (a gem, a map fragment, a unique from the list): its name, its base if it is known for sure, and what a gem has. A unique is found by its name alone. */
export function plainQuery(o: { type: string | null; name?: string | null; gem?: GemForm | null; /** The level of the areas it opens. */ area?: Edit | null }): object {
  const g = o.gem, level = g?.level.on ? range(g.level, false) : {}, quality = g?.quality.on ? range(g.quality, false) : {}, sockets = g?.sockets.on ? range(g.sockets, false) : {}, any = (x: object) => Object.keys(x).length > 0, area = o.area?.on ? range(o.area, false) : {}
  const misc = { ...(any(area) ? { area_level: area } : {}), ...(any(level) ? { gem_level: level } : {}), ...(any(sockets) ? { gem_sockets: sockets } : {}), ...(g?.corrupted === null || !g ? {} : { corrupted: { option: String(g.corrupted) } }) }
  const filters = { ...(any(misc) ? { misc_filters: { filters: misc } } : {}), ...(any(quality) ? { type_filters: { filters: { quality } } } : {}) }
  return {
    query: { status: { option: SALE }, ...(o.name ? { name: o.name } : {}), ...(o.type ? { type: o.type } : {}), stats: [{ type: 'and', filters: [] }], ...(any(filters) ? { filters } : {}) },
    sort: { price: 'asc' },
  }
}

/** Every Unique on a base, to look at on the site. */
export const familyQuery = (base: string): object => ({ query: { status: { option: SALE }, type: base, stats: [{ type: 'and', filters: [] }], filters: { type_filters: { filters: { rarity: { option: 'unique' } } } } }, sort: { price: 'asc' } })

const LOWER = /\b(?:reduced|less|fewer|slower)\b/i
/**
 * What the site keeps for a line of a listing: the number in it, with the sign the site gives it ("25% reduced" is -25 of "increased").
 * null: it has no number, or nothing says which sign it has, so only the line itself can be asked for.
 */
function siteValue(ds: Dataset, m: Pick<ListingMod, 'kind' | 'stat' | 'text'>): number | null {
  const hash = Number(/\.stat_(\d+)/.exec(m.stat ?? '')?.[1]), t = template(m.text), n = numberIn(m.text)
  if (n === null || !hash) return null
  const sign = [...ownStats(ds, t), ...(['explicit', 'implicit', 'enchant'] as const).flatMap((k) => lineStats(t, k))].find((h) => Math.abs(h) === hash)
    ?? (LOWER.test(m.text) || LESS.has(hash) ? ds.mods.flatMap((d) => d.x.split('\n').map((x, i) => [x, d.h?.[i] ?? 0] as const)).find(([x, h]) => Math.abs(h) === hash && template(x) === t)?.[1] : hash)
  return sign === undefined ? null : sign < 0 ? -n || 0 : n
}
/**
 * One listing on the site. It has no address of its own there, so this asks for everything that tells it apart: this seller's item with this
 * name, item level, quality, sockets and the numbers of its mods. The same seller often has the same item twice, one a little better than the other.
 */
export function listingQuery(ds: Dataset, l: Pick<Listing, 'name' | 'base' | 'rarity' | 'ilvl' | 'quality' | 'sockets' | 'gem' | 'seller' | 'flags' | 'props' | 'mods'>): object {
  const unique = l.rarity === 'Unique', is = (f: string) => l.flags.includes(f), same = (n: number) => ({ min: n, max: n })
  // A catalyst or a Sanctify changes the numbers on the card, and what the site compares then isn't known
  const loose = is('Sanctified') || l.props.some((p) => /^Quality \(/.test(p)), stats = new Map<string, object>()
  for (const m of l.mods) {
    const skill = m.kind === 'skill' ? skillOf(m.text) : null, granted = skill ? skillStats(skill[1]) : [], id = skill ? (granted.length === 1 ? granted[0]! : null) : m.stat // of two filters, one may miss it
    if (!id || stats.has(id)) continue
    const n = skill ? skill[0] : isCounted(id) ? l.mods.filter((x) => x.stat === id).length : loose || m.kind === 'rune' ? null : siteValue(ds, m)
    if (n === null && unique && m.kind !== 'rune' && !id.includes('|')) continue // every copy of this Unique has that line
    stats.set(id, n === null ? { id } : { id, value: Number.isInteger(n * 2) ? same(n) : { min: round(n - 0.05), max: round(n + 0.05) } })
  }
  // A gem has support gem sockets and a level of its own, which the site keeps apart from those of gear
  const gem = gemOn(ds, l), level = gem ? Number(l.props.map((p) => /^Level: (\d+)/.exec(p)?.[1]).find(Boolean)) || 0 : 0
  const type = { ...(l.ilvl ? { ilvl: same(l.ilvl) } : {}), ...(l.quality ? { quality: same(l.quality) } : {}) }
  return {
    query: {
      status: { option: 'any' }, ...(unique && !is('Unidentified') ? { name: l.name } : {}), type: l.base, stats: [{ type: 'and', filters: [...stats.values()].slice(0, 12) }],
      filters: {
        trade_filters: { filters: { account: { input: l.seller } } }, ...(Object.keys(type).length ? { type_filters: { filters: type } } : {}), ...(l.sockets && !gem ? { equipment_filters: { filters: { rune_sockets: same(l.sockets) } } } : {}),
        misc_filters: { filters: { ...(level ? { gem_level: same(level) } : {}), ...(gem && l.sockets ? { gem_sockets: same(l.sockets) } : {}), corrupted: { option: String(is('Corrupted')) }, ...(is('Mirrored') ? { mirrored: { option: 'true' } } : {}), ...(is('Unidentified') ? { identified: { option: 'false' } } : {}) } },
      },
    },
    sort: { price: 'asc' },
  }
}

export const BUILDS_PAGE = 'https://poe.ninja/poe2/builds/'
/**
 * The "which builds are being played" page of poe.ninja, only to open it in the browser. The API document of the site doesn't allow
 * other apps to pull its build data. The league "HC SSF X" is written "xhcssf" there.
 */
export function buildsUrl(league: string): string {
  const [, front = '', name = ''] = /^((?:(?:HC|SSF) )*)(.*)$/.exec(league.trim())!
  return BUILDS_PAGE + (name + front).toLowerCase().replace(/[^a-z0-9]/g, '')
}
/** Address of the search on the official site; it only makes addresses under TRADE_PAGE. */
