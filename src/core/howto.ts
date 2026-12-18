import { bonesFor } from './abyss.ts'
import type { Action } from './actions.ts'
import type { Rating } from './advice.ts'
import { affixes, canBeRare } from './engine.ts'
import { T, s } from './lang.ts'
import { fits, type PriceOf } from './route.ts'
import { revealOptions, reveal, tryAction, type Rand } from './simulate.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'

/** "How do I make this item?": ways to rebuild a finished item from a white base. */

/** The methods that are compared: the planner only uses actions from these groups. null: all of them. */
export const METHODS = [
  { id: 'orb', name: T('Orbs only', "Yalnızca orb'lar"), groups: ['Basic orbs', 'Other'] },
  { id: 'essence', name: T('Orbs + Essence, Alloy', 'Orb + Essence, Alloy'), groups: ['Basic orbs', 'Other', 'Essence', 'Alloy'] },
  { id: 'emotion', name: T('Orbs + Liquid Emotion', 'Orb + Liquid Emotion'), groups: ['Basic orbs', 'Other', 'Delirium (Emotion)'] },
  { id: 'abyss', name: T('Orbs + Abyss bone', 'Orb + Abyss kemiği'), groups: ['Basic orbs', 'Other', 'Abyss (Desecration)'] },
  { id: 'all', name: T('Everything', 'Hepsi birlikte'), groups: null },
] as const satisfies readonly { id: string; name: string; groups: readonly string[] | null }[]
export type MethodId = (typeof METHODS)[number]['id'] | 'putrefaction'
/** Flasks and charms take orbs and nothing else; jewels take Liquid Emotions where gear takes Essences and Alloys. */
export const suits = (id: MethodId, item: Item): boolean => canBeRare(item) ? id !== (item.baseDef!.k === 'Jewel' ? 'essence' : 'emotion') : id === 'orb'
export const allowed = (actions: Action[], groups: readonly string[] | null): Action[] => (groups ? actions.filter((a) => groups.includes(a.group)) : actions)

export interface Targets {
  /** The mods buyers look for, without the useless and low tier ones. */
  valued: ModDef[]
  /** Every mod on the item, at the same tier or better. */
  exact: ModDef[]
  /** Lowest item level that allows an exact copy. */
  ilvl: number
}
export function targetsOf(item: Item, rating: Rating | null): Targets {
  const own = affixes(item).filter((m) => m.def && !m.pending)
  const exact = own.map((m) => m.def!)
  const good = own.filter((m) => rating?.mods.find((j) => j.mod === m)?.verdict === 'good').map((m) => m.def!)
  const valued = good.length ? good : own.filter((m) => rating?.mods.find((j) => j.mod === m)?.verdict === 'low').map((m) => m.def!)
  return { valued: valued.length < exact.length ? valued : [], exact, ilvl: Math.max(1, ...exact.map((m) => m.l)) }
}

/** All mods Desecrated and the item Corrupted: the trace of Omen of Putrefaction. */
export const fullAbyss = (item: Item): boolean => item.corrupted && affixes(item).filter((m) => m.desecrated && !m.pending).length >= 4

/** What the item itself tells about how it was crafted. */
export function clues(item: Item): string[] {
  const own = affixes(item), out: string[] = []
  const dese = own.filter((m) => m.desecrated && !m.pending).length
  if (fullAbyss(item)) out.push(T(`Full Abyss: ${dese} mods are Desecrated and the item is Corrupted. It looks like Omen of Putrefaction removed all the mods and the new ones were picked one by one at the Well of Souls, from three options each.`, `Tam Abyss: ${dese} mod Desecrated ve item Corrupted. Omen of Putrefaction ile bütün modlar silinmiş, yenileri Well of Souls'ta üç seçenekten tek tek seçilmiş görünüyor.`))
  else if (dese) out.push(T(`${dese === 1 ? 'One mod' : `${dese} mods`} came from an Abyss bone (Desecrated).`, `${dese === 1 ? 'Bir mod' : `${dese} mod`} Abyss kemiğiyle gelmiş (Desecrated).`))
  if (own.some((m) => m.fractured)) out.push(T('One mod is locked for good (Fractured): done with a Fracturing Orb or a Forgemark.', 'Bir mod kalıcı kilitli (Fractured): Fracturing Orb ya da Forgemark kullanılmış.'))
  if (own.some((m) => m.crafted)) out.push(T('It has a Crafted mod: from a Liquid Emotion on jewels, from the bench or a Bloodmark on other items.', 'Crafted mod var: jewel\'de Liquid Emotion, diğerlerinde bench ya da Bloodmark.'))
  if (item.runes.length) out.push(T(`It has runes (${item.sockets} socket${s(item.sockets)}): Artificer's Orb first, then the runes.`, `Soketlerde rün var (${item.sockets} soket): Artificer's Orb ile açılıp rün takılmış.`))
  if (item.quality && item.quality.value >= 20) out.push(T(`Quality ${item.quality.value}%: raised with ${item.quality.type ? 'Catalysts' : 'quality currency'}.`, `Kalite %${item.quality.value}: ${item.quality.type ? 'catalyst' : 'kalite eşyası'} atılmış.`))
  if (item.corrupted && !fullAbyss(item)) out.push(item.extras.length ? T('Corrupted with an enchantment: the last step was a Vaal Orb.', 'Corrupted ve enchantment\'lı: en son Vaal Orb atılmış.') : T('Corrupted: the last step may have been a Vaal Orb.', 'Corrupted: en son Vaal Orb atılmış olabilir.'))
  if (item.sanctified) out.push(T('Sanctified: the last step was a Divine Orb with Omen of Sanctification.', 'Sanctified: en son Omen of Sanctification ile Divine Orb atılmış.'))
  return out
}

