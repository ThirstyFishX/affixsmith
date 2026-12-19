import { canVaalSocket, twoEnchants } from './abyss.ts'
import { affixes, canBeRare, families, groupsOf, normalPool, poolOf, rollable, slots, type AddOptions, type Roll } from './engine.ts'
import { T, s as plural } from './lang.ts'
import { CHAOTIC_OMENS, removable, sideOf, type Action } from './outcome.ts'
import { resolveSockets } from './sockets.ts'
import { LORDS } from './sources.ts'
import { inTurkish } from './turkish-names.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'

/**
 * Trial crafting: uses an item on a copy of yours and leaves the real one alone. Random results come from the same pool
 * as the percentages. Where the game gives no odds (Well of Souls, Vaal), every result counts as equally likely.
 */
export type Rand = () => number
export interface Trial { item: Item; /** What happened, in one line. */ text: string; /** Items used up. */ used: string[] }
export type VaalOutcome = 'none' | 'mods' | 'enchant' | 'socket' | /** Flasks and charms. */ 'quality'

const pick = <T>(list: T[], rand: Rand): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))]!
function weighted(list: Roll[], rand: Rand): ModDef | null {
  let x = rand() * list.reduce((s, r) => s + r.w, 0)
  for (const r of list) if ((x -= r.w) < 0) return r.mod
  return list.at(-1)?.mod ?? null
}
/** "(80-89)" -> "84(80-89)"; the way the game's advanced copy writes it. */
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
/** A Magic name ("Squire's Heavy Bow") is no longer right once the rarity changes. */
const named = (item: Item, rarity: Item['rarity']): Item => ({ ...item, rarity, name: item.name.includes(item.base) ? item.base : item.name })

const BASIC = /^(?:Greater |Perfect )?(Orb of Transmutation|Orb of Augmentation|Regal Orb|Orb of Alchemy|Exalted Orb|Chaos Orb|Orb of Annulment)$/
const BONE = /^(Gnawed|Preserved|Ancient|Altered) (Jawbone|Rib|Collarbone|Cranium|Vertebrae)$/
const UNSUPPORTED = ['Omen of Sanctification', 'Omen of the Blessed', 'Omen of Homogenising Exaltation', 'Omen of Homogenising Coronation', ...CHAOTIC_OMENS]

/** A Vaal Orb has other results on a Waystone than on gear, and the game text doesn't list them, so it can't be tried there. */
export const canTry = (a: Action, omens: ReadonlySet<string> = new Set(), item?: Item): boolean => !UNSUPPORTED.some((o) => omens.has(o)) && !(item?.baseDef?.k === 'Map' && a.name === 'Vaal Orb') &&
  (BASIC.test(a.name) || BONE.test(a.name) || ['Essence', 'Alloy', 'Delirium (Emotion)'].includes(a.group) && a.id !== 'bench:anoint' || ['Fracturing Orb', "Artificer's Orb", 'Divine Orb', 'Vaal Orb'].includes(a.name) || (a.id.startsWith('rune:')))

