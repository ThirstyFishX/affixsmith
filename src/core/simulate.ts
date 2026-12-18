import { canVaalSocket, twoEnchants } from './abyss.ts'
import { affixes, families, groupsOf, normalPool, poolOf, rollable, slots, type AddOptions, type Roll } from './engine.ts'
import { CHAOTIC_OMENS, removable, sideOf, type Action } from './outcome.ts'
import { resolveSockets } from './sockets.ts'
import { LORDS } from './sources.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'

/**
 * Craft denemesi: gerçek iteme dokunmadan bir eşyayı itemin kopyasına uygular. Rastgele sonuçlar, yüzdelerle aynı
 * havuzdan çekilir. Oyunun şansını vermediği yerlerde (Well of Souls, Vaal) eşit ihtimal varsayılır.
 */
export type Rand = () => number
export interface Trial { item: Item; /** Ne oldu: günlük satırı. */ text: string; /** Harcanan eşyalar. */ used: string[] }
export type VaalOutcome = 'none' | 'mods' | 'enchant' | 'socket'

const pick = <T>(list: T[], rand: Rand): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))]!
function weighted(list: Roll[], rand: Rand): ModDef | null {
  let x = rand() * list.reduce((s, r) => s + r.w, 0)
  for (const r of list) if ((x -= r.w) < 0) return r.mod
  return list.at(-1)?.mod ?? null
}
/** "(80-89)" -> "84(80-89)"; oyunun gelişmiş kopyasındaki yazım. */
export const rollText = (x: string, rand: Rand): string => x.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (all, a: string, b: string) => {
  const d = Math.max(...[a, b].map((s) => (s.split('.')[1] ?? '').length)), k = 10 ** d, lo = Math.min(+a, +b) * k, hi = Math.max(+a, +b) * k
  return `${(Math.round(lo + rand() * (hi - lo)) / k).toFixed(d)}${all}`
})
const made = (def: ModDef, rand: Rand, more: Partial<ItemMod> = {}): ItemMod => ({ kind: def.t === 'p' ? 'prefix' : 'suffix', affix: def.t, name: def.n, tier: null, lines: rollText(def.x, rand).split('\n'), fractured: false, desecrated: false, crafted: false, pending: false, def, ...more })
const first = (m: ItemMod) => m.lines.join(' / ').replace(/\(-?[\d.]+--?[\d.]+\)/g, '')
const without = (item: Item, gone: ItemMod[]): Item => ({ ...item, mods: item.mods.filter((m) => !gone.includes(m)) })
const sideWord = (a: Affix) => (a === 'p' ? 'Prefix' : 'Suffix')

function add(ds: Dataset, item: Item, rand: Rand, o: AddOptions = {}): { item: Item; mod: ItemMod | null } {
  const def = weighted(rollable(ds, item, { ...o, keep: affixes(item) }), rand)
  if (!def) return { item, mod: null }
  const mod = made(def, rand)
  return { item: { ...item, mods: [...item.mods, mod] }, mod }
}
function addMany(ds: Dataset, item: Item, count: number, rand: Rand, o: AddOptions = {}): { item: Item; got: string[] } {
  const got: string[] = []
  for (let i = 0; i < count; i++) { const r = add(ds, item, rand, o); if (!r.mod) break; item = r.item; got.push(first(r.mod)) }
  return { item, got }
}
function drop(list: { mod: ItemMod; p: number }[], rand: Rand): ItemMod { return pick(list.map((r) => r.mod), rand) }
/** Magic adı ("Squire's Heavy Bow") rarity değişince geçersizleşir. */
const named = (item: Item, rarity: Item['rarity']): Item => ({ ...item, rarity, name: item.name.includes(item.base) ? item.base : item.name })

const BASIC = /^(?:Greater |Perfect )?(Orb of Transmutation|Orb of Augmentation|Regal Orb|Orb of Alchemy|Exalted Orb|Chaos Orb|Orb of Annulment)$/
const BONE = /^(Gnawed|Preserved|Ancient|Altered) (Jawbone|Rib|Collarbone|Cranium|Vertebrae)$/
const UNSUPPORTED = ['Omen of Sanctification', 'Omen of the Blessed', 'Omen of Homogenising Exaltation', 'Omen of Homogenising Coronation', ...CHAOTIC_OMENS]

