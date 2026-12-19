import { bonesFor } from './abyss.ts'
import type { Action } from './actions.ts'
import type { Rating } from './advice.ts'
import { WEAPONS, affixes, canBeRare } from './engine.ts'
import { T, s } from './lang.ts'
import { fits, type PriceOf } from './route.ts'
import { revealOptions, reveal, tryAction, type Rand } from './simulate.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'

/** "How do I make this item?": ways to rebuild a finished item from a white base. */

/** The methods that are compared: the planner only uses actions from these groups. null: all of them. */
export const METHODS = [
  { id: 'orb', name: T('Orbs only', "Yalnızca orb"), icons: ['Exalted Orb'], groups: ['Basic orbs', 'Other'] },
  { id: 'essence', name: T('Orbs + Essence, Alloy', 'Orb + Essence, Alloy'), icons: ['Exalted Orb', 'Greater Essence of the Body'], groups: ['Basic orbs', 'Other', 'Essence', 'Alloy'] },
  { id: 'emotion', name: T('Orbs + Liquid Emotion', 'Orb + Liquid Emotion'), icons: ['Exalted Orb', 'Liquid Paranoia'], groups: ['Basic orbs', 'Other', 'Delirium (Emotion)'] },
  { id: 'abyss', name: T('Orbs + Abyss bone', 'Orb + Abyss kemiği'), icons: ['Exalted Orb', 'Preserved Rib'], groups: ['Basic orbs', 'Other', 'Abyss (Desecration)'] },
  { id: 'all', name: T('All of them together', 'Hepsi birlikte'), icons: ['Exalted Orb', 'Greater Essence of the Body', 'Preserved Rib'], groups: null },
] as const satisfies readonly { id: string; name: string; /** Pictures that stand for the method. */ icons: readonly string[]; groups: readonly string[] | null }[]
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

/** One thing the item shows about how it was crafted: a picture to go with it, what happened, and what it was read from. */
export interface Clue { icon: string; title: string; text: string }
const QUALITY = (k: string): string => k === 'Life Flask' || k === 'Mana Flask' || k === 'Charm' ? "Glassblower's Bauble" : ['Wand', 'Staff', 'Sceptre'].includes(k) ? "Arcanist's Etcher" : WEAPONS.has(k) ? "Blacksmith's Whetstone" : "Armourer's Scrap"
/** What the item itself tells about how it was crafted, in the order it was most likely done. */
export function clues(item: Item): Clue[] {
  const own = affixes(item), out: Clue[] = [], k = item.baseDef!.k, dese = own.filter((m) => m.desecrated && !m.pending).length, full = fullAbyss(item), add = (icon: string, title: string, text: string) => out.push({ icon, title, text })
  if (own.some((m) => m.fractured)) add('Fracturing Orb', T('One mod locked', 'Bir mod kilitlenmiş'), T('It is Fractured: done with a Fracturing Orb or a Forgemark.', 'Fractured: Fracturing Orb ya da Forgemark kullanılmış.'))
  if (own.some((m) => m.crafted)) k === 'Jewel' ? add('Liquid Paranoia', T('Liquid Emotion used', 'Liquid Emotion kullanılmış'), T('One mod is marked Crafted.', 'Bir modun işareti Crafted.')) : add('Greater Essence of the Body', T('A mod was crafted on', 'Bir mod craft ile eklenmiş'), T('It is marked Crafted: from the bench or a Bloodmark.', 'İşareti Crafted: bench ya da Bloodmark.'))
  if (dese && !full) add(bonesFor(item).at(-1)!, T('Abyss bone used', 'Abyss kemiği kullanılmış'), dese === 1 ? T('One mod is Desecrated.', 'Bir mod Desecrated.') : T(`${dese} mods are Desecrated.`, `${dese} mod Desecrated.`))
  if (item.quality && item.quality.value >= 20) add(item.quality.type ? 'Flesh Catalyst' : QUALITY(k), T(`Quality raised to ${item.quality.value}%`, `Quality %${item.quality.value} yapılmış`), item.quality.type ? T(`With Catalysts: ${item.quality.type}.`, `Catalyst ile: ${item.quality.type}.`) : T('It makes the base stats stronger.', 'Tabanın kendi değerlerini güçlendirir.'))
  if (item.runes.length) add("Artificer's Orb", T(`${item.sockets} socket${s(item.sockets)} with runes`, `${item.sockets} socket açılıp rune takılmış`), T("Sockets come from an Artificer's Orb.", "Socket'leri Artificer's Orb açar."))
  if (full) add('Omen of Putrefaction', T('Full Abyss', 'Tam Abyss'), T(`${dese} mods are Desecrated and the item is Corrupted. Omen of Putrefaction cleared all mods at once, and the new ones were picked at the Well of Souls, from three options each.`, `${dese} mod Desecrated ve item Corrupted. Omen of Putrefaction bütün modları tek seferde silmiş, yenileri Well of Souls'ta üçer seçenekten seçilmiş.`))
  else if (item.corrupted) add('Vaal Orb', T('Corrupted at the end', 'En son corrupt edilmiş'), item.extras.length ? T('It got an enchantment, so a Vaal Orb was used.', 'Enchantment gelmiş, yani Vaal Orb atılmış.') : T('Most likely with a Vaal Orb.', 'Büyük ihtimalle Vaal Orb ile.'))
  if (item.sanctified) add('Divine Orb', 'Sanctified', T('Done with a Divine Orb while Omen of Sanctification was active.', 'Omen of Sanctification açıkken Divine Orb atılmış.'))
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
