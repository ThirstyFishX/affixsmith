import { ARMOURS, WEAPONS, affixes, canBeRare, groupsOf, poolOf, rollAfterRemoval, rollMany, rollable, slots } from './engine.ts'
import { moreActions } from './actions-more.ts'
import { canVaalSocket } from './abyss.ts'
import { T, s } from './lang.ts'
import { CHAOTIC, NON_GEAR, evenly, hasOpen, isJewellery, locked, never, no, ok, removable, sideName, sideOf, type Action, type Note, type Outcome } from './outcome.ts'
import type { Dataset, Item, ModDef } from './types.ts'

export { GROUPS } from './outcome.ts'
export type { Action, Group, Note, Outcome } from './outcome.ts'

const TIERED = (names: [string, number][], group: Action['group'], omens: string[], make: (min: number) => Action['run']): Action[] =>
  names.map(([name, min]) => ({ id: name, name, group, omens, min, run: (item, o) => {
    const bad = locked(item)
    if (bad) return no(bad)
    if (min && item.ilvl < min) return no(T(`needs item level ${min} or higher`, `item level en az ${min} olmalı`))
    const out = make(min)(item, o)
    if (min && !out.blocked) out.effect += T(` The new mod is at least level ${min}.`, ` Yeni mod en az seviye ${min}.`)
    if (min && !out.blocked) out.notes.push({ text: T(`The new mod is at least level ${min}. Mod types that only have lower tiers can still roll, at their highest tier.`, `Gelen mod en az ${min} seviye; yalnızca daha düşük tier'ı olan türler en yüksek tier'ından gelir.`), sure: true })
    return out
  } }))

/** Waystones, Tablets and Relics only take the general orbs and their own items; where the rule is unclear, a note says so. */
function limitToGear(a: Action): Action {
  const common = a.group === 'Basic orbs' || ['Divine Orb', 'Vaal Orb', 'Orb of Chance', "Hinekora's Lock", 'Ancient Infuser'].includes(a.name) || a.group === 'Abyss (Desecration)' || a.id.startsWith('bench:')
  return { ...a, run: (item, omens) => {
    const what = NON_GEAR[item.baseDef!.k]
    if (!what) return a.run(item, omens)
    if (!common || (what === 'Waystone' && a.name === 'Orb of Chance') || (what === 'Tablet' && a.name === 'Vaal Orb')) return never(T(`can't be used on a ${what}`, `${what} üzerinde kullanılmaz`))
    const out = a.run(item, omens)
    if (!out.blocked && what !== 'Waystone' && a.group === 'Basic orbs') out.notes.push({ text: T(`No source says whether a ${what} can be Rare or how many prefixes and suffixes it can have. The usual item rules (Magic 1+1, Rare 3+3) are assumed.`, `${what} için Rare olma ve prefix/suffix sınırı kaynaklarda bulunamadı; genel item kuralları (Magic 1+1, Rare 3+3) varsayıldı.`), sure: false })
    return out
  } }
}

