import { affixes, slots, type Roll } from './engine.ts'
import type { Affix, Item, ItemMod, ModDef } from './types.ts'

export interface Note { text: string; /** false: oyun metninde açıkça yazmıyor, doğrulanmadı. */ sure: boolean }
export interface Outcome {
  /** null ise kullanılabilir. */
  blocked: string | null
  /** Bu item türünde hiç işe yaramaz; listede gösterilmez. */
  irrelevant: boolean
  effect: string
  /** Rastgele eklenebilecek modlar. p: tek kullanımda itemde bulunma olasılığı. */
  adds: Roll[]
  /** Kesin eklenen modlar (essence vb.). Birden fazlaysa biri gelir. */
  sure: ModDef[]
  /** Silinebilecek modlar. */
  removes: { mod: ItemMod; p: number }[]
  /** Yüzde verilemeyen sonuç listesi (desecrated, corruption, bloodmark). */
  options: ModDef[]
  /** Yerinde değişen modlar ve yeni halleri. */
  changes: { mod: ItemMod; to: string }[]
  /** Mod olmayan kesin etkiler (rün satırları, yükselen corruption enchantment). */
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
  /** Minimum Modifier Level (Greater, Perfect orb'lar). */
  min?: number
  /** Para birimi olmayan eylemler için resim yolu. */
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

/** Corrupted / sanctified / mirrored itemlerde craft kapalıdır. */
export function locked(item: Item): string | null {
  if (item.corrupted) return 'item corrupted'
  if (item.sanctified) return 'item sanctified'
  if (item.mirrored) return 'item mirrored'
  if (item.unidentified) return 'önce itemi identify et'
  return null
}
export const removable = (item: Item, only?: Affix) => affixes(item).filter((m) => !m.fractured && (!only || m.affix === only))
export const evenly = (mods: ItemMod[], count = 1) => mods.map((mod) => ({ mod, p: Math.min(1, count / mods.length) }))
export const hasOpen = (item: Item, only?: Affix) => { const s = slots(item); return only ? s[only].open > 0 : s.p.open + s.s.open > 0 }

/** Oyunda hâlâ tanımlı ama artık elde edilemeyen omenler (0.4 ve 0.5 yama notları). */
export const GONE_OMENS: ReadonlySet<string> = new Set(['Omen of Corruption', 'Omen of Homogenising Exaltation', 'Omen of Homogenising Coronation'])

/** Ekipman olmayan, ama craftlanan item sınıfları. */
export const NON_GEAR: Record<string, string> = { Map: 'Waystone', TowerAugmentation: 'Tablet', Relic: 'Relic' }

export const isJewellery = (k: string) => k === 'Amulet' || k === 'Ring' || k === 'Belt'

/** Waystone'a özel Chaos Orb omenleri ve dışarıda bıraktıkları. */
export const CHAOTIC = new Map([['Omen of Chaotic Rarity', 'Item Rarity'], ['Omen of Chaotic Quantity', 'Pack Size'], ['Omen of Chaotic Monsters', 'Monster Rarity'], ['Omen of Chaotic Effectiveness', 'Monster Effectiveness']])
export const CHAOTIC_OMENS: ReadonlySet<string> = new Set(CHAOTIC.keys())
