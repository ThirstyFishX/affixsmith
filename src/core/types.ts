import type { Runeshape } from './rewards.ts'

export type Affix = 'p' | 's'
export type Rarity = 'Normal' | 'Magic' | 'Rare' | 'Unique'

export interface ModDef {
  id: string
  /** Oyundaki ad ("Hale", "of the Volcano"). */
  n: string
  t: Affix | null
  /** Modun gerektirdiği item level. */
  l: number
  /** Dışlama grupları: aynı gruptan iki mod bir itemde bulunamaz. */
  g: string[]
  tags: string[]
  x: string
  s: [id: string, min: number, max: number][]
  /** Her metin satırının pazar sitesindeki stat numarası; eksi ise site değeri ters işaretle tutar ("reduced"). */
  h?: number[] | undefined
}

export interface Pool {
  /** Ağırlık kaynağı sayıları: [poe2db kendi sayfası, başka sınıftan ödünç, bilinmiyor]. */
  wq: [number, number, number]
  normal: [mod: number, weight: number][]
  desecrated: number[]
  /** Altered Collarbone'un açtığı "otherworldly" modlar. */
  breach: number[]
  /** Yalnızca Genesis Tree'de yetişen itemlerde bulunan modlar. */
  genesis: number[]
  /** "Can roll X modifiers" rünü takılıyken havuza eklenen modlar (X küçük harfle). */
  unlock: Record<string, number[]>
  corrupted: number[]
  /** corrupted ile aynı sırada, Orb of Sacrifice sonrası hali (-1: yok). */
  corruptedUp: number[]
  bloodmark: number[]
  guaranteed: [currency: string, mod: number][]
}

/** a: resim yolu, z: envanterdeki en ve boy. */
export interface BaseDef { c: string; k: string; l: number; p: number; page: string | null; a: string | null; z: [number, number] }

/** Soketlere takılan rün, soul core, idol vb. fx: item_class listesine göre verdiği satırlar (b: yalnızca "bonded" iken). */
export interface Augment { n: string; t: string; l: number; a: string | null; lim: string | null; fx: { k: string[]; x: string[]; b: string[] }[] }

export interface Dataset {
  schema: number
  gameVersion: string
  builtAt: string
  mods: ModDef[]
  pools: Pool[]
  bases: Record<string, BaseDef>
  currencies: Record<string, { d: string; id: string; a: string | null }>
  /** Oyunun sonradan adını değiştirdiği eşyalar: yöntem kodunun bildiği ad -> oyundaki yeni ad. */
  renamed?: Record<string, string>
  augments: Augment[]
  /** Oyun kimliğinin son parçası -> para birimi veya rün adı; takas fiyatlarını eşlemek için. */
  priceIds: Record<string, string>
  uniqueArt: Record<string, string>
  /** Yetenek adı -> simgesi ("SkillIcons/..."). */
  skillArt: Record<string, string>
  /** Unique mod satırının kalıbı -> pazar stat numaraları (aynı metin birden çok stat olabilir). */
  uniqueLines: Record<string, number[]>
  /** Verisium Anvil: u (varsa Unique adı) / b tabanı + c malzemeleri -> r tabanı. */
  forge: { r: string; u: string | null; b: string; c: [name: string, count: number][] }[]
  /** Reforging Bench tarifleri. */
  bench: { r: string; i: [name: string, count: number][] }[]
  /** Anoint: n Notable'ı için e sırasındaki Liquid Emotion'lar. */
  notables: { n: string; e: string[]; x: string[] }[]
  /** Expedition'daki Runeshape Combinations listesi. */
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
  /** Açığa çıkmamış desecrated mod veya işlenmemiş Forgemark/Bloodmark. */
  pending: boolean
  def: ModDef | null
  /** Lig craft'ından gelen mod (Forgemark veya Bloodmark): oyun kademe yerine CoW yazar. */
  league?: boolean
  /** Yalnızca denemede (simülasyon): açılmamış modun hangi kemik ve omen ile geldiği. */
  bone?: { min: number; lord: string | null; altered: boolean }
}

export interface Item {
  cls: string
  rarity: Rarity
  name: string
  base: string
  baseDef: BaseDef | null
  ilvl: number
  corrupted: boolean
  sanctified: boolean
  mirrored: boolean
  unidentified: boolean
  /** Augment soketi sayısı (dolu ve boş). */
  sockets: number
  /** Takılı rünlerin verdiği satırlar; aynı stat toplanmış olarak gelir. */
  runes: string[]
  /** type: yüzük/amulet/jewel catalyst türü ("Life Modifiers"); diğerlerinde null. */
  quality: { value: number; type: string | null } | null
  /** Hasar, zırh, gereksinim gibi oyunun üstte gösterdiği satırlar. */
  props: string[]
  /** Corruption enchantment, "Grants Skill" ve diğer başlıksız etkiler. */
  extras: string[]
  /** Metinde { ... Modifier } başlıkları var mı (gelişmiş kopya). */
  detailed: boolean
  mods: ItemMod[]
}