/** Waystone'da Vaal Orb'un sonuçları itemdekinden farklı ve oyun metninde yok; o yüzden denenmez. */
export const canTry = (a: Action, omens: ReadonlySet<string> = new Set(), item?: Item): boolean => !UNSUPPORTED.some((o) => omens.has(o)) && !(item?.baseDef?.k === 'Map' && a.name === 'Vaal Orb') &&
  (BASIC.test(a.name) || BONE.test(a.name) || ['Essence', 'Alloy', 'Delirium (Emotion)'].includes(a.group) && a.id !== 'bench:anoint' || ['Fracturing Orb', "Artificer's Orb", 'Divine Orb', 'Vaal Orb'].includes(a.name) || (a.id.startsWith('rune:')))

/** Uygulanamıyorsa neden uygulanamadığını döndürür. */
export function tryAction(ds: Dataset, item: Item, a: Action, omens: ReadonlySet<string>, rand: Rand): Trial | string {
  const o = a.run(item, omens)
  if (o.blocked) return o.blocked
  if (!canTry(a, omens, item)) return 'bu eşya denemede desteklenmiyor'
  if (o.sure.length && o.sure.every((m) => m.l > item.ilvl)) return `modun seviyesi ${Math.min(...o.sure.map((m) => m.l))}, itemin ${item.ilvl}; bu durumda geldiği doğrulanmadı`
  const via = omens.size ? `${a.name} (${[...omens].map((x) => x.replace('Omen of ', '')).join(', ')})` : a.name
  const done = (next: Item, what: string): Trial => ({ item: next, text: `${via}: ${what}`, used: [a.name, ...[...omens].filter((o) => o !== 'Omen of Abyssal Echoes')] /* Echoes açarken harcanır, reveal sayar */ })
  const only = sideOf(omens), minLevel = a.min ?? 0
  const kind = BASIC.exec(a.name)?.[1]

  if (kind === 'Orb of Transmutation') { const r = addMany(ds, named(item, 'Magic'), 1, rand, { minLevel }); return done(r.item, `+ ${r.got.join(', ')}`) }
  if (kind === 'Orb of Augmentation') { const r = addMany(ds, item, 1, rand, { minLevel }); return done(r.item, `+ ${r.got.join(', ')}`) }
  if (kind === 'Regal Orb') { const r = addMany(ds, named(item, 'Rare'), 1, rand, { minLevel, ...(only ? { only } : {}) }); return done(r.item, `Rare oldu, + ${r.got.join(', ')}`) }
  if (kind === 'Exalted Orb') { const r = addMany(ds, item, omens.has('Omen of Greater Exaltation') ? 2 : 1, rand, { minLevel, ...(only ? { only } : {}) }); return done(r.item, `+ ${r.got.join(', + ')}`) }
  if (kind === 'Orb of Alchemy') {
    const bare = without(named(item, 'Rare'), affixes(item))
    if (!only) { const r = addMany(ds, bare, 4, rand); return done(r.item, '4 modla Rare oldu') }
    const max = slots(bare)[only].max, one = addMany(ds, bare, max, rand, { only }), two = addMany(ds, one.item, 4 - max, rand, { only: only === 'p' ? 's' : 'p' })
    return done(two.item, `4 modla Rare oldu (${max} ${sideWord(only)})`)
  }
  if (kind === 'Chaos Orb') { const gone = drop(o.removes, rand), r = addMany(ds, without(item, [gone]), 1, rand, { minLevel }); return done(r.item, `− ${first(gone)}, + ${r.got.join(', ')}`) }
  if (kind === 'Orb of Annulment') {
    const left = o.removes.map((r) => r.mod), gone: ItemMod[] = []
    for (let i = 0; i < (omens.has('Omen of Greater Annulment') ? 2 : 1) && left.length; i++) gone.push(...left.splice(Math.floor(rand() * left.length), 1))
    return done(without(item, gone), `− ${gone.map(first).join(', − ')}`)
  }
  if (o.sure.length) { // essence, alloy, emotion
    const text = ds.currencies[a.name]?.d ?? ''
    // Silinen mod, gelen modun tarafında yer açmalı: "prefix veya suffix" olabilen işaret, boşalan tarafa gelir.
    const ways = (o.removes.length ? o.removes.map((r) => r.mod) : [null]).flatMap((gone) => {
      const base = gone ? without(item, [gone]) : named(item, 'Rare'), s = slots(base), taken = groupsOf(affixes(base))
      const defs = o.sure.filter((m) => m.t && s[m.t].open && !m.g.some((g) => taken.has(g)))
      return defs.length ? [{ gone, base, defs }] : []
    })
    if (!ways.length) return 'bu modun geleceği boş yer yok'
    const { gone, base, defs } = pick(ways, rand), def = pick(defs, rand)
    const mod = made(def, rand, { crafted: /\bCrafted\b/.test(text), fractured: /\bFractured\b/.test(text) })
    return done({ ...base, mods: [...base.mods, mod] }, `${gone ? `− ${first(gone)}, ` : ''}+ ${first(mod)}`)
  }
  if (BONE.test(a.name)) return done(...desecrate(item, a.name, omens, o.removes, rand))
  if (a.name === 'Fracturing Orb') {
    const hit = pick(affixes(item).filter((m) => !m.desecrated && !m.pending), rand)
    return done({ ...item, mods: item.mods.map((m) => (m === hit ? { ...m, fractured: true } : m)) }, `kilitlendi: ${first(hit)}`)
  }
  if (a.name === "Artificer's Orb") return done({ ...item, sockets: item.sockets + 1 }, `soket ${item.sockets + 1} oldu`)
  if (a.name === 'Divine Orb') return done({ ...item, mods: item.mods.map((m) => (m.def && !m.fractured && !m.pending ? { ...m, lines: rollText(m.def.x, rand).split('\n') } : m)) }, 'değerler yeniden atıldı')
  if (a.id.startsWith('rune:')) {
    const sk = resolveSockets(ds, item), used = sk.options[0]?.length ?? (item.runes.length ? item.sockets : 0)
    if (used >= item.sockets) return 'boş soket yok; deneme, takılı rünün üstüne yazmaz'
    return done({ ...item, runes: [...item.runes, ...o.gives] }, `takıldı: ${o.gives.join(' / ')}`)
  }
  return tryVaal(ds, item, pick(vaalOutcomes(ds, item), rand), rand)
}

