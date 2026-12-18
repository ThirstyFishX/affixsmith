import type { Affix, Dataset, Item, ItemMod, ModDef, Pool } from './types.ts'

export interface Slots { max: number; used: number; open: number }
export interface Roll { mod: ModDef; w: number; p: number }

export const WEAPONS = new Set(['Claw', 'Dagger', 'Wand', 'One Hand Sword', 'One Hand Axe', 'One Hand Mace', 'Sceptre', 'Spear', 'Flail', 'Bow', 'Staff', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Warstaff', 'Crossbow', 'TrapTool', 'Talisman'])
export const ARMOURS = new Set(['Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Targe', 'Buckler', 'CrestShield', 'Focus'])
const MAGIC_ONLY = new Set(['LifeFlask', 'ManaFlask', 'UtilityFlask'])

export const poolOf = (ds: Dataset, item: Item): Pool => ds.pools[item.baseDef!.p]!
export const affixes = (item: Item): ItemMod[] => item.mods.filter((m) => m.affix)
export const canBeRare = (item: Item): boolean => !MAGIC_ONLY.has(item.baseDef!.k)

/** Rarity'nin izin verdiği ön/son ek sayısı (jewel rare: 2/2) ve "+1 Suffix Modifier allowed" gibi değişiklikler. */
export function maxSlots(item: Item, rarity = item.rarity): Record<Affix, number> {
  const base = rarity === 'Magic' ? 1 : rarity === 'Rare' ? (item.baseDef!.k === 'Jewel' ? 2 : 3) : 0
  const max = { p: base, s: base }
  if (base) for (const l of [...item.mods.flatMap((m) => m.lines), ...item.runes]) {
    const c = /^([+-]\d+) (Prefix|Suffix) Modifiers? allowed/i.exec(l)
    if (c) max[c[2]!.toLowerCase() === 'prefix' ? 'p' : 's'] += Number(c[1])
  }
  return { p: Math.max(0, max.p), s: Math.max(0, max.s) }
}

export function slots(item: Item, rarity = item.rarity, mods = affixes(item)): Record<Affix, Slots> {
  const max = maxSlots(item, rarity)
  const one = (a: Affix): Slots => {
    const used = mods.filter((m) => m.affix === a).length
    return { max: Math.max(max[a], used), used, open: Math.max(0, max[a] - used) }
  }
  return { p: one('p'), s: one('s') }
}

/** Takılı "Can roll Berserking modifiers" rünlerinin havuza eklediği modlar (ağırlıkları bilinmez). */
export function unlocked(ds: Dataset, item: Item): number[] {
  const pool = poolOf(ds, item)
  return item.runes.flatMap((l) => pool.unlock[/^Can roll (.+) modifiers$/.exec(l)?.[1]?.toLowerCase() ?? ''] ?? [])
}

/** Itemin şu anda alabileceği normal havuz; rünle açılanlar 0 (bilinmeyen) ağırlıkla sona eklenir. */
export const normalPool = (ds: Dataset, item: Item): [mod: number, weight: number][] => [...poolOf(ds, item).normal, ...unlocked(ds, item).map((i): [number, number] => [i, 0])]

/** Aynı statın farklı tier'ları aynı ailedir (grup + stat kimlikleri + ön/son ek). */
export const family = (m: ModDef): string => `${m.t}|${m.g.join(',')}|${m.s.map((s) => s[0]).join('+')}`
export const groupsOf = (mods: ItemMod[]): Set<string> => new Set(mods.flatMap((m) => m.def?.g ?? []))

export interface AddOptions {
  /** Item'de kalacak modlar (chaos gibi önce silen işlemler için). */
  keep?: ItemMod[]
  rarity?: Item['rarity']
  minLevel?: number
  only?: Affix
  sameTypeAsExisting?: boolean
  /** Slot kontrolünü yapma: "bu tabana hiç gelebilir mi" sorusu için. */
  ignoreSlots?: boolean
}

/**
 * Rastgele bir mod eklendiğinde gelebilecekler ve olasılıkları.
 * Kurallar: item level, dolu slot, grup çakışması, Minimum Modifier Level. Oyun metni: minimumun altındaki
 * modlar elenir, ancak bir mod türü tamamen elenecekse en yüksek tier'ı kalır.
 */
export function rollable(ds: Dataset, item: Item, o: AddOptions = {}): Roll[] {
  const keep = o.keep ?? affixes(item)
  const sl = slots(item, o.rarity ?? item.rarity, keep)
  const taken = groupsOf(keep)
  const tags = o.sameTypeAsExisting ? new Set(keep.flatMap((m) => m.def?.tags ?? []).filter((t) => t !== 'resource')) : null // "resource" oyunda görünmeyen bir etiket
  const pool = normalPool(ds, item)
  const known = pool.map((x) => x[1]).filter(Boolean).sort((a, b) => a - b)
  const fallback = known[known.length >> 1] ?? 1000

  let list = pool.map(([i, w]) => ({ mod: ds.mods[i]!, w: w || fallback, p: 0 })).filter(({ mod }) =>
    mod.l <= item.ilvl && (!o.only || mod.t === o.only) && (o.ignoreSlots || sl[mod.t!].open > 0) &&
    !mod.g.some((g) => taken.has(g)) && (!tags || mod.tags.some((t) => tags.has(t))))

  if (o.minLevel) {
    const top = new Map<string, number>()
    for (const r of list) top.set(family(r.mod), Math.max(top.get(family(r.mod)) ?? 0, r.mod.l))
    list = list.filter(({ mod }) => mod.l >= o.minLevel! || mod.l === top.get(family(mod)))
  }
  const total = list.reduce((s, r) => s + r.w, 0)
  for (const r of list) r.p = r.w / total
  return list
}

const asItemMod = (def: ModDef): ItemMod => ({ kind: def.t === 'p' ? 'prefix' : 'suffix', affix: def.t, name: def.n, tier: null, lines: [], fractured: false, desecrated: false, crafted: false, pending: false, def })

/** Tekrarlanabilir rastgelelik: aynı item her zaman aynı yüzdeyi göstersin. */
function rng(seed: number): () => number {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/**
 * Art arda `count` mod eklenince her modun sonuçta bulunma olasılığı.
 * Tek mod için kesin; birden çok mod için her adımın koşullu olasılıkları örnekleme ile ortalanır.
 */
export function rollMany(ds: Dataset, item: Item, count: number, o: AddOptions = {}): Roll[] {
  if (count <= 1) return rollable(ds, item, o)
  const sum = new Map<ModDef, Roll>()
  const runs = 300
  const rand = rng(1234567)
  for (let i = 0; i < runs; i++) {
    const keep = [...(o.keep ?? affixes(item))]
    for (let n = 0; n < count; n++) {
      const list = rollable(ds, item, { ...o, keep })
      if (!list.length) break
      let x = rand(), hit = list.at(-1)!
      for (const r of list) {
        const prev = sum.get(r.mod)
        prev ? (prev.p += r.p / runs) : sum.set(r.mod, { ...r, p: r.p / runs })
        if (x >= 0 && (x -= r.p) < 0) hit = r
      }
      keep.push(asItemMod(hit.mod))
    }
  }
  return [...sum.values()]
}

/** Önce `removable` içinden eşit olasılıkla biri silinir, sonra bir mod eklenir. */
export function rollAfterRemoval(ds: Dataset, item: Item, removable: ItemMod[], o: AddOptions = {}): Roll[] {
  const sum = new Map<ModDef, Roll>()
  for (const gone of removable) {
    for (const r of rollable(ds, item, { ...o, keep: affixes(item).filter((m) => m !== gone) })) {
      const prev = sum.get(r.mod)
      prev ? (prev.p += r.p / removable.length) : sum.set(r.mod, { ...r, p: r.p / removable.length })
    }
  }
  return [...sum.values()]
}

export interface Tier { mod: ModDef; tier: number; p: number; locked: boolean }
export interface Family { key: string; affix: Affix; label: string; tags: string[]; p: number; tiers: Tier[]; have: ItemMod | null }

/** Tabana gelebilecek tüm mod aileleri; tier numarası 1 = en yüksek. Iteme gerçekten gelip gelemeyeceğini `reachAll` söyler: o, kullanılan eşyaya bağlıdır. */
export function families(ds: Dataset, item: Item, defs = normalPool(ds, item).map((x) => ds.mods[x[0]]!), rolls: Roll[] = []): Family[] {
  const prob = new Map(rolls.map((r) => [r.mod, r.p]))
  const taken = new Map(affixes(item).flatMap((m) => (m.def?.g ?? []).map((g) => [g, m] as const)))
  const by = new Map<string, ModDef[]>()
  for (const m of defs) (by.get(family(m)) ?? by.set(family(m), []).get(family(m))!).push(m)
  return [...by].map(([key, mods]) => {
    mods.sort((a, b) => b.l - a.l)
    const tiers = mods.map((mod, i) => ({ mod, tier: i + 1, p: prob.get(mod) ?? 0, locked: mod.l > item.ilvl }))
    const top = mods[0]!
    const clash = top.g.map((g) => taken.get(g)).find(Boolean) ?? null
    const have = clash?.def && family(clash.def) === key ? clash : null
    return { key, affix: top.t!, label: top.x.replace(/\(-?[\d.]+--?[\d.]+\)/g, '#').replace(/\n/g, ' / '), tags: top.tags, p: tiers.reduce((s, t) => s + t.p, 0), tiers, have }
  }).sort((a, b) => b.p - a.p || a.label.localeCompare(b.label))
}
