import { maxSockets, maxQuality } from './actions-more.ts'
import { ARMOURS, WEAPONS, affixes, poolOf, slots } from './engine.ts'
import { T } from './lang.ts'
import { isJewellery, locked, type Note } from './outcome.ts'
import { LORDS, boneOf } from './sources.ts'
import type { Affix, Dataset, Item, ModDef } from './types.ts'

/** Extra sockets only on martial weapons and armour: the game's Vaal chest mods have no socket result for caster weapons and jewellery. */
export const canVaalSocket = (k: string) => ARMOURS.has(k) || (WEAPONS.has(k) && !['Wand', 'Staff', 'Sceptre'].includes(k))
export const twoEnchants = (item: Item) => item.mods.some((m) => m.lines.some((l) => /On Corruption, Item gains two Enchantments/.test(l)))
export const markOf = (item: Item) => affixes(item).find((m) => m.lines.some((l) => /Mark of the Abyssal Lord/.test(l))) ?? null

/** How far along the item is in desecration. */
export type Stage = 'unfit' | 'locked' | 'rare' | 'reveal' | 'done' | 'mark' | 'ready'
export function stageOf(item: Item): Stage {
  const k = item.baseDef!.k
  if (!(WEAPONS.has(k) || ARMOURS.has(k) || isJewellery(k) || ['Quiver', 'Jewel', 'Map'].includes(k)) || item.rarity === 'Unique') return 'unfit'
  if (item.mods.some((m) => m.desecrated && m.pending)) return 'reveal'
  if (locked(item)) return 'locked'
  if (item.rarity !== 'Rare') return 'rare'
  return item.mods.some((m) => m.desecrated) ? 'done' : markOf(item) ? 'mark' : 'ready'
}

/** The bones that fit this item, weakest first. */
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

/** How the chosen parts affect each other. Anything the game text doesn't say is `sure: false`. */
export function interactions(item: Item, p: Plan): Note[] {
  const out: Note[] = [], say = (text: string, sure = true) => out.push({ text, sure })
  const s = slots(item), full = !s.p.open && !s.s.open, mark = markOf(item)
  if (p.putrefaction) {
    say(T("Putrefaction: up to 6 unrevealed mods replace every mod on the item, and you pick each one at the Well of Souls. The item becomes corrupted and there's no way back.", 'Putrefaction: itemdeki tüm modların yerine en fazla 6 kapalı mod gelir; hepsini Well of Souls\'ta tek tek sen seçersin. Item corrupted olur, dönüşü yok.'))
    if (affixes(item).some((m) => m.fractured)) say(T("The game text doesn't say whether a Fractured mod survives Putrefaction.", 'Fractured modun Putrefaction\'da kalıp kalmadığı oyun metninde yazmıyor.'), false)
    if (p.side || p.lord) say(T("It isn't known how Putrefaction works together with Necromancy or lord omens on the same bone. Don't combine them on an expensive item.", 'Putrefaction ile Necromancy veya lord omenlerinin aynı kemikte birlikte nasıl çalıştığı bilinmiyor. Pahalı itemde birleştirme.'), false)
    if (p.echoes) say(T('Echoes works "the next time" you reveal, and only once, so it looks like it helps with just one of the 6 mods.', 'Echoes "bir sonraki açışta bir kez" yenilediği için 6 moddan yalnızca birinde işe yarar gibi görünüyor.'), false)
    return out
  }
  if (mark) say(T("The item has the Mark of the Abyssal Lord: the bone doesn't remove a random mod. It removes the mark and puts a higher tier mod in its place.", `Itemde Mark of the Abyssal Lord var: kemik rastgele mod silmez, bu işareti siler ve yerine daha yüksek tier'lı mod koyar.`))
  else if (full) say(T('No free slot: the bone removes 1 random mod. To decide what it removes, put the mark on first with Essence of the Abyss.', 'Slotlar dolu: kemik rastgele 1 mod siler. Hangisinin gideceğini seçmek için önce Essence of the Abyss ile işaret koy.'))
  else say(T("There's a free slot, so the bone doesn't remove any of your mods.", 'Boş slot var: kemik hiçbir modunu silmez.'))
  if (p.lord) say(T(`The ${p.lord} omen guarantees one ${p.lord} mod among the choices. The other choices are random.`, `${p.lord} omeni seçeneklerde bir ${p.lord} modunu garanti eder; kalan seçenekler rastgeledir.`))
  if (p.lord && p.side) say(T(`A side omen plus a lord omen narrows the pool the most. If ${p.lord} has no ${p.side === 'p' ? 'prefix' : 'suffix'} for this item, the omen is wasted.`, `Taraf ve lord omeni birlikte havuzu en çok daraltan ikilidir; ${p.lord} modu ${p.side === 'p' ? 'prefix' : 'suffix'} tarafında yoksa omen boşa gider.`))
  if (p.echoes) say(T('Echoes is used up when you reveal at the Well of Souls, not when you use the bone. It rerolls the three choices once.', 'Echoes kemiği atarken değil, Well of Souls\'ta açarken harcanır; üç seçeneği bir kez yeniler.'))
  else say(T("Get an Omen of Abyssal Echoes before you reveal, in case you don't like the choices. It rerolls all three once.", 'Seçenekleri beğenmeme ihtimaline karşı açmadan önce Omen of Abyssal Echoes al: üç seçeneği bir kez yeniler.'))
  return out
}

/** What has to be finished before a Vaal Orb; normal crafting is closed after it. */
export function vaalChecklist(item: Item): { text: string; done: boolean }[] {
  const k = item.baseDef!.k, s = slots(item), q = ARMOURS.has(k) || WEAPONS.has(k) || ['Ring', 'Amulet'].includes(k)
  const orb = (ARMOURS.has(k) || WEAPONS.has(k)) && k !== 'Sceptre'
  return [
    ...(item.rarity === 'Unique' ? [] : [{ text: s.p.open + s.s.open ? T(`Free slots left (${s.p.open} prefix, ${s.s.open} suffix)`, `Boş slot var (${s.p.open} prefix, ${s.s.open} suffix)`) : T('All mod slots are full', 'Tüm mod slotları dolu'), done: s.p.open + s.s.open === 0 && item.rarity === 'Rare' }]),
    ...(item.mods.some((m) => m.pending) ? [{ text: T('Unrevealed mod on the item: reveal it first', 'Açılmamış mod var; önce aç'), done: false }] : []),
    ...(q ? [{ text: T(`Quality ${item.quality?.value ?? 0}% / ${maxQuality(item)}%`, `Quality %${item.quality?.value ?? 0} / %${maxQuality(item)}`), done: (item.quality?.value ?? 0) >= maxQuality(item) }] : []),
    ...(orb ? [{ text: T(`Sockets ${item.sockets} / ${maxSockets(k)} (Artificer's Orb)`, `Socket ${item.sockets} / ${maxSockets(k)} (Artificer's Orb)`), done: item.sockets >= maxSockets(k) }] : []),
  ]
}

/** Items that guarantee the "% increased effect of Socketed Augment Items" mod. */
export const augmentBoosters = (ds: Dataset, item: Item): { name: string; mod: ModDef }[] => {
  const seen = new Set<string>()
  return poolOf(ds, item).guaranteed.flatMap(([name, i]) => (/effect of Socketed Augment/.test(ds.mods[i]!.x) && !seen.has(name) ? (seen.add(name), [{ name, mod: ds.mods[i]! }]) : []))
}
