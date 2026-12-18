import { maxSockets, maxQuality } from './actions-more.ts'
import { ARMOURS, WEAPONS, affixes, poolOf, slots } from './engine.ts'
import { isJewellery, locked, type Note } from './outcome.ts'
import { LORDS, boneOf } from './sources.ts'
import type { Affix, Dataset, Item, ModDef } from './types.ts'

/** Ek soket yalnızca martial silah ve zırhta: oyunun Vaal sandığı modları caster silah ve takıda soketli sonuç içermiyor. */
export const canVaalSocket = (k: string) => ARMOURS.has(k) || (WEAPONS.has(k) && !['Wand', 'Staff', 'Sceptre'].includes(k))
export const twoEnchants = (item: Item) => item.mods.some((m) => m.lines.some((l) => /On Corruption, Item gains two Enchantments/.test(l)))
export const markOf = (item: Item) => affixes(item).find((m) => m.lines.some((l) => /Mark of the Abyssal Lord/.test(l))) ?? null

/** Itemin desecration yolundaki yeri. */
export type Stage = 'unfit' | 'locked' | 'rare' | 'reveal' | 'done' | 'mark' | 'ready'
export function stageOf(item: Item): Stage {
  const k = item.baseDef!.k
  if (!(WEAPONS.has(k) || ARMOURS.has(k) || isJewellery(k) || ['Quiver', 'Jewel', 'Map'].includes(k)) || item.rarity === 'Unique') return 'unfit'
  if (item.mods.some((m) => m.desecrated && m.pending)) return 'reveal'
  if (locked(item)) return 'locked'
  if (item.rarity !== 'Rare') return 'rare'
  return item.mods.some((m) => m.desecrated) ? 'done' : markOf(item) ? 'mark' : 'ready'
}

/** Bu iteme atılabilecek kemikler, zayıftan güçlüye. */
export const bonesFor = (item: Item): string[] => {
  const b = boneOf(item.baseDef!.k)
  return (b === 'Cranium' || b === 'Vertebrae' ? ['Preserved'] : ['Gnawed', 'Preserved', 'Ancient', ...(b === 'Collarbone' ? ['Altered'] : [])]).map((q) => `${q} ${b}`)
}
export const lordsWork = (item: Item) => WEAPONS.has(item.baseDef!.k) || isJewellery(item.baseDef!.k)
export const lordOf = (m: ModDef): string | null => LORDS.find(([l]) => m.n.includes(l))?.[0] ?? null

export interface Plan { side: Affix | null; lord: string | null; echoes: boolean; putrefaction: boolean }
export const omensOf = (p: Plan): Set<string> => new Set([
  ...(p.side ? [`Omen of ${p.side === 'p' ? 'Sinistral' : 'Dextral'} Necromancy`] : []), ...LORDS.filter(([l]) => l === p.lord).map(([, o]) => o),
  ...(p.echoes ? ['Omen of Abyssal Echoes'] : []), ...(p.putrefaction ? ['Omen of Putrefaction'] : []),
])

/** Seçilen parçaların birbirini nasıl etkilediği. Oyun metninden çıkmayanlar `sure: false`. */
export function interactions(item: Item, p: Plan): Note[] {
  const out: Note[] = [], say = (text: string, sure = true) => out.push({ text, sure })
  const s = slots(item), full = !s.p.open && !s.s.open, mark = markOf(item)
  if (p.putrefaction) {
    say('Putrefaction: itemdeki tüm modların yerine en fazla 6 kapalı mod gelir; hepsini Well of Souls\'ta tek tek sen seçersin. Item corrupted olur, dönüşü yok.')
    if (affixes(item).some((m) => m.fractured)) say('Fractured modun Putrefaction\'da kalıp kalmadığı oyun metninde yazmıyor.', false)
    if (p.side || p.lord) say('Putrefaction ile Necromancy veya lord omenlerinin aynı kemikte birlikte nasıl çalıştığı bilinmiyor. Pahalı itemde birleştirme.', false)
    if (p.echoes) say('Echoes "bir sonraki açışta bir kez" yenilediği için 6 moddan yalnızca birinde işe yarar gibi görünüyor.', false)
    return out
  }
  if (mark) say(`Itemde Mark of the Abyssal Lord var: kemik rastgele mod silmez, bu işareti siler ve yerine daha yüksek tier'lı mod koyar.`)
  else if (full) say('Slotlar dolu: kemik rastgele 1 mod siler. Hangisinin gideceğini seçmek için önce Essence of the Abyss ile işaret koy.')
  else say('Boş slot var: kemik hiçbir modunu silmez.')
  if (p.lord) say(`${p.lord} omeni seçeneklerde bir ${p.lord} modunu garanti eder; kalan seçenekler rastgeledir.`)
  if (p.lord && p.side) say(`Taraf ve lord omeni birlikte havuzu en çok daraltan ikilidir; ${p.lord} modu ${p.side === 'p' ? 'prefix' : 'suffix'} tarafında yoksa omen boşa gider.`)
  if (p.echoes) say('Echoes kemiği atarken değil, Well of Souls\'ta açarken harcanır; üç seçeneği bir kez yeniler.')
  else say('Seçenekleri beğenmeme ihtimaline karşı açmadan önce Omen of Abyssal Echoes al: üç seçeneği bir kez yeniler.')
  return out
}

/** Vaal Orb'dan önce bitmiş olması gerekenler; sonrasında normal craft kapanır. */
export function vaalChecklist(item: Item): { text: string; done: boolean }[] {
  const k = item.baseDef!.k, s = slots(item), q = ARMOURS.has(k) || WEAPONS.has(k) || ['Ring', 'Amulet'].includes(k)
  const orb = (ARMOURS.has(k) || WEAPONS.has(k)) && k !== 'Sceptre'
  return [
    ...(item.rarity === 'Unique' ? [] : [{ text: s.p.open + s.s.open ? `Boş slot var (${s.p.open} prefix, ${s.s.open} suffix)` : 'Tüm mod slotları dolu', done: s.p.open + s.s.open === 0 && item.rarity === 'Rare' }]),
    ...(item.mods.some((m) => m.pending) ? [{ text: 'Açılmamış mod var; önce aç', done: false }] : []),
    ...(q ? [{ text: `Kalite %${item.quality?.value ?? 0} / %${maxQuality(item)}`, done: (item.quality?.value ?? 0) >= maxQuality(item) }] : []),
    ...(orb ? [{ text: `Soket ${item.sockets} / ${maxSockets(k)} (Artificer's Orb)`, done: item.sockets >= maxSockets(k) }] : []),
  ]
}

/** "% increased effect of Socketed Augment Items" modunu garanti veren eşyalar. */
export const augmentBoosters = (ds: Dataset, item: Item): { name: string; mod: ModDef }[] => {
  const seen = new Set<string>()
  return poolOf(ds, item).guaranteed.flatMap(([name, i]) => (/effect of Socketed Augment/.test(ds.mods[i]!.x) && !seen.has(name) ? (seen.add(name), [{ name, mod: ds.mods[i]! }]) : []))
}
