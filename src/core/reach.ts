import type { Action } from './actions.ts'
import { affixes, canBeRare, families, poolOf, type Family } from './engine.ts'
import { T, either } from './lang.ts'
import { GONE_OMENS } from './outcome.ts'
import { runesFor } from './sources.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'
import { worthOf, type Worth } from './value.ts'

/** A single use that gets a mod onto this item. */
export interface Way {
  action: Action
  omens: string[]
  /** Chance with one use; null: the game doesn't give the odds. */
  p: number | null
  /** If the odds are unknown: out of how many special mods. */
  of: number
  /** What has to be done first ("make it Rare first"); null: can be used now. The window cuts off a "(...)" at the end. */
  need: string | null
}
export interface Reach {
  fam: Family
  worth: Worth
  /** now: can come now, later: needs a step before, have: the best tier is on the item, never: cannot come on this item. */
  state: 'now' | 'later' | 'have' | 'never'
  why: string | null; /** Only grows on the Genesis Tree, cannot be crafted onto an item. */ genesis?: boolean
  ways: Map<ModDef, Way[]>
}

const SKIP_GROUPS = new Set(['Breach and quality', 'Bench and Anvil', 'Vaal (Corrupted)', 'Other'])
/** One omen at a time is tried: side and lord omens change the odds, the others do not change which mod comes. */
const useful = (o: string) => /Sinistral|Dextral|Sovereign|Liege|Blackblooded/.test(o) && !GONE_OMENS.has(o)

function collect(ds: Dataset, item: Item, actions: Action[], need: string | null, into: Map<ModDef, Way[]>, only?: ReadonlySet<ModDef>): void {
  const put = (m: ModDef, w: Way) => { if (only && !only.has(m)) return; const l = into.get(m); l ? l.push(w) : into.set(m, [w]) }
  for (const action of actions) {
    if (SKIP_GROUPS.has(action.group) || action.group === 'Runes and sockets') continue
    for (const omen of [null, ...action.omens.filter(useful)]) {
      const o = action.run(item, new Set(omen ? [omen] : []))
      if (o.irrelevant) break
      if (o.blocked) continue
      const omens = omen ? [omen] : []
      for (const m of o.sure) put(m, { action, omens, p: 1 / o.sure.length, of: 0, need })
      for (const r of o.adds) if (r.p > 0) put(r.mod, { action, omens, p: r.p, of: 0, need })
      for (const m of o.options) if (m.t) put(m, { action, omens, p: null, of: o.options.length, need })
    }
  }
}

const blank = (t: 'p' | 's'): ItemMod => ({ kind: t === 'p' ? 'prefix' : 'suffix', affix: t, name: null, tier: null, lines: [], fractured: false, desecrated: false, crafted: false, pending: false, def: null })
/** The item once it is Rare: assumes it then has a prefix and a suffix that can be removed. */
const asRare = (item: Item): Item => ({ ...item, rarity: 'Rare', mods: [...item.mods, ...(['p', 's'] as const).filter((t) => !item.mods.some((m) => m.affix === t)).map(blank)] })
const without = (item: Item, gone: ItemMod): Item => ({ ...item, mods: item.mods.filter((m) => m !== gone) })
const short = (m: ItemMod) => (m.lines.join(' / ') || m.name || 'mod').replace(/\([^)]*\)/g, '')

/**
 * Every mod family this item can get, the ways to get it, and why it can't. Blocks like "full" do not come from a text
 * but from whether some use really brings the mod: an essence makes the item Rare, so the 1+1 limit of a Magic item does
 * not stop it, and Perfect Essences, Alloys and bones make room on a full side.
 */