function desecrate(item: Item, name: string, omens: ReadonlySet<string>, removes: { mod: ItemMod; p: number }[], rand: Rand): [Item, string] {
  const lord = LORDS.find(([, omen]) => omens.has(omen))?.[0] ?? null
  const bone = { min: name.startsWith('Ancient') ? 40 : 0, lord, altered: name.startsWith('Altered') }
  const hidden = (affix: Affix): ItemMod => ({ kind: affix === 'p' ? 'prefix' : 'suffix', affix, name: null, tier: null, lines: [`Açılmamış Desecrated ${sideWord(affix)}`], fractured: false, desecrated: true, crafted: false, pending: true, def: null, bone })
  if (omens.has('Omen of Putrefaction')) {
    const bare = { ...without(item, removable(item)), corrupted: true }, s = slots(bare)
    const mods = (['p', 's'] as const).flatMap((a) => Array.from({ length: s[a].open }, () => hidden(a)))
    return [{ ...bare, mods: [...bare.mods, ...mods] }, `tüm modlar gitti, ${mods.length} kapalı mod geldi, item corrupted oldu`]
  }
  const gone = removes.length ? drop(removes, rand) : null
  const next = gone ? without(item, [gone]) : item, s = slots(next), asked = sideOf(omens)
  const open = (['p', 's'] as const).filter((a) => s[a].open)
  const side = asked ?? (gone ? gone.affix! : pick(open, rand))
  return [{ ...next, mods: [...next.mods, hidden(side)] }, `${gone ? `− ${first(gone)}, ` : ''}+ kapalı ${sideWord(side)}`]
}