export function buildActions(ds: Dataset): Action[] {
  const transmute = TIERED([['Orb of Transmutation', 0], ['Greater Orb of Transmutation', 44], ['Perfect Orb of Transmutation', 70]], 'Basic orbs', [], (minLevel) => (item) =>
    item.rarity !== 'Normal' ? no(T('Normal items only', 'yalnızca Normal item')) : ok({ effect: T('Makes the item Magic with 1 mod.', 'Item Magic olur, 1 mod gelir.'), adds: rollable(ds, item, { rarity: 'Magic', minLevel }) }))

  const augment = TIERED([['Orb of Augmentation', 0], ['Greater Orb of Augmentation', 44], ['Perfect Orb of Augmentation', 70]], 'Basic orbs', [], (minLevel) => (item) =>
    item.rarity !== 'Magic' ? no(T('Magic items only', 'yalnızca Magic item')) : !hasOpen(item) ? no(T('no free slot (already has 1 prefix and 1 suffix)', 'boş slot yok (1 prefix + 1 suffix dolu)')) : ok({ effect: T('Adds 1 mod to the free slot.', 'Boş olan slota 1 mod ekler.'), adds: rollable(ds, item, { minLevel }) }))

  const regal = TIERED([['Regal Orb', 0], ['Greater Regal Orb', 35], ['Perfect Regal Orb', 50]], 'Basic orbs', ['Omen of Sinistral Coronation', 'Omen of Dextral Coronation', 'Omen of Homogenising Coronation'], (minLevel) => (item, omens = new Set()) => {
    if (item.rarity !== 'Magic') return no(T('Magic items only', 'yalnızca Magic item'))
    if (!canBeRare(item)) return never(T("this item type can't be Rare", 'bu item türü Rare olamaz'))
    const same = omens.has('Omen of Homogenising Coronation')
    return ok({ effect: T('Makes the item Rare, keeps its mods and adds 1 mod.', 'Item Rare olur, mevcut modlar kalır, 1 mod eklenir.'), adds: rollable(ds, item, { rarity: 'Rare', minLevel, only: sideOf(omens), sameTypeAsExisting: same }), notes: same ? [homogenNote] : [] })
  })

  const alchemy: Action = { id: 'Orb of Alchemy', name: 'Orb of Alchemy', group: 'Basic orbs', omens: ['Omen of Sinistral Alchemy', 'Omen of Dextral Alchemy'], run: (item, omens = new Set()) => {
    const bad = locked(item)
    if (bad) return no(bad)
    if (item.rarity !== 'Normal' && item.rarity !== 'Magic') return no(T('Normal or Magic items only', 'yalnızca Normal veya Magic item'))
    if (!canBeRare(item)) return never(T("this item type can't be Rare", 'bu item türü Rare olamaz'))
    const side = sideOf(omens)
    const base = { rarity: 'Rare' as const, keep: [] }
    const max = slots(item, 'Rare', [])
    const adds = side
      ? [...rollMany(ds, item, max[side].max, { ...base, only: side }), ...rollMany(ds, item, 4 - max[side].max, { ...base, only: side === 'p' ? 's' : 'p' })]
      : rollMany(ds, item, 4, base)
    const notes: Note[] = item.rarity === 'Magic' ? [{ text: T("The mods already on a Magic item aren't kept.", 'Magic itemdeki mevcut modlar korunmaz.'), sure: true }] : []
    return ok({ effect: T(`Makes the item Rare with 4 random mods${side ? ` (as many ${sideName(side)}es as it can have)` : ''}.`, `Item 4 rastgele modla Rare olur${side ? ` (en fazla sayıda ${sideName(side)})` : ''}.`), adds, removes: item.rarity === 'Magic' ? affixes(item).map((mod) => ({ mod, p: 1 })) : [], notes })
  } }

  const exalt = TIERED([['Exalted Orb', 0], ['Greater Exalted Orb', 35], ['Perfect Exalted Orb', 50]], 'Basic orbs', ['Omen of Sinistral Exaltation', 'Omen of Dextral Exaltation', 'Omen of Greater Exaltation', 'Omen of Homogenising Exaltation', 'Omen of Catalysing Exaltation'], (minLevel) => (item, omens = new Set()) => {
    if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
    const only = sideOf(omens)
    if (!hasOpen(item, only)) return no(only ? T(`no open ${sideName(only)}`, `boş ${sideName(only)} slotu yok`) : T('no free slot', 'boş slot yok'))
    const count = omens.has('Omen of Greater Exaltation') ? 2 : 1
    const same = omens.has('Omen of Homogenising Exaltation')
    const notes: Note[] = same ? [homogenNote] : []
    if (omens.has('Omen of Catalysing Exaltation')) notes.push({ text: T("Uses up the catalyst quality to make that type of mod more likely. How much more isn't known, so the percentages don't include it.", 'Catalyst quality\'sini harcayıp ilgili mod türünün şansını artırır; artışın miktarı bilinmediği için yüzdelere eklenmedi.'), sure: false })
    return ok({ effect: T(`Adds ${count} random mod${s(count)} to ${count === 1 ? 'a free slot' : 'free slots'}.`, `Boş slota ${count} rastgele mod ekler.`), adds: rollMany(ds, item, count, { minLevel, only, sameTypeAsExisting: same }), notes })
  })

  const chaos = TIERED([['Chaos Orb', 0], ['Greater Chaos Orb', 35], ['Perfect Chaos Orb', 50]], 'Basic orbs', ['Omen of Whittling', 'Omen of Sinistral Erasure', 'Omen of Dextral Erasure', ...CHAOTIC.keys()], (minLevel) => (item, omens = new Set()) => {
    if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
    const without = [...CHAOTIC].find(([n]) => omens.has(n))?.[1]
    if (without) return item.baseDef!.k !== 'Map' ? no(T('this omen only works on Waystones', 'bu omen yalnızca Waystone\'da çalışır')) : ok({ effect: T(`Replaces all mods on the Waystone with mods that don't grant ${without}.`, `Waystone'un bütün modlarını, ${without} vermeyen modlarla değiştirir.`), removes: removable(item).map((mod) => ({ mod, p: 1 })), notes: [{ text: T("The game text doesn't say how many mods you get, so no odds are shown.", 'Kaç mod geldiği oyun metninde yazmıyor; bu yüzden şans verilmedi.'), sure: false }] })
    let gone = removable(item, sideOf(omens))
    if (!gone.length) return no(T('no mod that can be removed', 'silinebilecek mod yok'))
    const notes: Note[] = []
    if (omens.has('Omen of Whittling')) {
      const low = Math.min(...gone.map((m) => m.def?.l ?? Infinity))
      gone = gone.filter((m) => (m.def?.l ?? Infinity) === low)
      notes.push({ text: T('The lowest level mod is the one that needs the lowest item level.', 'En düşük seviyeli mod, modun gerektirdiği item level ile belirlenir.'), sure: true })
    }
    return ok({ effect: T('Removes 1 random mod and adds a new random one.', '1 rastgele modu siler, yerine 1 rastgele mod ekler.'), removes: evenly(gone), adds: rollAfterRemoval(ds, item, gone, { minLevel }), notes })
  })

  const annul: Action = { id: 'Orb of Annulment', name: 'Orb of Annulment', group: 'Basic orbs', omens: ['Omen of Sinistral Annulment', 'Omen of Dextral Annulment', 'Omen of Greater Annulment', 'Omen of Light'], run: (item, omens = new Set()) => {
    const bad = locked(item)
    if (bad) return no(bad)
    if (item.rarity !== 'Magic' && item.rarity !== 'Rare') return no(T('Magic or Rare items only', 'yalnızca Magic veya Rare item'))
    let gone = removable(item, sideOf(omens))
    if (omens.has('Omen of Light')) gone = gone.filter((m) => m.desecrated)
    if (!gone.length) return no(omens.has('Omen of Light') ? T('no Desecrated mod on the item', 'itemde desecrated mod yok') : T('no mod that can be removed', 'silinebilecek mod yok'))
    const count = omens.has('Omen of Greater Annulment') ? 2 : 1
    return ok({ effect: T(`Removes ${count} random mod${s(count)} and adds nothing back.`, `${count} rastgele mod siler, yerine bir şey eklemez.`), removes: evenly(gone, count) })
  } }

  return [...transmute, ...augment, ...regal, alchemy, ...exalt, ...chaos, annul, ...guaranteedActions(ds), ...desecration(ds), ...forgemarks(ds), ...others(ds), ...moreActions(ds)].map(limitToGear)
}

