import { canAnoint } from './actions-more.ts'
import { poolOf } from './engine.ts'
import { T } from './lang.ts'
import type { Dataset, Item, ModDef } from './types.ts'

/** Where a mod comes from; the lists in the "Possible mods" tab. */
export interface Source {
  id: string
  label: string
  /** How to get the mods of this list. */
  how: string
  mods: ModDef[]
  count: number
  /** What gives the mod (if it differs from mod to mod). */
  via: Map<ModDef, string[]>
  /** The list of corruption enchantments, which are no prefix or suffix; up: what they become after an Orb of Sacrifice. */
  enchant: boolean
  up: Map<ModDef, ModDef>
}

export const LORDS: [name: string, omen: string][] = [['Ulaman', 'Omen of the Sovereign'], ['Amanamu', 'Omen of the Liege'], ['Kurgal', 'Omen of the Blackblooded']]
const lordOf = (m: ModDef) => LORDS.find(([l]) => m.n.includes(l))

export const boneOf = (k: string): string => (k === 'Map' ? 'Vertebrae' : k === 'Jewel' ? 'Cranium' : ['Amulet', 'Ring', 'Belt'].includes(k) ? 'Collarbone' : ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Targe', 'Buckler', 'CrestShield', 'Focus'].includes(k) ? 'Rib' : 'Jawbone')

/** The runes that add the mods of this theme to the normal pool. */
export const runesFor = (ds: Dataset, theme: string): string[] => ds.augments.filter((a) => a.fx.some((f) => f.x.some((l) => l.toLowerCase() === `can roll ${theme} modifiers`))).map((a) => a.n)

/** The mod sources that have something for the item's base (the normal pool is always first). */
export function sourcesOf(ds: Dataset, item: Item): Source[] {
  const pool = poolOf(ds, item), k = item.baseDef!.k, bone = boneOf(k)
  const def = (i: number) => ds.mods[i]!
  const make = (id: string, label: string, how: string, mods: ModDef[], rest: Partial<Source> = {}): Source => ({ id, label, how, mods: [...new Set(mods)], count: new Set(mods).size, via: new Map(), enchant: false, up: new Map(), ...rest })
  const given = (fits: (n: string) => boolean) => {
    const via = new Map<ModDef, string[]>()
    for (const [n, i] of pool.guaranteed) if (fits(n)) via.set(def(i), [...(via.get(def(i)) ?? []), n])
    return { mods: [...via.keys()], via }
  }
  const essence = given((n) => /Essence/.test(n)), alloy = given((n) => /Alloy$/.test(n)), emotion = given((n) => /Liquid/.test(n))
  const abyss = pool.desecrated.map(def), corrupted = pool.corrupted.map(def)
  const themes = Object.entries(pool.unlock)
  return [
    make('normal', 'Normal', '', pool.normal.map(([i]) => def(i))),
    make('abyss', 'Abyss', T(`Use a ${bone} on a Rare item, then pick one of the options at the Well of Souls.${bone === 'Jawbone' || bone === 'Collarbone' ? ' A lord omen guarantees a mod from the lord you want.' : ''}`, `Rare iteme bir ${bone} at, Well of Souls'ta açılan seçeneklerden birini seç.${bone === 'Jawbone' || bone === 'Collarbone' ? ' Lord omeni istediğin lordun modunu garantiler.' : ''}`), abyss,
      { via: new Map(abyss.map((m) => { const l = lordOf(m); return [m, l ? [l[0], ...(bone === 'Jawbone' || bone === 'Collarbone' ? [l[1]] : [])] : []] })) }),
    make('essence', 'Essence', T('The Essence guarantees the mod.', 'Essence modu garanti getirir.'), essence.mods, essence),
    make('alloy', 'Alloy', T('The Alloy removes 1 random mod and guarantees this one.', 'Alloy 1 rastgele modu siler, bu modu garanti getirir.'), alloy.mods, alloy),
    make('emotion', 'Liquid Emotion', T('The Liquid Emotion removes 1 random mod and guarantees this one (Crafted).', 'Liquid Emotion 1 rastgele modu siler, bu modu garanti getirir (Crafted).'), emotion.mods, emotion),
    make('anoint', 'Anoint', T('At the Withered Willow, 3 Liquid Emotions anoint the item with 1 Notable.', 'Withered Willow\'da 3 Liquid Emotion karşılığında iteme 1 Notable işler.'), [], { count: canAnoint(item) ? ds.notables.length : 0 }),
    make('breach', 'Breach', T('Otherworldly mods that Altered Collarbone has a chance for.', 'Altered Collarbone ile açılabilen otherworldly modlar.'), pool.breach.map(def)),
    make('genesis', 'Genesis Tree', T("Only on items grown on the Genesis Tree. You can't add them to an item you already have.", 'Yalnızca Genesis Tree\'de yetişen itemlerde çıkar; mevcut iteme sonradan eklenemez.'), pool.genesis.map(def)),
    make('vaal', 'Vaal', T('The corruption enchantments a Vaal Orb can give. The arrow shows what they become after an Orb of Sacrifice.', 'Vaal Orb\'un verebileceği corruption enchantment\'ları. Ok işareti, Orb of Sacrifice sonrası halini gösterir.'), corrupted,
      { enchant: true, up: new Map(pool.corrupted.flatMap((i, n) => (pool.corruptedUp[n]! >= 0 ? [[def(i), def(pool.corruptedUp[n]!)] as [ModDef, ModDef]] : []))) }),
    make('rune', T('From a rune', 'Rune\'la açılan'), T('Joins the normal pool while the rune shown here is socketed.', 'Gösterilen rune takılıyken normal havuza katılır.'), themes.flatMap(([, l]) => l.map(def)), { via: new Map(themes.flatMap(([t, l]) => { const r = runesFor(ds, t); return l.map((i) => [def(i), r] as [ModDef, string[]]) })) }),
    make('bloodmark', 'Bloodmark', T('A Bloodvial puts it in place of a suffix you choose, then the Forgemaster\'s Bench turns it into the mod.', 'Bloodvial ile seçtiğin suffix\'in yerine konur, Forgemaster\'s Bench\'te açılır.'), pool.bloodmark.map(def)),
  ].filter((s) => s.id === 'normal' || s.count)
}
