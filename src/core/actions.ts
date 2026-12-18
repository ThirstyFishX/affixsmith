import { ARMOURS, WEAPONS, affixes, canBeRare, groupsOf, poolOf, rollAfterRemoval, rollMany, rollable, slots } from './engine.ts'
import { moreActions } from './actions-more.ts'
import { canVaalSocket } from './abyss.ts'
import { CHAOTIC, NON_GEAR, evenly, hasOpen, isJewellery, locked, never, no, ok, removable, sideName, sideOf, type Action, type Note, type Outcome } from './outcome.ts'
import type { Dataset, Item, ModDef } from './types.ts'

export { GROUPS } from './outcome.ts'
export type { Action, Group, Note, Outcome } from './outcome.ts'

const TIERED = (names: [string, number][], group: Action['group'], omens: string[], make: (min: number) => Action['run']): Action[] =>
  names.map(([name, min]) => ({ id: name, name, group, omens, min, run: (item, o) => {
    const bad = locked(item)
    if (bad) return no(bad)
    if (min && item.ilvl < min) return no(`item level en az ${min} olmalı`)
    const out = make(min)(item, o)
    if (min && !out.blocked) out.effect += ` Yeni mod en az seviye ${min}.`
    if (min && !out.blocked) out.notes.push({ text: `Gelen mod en az ${min} seviye; yalnızca daha düşük tier'ı olan türler en yüksek tier'ından gelir.`, sure: true })
    return out
  } }))

/** Waystone, Tablet ve Relic'e yalnızca genel orb'lar ve onlara özel eşyalar uygulanır; kuralı belirsiz olanlar işaretlenir. */
function limitToGear(a: Action): Action {
  const common = a.group === 'Basic orbs' || ['Divine Orb', 'Vaal Orb', 'Orb of Chance', "Hinekora's Lock", 'Ancient Infuser'].includes(a.name) || a.group === 'Abyss (Desecration)' || a.id.startsWith('bench:')
  return { ...a, run: (item, omens) => {
    const what = NON_GEAR[item.baseDef!.k]
    if (!what) return a.run(item, omens)
    if (!common || (what === 'Waystone' && a.name === 'Orb of Chance') || (what === 'Tablet' && a.name === 'Vaal Orb')) return never(`${what} üzerinde kullanılmaz`)
    const out = a.run(item, omens)
    if (!out.blocked && what !== 'Waystone' && a.group === 'Basic orbs') out.notes.push({ text: `${what} için Rare olma ve prefix/suffix sınırı kaynaklarda bulunamadı; genel item kuralları (Magic 1+1, Rare 3+3) varsayıldı.`, sure: false })
    return out
  } }
}

