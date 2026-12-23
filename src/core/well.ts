import { families, poolOf, weights } from './engine.ts'
import { LORDS } from './sources.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'

/** What was used for an unrevealed Desecrated mod decides what it can turn into. */
export type Bone = NonNullable<ItemMod['bone']>
export const boneOf = (name: string, omens: Iterable<string>): Bone => {
  const on = new Set(omens)
  return { min: name.startsWith('Ancient') ? 40 : 0, lord: LORDS.find(([, omen]) => on.has(omen))?.[0] ?? null, altered: name.startsWith('Altered') }
}

/** One of the things that can be offered: a desecration-only mod, or a kind of normal mod, whose tier is drawn by weight. */
interface Entry { own: boolean; tiers: { mod: ModDef; w: number; p: number }[] }
const pools = new WeakMap<Dataset, Map<string, Entry[]>>(), odds = new WeakMap<Dataset, Map<string, ReadonlyMap<ModDef, number>>>()
const memo = <V>(all: WeakMap<Dataset, Map<string, V>>, ds: Dataset, key: string, make: () => V): V => {
  const own = all.get(ds) ?? all.set(ds, new Map()).get(ds)!
  let v = own.get(key)
  if (v === undefined) { if (own.size > 4000) own.clear(); own.set(key, v = make()) }
  return v
}
const keyOf = (item: Item, side: Affix, b: Bone): string => `${item.base}|${item.ilvl}|${item.runes.filter((r) => r.startsWith('Can roll')).join()}|${side}|${b.min}|${b.altered}`

/** Everything the Well of Souls can offer on this side of an item without other mods. */
export const wellPool = (ds: Dataset, item: Item, side: Affix, b: Bone): readonly Entry[] => memo(pools, ds, keyOf(item, side, b), () => {
  const pool = poolOf(ds, item), can = (m: ModDef) => m.t === side && m.l <= item.ilvl && m.l >= b.min, weight = new Map(weights(ds, item).map((x) => [x.mod, x.w]))
  return [
    ...[...(b.altered ? pool.breach : []), ...pool.desecrated].map((i) => ds.mods[i]!).filter(can).map((mod): Entry => ({ own: true, tiers: [{ mod, w: 1, p: 1 }] })),
    ...families(ds, item, [...weight.keys()].filter(can)).map((f): Entry => { const all = f.tiers.reduce((s, t) => s + weight.get(t.mod)!, 0); return { own: false, tiers: f.tiers.map((t) => ({ mod: t.mod, w: weight.get(t.mod)!, p: weight.get(t.mod)! / all })) } }),
  ]
})

/**
 * The chance of each mod to be one of the three options, the way the trial draws them (simulate.ts): every kind counts the same, because
 * the game doesn't say how likely they are, and two options never share a group. With the omen of a lord one of the three is from that lord.
 * taken: the groups of the mods that are already on the item.
 */
export function wellOdds(ds: Dataset, item: Item, side: Affix, b: Bone, taken: Iterable<string>): ReadonlyMap<ModDef, number> {
  const there = [...new Set(taken)].sort()
  return memo(odds, ds, `${keyOf(item, side, b)}|${b.lord}|${there.join()}`, () => {
    const no = new Set(there), list = wellPool(ds, item, side, b).filter((e) => !e.tiers[0]!.mod.g.some((g) => no.has(g))), n = list.length, p = new Float64Array(n)
    const clash = list.map((x) => list.map((y) => x === y || x.tiers[0]!.mod.g.some((g) => y.tiers[0]!.mod.g.includes(g))))
    const all = list.map((_, i) => i), lords = b.lord ? all.filter((i) => list[i]!.own && list[i]!.tiers[0]!.mod.n.includes(b.lord!)) : []
    const draw = (from: number[], share: number, left: number): void => {
      if (!from.length) return
      const each = share / from.length
      for (const i of from) { p[i]! += each; if (left > 1) draw((from === lords ? all : from).filter((k) => !clash[i]![k]), each, left - 1) }
    }
    draw(lords.length ? lords : all, 1, 3)
    return new Map(list.flatMap((e, i) => e.tiers.map((t) => [t.mod, p[i]! * t.p] as const)))
  })
}