/** Returns the reason if it can't be used. */
export function tryAction(ds: Dataset, item: Item, a: Action, omens: ReadonlySet<string>, rand: Rand): Trial | string {
  const o = a.run(item, omens)
  if (o.blocked) return o.blocked
  if (!canTry(a, omens, item)) return T("trials don't support this one", 'bu eşya denemede desteklenmiyor')
  if (o.sure.length && o.sure.every((m) => m.l > item.ilvl)) return T(`the mod is level ${Math.min(...o.sure.map((m) => m.l))} and the item ${item.ilvl}, so it's not verified that you would get it`, `modun seviyesi ${Math.min(...o.sure.map((m) => m.l))}, itemin ${item.ilvl}; bu durumda geldiği doğrulanmadı`)
  const via = !omens.size ? a.name : inTurkish() ? [a.name, ...omens].join(' + ') : `${a.name} (${[...omens].map((x) => x.replace('Omen of ', '')).join(', ')})`
  const done = (next: Item, what: string): Trial => ({ item: next, text: `${via}: ${what}`, used: [a.name, ...[...omens].filter((o) => o !== 'Omen of Abyssal Echoes')] /* Echoes is used up by the reveal, which counts it */ })
  const only = sideOf(omens), minLevel = a.min ?? 0
  const kind = BASIC.exec(a.name)?.[1]

  if (kind === 'Orb of Transmutation') { const r = addMany(ds, named(item, 'Magic'), 1, rand, { minLevel }); return done(r.item, `+ ${r.got.join(', ')}`) }
  if (kind === 'Orb of Augmentation') { const r = addMany(ds, item, 1, rand, { minLevel }); return done(r.item, `+ ${r.got.join(', ')}`) }
  if (kind === 'Regal Orb') { const r = addMany(ds, named(item, 'Rare'), 1, rand, { minLevel, ...(only ? { only } : {}) }); return done(r.item, T(`now Rare, + ${r.got.join(', ')}`, `Rare oldu, + ${r.got.join(', ')}`)) }
  if (kind === 'Exalted Orb') { const r = addMany(ds, item, omens.has('Omen of Greater Exaltation') ? 2 : 1, rand, { minLevel, ...(only ? { only } : {}) }); return done(r.item, `+ ${r.got.join(', + ')}`) }
  if (kind === 'Orb of Alchemy') {
    const bare = without(named(item, 'Rare'), affixes(item))
    if (!only) { const r = addMany(ds, bare, 4, rand); return done(r.item, T('now Rare with 4 mods', '4 modla Rare oldu')) }
    const max = slots(bare)[only].max, one = addMany(ds, bare, max, rand, { only }), two = addMany(ds, one.item, 4 - max, rand, { only: only === 'p' ? 's' : 'p' })
    return done(two.item, T(`now Rare with 4 mods (${max} ${sideWord(only).toLowerCase()}${max === 1 ? '' : 'es'})`, `4 modla Rare oldu (${max} ${sideWord(only)})`))
  }
  if (kind === 'Chaos Orb') { const gone = drop(o.removes, rand), r = addMany(ds, without(item, [gone]), 1, rand, { minLevel }); return done(r.item, `− ${first(gone)}, + ${r.got.join(', ')}`) }
  if (kind === 'Orb of Annulment') {
    const left = o.removes.map((r) => r.mod), gone: ItemMod[] = []
    for (let i = 0; i < (omens.has('Omen of Greater Annulment') ? 2 : 1) && left.length; i++) gone.push(...left.splice(Math.floor(rand() * left.length), 1))
    return done(without(item, gone), `− ${gone.map(first).join(', − ')}`)
  }
  if (o.sure.length) { // essence, alloy, emotion
    const text = ds.currencies[a.name]?.d ?? ''
    // The removed mod has to make room on the new mod's side: the mark can be a prefix or a suffix and goes where there is room.
    const ways = (o.removes.length ? o.removes.map((r) => r.mod) : [null]).flatMap((gone) => {
      const base = gone ? without(item, [gone]) : named(item, 'Rare'), s = slots(base), taken = groupsOf(affixes(base))
      const defs = o.sure.filter((m) => m.t && s[m.t].open && !m.g.some((g) => taken.has(g)))
      return defs.length ? [{ gone, base, defs }] : []
    })
    if (!ways.length) return T('there is no free slot for this mod', 'bu modun geleceği boş yer yok')
    const { gone, base, defs } = pick(ways, rand), def = pick(defs, rand)
    const mod = made(def, rand, { crafted: /\bCrafted\b/.test(text), fractured: /\bFractured\b/.test(text) })
    return done({ ...base, mods: [...base.mods, mod] }, `${gone ? `− ${first(gone)}, ` : ''}+ ${first(mod)}`)
  }
  if (BONE.test(a.name)) return done(...desecrate(item, a.name, omens, o.removes, rand))
  if (a.name === 'Fracturing Orb') {
    const hit = pick(affixes(item).filter((m) => !m.desecrated && !m.pending), rand)
    return done({ ...item, mods: item.mods.map((m) => (m === hit ? { ...m, fractured: true } : m)) }, T(`locked ${first(hit)}`, `kilitlendi: ${first(hit)}`))
  }
  if (a.name === "Artificer's Orb") return done({ ...item, sockets: item.sockets + 1 }, T(`now ${item.sockets + 1} socket${plural(item.sockets + 1)}`, `socket ${item.sockets + 1} oldu`))
  if (a.name === 'Divine Orb') return done({ ...item, mods: item.mods.map((m) => (m.def && !m.fractured && !m.pending ? { ...m, lines: rollText(m.def.x, rand).split('\n') } : m)) }, T('values rerolled', 'değerler yeniden atıldı'))
  if (a.id.startsWith('rune:')) {
    const sk = resolveSockets(ds, item), used = sk.options[0]?.length ?? (item.runes.length ? item.sockets : 0)
    if (used >= item.sockets) return T("no empty socket, and a trial doesn't replace a rune that is already in", 'boş socket yok; deneme, takılı rune\'un üstüne yazmaz')
    return done({ ...item, runes: [...item.runes, ...o.gives] }, T(`socketed, ${o.gives.join(' / ')}`, `takıldı: ${o.gives.join(' / ')}`))
  }
  return tryVaal(ds, item, pick(vaalOutcomes(ds, item), rand), rand)
}