const homogenNote: Note = { text: T('"Same type" is taken to mean a shared mod tag (Life, Fire, Attack…).', 'Aynı tür, ortak mod etiketi (Life, Fire, Attack…) olarak yorumlandı.'), sure: false }

/** Warns when the guaranteed mod is above the item level: the game text doesn't cover that case. */
const above = (item: Item, sure: ModDef[]): Note[] => { const l = Math.min(...sure.map((m) => m.l)); return l > item.ilvl ? [{ text: T(`The mod is level ${l} and your item is item level ${item.ilvl}. Whether you still get the mod is not verified.`, `Modun seviyesi ${l}, itemin item level'ı ${item.ilvl}; bu durumda mod gelir mi doğrulanmadı.`), sure: false }] : [] }

/** Essences, alloys and liquid emotions: which mod you get depends on the base, so it is looked up when the item is given. */
function guaranteedActions(ds: Dataset): Action[] {
  const names = [...new Set(ds.pools.flatMap((p) => p.guaranteed.map((g) => g[0])))]
  return names.filter((n) => ds.currencies[n]).map((name): Action => {
    const text = ds.currencies[name]!.d
    const upgrades = text.startsWith('Upgrades a Magic')
    const crafted = /\bCrafted\b/.test(text), fractured = /\bFractured\b/.test(text)
    const group = /Alloy$/.test(name) ? 'Alloy' : /Liquid/.test(name) ? 'Delirium (Emotion)' : 'Essence'
    return { id: name, name, group, omens: upgrades || group === 'Delirium (Emotion)' ? [] : ['Omen of Sinistral Crystallisation', 'Omen of Dextral Crystallisation'], run: (item, omens = new Set()) => {
      const sure = poolOf(ds, item).guaranteed.filter((g) => g[0] === name).map((g) => ds.mods[g[1]]!)
      if (!sure.length) return never(T('does nothing on this item type', 'bu item türüne etkisi yok'))
      const bad = locked(item)
      if (bad) return no(bad)
      if (upgrades) {
        if (item.rarity !== 'Magic') return no(item.rarity === 'Normal' ? T('make it Magic first (Orb of Transmutation)', 'önce Magic yap (Orb of Transmutation)') : T('Magic items only', 'yalnızca Magic item'))
        const taken = groupsOf(affixes(item))
        const fits = sure.filter((m) => !m.g.some((g) => taken.has(g)))
        if (!fits.length) return no(T('already has a mod from the same group', 'aynı gruptan bir mod zaten var'))
        return ok({ effect: T('Makes the item Rare, keeps its mods and adds the guaranteed mod.', 'Item Rare olur, mevcut modlar kalır, garanti mod eklenir.'), sure: fits, notes: above(item, fits) })
      }
      if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
      const notes: Note[] = above(item, sure)
      let gone = removable(item, sideOf(omens))
      const sl = slots(item)
      // If the guaranteed mod's side is full, the removed mod has to come from that side to make room.
      const need = new Set(sure.map((m) => m.t!))
      if (need.size === 1) {
        const side = [...need][0]!
        if (!sl[side].open) {
          if (sideOf(omens) && sideOf(omens) !== side) return no(T(`no open ${sideName(side)}, and the omen removes from the other side`, `${sideName(side)} slotları dolu, omen diğer taraftan siliyor`))
          gone = gone.filter((m) => m.affix === side)
          notes.push({ text: T(`There's no open ${sideName(side)}, so the removed mod is assumed to be a ${sideName(side)} too.`, `${sideName(side)} slotları dolu olduğu için silinen modun da ${sideName(side)} olacağı varsayıldı.`), sure: false })
        }
      }
      if (!gone.length) return no(T('no mod that can be removed', 'silinebilecek mod yok'))
      const groups = new Set(sure.flatMap((m) => m.g))
      if (affixes(item).some((m) => m.def?.g.some((g) => groups.has(g)))) notes.push({ text: T('The item already has a mod from the same group. What the game does in that case is not verified.', 'Itemde aynı gruptan mod var; bu durumda oyunun davranışı doğrulanmadı.'), sure: false })
      if (crafted) {
        const max = 1 + item.runes.filter((l) => l === 'Can have 1 additional Crafted Modifier').length
        notes.push({ text: T(`This item can have at most ${max} Crafted mod${s(max)}.`, `Bu itemde en fazla ${max} Crafted mod bulunabilir.`), sure: true })
        if (item.mods.filter((m) => m.crafted).length >= max) return no(T(`already has ${max} Crafted mod${s(max)}`, `itemde zaten ${max} Crafted mod var`))
      }
      if (name === 'Essence of the Abyss') notes.push({ text: T('The mark does nothing by itself. The next bone you use always removes it and puts a higher tier Desecrated mod in its place.', 'Bu işaretin kendi etkisi yok: sonra atacağın kemik her zaman onu siler ve yerine daha yüksek tier\'lı bir Desecrated mod koyar.'), sure: true })
      if (fractured) notes.push({ text: T("The new mod comes Fractured: it can't be removed or changed.", 'Eklenen mod Fractured gelir: silinemez ve değiştirilemez.'), sure: true })
      return ok({ effect: T('Removes 1 random mod and adds the guaranteed mod.', '1 rastgele modu siler, garanti modu ekler.'), sure, removes: evenly(gone), notes })
    } }
  })
}