export function buildActions(ds: Dataset): Action[] {
  const transmute = TIERED([['Orb of Transmutation', 0], ['Greater Orb of Transmutation', 44], ['Perfect Orb of Transmutation', 70]], 'Basic orbs', [], (minLevel) => (item) =>
    item.rarity !== 'Normal' ? no('yalnızca Normal item') : ok({ effect: 'Item Magic olur, 1 mod gelir.', adds: rollable(ds, item, { rarity: 'Magic', minLevel }) }))

  const augment = TIERED([['Orb of Augmentation', 0], ['Greater Orb of Augmentation', 44], ['Perfect Orb of Augmentation', 70]], 'Basic orbs', [], (minLevel) => (item) =>
    item.rarity !== 'Magic' ? no('yalnızca Magic item') : !hasOpen(item) ? no('boş slot yok (1 prefix + 1 suffix dolu)') : ok({ effect: 'Boş olan slota 1 mod ekler.', adds: rollable(ds, item, { minLevel }) }))

  const regal = TIERED([['Regal Orb', 0], ['Greater Regal Orb', 35], ['Perfect Regal Orb', 50]], 'Basic orbs', ['Omen of Sinistral Coronation', 'Omen of Dextral Coronation', 'Omen of Homogenising Coronation'], (minLevel) => (item, omens = new Set()) => {
    if (item.rarity !== 'Magic') return no('yalnızca Magic item')
    if (!canBeRare(item)) return never('bu item türü Rare olamaz')
    const same = omens.has('Omen of Homogenising Coronation')
    return ok({ effect: 'Item Rare olur, mevcut modlar kalır, 1 mod eklenir.', adds: rollable(ds, item, { rarity: 'Rare', minLevel, only: sideOf(omens), sameTypeAsExisting: same }), notes: same ? [homogenNote] : [] })
  })

  const alchemy: Action = { id: 'Orb of Alchemy', name: 'Orb of Alchemy', group: 'Basic orbs', omens: ['Omen of Sinistral Alchemy', 'Omen of Dextral Alchemy'], run: (item, omens = new Set()) => {
    const bad = locked(item)
    if (bad) return no(bad)
    if (item.rarity !== 'Normal' && item.rarity !== 'Magic') return no('yalnızca Normal veya Magic item')
    if (!canBeRare(item)) return never('bu item türü Rare olamaz')
    const side = sideOf(omens)
    const base = { rarity: 'Rare' as const, keep: [] }
    const max = slots(item, 'Rare', [])
    const adds = side
      ? [...rollMany(ds, item, max[side].max, { ...base, only: side }), ...rollMany(ds, item, 4 - max[side].max, { ...base, only: side === 'p' ? 's' : 'p' })]
      : rollMany(ds, item, 4, base)
    const notes: Note[] = item.rarity === 'Magic' ? [{ text: 'Magic itemdeki mevcut modlar korunmaz.', sure: true }] : []
    return ok({ effect: `Item 4 rastgele modla Rare olur${side ? ` (en fazla sayıda ${sideName(side)})` : ''}.`, adds, removes: item.rarity === 'Magic' ? affixes(item).map((mod) => ({ mod, p: 1 })) : [], notes })
  } }

  const exalt = TIERED([['Exalted Orb', 0], ['Greater Exalted Orb', 35], ['Perfect Exalted Orb', 50]], 'Basic orbs', ['Omen of Sinistral Exaltation', 'Omen of Dextral Exaltation', 'Omen of Greater Exaltation', 'Omen of Homogenising Exaltation', 'Omen of Catalysing Exaltation'], (minLevel) => (item, omens = new Set()) => {
    if (item.rarity !== 'Rare') return no('yalnızca Rare item')
    const only = sideOf(omens)
    if (!hasOpen(item, only)) return no(only ? `boş ${sideName(only)} slotu yok` : 'boş slot yok')
    const count = omens.has('Omen of Greater Exaltation') ? 2 : 1
    const same = omens.has('Omen of Homogenising Exaltation')
    const notes: Note[] = same ? [homogenNote] : []
    if (omens.has('Omen of Catalysing Exaltation')) notes.push({ text: 'Catalyst kalitesini harcayıp ilgili mod türünün şansını artırır; artışın miktarı bilinmediği için yüzdelere eklenmedi.', sure: false })
    return ok({ effect: `Boş slota ${count} rastgele mod ekler.`, adds: rollMany(ds, item, count, { minLevel, only, sameTypeAsExisting: same }), notes })
  })

  const chaos = TIERED([['Chaos Orb', 0], ['Greater Chaos Orb', 35], ['Perfect Chaos Orb', 50]], 'Basic orbs', ['Omen of Whittling', 'Omen of Sinistral Erasure', 'Omen of Dextral Erasure', ...CHAOTIC.keys()], (minLevel) => (item, omens = new Set()) => {
    if (item.rarity !== 'Rare') return no('yalnızca Rare item')
    const without = [...CHAOTIC].find(([n]) => omens.has(n))?.[1]
    if (without) return item.baseDef!.k !== 'Map' ? no('bu omen yalnızca Waystone\'da çalışır') : ok({ effect: `Waystone'un bütün modlarını, ${without} vermeyen modlarla değiştirir.`, removes: removable(item).map((mod) => ({ mod, p: 1 })), notes: [{ text: 'Kaç mod geldiği oyun metninde yazmıyor; bu yüzden şans verilmedi.', sure: false }] })
    let gone = removable(item, sideOf(omens))
    if (!gone.length) return no('silinebilecek mod yok')
    const notes: Note[] = []
    if (omens.has('Omen of Whittling')) {
      const low = Math.min(...gone.map((m) => m.def?.l ?? Infinity))
      gone = gone.filter((m) => (m.def?.l ?? Infinity) === low)
      notes.push({ text: 'En düşük seviyeli mod, modun gerektirdiği item level ile belirlenir.', sure: true })
    }
    return ok({ effect: '1 rastgele modu siler, yerine 1 rastgele mod ekler.', removes: evenly(gone), adds: rollAfterRemoval(ds, item, gone, { minLevel }), notes })
  })

  const annul: Action = { id: 'Orb of Annulment', name: 'Orb of Annulment', group: 'Basic orbs', omens: ['Omen of Sinistral Annulment', 'Omen of Dextral Annulment', 'Omen of Greater Annulment', 'Omen of Light'], run: (item, omens = new Set()) => {
    const bad = locked(item)
    if (bad) return no(bad)
    if (item.rarity !== 'Magic' && item.rarity !== 'Rare') return no('yalnızca Magic veya Rare item')
    let gone = removable(item, sideOf(omens))
    if (omens.has('Omen of Light')) gone = gone.filter((m) => m.desecrated)
    if (!gone.length) return no(omens.has('Omen of Light') ? 'itemde desecrated mod yok' : 'silinebilecek mod yok')
    const count = omens.has('Omen of Greater Annulment') ? 2 : 1
    return ok({ effect: `${count} rastgele mod siler, yerine bir şey eklemez.`, removes: evenly(gone, count) })
  } }

  return [...transmute, ...augment, ...regal, alchemy, ...exalt, ...chaos, annul, ...guaranteedActions(ds), ...desecration(ds), ...forgemarks(ds), ...others(ds), ...moreActions(ds)].map(limitToGear)
}

