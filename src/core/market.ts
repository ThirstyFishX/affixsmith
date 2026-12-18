import { ARMOURS, WEAPONS, affixes, poolOf, slots } from './engine.ts'
import { template } from './parse.ts'
import { kindsOnSite } from '../data/trade-kinds.ts'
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
/** A class without a category (flasks, for example) is searched by base name only. */
export const hasCategory = (item: Item) => !!CATEGORY[item.baseDef!.k]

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
  /** The value on the item; null means it only has to be there. */
  value: number | null
  /** The site keeps the value with the opposite sign ("35% reduced" = -35). */
  flip: boolean
  mark?: 'fractured' | 'desecrated' | 'crafted' | 'enchant'
  mod?: ItemMod
  /** On a total row: the mods that add up to it. */
  parts?: ItemMod[]
}

const RANGE = /\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/
const NUMBER = /-?\d+(?:\.\d+)?/g
const shown = (line: string) => line.replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1')
/**
 * The number to search for in a line: the average of the numbers that can roll ("Adds 5 to 12" -> 8.5), or the number itself if it is
 * fixed. The advanced copy writes the range next to a number that can roll; that is looked at first.
 */
function valueOf(line: string, def: string | null): number | null {
  const got = [...shown(line).matchAll(NUMBER)].map((m) => Math.abs(Number(m[0])))
  if (!got.length) return null
  const rolled = [...line.matchAll(/(\d+(?:\.\d+)?)\(-?[\d.]+--?[\d.]+\)/g)].map((m) => Number(m[1]))
  if (rolled.length && !/^Adds \d/.test(line)) return round(rolled.reduce((a, b) => a + b, 0) / rolled.length)
  const slots = def === null ? [] : [...def.matchAll(/\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)|\d+(?:\.\d+)?/g)].map((m) => RANGE.test(m[0]))
  let pick = slots.length === got.length ? got.filter((_, i) => slots[i]) : []
  if (!pick.length) pick = / to -?\d/.test(line) && got.length >= 2 ? got.slice(0, 2) : got.length === 1 ? got : []
  return pick.length ? round(pick.reduce((a, b) => a + b, 0) / pick.length) : null
}
const round = (n: number) => Math.round(n * 100) / 100
const tidy = (l: string) => l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '')

/** The kinds the site has for this mod, its own kind first. A kind the site doesn't know would make it refuse the whole search. */
const kindsOf = (hash: number, own: string): string[] => {
  const known = own === 'enchant' || own === 'sanctum' ? [] : kindsOnSite(hash)
  return ['explicit', 'fractured', 'desecrated'].includes(own) && known.length && !known.includes(own) ? known : [...new Set([own, ...known])]
}

function modRows(defText: ModDef, lines: string[], own: string, mod: ItemMod | undefined, key: string): Row[] {
  let h = defText.h
  const dx = defText.x.split('\n')
  if (!h) return []
  if (h.length !== lines.length && h.includes(0)) h = h.filter(Boolean) // a Waystone copied without its reward lines
  const one = h.length !== lines.length
  return (one ? [lines.join(' ')] : lines).flatMap((l, i): Row[] => {
    const hash = h[i]
    if (!hash) return [] // 0: a line the site has no filter for
    const any = kindsOf(hash, own).map((k) => `${k}.stat_${Math.abs(hash)}`)
    return [{ id: `${key}:${i}`, kind: 'mod', label: tidy(l), side: defText.t, ids: [any[0]!], any, value: valueOf(l, one ? null : dx[i] ?? null), flip: hash < 0, ...(own === 'explicit' || own === 'sanctum' ? {} : { mark: own as NonNullable<Row['mark']> }), ...(mod ? { mod } : {}) }]
  })
}