function desecration(ds: Dataset): Action[] {
  const kinds: [suffix: string, what: string, fits: (k: string) => boolean][] = [
    ['Jawbone', T('weapons and quivers', 'silah veya quiver'), (k) => WEAPONS.has(k) || k === 'Quiver'],
    ['Rib', T('armour', 'zırh'), (k) => ARMOURS.has(k)],
    ['Collarbone', T('amulets, rings and belts', 'amulet, ring veya belt'), isJewellery],
    ['Cranium', T('jewels', 'jewel'), (k) => k === 'Jewel'],
    ['Vertebrae', T('Waystones', 'waystone'), (k) => k === 'Map'],
  ]
  const lords: Record<string, RegExp> = { 'Omen of the Sovereign': /Ulaman/, 'Omen of the Liege': /Amanamu/, 'Omen of the Blackblooded': /Kurgal/ }
  return kinds.flatMap(([bone, what, fits]) => (bone === 'Cranium' || bone === 'Vertebrae' ? ['Preserved'] : ['Gnawed', 'Preserved', 'Ancient', ...(bone === 'Collarbone' ? ['Altered'] : [])]).map((q): Action => {
    const name = `${q} ${bone}`
    const omenList = ['Omen of Sinistral Necromancy', 'Omen of Dextral Necromancy', 'Omen of Abyssal Echoes', 'Omen of Putrefaction', ...(bone === 'Jawbone' || bone === 'Collarbone' ? Object.keys(lords) : [])]
    return { id: name, name, group: 'Abyss (Desecration)', omens: omenList, run: (item, omens = new Set()) => {
      if (!fits(item.baseDef!.k)) return never(T(`${what} only`, `yalnızca ${what}`))
      const bad = locked(item)
      if (bad) return no(bad)
      if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
      if (item.mods.some((m) => m.desecrated)) return no(T('already desecrated', 'item zaten desecrated'))
      if (q === 'Gnawed' && item.ilvl > 64) return no(T('needs item level 64 or lower', 'item level en fazla 64 olmalı'))
      const min = q === 'Ancient' ? 40 : 0
      if (item.ilvl < min) return no(T(`needs item level ${min} or higher`, `item level en az ${min} olmalı`))
      const asked = sideOf(omens), sl = slots(item)
      // The mark from Essence of the Abyss: the bone always removes it and puts a higher tier mod in its place.
      const mark = affixes(item).find((m) => m.lines.some((l) => /Mark of the Abyssal Lord/.test(l)))
      if (mark && asked && asked !== mark.affix && !sl[asked].open) return no(T(`no open ${sideName(asked)}, and the mark it would remove is a ${sideName(mark.affix!)}`, `${sideName(asked)} slotları dolu; silinecek işaret ${sideName(mark.affix!)} tarafında`))
      const side = asked ?? (mark && !sl[mark.affix === 'p' ? 's' : 'p'].open ? mark.affix! : undefined)
      const lord = Object.entries(lords).find(([o]) => omens.has(o))?.[1]
      const taken = groupsOf(affixes(item))
      const pool = poolOf(ds, item), own = q === 'Altered' ? [...pool.breach, ...pool.desecrated] : pool.desecrated // Altered: otherworldly (Breach) mods first
      const options = own.map((i) => ds.mods[i]!).filter((m) => m.l <= item.ilvl && m.l >= min && (!side || m.t === side) && (!lord || lord.test(m.n)) && !m.g.some((g) => taken.has(g)))
      const lowest = Math.min(...own.map((i) => ds.mods[i]!.l))
      const need = lowest > item.ilvl && Number.isFinite(lowest) ? lowest : 0
      const notes: Note[] = [
        { text: T("Adds an unrevealed Desecrated mod. You reveal it at the Well of Souls, and it can't be fractured.", 'Açığa çıkmamış bir Desecrated mod ekler; Well of Souls\'ta açılır ve fracture edilemez.'), sure: true },
        options.length
          ? { text: T('The list only shows desecration-only mods. Your choices can also include mods from the normal pool.', 'Liste yalnızca desecration\'a özel modları gösterir; seçeneklerde normal havuzdan modlar da çıkabilir.'), sure: false }
          : { text: T(`The desecration-only mods ${need ? `need item level ${need}` : 'clash with this item'}, so expect choices from the normal pool only.`, `Desecration'a özel modlar${need ? ` item level ${need} ister; bu itemde` : ' bu itemle çakışıyor;'} yalnızca normal havuzdan seçenek beklenir.`), sure: false },
      ]
      if (q === 'Altered') notes.push({ text: T("Can reveal otherworldly (Breach) mods. The game text doesn't say how likely they are.", 'Otherworldly (Breach) modları açabilir; gelme şansı oyun metninde yazmıyor.'), sure: true })
      if (omens.has('Omen of Putrefaction')) return ok({ effect: T('Removes all mods, adds up to 6 unrevealed mods and corrupts the item.', 'Tüm modları siler, en fazla 6 açığa çıkmamış mod koyar ve itemi corrupt eder.'), removes: removable(item).map((mod) => ({ mod, p: 1 })), options, notes })
      if (omens.has('Omen of Abyssal Echoes')) notes.push({ text: T('You can reroll the choices once when you reveal.', 'Açarken seçenekleri bir kez yenileyebilirsin.'), sure: true })
      if (mark) return ok({ effect: T('Removes the Mark of the Abyssal Lord and puts 1 higher tier Desecrated mod in its place.', 'Mark of the Abyssal Lord silinir, yerine daha yüksek tier\'lı 1 Desecrated mod gelir.'), removes: [{ mod: mark, p: 1 }], options, notes })
      const full = !hasOpen(item, side)
      return ok({ effect: full ? T('No free slot: removes 1 random mod and adds 1 Desecrated mod.', 'Slotlar dolu: 1 rastgele mod silinir, 1 Desecrated mod eklenir.') : T('Adds 1 Desecrated mod.', '1 Desecrated mod ekler.'), removes: full ? evenly(removable(item, side)) : [], options, notes })
    } }
  }))
}