export function reachAll(ds: Dataset, item: Item, actions: Action[]): Reach[] {
  const pool = poolOf(ds, item), k = item.baseDef!.k, def = (i: number) => ds.mods[i]!
  const closed = item.corrupted || item.sanctified || item.mirrored || item.unidentified
  const ways = new Map<ModDef, Way[]>()
  if (!closed) {
    collect(ds, item, actions, null, ways)
    if (item.rarity === 'Normal') collect(ds, { ...item, rarity: 'Magic' }, actions, T('make it Magic first (Orb of Transmutation)', 'önce Magic yap (Orb of Transmutation)'), ways)
    if ((item.rarity === 'Normal' || item.rarity === 'Magic') && canBeRare(item)) collect(ds, asRare(item), actions, item.rarity === 'Normal' ? T('make it Rare first (Orb of Alchemy, or Transmutation then Regal)', 'önce Rare yap (Orb of Alchemy ya da Transmutation, sonra Regal)') : T('make it Rare first (Regal Orb)', 'önce Rare yap (Regal Orb)'), ways)
  }
  const all = [...new Set([...pool.normal.map(([i]) => i), ...pool.guaranteed.map(([, i]) => i), ...pool.desecrated, ...pool.breach, ...pool.bloodmark, ...pool.genesis, ...Object.values(pool.unlock).flat()])].map(def).filter((m) => m.t)
  // If a mod from the same group is in the way: does removing it open a way?
  const mods = affixes(item)
  // A flask or charm has one slot per side and can't become Rare: there the mod on the same side is in the way too.
  const rare = canBeRare(item)
  for (const gone of closed ? [] : mods.filter((m) => !m.fractured && m.def)) {
    const stuck = new Set(all.filter((m) => !ways.has(m) && m.l <= item.ilvl && (m.g.some((g) => gone.def!.g.includes(g)) || (!rare && m.t === gone.affix))))
    if (stuck.size) collect(ds, item.rarity === 'Rare' || !rare ? without(item, gone) : asRare(without(item, gone)), actions, T(`remove this first: ${short(gone)}`, `önce silinmeli: ${short(gone)}`), ways, stuck)
  }
  const normal = new Set(pool.normal.map(([i]) => def(i))), unlock = new Set(Object.values(pool.unlock).flat().map(def)), genesis = new Set(pool.genesis.map(def))
  return families(ds, item, all).map((fam): Reach => {
    // Actions with a guaranteed mod seem to ignore the item level, but that is not verified; a mod above the item's level does not count as possible.
    const list = new Map(fam.tiers.flatMap((t) => { const w = t.locked ? undefined : ways.get(t.mod); return w ? [[t.mod, w] as const] : [] })), above = fam.tiers.filter((t) => t.locked && ways.has(t.mod)).at(-1)
    const worth = worthOf(k, fam.tiers[0]!.mod), any = [...list.values()].flat()
    const best = fam.tiers.find((t) => !t.locked)
    if (fam.have?.def && best && (fam.have.def.l >= best.mod.l)) return { fam, worth, state: 'have', why: T('the best tier is already on the item', 'itemde en iyi kademesi var'), ways: list }
    if (any.some((w) => !w.need)) return { fam, worth, state: 'now', why: null, ways: list }
    if (any.length) return { fam, worth, state: 'later', why: any[0]!.need, ways: list }
    const lead = fam.tiers[0]!.mod, from = (l: number[]) => l.some((i) => def(i) === lead), giver = pool.guaranteed.find(([, i]) => def(i) === lead)?.[0]
    const why = item.rarity === 'Unique' ? T("you can't add mods to a Unique item", 'Unique iteme mod eklenemez') : closed ? T('the item is locked, no more crafting', 'item kilitli, artık craft yapılamaz')
      : above ? T(`the mod is level ${above.mod.l}, this item is ${item.ilvl}; not verified that it comes on a lower item level`, `modun seviyesi ${above.mod.l}, bu itemin ${item.ilvl}; düşük item level'da geldiği doğrulanmadı`)
      : !best ? T(`needs item level ${fam.tiers.at(-1)!.mod.l} (this one is ${item.ilvl})`, `item level ${fam.tiers.at(-1)!.mod.l} ister (bu item ${item.ilvl})`)
      : mods.some((m) => m.fractured && m.def?.g.some((g) => lead.g.includes(g))) ? T("there's a Fractured mod of the same type and it can't be removed", 'aynı türden Fractured mod var, silinemez')
      : genesis.has(lead) && !normal.has(lead) ? T('only comes on items grown on the Genesis Tree', 'yalnızca Genesis Tree\'de yetişen itemde çıkar')
      : unlock.has(lead) && !normal.has(lead) ? `${T('needs a rune first', 'önce rune gerekli')}: ${either(Object.entries(pool.unlock).filter(([, l]) => from(l)).flatMap(([t]) => runesFor(ds, t)))}`
      : !canBeRare(item) && item.rarity === 'Magic' ? T("both slots are full and this item type can't be Rare", 'iki slot da dolu, bu tür Rare olamaz')
      : (from(pool.desecrated) || from(pool.breach)) && item.mods.some((m) => m.desecrated) ? T('the item already has a Desecrated mod, remove that first (Omen of Light + Annulment)', 'itemde zaten Desecrated mod var; önce o silinmeli (Omen of Light + Annulment)')
      : giver && item.rarity === 'Rare' && ds.currencies[giver]?.d.startsWith('Upgrades a Magic') ? T('only comes when a Magic item is made Rare, and this one is Rare already', 'yalnızca Magic itemi Rare yaparken gelir; bu item zaten Rare')
      : giver && item.mods.some((m) => m.crafted) ? T('the item already has a Crafted mod', 'itemde zaten Crafted mod var')
      : from(pool.bloodmark) ? (mods.some((m) => m.fractured) ? T('the item has a Fractured mod', 'itemde Fractured mod var') : T('needs a suffix first, the Bloodvial replaces it', 'önce bir suffix gerekir, Bloodvial onun yerine koyar'))
      : T('nothing can add this mod right now', 'şu an bu modu getirebilecek bir eşya yok')
    return { fam, worth, state: 'never', why, genesis: genesis.has(lead) && !normal.has(lead), ways: list }
  })
}