const RESIST = /^\+?(\d+)% to (all Elemental|Fire|Cold|Lightning|Fire and Cold|Fire and Lightning|Cold and Lightning) Resistances?$/
const num = (s: string | undefined) => (s === undefined ? 0 : Number(s))
/** Damage per second from the "Physical Damage: 35-58" lines. */
export function weaponStats(item: Pick<Item, 'props'>): { aps: number; pdps: number; edps: number; dps: number; crit: number } | null {
  const line = (name: string) => item.props.filter((p) => p.startsWith(`${name}: `)).join(', ')
  const avg = (t: string) => [...t.matchAll(/(\d+)-(\d+)/g)].reduce((s, m) => s + (num(m[1]) + num(m[2])) / 2, 0)
  const aps = num(/([\d.]+)/.exec(line('Attacks per Second'))?.[1])
  if (!aps) return null
  const pdps = avg(line('Physical Damage')) * aps, edps = ['Elemental', 'Fire', 'Cold', 'Lightning'].reduce((s, e) => s + avg(line(`${e} Damage`)), 0) * aps, chaos = avg(line('Chaos Damage')) * aps
  return { aps, pdps: Math.round(pdps), edps: Math.round(edps), dps: Math.round(pdps + edps + chaos), crit: num(/([\d.]+)/.exec(line('Critical Hit Chance'))?.[1]) }
}

/** What the card adds under a weapon's own lines. One kind of damage is enough if that's all there is. */
export function dpsLines(props: string[]): string[] {
  const w = weaponStats({ props })
  return w && w.dps ? [`DPS: ${w.dps}`, ...(w.pdps && w.pdps < w.dps ? [`Physical DPS: ${w.pdps}`] : []), ...(w.edps && w.edps < w.dps ? [`Elemental DPS: ${w.edps}`] : [])] : []
}

/** Properties of a Waystone and their filters on the site. */
const WAYSTONE: Record<string, string> = { map_bonus: 'Waystone Drop Chance', map_iir: 'Item Rarity', map_packsize: 'Pack Size', map_magic_monsters: 'Magic Monsters', map_rare_monsters: 'Rare Monsters' }
export const WAYSTONE_FILTER: Record<string, string> = Object.fromEntries(Object.entries(WAYSTONE).map(([id, name]) => [name, id]))