function forgemarks(ds: Dataset): Action[] {
  const kinds: [string, number, (k: string) => boolean, string][] = [
    ...([['Crimson Iron', 0], ['Sanguine Iron', 35], ['Sovereign Iron', 50]] as const).map(([n, m]) => [n, m, (k: string) => WEAPONS.has(k) || k === 'Quiver', T('weapons and quivers', 'silah veya quiver')] as [string, number, (k: string) => boolean, string]),
    ...([['Scarlet Hide', 0], ['Incurable Hide', 35], ['Undying Hide', 50]] as const).map(([n, m]) => [n, m, (k: string) => ARMOURS.has(k) || k === 'Belt', T('armour and belts', 'zırh veya belt')] as [string, number, (k: string) => boolean, string]),
    ...([['Vermilion Gold', 0], ['Auric Gold', 35], ['Eternal Gold', 50]] as const).map(([n, m]) => [n, m, (k: string) => k === 'Amulet' || k === 'Ring', T('amulets and rings', 'amulet veya ring')] as [string, number, (k: string) => boolean, string]),
    ['Raw Bloodstone', 0, (k) => k === 'Jewel', T('jewels', 'jewel')],
  ]
  const usable = (item: Item): string | null =>
    locked(item) ?? (item.mods.some((m) => m.fractured) ? T('the item has a Fractured mod', 'itemde Fractured mod var') : !affixes(item).length ? T('no mod to replace', 'yerine konacak mod yok') : null)
  const marks = kinds.map(([name, min, fits, what]): Action => ({ id: name, name, group: 'Forgemark', omens: [], run: (item) => {
    if (!fits(item.baseDef!.k)) return never(T(`${what} only`, `yalnızca ${what}`))
    const bad = usable(item)
    if (bad) return no(bad)
    if (item.ilvl < min) return no(T(`needs item level ${min} or higher`, `item level en az ${min} olmalı`))
    const basic = !min && name !== 'Raw Bloodstone' && item.ilvl > 64
    return ok({
      effect: T('Replaces a mod of your choice with a Forgemark, which turns into a random Fractured mod at the Forgemaster\'s Bench.', 'Senin seçtiğin modun yerine Forgemark koyar; Forgemaster\'s Bench\'te rastgele bir Fractured moda dönüşür.'),
      adds: rollAfterRemoval(ds, item, removable(item), { minLevel: min }),
      notes: [
        ...(basic ? [{ text: T(`Some guides say ${name} only works up to item level 64 (this item is ${item.ilvl}). The game text doesn't mention it.`, `Bazı rehberlere göre ${name} yalnızca item level 64 ve altına uygulanır (bu item ${item.ilvl}); oyun metninde yazmıyor.`), sure: false }] : []),
        { text: T("A Fractured mod is permanent. You can't put another Forgemark on an item that has one.", 'Fractured mod kalıcıdır. Fractured modu olan iteme tekrar Forgemark basılamaz.'), sure: true },
        { text: T('The percentages are an average, as if you picked the mod to replace at random. Whether the new mod stays on the same side (prefix/suffix) is not verified.', 'Yüzdeler, seçeceğin modun rastgele olduğu varsayımıyla ortalamadır; yeni modun seçtiğinle aynı tarafta (prefix/suffix) kalıp kalmadığı doğrulanmadı.'), sure: false },
      ],
    })
  } }))
  const vials: [string, (k: string) => boolean, string, string][] = [
    ['Bloodvial of Komaki', (k) => WEAPONS.has(k), T('weapons', 'silah'), 'karui'], ['Bloodvial of Eldra', (k) => ARMOURS.has(k), T('armour', 'zırh'), 'ezomyte'],
    ['Bloodvial of Rithva', (k) => k === 'Amulet' || k === 'Ring', T('amulets and rings', 'amulet veya ring'), 'maraketh'], ['Bloodvial of Sevira', (k) => k === 'Amulet' || k === 'Belt', T('amulets and belts', 'amulet veya belt'), 'vampire'],
  ]
  return [...marks, ...vials.map(([name, fits, what, tag]): Action => ({ id: name, name, group: 'Forgemark', omens: [], run: (item) => {
    if (!fits(item.baseDef!.k)) return never(T(`${what} only`, `yalnızca ${what}`))
    const bad = usable(item)
    if (bad) return no(bad)
    if (!affixes(item).some((m) => m.affix === 's')) return no(T('no suffix to replace', 'yerine konacak suffix yok'))
    const all = poolOf(ds, item).bloodmark.map((i) => ds.mods[i]!).filter((m) => m.l <= item.ilvl)
    const own = all.filter((m) => m.tags.some((t) => t.includes(tag)))
    return ok({ effect: T('Replaces a suffix of your choice with a Bloodmark, which turns into a special Bloodforged mod when you reforge it.', 'Senin seçtiğin suffix\'in yerine Bloodmark koyar; reforge edilince özel bir Bloodforged moda dönüşür.'), options: own.length ? own : all, notes: [{ text: T('An item can only have 1 Bloodmark.', 'Bir itemde yalnızca 1 Bloodmark olabilir.'), sure: true }, ...(own.length || !all.length ? [] : [{ text: T("The data doesn't say which mods belong to this vial, so all Bloodmark mods are listed.", 'Bu flask\'a özel mod ayrımı veride bulunamadı; tüm Bloodmark modları listelendi.'), sure: false }])] })
  } }))]
}