function desecrate(item: Item, name: string, omens: ReadonlySet<string>, removes: { mod: ItemMod; p: number }[], rand: Rand): [Item, string] {
  const lord = LORDS.find(([, omen]) => omens.has(omen))?.[0] ?? null
  const bone = { min: name.startsWith('Ancient') ? 40 : 0, lord, altered: name.startsWith('Altered') }
  const hidden = (affix: Affix): ItemMod => ({ kind: affix === 'p' ? 'prefix' : 'suffix', affix, name: null, tier: null, lines: [T(`Unrevealed Desecrated ${sideWord(affix)}`, `Açılmamış Desecrated ${sideWord(affix)}`)], fractured: false, desecrated: true, crafted: false, pending: true, def: null, bone })
  if (omens.has('Omen of Putrefaction')) {
    const bare = { ...without(item, removable(item)), corrupted: true }, s = slots(bare)
    const mods = (['p', 's'] as const).flatMap((a) => Array.from({ length: s[a].open }, () => hidden(a)))
    return [{ ...bare, mods: [...bare.mods, ...mods] }, T(`all mods gone, ${mods.length} unrevealed mod${plural(mods.length)} added, the item is corrupted`, `tüm modlar gitti, ${mods.length} kapalı mod geldi, item corrupted oldu`)]
  }
  const gone = removes.length ? drop(removes, rand) : null
  const next = gone ? without(item, [gone]) : item, s = slots(next), asked = sideOf(omens)
  const open = (['p', 's'] as const).filter((a) => s[a].open)
  const side = asked ?? (gone ? gone.affix! : pick(open, rand))
  return [{ ...next, mods: [...next.mods, hidden(side)] }, T(`${gone ? `− ${first(gone)}, ` : ''}+ unrevealed ${sideWord(side)}`, `${gone ? `− ${first(gone)}, ` : ''}+ kapalı ${sideWord(side)}`)]
}

const wells = new WeakMap<Dataset, Map<string, { own: ModDef[]; normal: { mod: ModDef; w: number; p: number }[][] }>>()
/** Well of Souls: three choices for this unrevealed mod. How often special mods come up compared to normal ones isn't known, so every mod type counts the same and its tier is drawn by weight. */
export function revealOptions(ds: Dataset, item: Item, mod: ItemMod, rand: Rand): ModDef[] {
  const b = mod.bone ?? { min: 0, lord: null, altered: false }
  const taken = groupsOf(affixes(item).filter((m) => m !== mod)), free = (m: ModDef) => !m.g.some((g) => taken.has(g))
  // The pool stays the same for a base, item level and side; only the groups of the other mods on the item are filtered each time.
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
  if (!canBeRare(item)) return ['quality']
  const hasEnchant = poolOf(ds, item).corrupted.length > 0
  if (twoEnchants(item) && hasEnchant) return ['enchant']
  return ['none', ...(item.rarity !== 'Unique' && removable(item).length ? ['mods' as const] : []), ...(hasEnchant ? ['enchant' as const] : []), ...(canVaalSocket(item.baseDef!.k) ? ['socket' as const] : [])]
}
export function tryVaal(ds: Dataset, item: Item, outcome: VaalOutcome, rand: Rand): Trial {
  const next: Item = { ...item, corrupted: true }, used = ['Vaal Orb']
  if (outcome === 'quality') {
    const was = item.quality?.value ?? 0, value = Math.max(0, Math.min(23, was + Math.round(rand() * 20) - 10))
    return { item: { ...next, quality: { value, type: item.quality?.type ?? null } }, text: T(`Vaal Orb: quality ${was}% → ${value}%`, `Vaal Orb: quality %${was} → %${value}`), used }
  }
  if (outcome === 'socket') return { item: { ...next, sockets: item.sockets + 1 }, text: T(`Vaal Orb: +1 socket (${item.sockets + 1})`, `Vaal Orb: +1 socket (${item.sockets + 1})`), used }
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
    return { item: r.item, text: T(`Vaal Orb: ${gone.length} mod${plural(gone.length)} replaced, + ${r.got.join(', + ')}`, `Vaal Orb: ${gone.length} mod değişti, + ${r.got.join(', + ')}`), used }
  }
  return { item: next, text: T('Vaal Orb: nothing changed, the item is corrupted', 'Vaal Orb: hiçbir şey değişmedi, item corrupted oldu'), used }
}