/** All search rows an item gives. */
export function marketRows(ds: Dataset, item: Item): Row[] {
  const rows: Row[] = []
  affixes(item).forEach((m, i) => {
    if (m.def && !m.pending) rows.push(...modRows(m.def, m.lines, m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : item.baseDef!.k === 'Relic' ? 'sanctum' : 'explicit', m, `m${i}`))
  })
  if (item.rarity === 'Unique') item.mods.filter((m) => m.kind === 'unique').forEach((m, i) => m.lines.forEach((l, n) => {
    const h = ds.uniqueLines[template(l)]
    if (h?.length) rows.push({ id: `u${i}:${n}`, kind: 'mod', label: tidy(l), side: null, ids: h.map((x) => `explicit.stat_${Math.abs(x)}`), any: h.map((x) => `explicit.stat_${Math.abs(x)}`), value: item.detailed && !RANGE.test(l) ? null : valueOf(l, null), flip: h.every((x) => x < 0), mod: m })
  }))
  const enchants = poolOf(ds, item).corrupted.map((i) => ds.mods[i]!)
  item.extras.forEach((l, i) => {
    const def = enchants.find((m) => template(m.x.replace(/\n/g, ' ')) === template(l))
    if (def) rows.push(...modRows(def, [l], 'enchant', undefined, `e${i}`))
  })

  const lines = item.mods.filter((m) => m.kind !== 'other').flatMap((mod) => mod.lines.map((l) => ({ mod, m: RESIST.exec(shown(l)) }))).filter((x) => x.m)
  const res = lines.reduce((s, { m }) => s + num(m![1]) * (m![2] === 'all Elemental' ? 3 : m![2]!.includes(' and ') ? 2 : 1), 0)
  if (res) rows.push({ id: 'res', kind: 'sum', label: 'total Elemental Resistance', side: null, ids: ['pseudo.pseudo_total_elemental_resistance'], any: ['pseudo.pseudo_total_elemental_resistance'], value: res, flip: false, parts: [...new Set(lines.map((x) => x.mod))] })

  const stat = (id: string, label: string, value: number, group = 'equipment_filters') => { if (value) rows.push({ id, kind: group === 'equipment_filters' && id !== 'rune_sockets' ? 'stat' : 'base', label, side: null, ids: [], any: [], path: [group, id], value: round(value), flip: false }) }
  const w = weaponStats(item), prop = (name: string) => num(/: \+?([\d.]+)/.exec(item.props.find((p) => p.startsWith(`${name}: `)) ?? '')?.[1])
  if (w) { stat('dps', 'Total DPS', w.dps); stat('pdps', 'Physical DPS', w.pdps); stat('edps', 'Elemental DPS', w.edps); stat('aps', 'Attacks per Second', w.aps); stat('crit', 'Critical Hit Chance (%)', w.crit) }
  stat('ar', 'Armour', prop('Armour')); stat('ev', 'Evasion Rating', prop('Evasion Rating')); stat('es', 'Energy Shield', prop('Energy Shield')); stat('block', 'Block Chance (%)', prop('Block chance') || prop('Block Chance')); stat('spirit', 'Spirit', prop('Spirit'))
  const uses = item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines).concat(item.extras).map((l) => /^(\d+) uses? remaining/.exec(l)?.[1]).find(Boolean)
  if (uses) rows.push({ id: 'uses', kind: 'base', label: 'Uses remaining', side: null, ids: ['pseudo.pseudo_number_of_uses_remaining'], any: ['pseudo.pseudo_number_of_uses_remaining'], value: Number(uses), flip: false })
  for (const [id, name] of Object.entries(WAYSTONE)) stat(id, `${name} (%)`, prop(name), 'map_filters')
  stat('ilvl', 'Item Level', item.ilvl, 'type_filters'); stat('quality', 'Quality (%)', item.quality?.value ?? 0, 'type_filters'); stat('rune_sockets', 'Sockets', WEAPONS.has(item.baseDef!.k) || ARMOURS.has(item.baseDef!.k) ? Math.max(1, item.sockets) : 0)
  if (item.rarity !== 'Unique') {
    const s = slots(item)
    for (const [a, name] of [['p', 'prefix'], ['s', 'suffix']] as const) if (s[a].max) rows.push({ id: `empty_${a}`, kind: 'base', label: `Empty ${name === 'prefix' ? 'Prefix' : 'Suffix'} Modifiers`, side: a, ids: [`pseudo.pseudo_number_of_empty_${name}_mods`], any: [`pseudo.pseudo_number_of_empty_${name}_mods`], value: Math.max(1, s[a].open), flip: false })
  }
  return rows
}

/** The targeted mods; the value asked for is the lowest of the chosen tier. */
export const targetRows = (targets: ModDef[]): Row[] => targets.flatMap((t, i) => {
  const low = t.x.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a: string, b: string) => String(Math.min(Math.abs(Number(a)), Math.abs(Number(b)))))
  const own = t.id.startsWith('Abyss') ? 'desecrated' : 'explicit'
  return modRows(t, low.split('\n'), own, undefined, `t${i}`).map((r, n) => ({ ...r, value: valueOf(low.split('\n')[n] ?? low, t.x.split('\n')[n] ?? null) }))
})

/** quick: with the values on the item; wide: with the tolerance taken off; base: without the mods on it; goal: the targeted mods. */
export type Preset = 'quick' | 'wide' | 'base' | 'goal'
export interface Edit { on: boolean; min: string; max: string }
export interface Form {
  league: string
  /** type: only this base; class: every base of this item class. */
  scope: 'type' | 'class'
  rarity: 'any' | Lowercase<Rarity>
  status: 'securable' | 'available' | 'online' | 'any'
  corrupted: 'any' | 'true' | 'false'
  currency: string
  priceMin: string
  priceMax: string
  listed: '' | '1day' | '3days' | '1week'
  /** A mod counts in every kind: explicit, fractured or desecrated. */
  anyKind: boolean
}