const RES = { Fire: 'FireResistance', Cold: 'ColdResistance', Lightning: 'LightningResistance', Chaos: 'ChaosResistance' } as const

function others(ds: Dataset): Action[] {
  const basic = (name: string, run: (item: Item, omens: ReadonlySet<string>) => Outcome, omens: string[] = []): Action => ({ id: name, name, group: name === 'Vaal Orb' ? 'Vaal (Corrupted)' : 'Other', omens, run: (item, o = new Set()) => { const bad = locked(item); return bad ? no(bad) : run(item, o) } })
  const flux = (name: string, to: keyof typeof RES, from: (keyof typeof RES)[]) => basic(name, (item) => {
    const hits = affixes(item).filter((m) => !m.fractured && m.def?.g.some((g) => from.some((f) => RES[f] === g)))
    if (!hits.length) return no(T(`no ${from.join('/')} Resistance on the item`, `itemde ${from.join('/')} Resistance yok`))
    if (groupsOf(affixes(item)).has(RES[to])) return no(T(`already has ${to} Resistance`, `itemde zaten ${to} Resistance var`))
    return ok({ effect: T(`Turns a ${from.join('/')} Resistance mod into the equivalent ${to} Resistance mod.`, `Bir ${from.join('/')} Resistance modunu eşdeğer ${to} Resistance'a çevirir.`), removes: evenly(hits) })
  })
  return [
    basic('Divine Orb', (item, omens) => !item.mods.length ? no(T('no mod values to reroll', 'değeri değişecek mod yok'))
      : omens.has('Omen of Sanctification') ? (item.rarity === 'Rare' ? ok({ effect: T("Multiplies each mod's value by a random 78% to 122%. The item becomes Sanctified and can't be crafted on anymore.", 'Her modun değerini %78–%122 arası rastgele bir çarpanla değiştirir; item Sanctified olur ve artık craftlanamaz.'), notes: [{ text: T("There's no way back, so make it your very last step.", 'Geri dönüşü yok: en son adım olarak kullan.'), sure: true }] }) : no(T('Rare items only', 'yalnızca Rare item')))
      : ok({ effect: omens.has('Omen of the Blessed') ? T('Only rerolls the implicit values.', 'Yalnızca implicit değerlerini yeniden atar.') : T('Rerolls the numbers on the mods within their own ranges. The mods and their tiers stay the same.', 'Modların sayısal değerlerini kendi aralıklarında yeniden atar; modlar ve tier\'lar değişmez.'), notes: item.mods.some((m) => m.fractured) ? [{ text: T("Fractured mods don't change.", 'Fractured modlar değişmez.'), sure: true }] : [] }), ['Omen of the Blessed', 'Omen of Sanctification']),
    basic('Fracturing Orb', (item) => {
      if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
      if (item.mods.some((m) => m.fractured)) return no(T('already has a Fractured mod', 'itemde zaten Fractured mod var'))
      const can = affixes(item).filter((m) => !m.desecrated && !m.pending)
      if (can.length < 4) return no(T(`needs at least 4 mods that can be fractured (${can.length} now)`, `en az 4 fracture edilebilir mod gerekli (şu an ${can.length})`))
      return ok({ effect: T(`Locks 1 random mod for good (${(100 / can.length).toFixed(0)}% for each mod).`, `Rastgele 1 modu kalıcı kilitler (mod başına %${(100 / can.length).toFixed(0)}).`), notes: [{ text: T("Desecrated mods can't be fractured.", 'Desecrated modlar fracture edilemez.'), sure: true }] })
    }),
    basic('Vaal Orb', (item) => ok({ effect: T('Changes the item unpredictably and corrupts it. No more normal crafting after that.', 'Itemi öngörülemez biçimde değiştirir ve Corrupted yapar; sonrasında normal craft yapılamaz.'), options: poolOf(ds, item).corrupted.map((i) => ds.mods[i]!), notes: item.baseDef!.k === 'Map'
      ? [{ text: T('Known results: nothing changes, the tier goes up or down by 1, the mods are rerolled, or it gets mods above the limit (from an old guide).', 'Bilinen sonuçlar: değişmez, tier 1 artar veya azalır, modlar yeniden dağılır, sınırın üstünde mod gelir (eski bir rehberden).'), sure: false }]
      : !canBeRare(item) ? [{ text: T('On flasks and charms only the quality changes: up to 10% up or down, 23% at most (from guides).', "Flask ve charm'da yalnızca quality değişir: en fazla 10 artar ya da azalır, sınır %23 (rehberlerden)."), sure: false }]
      : [{ text: T(`You get one result: nothing, 1 to 3 mods replaced${canVaalSocket(item.baseDef!.k) ? ', a corruption enchantment or +1 socket above the limit' : ' or a corruption enchantment'}. Guides say 25% each; the game text gives no odds. More in the Vaal planner (Methods tab).`, `Tek sonuç gelir: hiçbir şey, 1–3 modun değişmesi, corruption enchantment${canVaalSocket(item.baseDef!.k) ? ' ya da sınırın üstünde +1 socket' : ''}. Rehberler her birine %25 diyor; oyun metninde yazmıyor. Ayrıntı: "Abyss, socket" sekmesi.`), sure: false }] }), ['Omen of Corruption']),
    basic('Orb of Chance', (item, omens) => item.rarity !== 'Normal' ? no(T('Normal items only', 'yalnızca Normal item')) : ok({ effect: omens.has('Omen of the Ancients') ? T('Becomes a random Unique of the same item class.', 'Aynı item sınıfından rastgele bir Unique olur.') : omens.has('Omen of Chance') ? T("Can become a Unique. With this omen the item isn't destroyed.", 'Unique olabilir; bu omen ile item yok olmaz.') : T('The item either becomes a Unique or is destroyed.', 'Ya Unique olur ya da item yok olur.') }), ['Omen of Chance', 'Omen of the Ancients']),
    flux('Blazing Flux', 'Fire', ['Cold', 'Lightning']), flux('Chilling Flux', 'Cold', ['Fire', 'Lightning']),
    flux('Crackling Flux', 'Lightning', ['Fire', 'Cold']), flux('Void Flux', 'Chaos', ['Fire', 'Cold', 'Lightning']),
  ]
}
