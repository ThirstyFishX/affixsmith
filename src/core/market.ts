import { ARMOURS, WEAPONS, affixes, poolOf, slots } from './engine.ts'
import { template } from './parse.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef, Rarity } from './types.ts'

/**
 * Pazar aramasını hazırlar: itemden filtreleri, filtrelerden sitenin arama gövdesini ve "Sitede aç" adresini üretir.
 * Aramayı src/main/trade.ts yapar.
 */
export const TRADE_PAGE = 'https://www.pathofexile.com/trade2/search/poe2/'
export const BULK_PAGE = 'https://www.pathofexile.com/trade2/exchange/poe2/'
export const goodLeague = (l: unknown): l is string => typeof l === 'string' && /^[\p{L}\p{N} '().:-]{1,60}$/u.test(l.trim())
/** Windows'un bir programa iletebildiği adres uzunluğu 2081 karakter. */
export const MAX_URL = 2000

/** item_class -> sitedeki kategori. */
const CATEGORY: Record<string, string> = {
  Amulet: 'accessory.amulet', Ring: 'accessory.ring', Belt: 'accessory.belt', 'Body Armour': 'armour.chest', Boots: 'armour.boots', Gloves: 'armour.gloves', Helmet: 'armour.helmet',
  Quiver: 'armour.quiver', TowerShield: 'armour.shield', Targe: 'armour.shield', CrestShield: 'armour.shield', Buckler: 'armour.buckler', Focus: 'armour.focus',
  Bow: 'weapon.bow', Claw: 'weapon.claw', Dagger: 'weapon.dagger', 'One Hand Axe': 'weapon.oneaxe', 'One Hand Mace': 'weapon.onemace', 'One Hand Sword': 'weapon.onesword', Sceptre: 'weapon.sceptre',
  Staff: 'weapon.staff', TrapTool: 'weapon.trap', 'Two Hand Axe': 'weapon.twoaxe', 'Two Hand Mace': 'weapon.twomace', 'Two Hand Sword': 'weapon.twosword', Wand: 'weapon.wand', Warstaff: 'weapon.warstaff',
  Crossbow: 'weapon.crossbow', Spear: 'weapon.spear', Flail: 'weapon.flail', Talisman: 'weapon.talisman', Jewel: 'jewel', Map: 'map.waystone', TowerAugmentation: 'map.tablet', Relic: 'sanctum.relic', UtilityFlask: 'flask.charm',
}
/** Kategorisi olmayan sınıfta (ör. flask) yalnızca taban adıyla aranır. */
export const hasCategory = (item: Item) => !!CATEGORY[item.baseDef!.k]

export type RowKind = 'mod' | 'sum' | 'stat' | 'base'
export interface Row {
  id: string
  kind: RowKind
  label: string
  side: Affix | null
  /** Stat filtreleri; birden fazlaysa herhangi biri yeter. */
  ids: string[]
  /** "Modun türü fark etmesin" seçilince bunların herhangi biri yeter. */
  any: string[]
  /** Stat olmayan filtreler: [grup, alan]. */
  path?: [string, string]
  /** Itemdeki değer; null ise yalnızca varlığına bakılır. */
  value: number | null
  /** Site değeri ters işaretle tutuyor ("35% reduced" = -35). */
  flip: boolean
  mark?: 'fractured' | 'desecrated' | 'crafted' | 'enchant'
  mod?: ItemMod
  /** Toplam satırında: toplama giren modlar. */
  parts?: ItemMod[]
}

const RANGE = /\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/
const NUMBER = /-?\d+(?:\.\d+)?/g
const shown = (line: string) => line.replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1')
/**
 * Satırın aranacak sayısı: modda değişen sayıların ortalaması ("Adds 5 to 12" -> 8,5). Sabit sayılı satırda o sayı.
 * Gelişmiş kopyada değişen sayının yanında aralığı da yazar; önce ona bakılır.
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

/** Normal havuzdan gelen modun sitedeki diğer halleri. Desecration'a özel modlar yalnızca "desecrated" olarak aranır. */
const kindsOf = (def: ModDef, own: string): string[] => own === 'enchant' || /^(Abyss|Genesis|Bloodmark|Conquerors|Alloy|Essence|Crafted|Jewel)/.test(def.id) ? [own] : [...new Set([own, 'explicit', 'fractured', 'desecrated'])]

function modRows(defText: ModDef, lines: string[], own: string, mod: ItemMod | undefined, key: string): Row[] {
  const h = defText.h, dx = defText.x.split('\n')
  if (!h) return []
  const one = h.length !== lines.length
  return (one ? [lines.join(' ')] : lines).flatMap((l, i): Row[] => {
    const hash = h[i]
    if (hash === undefined) return []
    return [{ id: `${key}:${i}`, kind: 'mod', label: tidy(l), side: defText.t, ids: [`${own}.stat_${Math.abs(hash)}`], any: kindsOf(defText, own).map((k) => `${k}.stat_${Math.abs(hash)}`), value: valueOf(l, one ? null : dx[i] ?? null), flip: hash < 0, ...(own === 'explicit' ? {} : { mark: own as NonNullable<Row['mark']> }), ...(mod ? { mod } : {}) }]
  })
}

const RESIST = /^\+?(\d+)% to (all Elemental|Fire|Cold|Lightning|Fire and Cold|Fire and Lightning|Cold and Lightning) Resistances?$/
const num = (s: string | undefined) => (s === undefined ? 0 : Number(s))
/** "Physical Damage: 35-58" satırlarından saniyedeki hasar. */
export function weaponStats(item: Item): { aps: number; pdps: number; edps: number; dps: number; crit: number } | null {
  const line = (name: string) => item.props.filter((p) => p.startsWith(`${name}: `)).join(', ')
  const avg = (t: string) => [...t.matchAll(/(\d+)-(\d+)/g)].reduce((s, m) => s + (num(m[1]) + num(m[2])) / 2, 0)
  const aps = num(/([\d.]+)/.exec(line('Attacks per Second'))?.[1])
  if (!aps) return null
  const pdps = avg(line('Physical Damage')) * aps, edps = ['Elemental', 'Fire', 'Cold', 'Lightning'].reduce((s, e) => s + avg(line(`${e} Damage`)), 0) * aps, chaos = avg(line('Chaos Damage')) * aps
  return { aps, pdps: Math.round(pdps), edps: Math.round(edps), dps: Math.round(pdps + edps + chaos), crit: num(/([\d.]+)/.exec(line('Critical Hit Chance'))?.[1]) }
}

/** Itemden çıkan tüm arama satırları. */
export function marketRows(ds: Dataset, item: Item): Row[] {
  const rows: Row[] = []
  affixes(item).forEach((m, i) => {
    if (m.def && !m.pending) rows.push(...modRows(m.def, m.lines, m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : 'explicit', m, `m${i}`))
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
  stat('ilvl', 'Item Level', item.ilvl, 'type_filters'); stat('quality', 'Quality (%)', item.quality?.value ?? 0, 'type_filters'); stat('rune_sockets', 'Sockets', WEAPONS.has(item.baseDef!.k) || ARMOURS.has(item.baseDef!.k) ? Math.max(1, item.sockets) : 0)
  if (item.rarity !== 'Unique') {
    const s = slots(item)
    for (const [a, name] of [['p', 'prefix'], ['s', 'suffix']] as const) if (s[a].max) rows.push({ id: `empty_${a}`, kind: 'base', label: `Empty ${name === 'prefix' ? 'Prefix' : 'Suffix'} Modifiers`, side: a, ids: [`pseudo.pseudo_number_of_empty_${name}_mods`], any: [`pseudo.pseudo_number_of_empty_${name}_mods`], value: Math.max(1, s[a].open), flip: false })
  }
  return rows
}

/** Hedefteki modlar; değer olarak seçilen tier'ın en düşüğü istenir. */
export const targetRows = (targets: ModDef[]): Row[] => targets.flatMap((t, i) => {
  const low = t.x.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a: string, b: string) => String(Math.min(Math.abs(Number(a)), Math.abs(Number(b)))))
  const own = t.id.startsWith('Abyss') ? 'desecrated' : 'explicit'
  return modRows(t, low.split('\n'), own, undefined, `t${i}`).map((r, n) => ({ ...r, any: kindsOf(t, own).map((k) => `${k}.${r.ids[0]!.split('.')[1]}`), value: valueOf(low.split('\n')[n] ?? low, t.x.split('\n')[n] ?? null) }))
})

/** quick: itemdeki değerlerle; wide: değer payı düşülerek; base: üstündeki modlar sayılmadan; goal: hedefteki modlar. */
export type Preset = 'quick' | 'wide' | 'base' | 'goal'
export interface Edit { on: boolean; min: string; max: string }
export interface Form {
  league: string
  /** type: yalnızca bu taban; class: bu item sınıfının tümü. */
  scope: 'type' | 'class'
  rarity: 'any' | Lowercase<Rarity>
  status: 'securable' | 'available' | 'online' | 'any'
  corrupted: 'any' | 'true' | 'false'
  currency: string
  priceMin: string
  priceMax: string
  listed: '' | '1day' | '3days' | '1week'
  anyKind: boolean
}

/** Yuvarlak sayılarda yukarı yuvarlar: +3 seviye, %10 payla yine 3 kalır. */
export const lowered = (v: number, tolerance: number): string => String(Number.isInteger(v) ? Math.ceil(v * (1 - tolerance / 100) - 1e-9) : round(v * (1 - tolerance / 100)))

/** Hazır arama türlerine göre hangi satırların açık geleceği. strong: en iyi kademelerdeki modlar. */
export function presetEdits(rows: Row[], preset: Preset, tolerance: number, worth: (r: Row) => 0 | 1 | 2): Record<string, Edit> {
  // Benzeri: iyi modların hepsi, üçe kadar zayıflarla tamamlanır; işe yaramayan mod fiyatı yanıltacağı için aranmaz.
  const mods = rows.filter((r) => r.kind === 'mod' && !r.id.startsWith('t')), top = mods.filter((r) => worth(r) === 2), rest = mods.filter((r) => worth(r) === 1)
  const picked = [...top, ...rest.slice(0, Math.max(0, 3 - top.length))], keep = new Set(picked.length ? picked : mods.slice(0, 3))
  // Alıcı tek tek dirence değil toplamına bakar: "Fire" yazan ilan da "Cold" yazan kadar emsaldir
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

/**
 * Sitenin ?q= ile kabul ettiği arama gövdesi. guest: uygulamanın girişsiz araması. Site misafire tek mod grubu tanıyor, fazlasını
 * "too complex" diye reddediyor; bu yüzden mod türleri genişletilmez ve iki anlama gelen satır sorguya konmaz.
 */
export function buildQuery(item: Item, rows: Row[], edits: Record<string, Edit>, f: Form, guest = false): object {
  const and: object[] = [], groups: object[] = []
  const filters: Record<string, { filters: Record<string, unknown> }> = {}
  const put = (group: string, key: string, v: unknown) => { (filters[group] ??= { filters: {} }).filters[key] = v }
  for (const r of rows) {
    const e = edits[r.id]
    if (!e?.on) continue
    const value = range(e, r.flip)
    if (r.path) { if (Object.keys(value).length) put(r.path[0], r.path[1], value); continue }
    const ids = f.anyKind && !guest ? r.any : r.ids
    if (guest && ids.length > 1) continue
    const list = ids.map((id) => ({ id, ...(Object.keys(value).length ? { value } : {}) }))
    if (list.length > 1) groups.push({ type: 'count', value: { min: 1 }, filters: list })
    else and.push(list[0]!)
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
      stats: [{ type: 'and', filters: and }, ...groups], ...(Object.keys(filters).length ? { filters } : {}),
    },
    sort: { price: 'asc' },
  }
}

/** Craftlanmayan eşyanın (gem, harita parçası, listeden seçilen unique) araması: adı, varsa tabanı ve gem seviyesi. */
export const plainQuery = (o: { type: string; name?: string | null; level?: number | null }, f: Pick<Form, 'status' | 'currency' | 'listed'>): object => ({
  query: {
    status: { option: f.status }, ...(o.name ? { name: o.name } : {}), type: o.type, stats: [{ type: 'and', filters: [] }],
    ...(f.currency || f.listed || o.level ? { filters: { ...(f.currency || f.listed ? { trade_filters: { filters: { ...(f.currency ? { price: { option: f.currency } } : {}), ...(f.listed ? { indexed: { option: f.listed } } : {}) } } } : {}), ...(o.level ? { misc_filters: { filters: { gem_level: { min: o.level } } } } : {}) } } : {}),
  },
  sort: { price: 'asc' },
})

export const BUILDS_PAGE = 'https://poe.ninja/poe2/builds/'
/**
 * poe.ninja'nın "hangi build'ler oynanıyor" sayfası, yalnızca tarayıcıda açmak için. Sitenin API belgesi build verisinin
 * başka uygulamalarca çekilmesini yasaklıyor. "HC SSF X" ligi orada "xhcssf" diye geçiyor.
 */
export function buildsUrl(league: string): string {
  const [, front = '', name = ''] = /^((?:(?:HC|SSF) )*)(.*)$/.exec(league.trim())!
  return BUILDS_PAGE + (name + front).toLowerCase().replace(/[^a-z0-9]/g, '')
}
/** Aramanın resmi sitedeki adresi; yalnızca TRADE_PAGE altını üretir. */
export function tradeUrl(league: string, query: unknown): string {
  const q = encodeURIComponent(JSON.stringify(query)).replace(/%3A/g, ':').replace(/%2C/g, ',').replace(/%5B/g, '[').replace(/%5D/g, ']')
  return `${TRADE_PAGE}${encodeURIComponent(league.trim() || 'Standard')}?q=${q}`
}
