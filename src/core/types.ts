import type { Runeshape } from './rewards.ts'

export type Affix = 'p' | 's'
export type Rarity = 'Normal' | 'Magic' | 'Rare' | 'Unique'

export interface ModDef {
  id: string
  /** Name in the game ("Hale", "of the Volcano"). */
  n: string
  t: Affix | null
  /** Item level the mod needs. */
  l: number
  /** Mod groups: an item can't have two mods from the same group. */
  g: string[]
  tags: string[]
  x: string
  s: [id: string, min: number, max: number][]
  /** Stat number on the trade site for each line of text; negative if the site stores the value with the opposite sign ("reduced"). */
  h?: number[] | undefined
}

export interface Pool {
  /** How many weights come from where: [the base's own page on the data site, borrowed from another class, unknown]. */
  wq: [number, number, number]
  normal: [mod: number, weight: number][]
  desecrated: number[]
  /** The "otherworldly" mods an Altered Collarbone can reveal. */
  breach: number[]
  /** Mods found only on items grown on the Genesis Tree. */
  genesis: number[]
  /** Mods added to the pool while a "Can roll X modifiers" rune is socketed (X in lower case). */
  unlock: Record<string, number[]>
  corrupted: number[]
  /** Same order as corrupted: what it becomes after an Orb of Sacrifice (-1: nothing). */
  corruptedUp: number[]
  bloodmark: number[]
  guaranteed: [currency: string, mod: number][]
}

/** a: picture path, z: width and height in the inventory. */
export interface BaseDef { c: string; k: string; l: number; p: number; page: string | null; a: string | null; z: [number, number] }

/** Runes, soul cores, idols and so on. fx: the lines it gives, by item class (b: only when "bonded"). */
export interface Augment { n: string; t: string; l: number; a: string | null; lim: string | null; fx: { k: string[]; x: string[]; b: string[] }[] }

/** One line of the campaign guide. Areas are named by their game id. */
export interface GuideStep {
  /** English and Turkish. Missing on a step that only goes to another area: that one shows the name of the area. */
  t?: [en: string, tr: string]
  /** Goes to this area: done as soon as the player was there. */
  to?: string
  /** Shown once the player was in this area. */
  need?: string
  /** Over once the player was in this area. */
  till?: string
  /** Optional: only loot. */
  o?: 1
  /** Only worth it with the first character of a league. */
  f?: 1
  /** Gives Ascendancy points. */
  a?: 1
  /** What you get, in the game's words. */
  g?: string
  /** Leads to these passive points (Guide.points). */
  p?: string
  /** Leads to this permanent bonus (Guide.bonuses). */
  b?: string
}
/** skip: the way never leads through here. x: the game has this area, but nobody has written about it yet. */
export interface GuideArea { id: string; n: string; act: number; l: number; town?: 1; skip?: 1; x?: 1; s: GuideStep[] }
export interface Guide {
  /** In the order of the route. */
  areas: GuideArea[]
  /** Copies of an area with an id of their own -> the area. */
  same: Record<string, string>
  /** n: how many passive points; at: where they usually arrive. */
  points: Record<string, { n: number; at: string[] }>
  /** More than one: the player picks. */
  bonuses: Record<string, string[]>
  /** Where the game and the guide no longer match ("G1_2: ..."). */
  gaps: string[]
  /** The way through the campaign, area by area, with the areas the player comes back to. Missing in data made before 0.25. */
  order?: string[]
}

export interface Dataset {
  schema: number
  gameVersion: string
  builtAt: string
  /** Which generation of the code built it (src/data/build.ts). Data from before 0.31.3 has no number. */
  made?: number
  mods: ModDef[]
  pools: Pool[]
  bases: Record<string, BaseDef>
  currencies: Record<string, { d: string; id: string; a: string | null }>
  /** Items the game renamed later: the name the methods know -> the new name in the game. */
  renamed?: Record<string, string>
  augments: Augment[]
  /** Last part of the game id -> currency or rune name; used to match trade prices. */
  priceIds: Record<string, string>
  uniqueArt: Record<string, string>
  /** Base -> the Uniques that drop on it. Missing in data made before 0.16. */
  uniques?: Record<string, string[]>
  /** The campaign guide. Missing in data made before 0.17. */
  guide?: Guide
  /** The troops of Conquerors of Wraeclast. Missing in data made before 0.29, and once the league is gone. */
  troops?: Troop[]
  /** The rooms of Atziri's Temple. Missing in data made before 0.33. */
  temple?: TempleKind[]
  /** Pictures of things that have a price but no part in crafting: keys, fragments, splinters, support gems. Missing in data made before 0.14. */
  others?: Record<string, string>
  /** Skill name -> icon ("SkillIcons/..."). */
  skillArt: Record<string, string>
  /** Pattern of a Unique mod line -> stat numbers on the trade site (the same text can be several stats). */
  uniqueLines: Record<string, number[]>
  /** Verisium Anvil: u (the Unique's name, if any) / base b + ingredients c -> base r. */
  forge: { r: string; u: string | null; b: string; c: [name: string, count: number][] }[]
  /** Forgemaster's Bench recipes. */
  bench: { r: string; i: [name: string, count: number][] }[]
  /** Anoint: the Liquid Emotions for Notable n, in the order of e. */
  notables: { n: string; e: string[]; x: string[] }[]
  /** The Runeshape Combinations list from Expedition. */
  runeshapes: Runeshape[]
}