const homogenNote: Note = { text: 'Aynı tür, ortak mod etiketi (Life, Fire, Attack…) olarak yorumlandı.', sure: false }

/** Garanti modun seviyesi itemin item level'ını aşıyorsa uyarır: oyun metni bu durumu anlatmıyor. */
const above = (item: Item, sure: ModDef[]): Note[] => { const l = Math.min(...sure.map((m) => m.l)); return l > item.ilvl ? [{ text: `Modun seviyesi ${l}, itemin item level'ı ${item.ilvl}; bu durumda mod gelir mi doğrulanmadı.`, sure: false }] : [] }

/** Essence, alloy ve liquid emotion: mod eşleşmesi tabana göre değiştiği için item verilince çözülür. */
function guaranteedActions(ds: Dataset): Action[] {
  const names = [...new Set(ds.pools.flatMap((p) => p.guaranteed.map((g) => g[0])))]
  return names.filter((n) => ds.currencies[n]).map((name): Action => {
    const text = ds.currencies[name]!.d
    const upgrades = text.startsWith('Upgrades a Magic')
    const crafted = /\bCrafted\b/.test(text), fractured = /\bFractured\b/.test(text)
    const group = /Alloy$/.test(name) ? 'Alloy' : /Liquid/.test(name) ? 'Delirium (Emotion)' : 'Essence'
    return { id: name, name, group, omens: upgrades || group === 'Delirium (Emotion)' ? [] : ['Omen of Sinistral Crystallisation', 'Omen of Dextral Crystallisation'], run: (item, omens = new Set()) => {
      const sure = poolOf(ds, item).guaranteed.filter((g) => g[0] === name).map((g) => ds.mods[g[1]]!)
      if (!sure.length) return never('bu item türüne etkisi yok')
      const bad = locked(item)
      if (bad) return no(bad)
      if (upgrades) {
        if (item.rarity !== 'Magic') return no(item.rarity === 'Normal' ? 'önce Magic yap (Orb of Transmutation)' : 'yalnızca Magic item')
        const taken = groupsOf(affixes(item))
        const fits = sure.filter((m) => !m.g.some((g) => taken.has(g)))
        if (!fits.length) return no('aynı gruptan bir mod zaten var')
        return ok({ effect: 'Item Rare olur, mevcut modlar kalır, garanti mod eklenir.', sure: fits, notes: above(item, fits) })
      }
      if (item.rarity !== 'Rare') return no('yalnızca Rare item')
      const notes: Note[] = above(item, sure)
      let gone = removable(item, sideOf(omens))
      const sl = slots(item)
      // Garanti modun slotu doluysa yer açılması için aynı taraftan silinmesi gerekir.
      const need = new Set(sure.map((m) => m.t!))
      if (need.size === 1) {
        const side = [...need][0]!
        if (!sl[side].open) {
          if (sideOf(omens) && sideOf(omens) !== side) return no(`${sideName(side)} slotları dolu, omen diğer taraftan siliyor`)
          gone = gone.filter((m) => m.affix === side)
          notes.push({ text: `${sideName(side)} slotları dolu olduğu için silinen modun da ${sideName(side)} olacağı varsayıldı.`, sure: false })
        }
      }
      if (!gone.length) return no('silinebilecek mod yok')
      const groups = new Set(sure.flatMap((m) => m.g))
      if (affixes(item).some((m) => m.def?.g.some((g) => groups.has(g)))) notes.push({ text: 'Itemde aynı gruptan mod var; bu durumda oyunun davranışı doğrulanmadı.', sure: false })
      if (crafted) {
        const max = 1 + item.runes.filter((l) => l === 'Can have 1 additional Crafted Modifier').length
        notes.push({ text: `Bu itemde en fazla ${max} Crafted mod bulunabilir.`, sure: true })
        if (item.mods.filter((m) => m.crafted).length >= max) return no(`itemde zaten ${max} Crafted mod var`)
      }
      if (name === 'Essence of the Abyss') notes.push({ text: 'Bu işaretin kendi etkisi yok: sonra atacağın kemik her zaman onu siler ve yerine daha yüksek tier\'lı bir Desecrated mod koyar.', sure: true })
      if (fractured) notes.push({ text: 'Eklenen mod Fractured gelir: silinemez ve değiştirilemez.', sure: true })
      return ok({ effect: '1 rastgele modu siler, garanti modu ekler.', sure, removes: evenly(gone), notes })
    } }
  })
}

