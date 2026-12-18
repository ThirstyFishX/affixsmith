import { canAnoint } from './actions-more.ts'
import { poolOf } from './engine.ts'
import type { Dataset, Item, ModDef } from './types.ts'

/** Bir modun iteme hangi yolla geldiği; "Ne gelebilir?" sekmesindeki listeler. */
export interface Source {
  id: string
  label: string
  /** Bu listeye nasıl ulaşılır. */
  how: string
  mods: ModDef[]
  count: number
  /** Modu getiren eşyalar (her mod için farklıysa). */
  via: Map<ModDef, string[]>
  /** Prefix/suffix olmayan, corrupted enchantment listesi; up: Orb of Sacrifice sonrası. */
  enchant: boolean
  up: Map<ModDef, ModDef>
}

export const LORDS: [name: string, omen: string][] = [['Ulaman', 'Omen of the Sovereign'], ['Amanamu', 'Omen of the Liege'], ['Kurgal', 'Omen of the Blackblooded']]
const lordOf = (m: ModDef) => LORDS.find(([l]) => m.n.includes(l))

export const boneOf = (k: string): string => (k === 'Map' ? 'Vertebrae' : k === 'Jewel' ? 'Cranium' : ['Amulet', 'Ring', 'Belt'].includes(k) ? 'Collarbone' : ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'TowerShield', 'Targe', 'Buckler', 'CrestShield', 'Focus'].includes(k) ? 'Rib' : 'Jawbone')

/** Bu temadaki modları normal havuza açan rünler. */
export const runesFor = (ds: Dataset, theme: string): string[] => ds.augments.filter((a) => a.fx.some((f) => f.x.some((l) => l.toLowerCase() === `can roll ${theme} modifiers`))).map((a) => a.n)

/** Itemin tabanına göre dolu olan mod kaynakları (normal havuz dahil, hep ilk sırada). */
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
    make('abyss', 'Abyss', `Rare iteme bir ${bone} at, Well of Souls'ta açılan seçeneklerden birini seç.${bone === 'Jawbone' || bone === 'Collarbone' ? ' Lord omeni istediğin lordun modunu garantiler.' : ''}`, abyss,
      { via: new Map(abyss.map((m) => { const l = lordOf(m); return [m, l ? [l[0], ...(bone === 'Jawbone' || bone === 'Collarbone' ? [l[1]] : [])] : []] })) }),
    make('essence', 'Essence', 'Essence modu garanti getirir.', essence.mods, essence),
    make('alloy', 'Alloy', 'Alloy 1 rastgele modu siler, bu modu garanti getirir.', alloy.mods, alloy),
    make('emotion', 'Delirium', 'Liquid Emotion 1 rastgele modu siler, bu modu garanti getirir (Crafted).', emotion.mods, emotion),
    make('anoint', 'Anoint', 'Withered Willow\'da 3 Liquid Emotion karşılığında iteme 1 Notable işler.', [], { count: canAnoint(item) ? ds.notables.length : 0 }),
    make('breach', 'Breach', 'Altered Collarbone ile açılabilen otherworldly modlar.', pool.breach.map(def)),
    make('genesis', 'Genesis Tree', 'Yalnızca Genesis Tree\'de yetişen itemlerde çıkar; mevcut iteme sonradan eklenemez.', pool.genesis.map(def)),
    make('vaal', 'Vaal', 'Vaal Orb\'un verebileceği corruption enchantment\'ları. Ok işareti, Orb of Sacrifice sonrası halini gösterir.', corrupted,
      { enchant: true, up: new Map(pool.corrupted.flatMap((i, n) => (pool.corruptedUp[n]! >= 0 ? [[def(i), def(pool.corruptedUp[n]!)] as [ModDef, ModDef]] : []))) }),
    make('rune', 'Rünle açılan', 'Gösterilen rün takılıyken normal havuza katılır.', themes.flatMap(([, l]) => l.map(def)), { via: new Map(themes.flatMap(([t, l]) => { const r = runesFor(ds, t); return l.map((i) => [def(i), r] as [ModDef, string[]]) })) }),
    make('bloodmark', 'Bloodmark', 'Bloodvial ile seçtiğin suffix\'in yerine konur, Reforging Bench\'te açılır.', pool.bloodmark.map(def)),
  ].filter((s) => s.id === 'normal' || s.count)
}
