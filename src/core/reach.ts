import type { Action } from './actions.ts'
import { affixes, canBeRare, families, poolOf, type Family } from './engine.ts'
import { GONE_OMENS } from './outcome.ts'
import { runesFor } from './sources.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'
import { worthOf, type Worth } from './value.ts'

/** Bir modu bu iteme getiren tek kullanım. */
export interface Way {
  action: Action
  omens: string[]
  /** Tek kullanımda gelme şansı; null: oyun şansını vermiyor. */
  p: number | null
  /** Şans bilinmiyorsa kaç özel mod arasından geldiği. */
  of: number
  /** Önce yapılması gereken ("önce Rare yap"); null: şu an atılabilir. */
  need: string | null
}
export interface Reach {
  fam: Family
  worth: Worth
  /** now: şu an gelebilir, later: önce bir hazırlık ister, have: en iyi kademesi itemde, never: bu iteme gelmez. */
  state: 'now' | 'later' | 'have' | 'never'
  why: string | null; /** Only grows on the Genesis Tree, cannot be crafted onto an item. */ genesis?: boolean
  ways: Map<ModDef, Way[]>
}

const SKIP_GROUPS = new Set(['Breach and quality', 'Bench and Anvil', 'Vaal (Corrupted)', 'Other'])
/** Aynı anda tek omen denenir: taraf ve lord omenleri şansı değiştirir, diğerleri gelen modu değiştirmez. */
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
/** Rare olduktan sonraki hali: o sırada üzerinde silinebilecek birer prefix ve suffix olacağı varsayılır. */
const asRare = (item: Item): Item => ({ ...item, rarity: 'Rare', mods: [...item.mods, ...(['p', 's'] as const).filter((t) => !item.mods.some((m) => m.affix === t)).map(blank)] })
const without = (item: Item, gone: ItemMod): Item => ({ ...item, mods: item.mods.filter((m) => m !== gone) })
const short = (m: ItemMod) => (m.lines.join(' / ') || m.name || 'mod').replace(/\([^)]*\)/g, '')

/**
 * Bu iteme gelebilecek her mod ailesi, hangi yollarla geldiği ve neden gelemediği. "Dolu" gibi engeller metinden
 * değil, o modu gerçekten getiren bir kullanım olup olmadığından çıkar: essence itemi Rare yaptığı için Magic itemin
 * 1+1 sınırına takılmaz, Perfect Essence, Alloy ve kemik de dolu tarafta yer açar.
 */
export function reachAll(ds: Dataset, item: Item, actions: Action[]): Reach[] {
  const pool = poolOf(ds, item), k = item.baseDef!.k, def = (i: number) => ds.mods[i]!
  const closed = item.corrupted || item.sanctified || item.mirrored || item.unidentified
  const ways = new Map<ModDef, Way[]>()
  if (!closed) {
    collect(ds, item, actions, null, ways)
    if (item.rarity === 'Normal') collect(ds, { ...item, rarity: 'Magic' }, actions, 'önce Magic yap (Orb of Transmutation)', ways)
    if ((item.rarity === 'Normal' || item.rarity === 'Magic') && canBeRare(item)) collect(ds, asRare(item), actions, item.rarity === 'Normal' ? 'önce Rare yap (Orb of Alchemy ya da Transmutation, sonra Regal)' : 'önce Rare yap (Regal Orb)', ways)
  }
  const all = [...new Set([...pool.normal.map(([i]) => i), ...pool.guaranteed.map(([, i]) => i), ...pool.desecrated, ...pool.breach, ...pool.bloodmark, ...pool.genesis, ...Object.values(pool.unlock).flat()])].map(def).filter((m) => m.t)
  // Aynı gruptan bir mod engelliyorsa: o silinince yol açılıyor mu?
  const mods = affixes(item)
  for (const gone of closed ? [] : mods.filter((m) => !m.fractured && m.def)) {
    const stuck = new Set(all.filter((m) => !ways.has(m) && m.l <= item.ilvl && m.g.some((g) => gone.def!.g.includes(g))))
    if (stuck.size) collect(ds, item.rarity === 'Rare' ? without(item, gone) : asRare(without(item, gone)), actions, `önce silinmeli: ${short(gone)}`, ways, stuck)
  }
  const normal = new Set(pool.normal.map(([i]) => def(i))), unlock = new Set(Object.values(pool.unlock).flat().map(def)), genesis = new Set(pool.genesis.map(def))
  return families(ds, item, all).map((fam): Reach => {
    // Garanti mod veren eşyalar item level'a bakmıyor görünüyor ama bu doğrulanmadı; seviyesi itemi aşan mod "gelir" sayılmaz.
    const list = new Map(fam.tiers.flatMap((t) => { const w = t.locked ? undefined : ways.get(t.mod); return w ? [[t.mod, w] as const] : [] })), above = fam.tiers.filter((t) => t.locked && ways.has(t.mod)).at(-1)
    const worth = worthOf(k, fam.tiers[0]!.mod), any = [...list.values()].flat()
    const best = fam.tiers.find((t) => !t.locked)
    if (fam.have?.def && best && (fam.have.def.l >= best.mod.l)) return { fam, worth, state: 'have', why: 'itemde en iyi kademesi var', ways: list }
    if (any.some((w) => !w.need)) return { fam, worth, state: 'now', why: null, ways: list }
    if (any.length) return { fam, worth, state: 'later', why: any[0]!.need, ways: list }
    const lead = fam.tiers[0]!.mod, from = (l: number[]) => l.some((i) => def(i) === lead), giver = pool.guaranteed.find(([, i]) => def(i) === lead)?.[0]
    const why = item.rarity === 'Unique' ? 'Unique iteme mod eklenemez' : closed ? 'item kilitli, artık craft yapılamaz'
      : above ? `modun seviyesi ${above.mod.l}, bu itemin ${item.ilvl}; düşük item level'da geldiği doğrulanmadı`
      : !best ? `item level ${fam.tiers.at(-1)!.mod.l} ister (bu item ${item.ilvl})`
      : mods.some((m) => m.fractured && m.def?.g.some((g) => lead.g.includes(g))) ? 'aynı türden Fractured mod var, silinemez'
      : genesis.has(lead) && !normal.has(lead) ? 'yalnızca Genesis Tree\'de yetişen itemde çıkar'
      : unlock.has(lead) && !normal.has(lead) ? `önce rün gerekli: ${Object.entries(pool.unlock).filter(([, l]) => from(l)).flatMap(([t]) => runesFor(ds, t)).join(' veya ')}`
      : !canBeRare(item) && item.rarity === 'Magic' ? 'iki slot da dolu, bu tür Rare olamaz'
      : (from(pool.desecrated) || from(pool.breach)) && item.mods.some((m) => m.desecrated) ? 'itemde zaten Desecrated mod var; önce o silinmeli (Omen of Light + Annulment)'
      : giver && item.rarity === 'Rare' && ds.currencies[giver]?.d.startsWith('Upgrades a Magic') ? 'yalnızca Magic itemi Rare yaparken gelir; bu item zaten Rare'
      : giver && item.mods.some((m) => m.crafted) ? 'itemde zaten Crafted mod var'
      : from(pool.bloodmark) ? (mods.some((m) => m.fractured) ? 'itemde Fractured mod var' : 'önce bir suffix gerekir, Bloodvial onun yerine koyar')
      : 'şu an bu modu getirebilecek bir eşya yok'
    return { fam, worth, state: 'never', why, genesis: genesis.has(lead) && !normal.has(lead), ways: list }
  })
}