function desecration(ds: Dataset): Action[] {
  const kinds: [suffix: string, what: string, fits: (k: string) => boolean][] = [
    ['Jawbone', 'silah veya quiver', (k) => WEAPONS.has(k) || k === 'Quiver'],
    ['Rib', 'zırh', (k) => ARMOURS.has(k)],
    ['Collarbone', 'amulet, ring veya belt', isJewellery],
    ['Cranium', 'jewel', (k) => k === 'Jewel'],
    ['Vertebrae', 'waystone', (k) => k === 'Map'],
  ]
  const lords: Record<string, RegExp> = { 'Omen of the Sovereign': /Ulaman/, 'Omen of the Liege': /Amanamu/, 'Omen of the Blackblooded': /Kurgal/ }
  return kinds.flatMap(([bone, what, fits]) => (bone === 'Cranium' || bone === 'Vertebrae' ? ['Preserved'] : ['Gnawed', 'Preserved', 'Ancient', ...(bone === 'Collarbone' ? ['Altered'] : [])]).map((q): Action => {
    const name = `${q} ${bone}`
    const omenList = ['Omen of Sinistral Necromancy', 'Omen of Dextral Necromancy', 'Omen of Abyssal Echoes', 'Omen of Putrefaction', ...(bone === 'Jawbone' || bone === 'Collarbone' ? Object.keys(lords) : [])]
    return { id: name, name, group: 'Abyss (Desecration)', omens: omenList, run: (item, omens = new Set()) => {
      if (!fits(item.baseDef!.k)) return never(`yalnızca ${what}`)
      const bad = locked(item)
      if (bad) return no(bad)
      if (item.rarity !== 'Rare') return no('yalnızca Rare item')
      if (item.mods.some((m) => m.desecrated)) return no('item zaten desecrated')
      if (q === 'Gnawed' && item.ilvl > 64) return no('item level en fazla 64 olmalı')
      const min = q === 'Ancient' ? 40 : 0
      if (item.ilvl < min) return no(`item level en az ${min} olmalı`)
      const asked = sideOf(omens), sl = slots(item)
      // Essence of the Abyss'in koyduğu işaret: kemik her zaman onu siler, yerine daha yüksek tier'lı mod koyar.
      const mark = affixes(item).find((m) => m.lines.some((l) => /Mark of the Abyssal Lord/.test(l)))
      if (mark && asked && asked !== mark.affix && !sl[asked].open) return no(`${sideName(asked)} slotları dolu; silinecek işaret ${sideName(mark.affix!)} tarafında`)
      const side = asked ?? (mark && !sl[mark.affix === 'p' ? 's' : 'p'].open ? mark.affix! : undefined)
      const lord = Object.entries(lords).find(([o]) => omens.has(o))?.[1]
      const taken = groupsOf(affixes(item))
      const pool = poolOf(ds, item), own = q === 'Altered' ? [...pool.breach, ...pool.desecrated] : pool.desecrated // Altered: otherworldly (Breach) modlar önce
      const options = own.map((i) => ds.mods[i]!).filter((m) => m.l <= item.ilvl && m.l >= min && (!side || m.t === side) && (!lord || lord.test(m.n)) && !m.g.some((g) => taken.has(g)))
      const lowest = Math.min(...own.map((i) => ds.mods[i]!.l))
      const need = lowest > item.ilvl && Number.isFinite(lowest) ? lowest : 0
      const notes: Note[] = [
        { text: 'Açığa çıkmamış bir Desecrated mod ekler; Well of Souls\'ta açılır ve fracture edilemez.', sure: true },
        options.length
          ? { text: 'Liste yalnızca desecration\'a özel modları gösterir; seçeneklerde normal havuzdan modlar da çıkabilir.', sure: false }
          : { text: `Desecration'a özel modlar${need ? ` item level ${need} ister; bu itemde` : ' bu itemle çakışıyor;'} yalnızca normal havuzdan seçenek beklenir.`, sure: false },
      ]
      if (q === 'Altered') notes.push({ text: 'Otherworldly (Breach) modları açabilir; gelme şansı oyun metninde yazmıyor.', sure: true })
      if (omens.has('Omen of Putrefaction')) return ok({ effect: 'Tüm modları siler, en fazla 6 açığa çıkmamış mod koyar ve itemi corrupt eder.', removes: removable(item).map((mod) => ({ mod, p: 1 })), options, notes })
      if (omens.has('Omen of Abyssal Echoes')) notes.push({ text: 'Açarken seçenekleri bir kez yenileyebilirsin.', sure: true })
      if (mark) return ok({ effect: 'Mark of the Abyssal Lord silinir, yerine daha yüksek tier\'lı 1 Desecrated mod gelir.', removes: [{ mod: mark, p: 1 }], options, notes })
      const full = !hasOpen(item, side)
      return ok({ effect: full ? 'Slotlar dolu: 1 rastgele mod silinir, 1 Desecrated mod eklenir.' : '1 Desecrated mod ekler.', removes: full ? evenly(removable(item, side)) : [], options, notes })
    } }
  }))
}