/** Whole numbers are rounded up: +3 levels stays 3 with a tolerance of 10%. */
export const lowered = (v: number, tolerance: number): string => String(Number.isInteger(v) ? Math.ceil(v * (1 - tolerance / 100) - 1e-9) : round(v * (1 - tolerance / 100)))

/** Which rows start switched on for each preset. worth: 2 for a mod that's good here, 1 for a weak one, 0 for one that isn't worth searching. */
export function presetEdits(rows: Row[], preset: Preset, tolerance: number, worth: (r: Row) => 0 | 1 | 2): Record<string, Edit> {
  // Similar items: all good mods, filled up to three with weak ones; a useless mod isn't searched because it would skew the price.
  const mods = rows.filter((r) => r.kind === 'mod' && !r.id.startsWith('t')), top = mods.filter((r) => worth(r) === 2), rest = mods.filter((r) => worth(r) === 1)
  const picked = [...top, ...rest.slice(0, Math.max(0, 3 - top.length))], keep = new Set(picked.length ? picked : mods.slice(0, 3))
  // Buyers look at the total resistance, not at each one: a listing with Fire is as good a comparison as one with Cold
  const sum = rows.find((r) => r.id === 'res'), resist = [...keep].filter((r) => RESIST.test(r.label) && !r.mark)
  if (sum && resist.length) { for (const r of resist) keep.delete(r); keep.add(sum) }
  const pay = preset === 'quick' ? 0 : tolerance
  return Object.fromEntries(rows.map((r) => {
    const goal = r.id.startsWith('t')
    const on = preset === 'goal' ? goal : preset === 'base' ? ['ilvl', 'rune_sockets'].includes(r.id) && (r.id !== 'rune_sockets' || (r.value ?? 0) > 1) : keep.has(r)
    return [r.id, { on, min: r.value === null ? '' : goal || r.kind === 'base' ? String(r.value) : lowered(r.value, pay), max: '' }]
  }))
}

const parse = (s: string): number | undefined => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : undefined }
const range = (e: Edit, flip: boolean): { min?: number; max?: number } => {
  let min = parse(e.min), max = parse(e.max)
  if (flip) [min, max] = [max === undefined ? undefined : -max, min === undefined ? undefined : -min]
  return { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) }
}

/** Totals the site adds up from every kind of mod. Life and mana aren't here: their totals also count Strength and Intelligence. */
const TOTALS: [id: string, stat: number, line: RegExp][] = [
  ['fire_resistance', 3372524247, /% to (?=.*\b(Fire|all Elemental)\b).*Resistance/], ['cold_resistance', 4220027924, /% to (?=.*\b(Cold|all Elemental)\b).*Resistance/],
  ['lightning_resistance', 1671376347, /% to (?=.*\b(Lightning|all Elemental)\b).*Resistance/], ['chaos_resistance', 2923486259, /% to (?=.*\bChaos\b).*Resistance/],
  ['strength', 4080418644, /^[+-]?\d.* to (?=.*\b(Strength|all Attributes)\b)/], ['dexterity', 3261801346, /^[+-]?\d.* to (?=.*\b(Dexterity|all Attributes)\b)/], ['intelligence', 328541901, /^[+-]?\d.* to (?=.*\b(Intelligence|all Attributes)\b)/],
]
/** The total that says the same as this row; only if nothing else on the item adds to it, because then both have the same value. */
function totalOf(item: Item, r: Row): string | null {
  const t = r.kind === 'mod' && r.mod ? TOTALS.find(([, stat]) => r.ids[0]!.endsWith(`.stat_${stat}`)) : undefined
  return t && [...item.mods.flatMap((m) => m.lines), ...item.runes, ...item.extras].filter((l) => t[2].test(shown(l))).length === 1 ? `pseudo.pseudo_total_${t[0]}` : null
}

