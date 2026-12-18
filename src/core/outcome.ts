import { affixes, slots, type Roll } from './engine.ts'
import { T } from './lang.ts'
import type { Affix, Item, ItemMod, ModDef } from './types.ts'

export interface Note { text: string; /** false: the game text doesn't say it, not verified. */ sure: boolean }
export interface Outcome {
  /** null: it can be used. */
  blocked: string | null
  /** Never does anything on this item type; left out of the list. */
  irrelevant: boolean
  effect: string
  /** Mods that can be added at random. p: the chance to have the mod after one use. */
  adds: Roll[]
  /** Guaranteed mods (essences etc.). If there are several, you get one of them. */
  sure: ModDef[]
  /** Mods that can be removed. */
  removes: { mod: ItemMod; p: number }[]
  /** Possible results without known odds (desecrated, corruption, bloodmark). */
  options: ModDef[]
  /** Mods that change in place and what they become. */
  changes: { mod: ItemMod; to: string }[]
  /** Certain effects that aren't mods (rune lines, an upgraded corruption enchantment). */
  gives: string[]
  notes: Note[]
}
export const GROUPS = ['Basic orbs', 'Essence', 'Alloy', 'Delirium (Emotion)', 'Abyss (Desecration)', 'Forgemark', 'Runes and sockets', 'Breach and quality', 'Vaal (Corrupted)', 'Bench and Anvil', 'Other'] as const
export type Group = (typeof GROUPS)[number]
export interface Action {
  id: string
  name: string
  group: Group
  omens: string[]
  /** Minimum Modifier Level (Greater and Perfect orbs). */
  min?: number
  /** Picture path for actions that aren't a currency item. */
  icon?: string | null
  run: (item: Item, omens?: ReadonlySet<string>) => Outcome
}

type Partial_ = Partial<Outcome>
export const ok = (o: Partial_): Outcome => ({ blocked: null, irrelevant: false, effect: '', adds: [], sure: [], removes: [], options: [], changes: [], gives: [], notes: [], ...o })
export const no = (blocked: string, effect = ''): Outcome => ok({ blocked, effect })
export const never = (blocked: string): Outcome => ok({ blocked, irrelevant: true })
export const sideOf = (omens: ReadonlySet<string>): Affix | undefined =>
  [...omens].some((o) => o.includes('Sinistral')) ? 'p' : [...omens].some((o) => o.includes('Dextral')) ? 's' : undefined
export const sideName = (a: Affix) => (a === 'p' ? 'prefix' : 'suffix')

/** Corrupted, sanctified and mirrored items can't be crafted on. */
export function locked(item: Item): string | null {
  if (item.corrupted) return 'item corrupted'
  if (item.sanctified) return 'item sanctified'
  if (item.mirrored) return 'item mirrored'
  if (item.unidentified) return T('identify the item first', 'önce itemi identify et')
  return null
}
export const removable = (item: Item, only?: Affix) => affixes(item).filter((m) => !m.fractured && (!only || m.affix === only))
export const evenly = (mods: ItemMod[], count = 1) => mods.map((mod) => ({ mod, p: Math.min(1, count / mods.length) }))
export const hasOpen = (item: Item, only?: Affix) => { const s = slots(item); return only ? s[only].open > 0 : s.p.open + s.s.open > 0 }

/** Omens that are still defined in the game but can't be obtained anymore (0.4 and 0.5 patch notes). */
export const GONE_OMENS: ReadonlySet<string> = new Set(['Omen of Corruption', 'Omen of Homogenising Exaltation', 'Omen of Homogenising Coronation'])

/** Item classes that aren't gear but can be crafted on. */
export const NON_GEAR: Record<string, string> = { Map: 'Waystone', TowerAugmentation: 'Tablet', Relic: 'Relic' }

export const isJewellery = (k: string) => k === 'Amulet' || k === 'Ring' || k === 'Belt'

/** Chaos Orb omens for Waystones and what each of them leaves out. */
export const CHAOTIC = new Map([['Omen of Chaotic Rarity', 'Item Rarity'], ['Omen of Chaotic Quantity', 'Pack Size'], ['Omen of Chaotic Monsters', 'Monster Rarity'], ['Omen of Chaotic Effectiveness', 'Monster Effectiveness']])
export const CHAOTIC_OMENS: ReadonlySet<string> = new Set(CHAOTIC.keys())