function forgemarks(ds: Dataset): Action[] {
  const kinds: [string, number, (k: string) => boolean, string][] = [
    ...([['Crimson Iron', 0], ['Sanguine Iron', 35], ['Sovereign Iron', 50]] as const).map(([n, m]) => [n, m, (k: string) => WEAPONS.has(k) || k === 'Quiver', 'silah veya quiver'] as [string, number, (k: string) => boolean, string]),
    ...([['Scarlet Hide', 0], ['Incurable Hide', 35], ['Undying Hide', 50]] as const).map(([n, m]) => [n, m, (k: string) => ARMOURS.has(k) || k === 'Belt', 'zırh veya belt'] as [string, number, (k: string) => boolean, string]),
    ...([['Vermilion Gold', 0], ['Auric Gold', 35], ['Eternal Gold', 50]] as const).map(([n, m]) => [n, m, (k: string) => k === 'Amulet' || k === 'Ring', 'amulet veya ring'] as [string, number, (k: string) => boolean, string]),
    ['Raw Bloodstone', 0, (k) => k === 'Jewel', 'jewel'],
  ]
  const usable = (item: Item): string | null =>
    locked(item) ?? (item.mods.some((m) => m.fractured) ? 'itemde Fractured mod var' : !affixes(item).length ? 'yerine konacak mod yok' : null)
  const marks = kinds.map(([name, min, fits, what]): Action => ({ id: name, name, group: 'Forgemark', omens: [], run: (item) => {
    if (!fits(item.baseDef!.k)) return never(`yalnızca ${what}`)
    const bad = usable(item)
    if (bad) return no(bad)
    if (item.ilvl < min) return no(`item level en az ${min} olmalı`)
    const basic = !min && name !== 'Raw Bloodstone' && item.ilvl > 64
    return ok({
      effect: 'Senin seçtiğin modun yerine Forgemark koyar; Reforging Bench\'te rastgele bir Fractured moda dönüşür.',
      adds: rollAfterRemoval(ds, item, removable(item), { minLevel: min }),
      notes: [
        ...(basic ? [{ text: `Bazı rehberlere göre ${name} yalnızca item level 64 ve altına uygulanır (bu item ${item.ilvl}); oyun metninde yazmıyor.`, sure: false }] : []),
        { text: 'Fractured mod kalıcıdır. Fractured modu olan iteme tekrar Forgemark basılamaz.', sure: true },
        { text: 'Yüzdeler, seçeceğin modun rastgele olduğu varsayımıyla ortalamadır; yeni modun seçtiğinle aynı tarafta (prefix/suffix) kalıp kalmadığı doğrulanmadı.', sure: false },
      ],
    })
  } }))
  const vials: [string, (k: string) => boolean, string, string][] = [
    ['Bloodvial of Komaki', (k) => WEAPONS.has(k), 'silah', 'karui'], ['Bloodvial of Eldra', (k) => ARMOURS.has(k), 'zırh', 'ezomyte'],
    ['Bloodvial of Rithva', (k) => k === 'Amulet' || k === 'Ring', 'amulet veya ring', 'maraketh'], ['Bloodvial of Sevira', (k) => k === 'Amulet' || k === 'Belt', 'amulet veya belt', 'vampire'],
  ]
  return [...marks, ...vials.map(([name, fits, what, tag]): Action => ({ id: name, name, group: 'Forgemark', omens: [], run: (item) => {
    if (!fits(item.baseDef!.k)) return never(`yalnızca ${what}`)
    const bad = usable(item)
    if (bad) return no(bad)
    if (!affixes(item).some((m) => m.affix === 's')) return no('yerine konacak suffix yok')
    const all = poolOf(ds, item).bloodmark.map((i) => ds.mods[i]!).filter((m) => m.l <= item.ilvl)
    const own = all.filter((m) => m.tags.some((t) => t.includes(tag)))
    return ok({ effect: 'Senin seçtiğin suffix\'in yerine Bloodmark koyar; reforge edilince özel bir Bloodforged moda dönüşür.', options: own.length ? own : all, notes: [{ text: 'Bir itemde yalnızca 1 Bloodmark olabilir.', sure: true }, ...(own.length || !all.length ? [] : [{ text: 'Bu şişeye özel mod ayrımı veride bulunamadı; tüm Bloodmark modları listelendi.', sure: false }])] })
  } }))]
}