export interface Gamble {
  /** How often one try hits all targets. */
  p: number
  trials: number
  /** Average price of one try (base, Alchemy, bone, omen, Echoes if used), in Exalted. */
  perTry: number | null
  /** Average cost until it hits, in Exalted; null if it never did. */
  cost: number | null
  bone: string
  echoes: boolean
}
const sideOk = (m: ItemMod, t: ModDef) => !!m.affix && m.affix === t.t

/**
 * Full Abyss (Omen of Putrefaction) is a one-shot gamble and doesn't fit the planner's states. The trial engine plays it
 * many times: white base, Orb of Alchemy, bone + Putrefaction, then for each unrevealed mod a target is picked if one is
 * among the options. Echoes is used once, and only if that slot is really needed.
 * The game text doesn't say how many unrevealed mods come or how likely the options are; the trial engine's assumptions apply.
 */
export function putrefaction(ds: Dataset, item: Item, targets: ModDef[], actions: Action[], price: PriceOf, base: number, rand: Rand, trials = 600): Gamble[] {
  // Putrefaction removes the mods from the Alchemy anyway, so a try starts from a Rare without mods.
  const rare: Item = { ...item, rarity: 'Rare', mods: item.mods.filter((m) => !m.affix), corrupted: false, sanctified: false, mirrored: false, runes: [], sockets: 0 }
  if (!targets.length) return []
  const out: Gamble[] = []
  for (const name of bonesFor(item).filter((n) => !n.startsWith('Gnawed') || item.ilvl <= 64)) {
    const bone = actions.find((a) => a.name === name)
    if (!bone) continue
    for (const echoes of [false, true]) {
      let hits = 0, spent = 0, counted = 0, ok = true
      for (let n = 0; n < trials && ok; n++) {
        const opened = tryAction(ds, rare, bone, new Set(['Omen of Putrefaction']), rand)
        if (typeof opened === 'string') { ok = false; break }
        let cur = opened.item, echo = echoes, want = [...targets]
        const one = (price('Orb of Alchemy') ?? 0) + (price(name) ?? 0) + (price('Omen of Putrefaction') ?? 0)
        let cost = base + one
        for (const hidden of cur.mods.filter((m) => m.pending)) {
          const mine = (opts: ModDef[]) => opts.find((o) => want.some((t) => fits(o, t)))
          let opts = revealOptions(ds, cur, hidden, rand), hit = mine(opts)
          const left = cur.mods.filter((m) => m.pending && m.affix === hidden.affix).length, need = want.filter((t) => sideOk(hidden, t)).length
          if (!hit && echo && need >= left) { echo = false; cost += price('Omen of Abyssal Echoes') ?? 0; opts = revealOptions(ds, cur, hidden, rand); hit = mine(opts) }
          const take = hit ?? opts.find((o) => !want.some((t) => t.g.some((g) => o.g.includes(g)))) ?? opts[0]
          if (!take) continue
          cur = reveal(cur, hidden, take, rand).item
          if (hit) want.splice(want.findIndex((t) => fits(hit!, t)), 1)
        }
        if (!want.length) hits++
        spent += cost; counted++
      }
      if (!ok || !counted) continue
      const perTry = spent / counted, p = hits / counted
      out.push({ p, trials: counted, perTry, cost: hits ? perTry / p : null, bone: name, echoes })
    }
  }
  return out.sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity) || b.p - a.p)
}