const wells = new WeakMap<Dataset, Map<string, { own: ModDef[]; normal: { mod: ModDef; w: number; p: number }[][] }>>()
/** Well of Souls: bu kapalı mod için üç seçenek. Özel ve normal modların birbirine oranı bilinmediği için tür başına eşit, türün kademesi ağırlığına göre çekilir. */
export function revealOptions(ds: Dataset, item: Item, mod: ItemMod, rand: Rand): ModDef[] {
  const b = mod.bone ?? { min: 0, lord: null, altered: false }
  const taken = groupsOf(affixes(item).filter((m) => m !== mod)), free = (m: ModDef) => !m.g.some((g) => taken.has(g))
  // Havuz aynı taban, item level ve tarafta değişmez; yalnızca itemdeki diğer modların grupları her seferinde elenir.
  const memo = wells.get(ds) ?? wells.set(ds, new Map()).get(ds)!, key = `${item.base}|${item.ilvl}|${mod.affix}|${b.min}|${b.altered}`
  let well = memo.get(key)
  if (!well) {
    const pool = poolOf(ds, item), fits = (m: ModDef) => m.t === mod.affix && m.l <= item.ilvl && m.l >= b.min
    const weight = new Map(normalPool(ds, item).map(([i, w]) => [ds.mods[i]!, w || 1] as const))
    well = { own: [...(b.altered ? pool.breach : []), ...pool.desecrated].map((i) => ds.mods[i]!).filter(fits), normal: families(ds, item, [...weight.keys()].filter(fits)).map((f) => f.tiers.map((t) => ({ mod: t.mod, w: weight.get(t.mod)!, p: 0 }))) }
    memo.set(key, well)
  }
  const own = well.own.filter(free), normal = well.normal.filter((f) => free(f[0]!.mod))
  const out: ModDef[] = []
  const take = (from: ModDef[]) => { const left = from.filter((m) => !out.some((x) => x.g.some((g) => m.g.includes(g)))); if (left.length) out.push(pick(left, rand)) }
  if (b.lord) take(own.filter((m) => m.n.includes(b.lord!)))
  while (out.length < 3) {
    const before = out.length
    take([...own, ...normal.map((f) => weighted(f, rand)!)])
    if (out.length === before) break
  }
  return out
}
export const reveal = (item: Item, mod: ItemMod, def: ModDef, rand: Rand, rerolled = false): Trial => {
  const next = made(def, rand, { desecrated: true })
  return { item: { ...item, mods: item.mods.map((m) => (m === mod ? next : m)) }, text: `Well of Souls: ${first(next)}`, used: rerolled ? ['Omen of Abyssal Echoes'] : [] }
}

export function vaalOutcomes(ds: Dataset, item: Item): VaalOutcome[] {
  const hasEnchant = poolOf(ds, item).corrupted.length > 0
  if (twoEnchants(item) && hasEnchant) return ['enchant']
  return ['none', ...(item.rarity !== 'Unique' && removable(item).length ? ['mods' as const] : []), ...(hasEnchant ? ['enchant' as const] : []), ...(canVaalSocket(item.baseDef!.k) ? ['socket' as const] : [])]
}
export function tryVaal(ds: Dataset, item: Item, outcome: VaalOutcome, rand: Rand): Trial {
  const next: Item = { ...item, corrupted: true }, used = ['Vaal Orb']
  if (outcome === 'socket') return { item: { ...next, sockets: item.sockets + 1 }, text: `Vaal Orb: +1 soket (${item.sockets + 1})`, used }
  if (outcome === 'enchant') {
    const pool = poolOf(ds, item).corrupted.map((i) => ds.mods[i]!), got: ModDef[] = []
    for (let i = 0; i < (twoEnchants(item) ? 2 : 1); i++) { const left = pool.filter((m) => !got.some((g) => g.g.some((x) => m.g.includes(x)))); if (left.length) got.push(pick(left, rand)) }
    const lines = got.flatMap((m) => rollText(m.x, rand).split('\n'))
    return { item: { ...next, extras: [...item.extras, ...lines] }, text: `Vaal Orb: enchant, ${lines.join(' / ').replace(/\(-?[\d.]+--?[\d.]+\)/g, '')}`, used }
  }
  if (outcome === 'mods') {
    const left = removable(item), gone: ItemMod[] = []
    for (let i = 1 + Math.floor(rand() * 3); i > 0 && left.length; i--) gone.push(...left.splice(Math.floor(rand() * left.length), 1))
    const r = addMany(ds, without(next, gone), gone.length, rand)
    return { item: r.item, text: `Vaal Orb: ${gone.length} mod değişti, + ${r.got.join(', + ')}`, used }
  }
  return { item: next, text: 'Vaal Orb: hiçbir şey değişmedi, item corrupted oldu', used }
}