const RES = { Fire: 'FireResistance', Cold: 'ColdResistance', Lightning: 'LightningResistance', Chaos: 'ChaosResistance' } as const

function others(ds: Dataset): Action[] {
  const basic = (name: string, run: (item: Item, omens: ReadonlySet<string>) => Outcome, omens: string[] = []): Action => ({ id: name, name, group: name === 'Vaal Orb' ? 'Vaal (Corrupted)' : 'Other', omens, run: (item, o = new Set()) => { const bad = locked(item); return bad ? no(bad) : run(item, o) } })
  const flux = (name: string, to: keyof typeof RES, from: (keyof typeof RES)[]) => basic(name, (item) => {
    const hits = affixes(item).filter((m) => !m.fractured && m.def?.g.some((g) => from.some((f) => RES[f] === g)))
    if (!hits.length) return no(`itemde ${from.join('/')} Resistance yok`)
    if (groupsOf(affixes(item)).has(RES[to])) return no(`itemde zaten ${to} Resistance var`)
    return ok({ effect: `Bir ${from.join('/')} Resistance modunu eşdeğer ${to} Resistance'a çevirir.`, removes: evenly(hits) })
  })
  return [
    basic('Divine Orb', (item, omens) => !item.mods.length ? no('değeri değişecek mod yok')
      : omens.has('Omen of Sanctification') ? (item.rarity === 'Rare' ? ok({ effect: 'Her modun değerini %78–%122 arası rastgele bir çarpanla değiştirir; item Sanctified olur ve artık craftlanamaz.', notes: [{ text: 'Geri dönüşü yok: en son adım olarak kullan.', sure: true }] }) : no('yalnızca Rare item'))
      : ok({ effect: omens.has('Omen of the Blessed') ? 'Yalnızca implicit değerlerini yeniden atar.' : 'Modların sayısal değerlerini kendi aralıklarında yeniden atar; modlar ve tier\'lar değişmez.', notes: item.mods.some((m) => m.fractured) ? [{ text: 'Fractured modlar değişmez.', sure: true }] : [] }), ['Omen of the Blessed', 'Omen of Sanctification']),
    basic('Fracturing Orb', (item) => {
      if (item.rarity !== 'Rare') return no('yalnızca Rare item')
      if (item.mods.some((m) => m.fractured)) return no('itemde zaten Fractured mod var')
      const can = affixes(item).filter((m) => !m.desecrated && !m.pending)
      if (can.length < 4) return no(`en az 4 fracture edilebilir mod gerekli (şu an ${can.length})`)
      return ok({ effect: `Rastgele 1 modu kalıcı kilitler (mod başına %${(100 / can.length).toFixed(0)}).`, notes: [{ text: 'Desecrated modlar fracture edilemez.', sure: true }] })
    }),
    basic('Vaal Orb', (item) => ok({ effect: 'Itemi öngörülemez biçimde değiştirir ve Corrupted yapar; sonrasında normal craft yapılamaz.', options: poolOf(ds, item).corrupted.map((i) => ds.mods[i]!), notes: item.baseDef!.k === 'Map'
      ? [{ text: 'Bilinen sonuçlar: değişmez, tier 1 artar veya azalır, modlar yeniden dağılır, sınırın üstünde mod gelir (eski bir rehberden).', sure: false }]
      : [{ text: `Tek sonuç gelir: hiçbir şey, 1–3 modun değişmesi, corruption enchantment${canVaalSocket(item.baseDef!.k) ? ' ya da sınırın üstünde +1 soket' : ''}. Rehberler her birine %25 diyor; oyun metninde yazmıyor. Ayrıntı: "Abyss, soket" sekmesi.`, sure: false }] }), ['Omen of Corruption']),
    basic('Orb of Chance', (item, omens) => item.rarity !== 'Normal' ? no('yalnızca Normal item') : ok({ effect: omens.has('Omen of the Ancients') ? 'Aynı item sınıfından rastgele bir Unique olur.' : omens.has('Omen of Chance') ? 'Unique olabilir; bu omen ile item yok olmaz.' : 'Ya Unique olur ya da item yok olur.' }), ['Omen of Chance', 'Omen of the Ancients']),
    flux('Blazing Flux', 'Fire', ['Cold', 'Lightning']), flux('Chilling Flux', 'Cold', ['Fire', 'Lightning']),
    flux('Crackling Flux', 'Lightning', ['Fire', 'Cold']), flux('Void Flux', 'Chaos', ['Fire', 'Cold', 'Lightning']),
  ]
}