export interface ItemMod {
  kind: 'prefix' | 'suffix' | 'implicit' | 'unique' | 'other'
  affix: Affix | null
  name: string | null
  tier: number | null
  lines: string[]
  fractured: boolean
  desecrated: boolean
  crafted: boolean
  /** An unrevealed Desecrated mod, or a Forgemark/Bloodmark that hasn't been reforged. */
  pending: boolean
  def: ModDef | null
  /** A mod from league crafting (Forgemark or Bloodmark): the game shows CoW instead of a tier. */
  league?: boolean
  /** Trials only: which bone and omen the unrevealed mod came from. */
  bone?: { min: number; lord: string | null; altered: boolean }
}

/** Something to look for on the market that the player named instead of copying it. */
export interface Wanted {
  /** The Unique, the base, or the item class. */
  name: string
  /** class: any base of the class; base stands in for all of them. */
  what: 'unique' | 'base' | 'class'
  base: string
}

export interface Item {
  cls: string
  rarity: Rarity
  name: string
  base: string
  baseDef: BaseDef | null
  ilvl: number
  corrupted: boolean
  /** Corrupted a second time. Such an item is `corrupted` too. */
  twice?: boolean
  sanctified: boolean
  mirrored: boolean
  unidentified: boolean
  /** "Unidentified (Tier 4)": how good the hidden mods can be. */
  hiddenTier?: number
  /** Hinekora's Lock is on it. */
  foreseeing?: boolean
  /** Number of Augment sockets, full and empty. */
  sockets: number
  /** The lines the socketed runes give; the same stat comes added up. */
  runes: string[]
  /** type: catalyst type on rings, amulets and jewels ("Life Modifiers"); null on the rest. */
  quality: { value: number; type: string | null } | null
  /** The lines the game shows at the top: damage, armour, requirements. */
  props: string[]
  /** Corruption enchantments, "Grants Skill" and other effects without a header. */
  extras: string[]
  /** Whether the text has { ... Modifier } headers (advanced copy). */
  detailed: boolean
  mods: ItemMod[]
  /** Not copied from the game: the player named it, to search the market for it. */
  typed?: Wanted
}

/** A kind of room in Atziri's Temple. */
export interface TempleKind { n: string; /** Its name at tier I to IV; null: it doesn't have that tier. */ names: (string | null)[]; /** The number of its main effect at each tier. */ fx: (number | null)[]; /** So many Generators power it. */ gen?: number; /** Neighbours that raise it, and up to how many. */ by?: [kind: string, most: number][]; /** Next to this kind it becomes that one. */ turns?: [kind: string, into: string][] }

/** The troops of Conquerors of Wraeclast. */
export type Element = 'fire' | 'cold' | 'lightning'
export type Kind = 'Human' | 'Beast' | 'Undead' | 'Gargantuan' | 'Lightweight'
/** What a troop can do; the texts behind the names are in army/troops.ts. */
export type Trait =
  | 'fire' | 'cold' | 'lightning' | 'vsHuman' | 'vsBeast' | 'vsUndead' | 'vsGargantuan' | 'vsLightweight' | 'twice' | 'shield' | 'noShields'
  | 'sturdy' | 'intangible' | 'frontIntangible' | 'endurance' | 'inspires' | 'invigorates' | 'siphons' | 'givesFire' | 'givesLightning'
  | 'dazesClose' | 'dazesFar' | 'noDaze' | 'unholy' | 'noUnholy' | 'vampiric' | 'alone' | 'farFirst' | 'shortThrow' | 'stays' | 'leaves' | 'heals'
  | 'reborn'
export interface Troop {
  /** Name of its picture in the game: "Ezomyte/Knight". It stays the same in every language. */
  id: string; n: string
  /** The faction that trains it; empty for those that are only recruited. */
  f: string
  /** Power, life and damage of one of them. */
  p: number; l: number; d: number
  ranged?: 1; kinds: Kind[]; weak?: Element[]; strong?: Element[]
  has: Trait[]
  /** Text of the game the app doesn't know yet. It isn't counted, and the page says so. */
  odd?: string[]
}