/**
 * The search body the site accepts in ?q=. guest: the app's own search without a login.
 * The usual way to accept several kinds of a mod is one "any of these" group for each mod, but the site refuses that many groups from
 * guests as "too complex". So all of it goes into a single group: every kind of every chosen mod, and at least as many hits as there
 * are mods. An item has a mod in one kind only, so that many hits means all of them are there.
 */
export function buildQuery(item: Item, rows: Row[], edits: Record<string, Edit>, f: Form, guest = false): { query: object; sort: object } {
  const and: object[] = [], any: object[] = []
  let wanted = 0
  const filters: Record<string, { filters: Record<string, unknown> }> = {}
  const put = (group: string, key: string, v: unknown) => { (filters[group] ??= { filters: {} }).filters[key] = v }
  for (const r of rows) {
    const e = edits[r.id]
    if (!e?.on) continue
    const value = range(e, r.flip)
    if (r.path) { if (Object.keys(value).length) put(r.path[0], r.path[1], value); continue }
    const total = r.any.length > 1 ? totalOf(item, r) : null, ids = total ? [total] : f.anyKind ? r.any : r.ids
    if (guest && !f.anyKind && ids.length > 1) continue // a line with two meanings
    const list = ids.map((id) => ({ id, ...(Object.keys(value).length ? { value } : {}) }))
    if (list.length > 1) { any.push(...list); wanted++ } else and.push(list[0]!)
  }
  const unique = item.rarity === 'Unique'
  if (f.scope === 'class' && !unique && hasCategory(item)) put('type_filters', 'category', { option: CATEGORY[item.baseDef!.k] })
  if (!unique && f.rarity !== 'any') put('type_filters', 'rarity', { option: f.rarity })
  else if (!unique) put('type_filters', 'rarity', { option: 'nonunique' })
  if (f.corrupted !== 'any') put('misc_filters', 'corrupted', { option: f.corrupted })
  const min = parse(f.priceMin), max = parse(f.priceMax)
  if (f.currency || min !== undefined || max !== undefined) put('trade_filters', 'price', { ...(f.currency ? { option: f.currency } : {}), ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) })
  if (f.listed) put('trade_filters', 'indexed', { option: f.listed })
  return {
    query: {
      status: { option: f.status }, ...(unique ? { name: item.name } : {}), ...(unique || f.scope === 'type' || !hasCategory(item) ? { type: item.base } : {}),
      stats: [...(and.length || !wanted ? [{ type: 'and', filters: and }] : []), ...(wanted ? [{ type: 'count', value: { min: wanted }, filters: any }] : [])], ...(Object.keys(filters).length ? { filters } : {}),
    },
    sort: { price: 'asc' },
  }
}

/** Search for something that can't be crafted (a gem, a map fragment, a unique from the list): its name, its base if there is one, and the gem level. */
export const plainQuery = (o: { type: string; name?: string | null; level?: number | null }, f: Pick<Form, 'status' | 'currency' | 'listed'>): object => ({
  query: {
    status: { option: f.status }, ...(o.name ? { name: o.name } : {}), type: o.type, stats: [{ type: 'and', filters: [] }],
    ...(f.currency || f.listed || o.level ? { filters: { ...(f.currency || f.listed ? { trade_filters: { filters: { ...(f.currency ? { price: { option: f.currency } } : {}), ...(f.listed ? { indexed: { option: f.listed } } : {}) } } } : {}), ...(o.level ? { misc_filters: { filters: { gem_level: { min: o.level } } } } : {}) } } : {}),
  },
  sort: { price: 'asc' },
})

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
