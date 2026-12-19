import { ARMOURS, WEAPONS, affixes, families, poolOf } from './engine.ts'
import { T } from './lang.ts'
import { NON_GEAR, evenly, isJewellery, locked, never, no, ok, removable, type Action, type Group, type Note, type Outcome } from './outcome.ts'
import { template } from './parse.ts'
import { effectOn } from './sockets.ts'
import type { Dataset, Item, ModDef } from './types.ts'

const CASTER = new Set(['Wand', 'Staff', 'Sceptre'])
const MARTIAL = new Set([...WEAPONS].filter((k) => !CASTER.has(k)))
const FLASKS = new Set(['LifeFlask', 'ManaFlask'])
const isFlask = (k: string) => FLASKS.has(k)
/** No item goes over this quality, whatever raises its limit (40 before 1.0). */
export const QUALITY_CAP = 50
/** The usual limit is 20%; lines like "+20% to Maximum Quality" (Breach Ring, Greatbow…) and "Maximum Quality is 40%" raise it. */
export function maxQuality(item: Item): number {
  const lines = [...item.mods.flatMap((m) => m.lines), ...item.extras, ...item.runes]
  const set = lines.map((l) => /^Maximum Quality is (\d+)/i.exec(l)?.[1]).find(Boolean)
  return Math.min(QUALITY_CAP, lines.reduce((s, l) => s + Number(/^\+(\d+)(?:\([^)]*\))?% to Maximum Quality/i.exec(l)?.[1] ?? 0), Number(set ?? 20)))
}
const text = (m: ModDef) => m.x.replace(/\n/g, ' / ')

type Run = (item: Item) => Outcome
/** An action for items that can still be crafted on (not corrupted). */
const plain = (group: Group, name: string, fits: (k: string) => boolean, what: string, run: Run): Action => ({ id: name, name, group, omens: [], run: (item) => {
  if (!fits(item.baseDef!.k)) return never(T(`${what} only`, `yalnızca ${what}`))
  const bad = locked(item)
  return bad ? no(bad) : run(item)
} })
/** An action that only works on corrupted items. */
const onCorrupted = (name: string, fits: (k: string) => boolean, what: string, run: Run): Action => ({ id: name, name, group: 'Vaal (Corrupted)', omens: [], run: (item) => {
  if (!fits(item.baseDef!.k)) return never(T(`${what} only`, `yalnızca ${what}`))
  if (!item.corrupted) return no(T('corrupted items only', 'yalnızca corrupted item'))
  if (item.mirrored) return no('item mirrored')
  return run(item)
} })

export const moreActions = (ds: Dataset): Action[] => [...quality(), ...catalysts(ds), ...sockets(ds), ...upgradeMarks(ds), ...corrupted(ds), ...anoint(ds), ...forge(ds), ...bench(ds), ...special()]

function quality(): Action[] {
  const weaponText = T('1% more Physical Damage for each 1% quality', 'her %1 quality, %1 daha fazla Physical Damage verir'), armourText = T('1% more Armour, Evasion, Energy Shield and Runic Ward for each 1% quality', 'her %1 quality, %1 daha fazla Armour, Evasion, Energy Shield ve Runic Ward verir')
  const casterText = T('quality adds a bonus to the skill the item grants (Grants Skill)', 'quality, itemin verdiği skill\'e (Grants Skill) bonus ekler')
  const raise = (gain: string): Run => (item) => (item.quality?.value ?? 0) >= maxQuality(item) ? no(T(`quality is already maxed (${item.quality!.value}%)`, `quality zaten en yüksek (%${item.quality!.value})`))
    : ok({ effect: T(`Raises the quality (${item.quality?.value ?? 0}% now, ${maxQuality(item)}% at most): ${gain}.`, `Quality'yi artırır (şu an %${item.quality?.value ?? 0}, en fazla %${maxQuality(item)}): ${gain}.`) })
  const infuse = (gain: string): Run => (item) => (item.quality?.value ?? 0) < maxQuality(item) ? no(T(`get the quality to ${maxQuality(item)}% first (${item.quality?.value ?? 0}% now)`, `önce quality'yi %${maxQuality(item)} yap (şu an %${item.quality?.value ?? 0})`))
    : item.quality!.value >= Math.min(QUALITY_CAP, maxQuality(item) + 10) ? no(T('quality is already as far over the limit as it can go', 'quality sınırı aşılmış en yüksek değerde'))
    : ok({ effect: T(`Can push the quality up to 10% over the ${maxQuality(item)}% limit: ${gain}.`, `Quality'yi %${maxQuality(item)} sınırının en fazla %10 üstüne çıkarabilir: ${gain}.`), notes: [{ text: T("It can corrupt the item, so don't use it until the rest of your crafting is done. The game text doesn't give the chance.", 'Itemi corrupt etme ihtimali var; diğer craft\'ları bitirmeden kullanma. Olasılık oyun metninde yazmıyor.'), sure: true }] })
  const martial = (k: string) => MARTIAL.has(k), caster = (k: string) => CASTER.has(k), armour = (k: string) => ARMOURS.has(k), jewel = (k: string) => k === 'Ring' || k === 'Amulet'
  return [
    plain('Breach and quality', "Blacksmith's Whetstone", martial, T('martial weapons', 'martial silah'), raise(weaponText)),
    plain('Breach and quality', "Arcanist's Etcher", caster, T('wands, staves and sceptres', 'wand, staff veya sceptre'), raise(casterText)),
    plain('Breach and quality', "Armourer's Scrap", armour, T('armour', 'zırh'), raise(armourText)),
    plain('Breach and quality', "Glassblower's Bauble", isFlask, T('flasks', 'flask'), raise(T('1% more Life or Mana recovered for each 1% quality', 'her %1 quality, %1 daha fazla Life veya Mana yenilenmesi verir'))),
    plain('Breach and quality', "Vaal Blacksmith's Infuser", martial, T('martial weapons', 'martial silah'), infuse(weaponText)),
    plain('Breach and quality', "Vaal Arcanist's Infuser", caster, T('wands, staves and sceptres', 'wand, staff veya sceptre'), infuse(casterText)),
    plain('Breach and quality', "Vaal Armourer's Infuser", armour, T('armour', 'zırh'), infuse(armourText)),
    plain('Breach and quality', 'Vaal Catalysing Infuser', jewel, T('rings and amulets', 'ring veya amulet'), infuse(T('mods that match the catalyst type get higher values', 'catalyst türüne uyan modların değerleri artar'))),
  ]
}

/** Type name in the catalyst's description -> mod tag. */
const CATALYST_TAG: Record<string, string> = { 'Armour, Evasion and Energy Shield': 'defences' }

function catalysts(ds: Dataset): Action[] {
  return Object.entries(ds.currencies).flatMap(([name, c]): Action[] => {
    const m = /^Adds quality that enhances (.+) modifiers on a (ring or amulet|jewel)/.exec(c.d)
    if (!m) return []
    const kind = m[1]!, tag = CATALYST_TAG[kind] ?? kind.toLowerCase(), forJewel = m[2] === 'jewel'
    return [plain('Breach and quality', name, (k) => (forJewel ? k === 'Jewel' : k === 'Ring' || k === 'Amulet'), T(forJewel ? 'jewels' : 'rings and amulets', m[2]!.replace(' or ', ' veya ')), (item) => {
      const q = item.quality, max = maxQuality(item), same = q?.type?.toLowerCase().startsWith(kind.toLowerCase().split(',')[0]!)
      if (same && q!.value >= max) return no(T(`${kind} quality is already maxed (${q!.value}%)`, `${kind} quality'si zaten en yüksek (%${q!.value})`))
      const hits = affixes(item).filter((x) => x.def?.tags.includes(tag))
      const notes: Note[] = []
      if (q && !same) notes.push({ text: T(`Replaces the ${q.type ?? 'other'} quality on the item (${q.value}%).`, `Itemdeki ${q.type ?? 'diğer'} quality'sinin (%${q.value}) yerine geçer.`), sure: true })
      if (!hits.length) notes.push({ text: T(`There are no ${kind} mods on the item right now, so it won't do anything.`, `Itemde şu an ${kind} türünde mod yok; faydası olmaz.`), sure: true })
      return ok({ effect: T(`Adds quality that boosts ${kind} mods (${max}% at most).`, `${kind.replace(' and ', ' ve ')} modlarını güçlendiren quality ekler (en fazla %${max}).`), changes: hits.map((mod) => ({ mod, to: T(`up to ${max}% higher value`, `değeri en fazla %${max} artar`) })), notes })
    })]
  })
}

/** How many sockets an Artificer's Orb can reach. Not in the game text; the number comes from 1.0 guides. */
export const maxSockets = (k: string) => (k === 'Body Armour' || ['Bow', 'Crossbow', 'Staff', 'Warstaff', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Talisman'].includes(k) ? 2 : 1)

/** Item classes that can have Augment sockets. */
export const takesSockets = (k: string) => MARTIAL.has(k) || k === 'Wand' || k === 'Staff' || ARMOURS.has(k)

/** Runes that never leave the item again (1.0): the ones made from Uniques with Aldur's Legacy, and Astrid's Creativity. */
const SOCKET_BOUND = /^Legacy of |^Astrid's Creativity$/

function sockets(ds: Dataset): Action[] {
  const artificer = plain('Runes and sockets', "Artificer's Orb", takesSockets, T('martial weapons, wands, staves and armour', 'martial silah, wand, staff veya zırh'), (item) => {
    const max = maxSockets(item.baseDef!.k)
    return item.sockets >= max ? no(T(`at the socket limit (${item.sockets}/${max}); going over it takes a Vaal Orb or an Exceptional base`, `socket sınırında (${item.sockets}/${max}); sınırın üstü Vaal Orb veya Exceptional taban ister`)) : ok({ effect: T(`Adds 1 Augment socket (${item.sockets} now, ${max} at most).`, `1 Augment socket'i ekler (şu an ${item.sockets}, en fazla ${max}).`), notes: [{ text: T("The socket limit (2 on body armours and two-handed weapons, 1 on the rest) comes from guides. The game text doesn't mention it.", 'Socket sınırı (body armour ve iki elli silah 2, diğerleri 1) rehberlerden; oyun metninde yazmıyor.'), sure: false }] })
  })
  const extraction: Action = { id: 'Orb of Extraction', name: 'Orb of Extraction', group: 'Runes and sockets', omens: [], run: (item) => !item.runes.length ? no(T('no runes in the item', 'itemde takılı rune yok'))
    : ok({ effect: T('Destroys the item and gives you back the runes in it.', 'Itemi yok eder, takılı rune\'ları geri verir.'), notes: [{ text: T("You don't get Socket-bound runes back.", 'Socket-bound rune\'lar geri gelmez.'), sure: true }] }) }
  const runes = ds.augments.map((a): Action => ({ id: `rune:${a.n}`, name: a.n, group: 'Runes and sockets', omens: [], run: (item) => {
    const fx = effectOn(a, item.baseDef!.k)
    if (!fx) return never(T("doesn't fit this item type", 'bu item türüne takılmaz'))
    if (!item.sockets) return no(T('no sockets on the item', 'itemde socket yok'))
    if (item.mirrored) return no('item mirrored')
    const theme = fx.x.map((l) => /^Can roll (.+) modifiers$/.exec(l)?.[1]?.toLowerCase()).find(Boolean)
    const notes: Note[] = [{ text: T("You can't take a rune out the normal way. You can only put another one over it.", 'Takılan rune normal yolla çıkarılamaz; yalnızca başka bir rune\'la değiştirilebilir.'), sure: true }]
    if (SOCKET_BOUND.test(a.n)) notes.push({ text: T('Socket-bound: it stays in this item. An Orb of Extraction destroys it too.', 'Socket-bound: bu itemde kalır, Orb of Extraction ile de geri gelmez.'), sure: true })
    if (a.lim) notes.push({ text: T(`Limit: ${a.lim === '1' ? 'only 1 socketed at a time' : a.lim}.`, `Sınır: ${a.lim === '1' ? 'aynı anda 1 tane takılabilir' : a.lim}.`), sure: true })
    if (a.l) notes.push({ text: T(`Needs character level ${a.l}.`, `Gereken karakter seviyesi: ${a.l}.`), sure: true })
    if (fx.b.length) notes.push({ text: T(`Shaman only (Wisdom of the Maji): ${fx.b.join(' / ')}`, `Yalnızca Shaman (Wisdom of the Maji): ${fx.b.join(' / ')}`), sure: true })
    const next = a.t && ds.bench.find((b) => b.i.length === 1 && b.i[0]![0] === a.n)
    if (next) notes.push({ text: T(`Forgemaster's Bench: ${next.i[0]![1]}x ${a.n} = 1 ${next.r}.`, `Forgemaster's Bench: ${next.i[0]![1]} adet ${a.n} = 1 ${next.r}.`), sure: true })
    if (theme) notes.push({ text: T("These mods join the normal pool while the rune is socketed. Their odds aren't known.", 'Bu modlar, rune takılıyken normal havuza katılır; gelme şansları bilinmiyor.'), sure: false })
    return ok({ effect: fx.x.join(' / ') || T('Only gives a Shaman bonus.', 'Yalnızca Shaman bonusu verir.'), gives: fx.x, options: theme ? (poolOf(ds, item).unlock[theme] ?? []).map((i) => ds.mods[i]!) : [], notes })
  } }))
  return [artificer, extraction, ...runes]
}

/** Can it be anointed: an amulet or a Raven-Touched helmet. */
export const canAnoint = (item: Item) => item.baseDef!.k === 'Amulet' || (item.baseDef!.k === 'Helmet' && [...item.runes, ...item.extras].some((l) => /Raven-Touched/.test(l)))

function anoint(ds: Dataset): Action[] {
  return [{ id: 'bench:anoint', name: 'Anoint (Instilling)', group: 'Delirium (Emotion)', omens: [], icon: ds.currencies['Concentrated Liquid Isolation']?.a ?? null, run: (item) => {
    if (!canAnoint(item)) return never(T('amulets only (or a Raven-Touched helmet)', 'yalnızca amulet (veya Raven-Touched helmet)'))
    if (item.mirrored) return no('item mirrored')
    return ok({ effect: T(`Adds 1 Notable from the passive tree for 3 Liquid Emotions at the Withered Willow. All ${ds.notables.length} recipes are in the Possible mods tab, under Anoint.`, `Withered Willow'da 3 Liquid Emotion ile pasif ağaçtan 1 Notable ekler. ${ds.notables.length} tarifin tamamı: "Ne gelebilir?" sekmesi, Anoint.`), notes: [
      { text: T("A Notable you already have on the tree doesn't count twice.", 'Pasif ağaçta zaten aldığın Notable ikinci kez etki etmez.'), sure: true },
      ...(item.corrupted || item.sanctified ? [{ text: T('Whether you can anoint a Corrupted or Sanctified item is not verified.', 'Corrupted veya Sanctified iteme anoint yapılabildiği doğrulanmadı.'), sure: false }] : []),
    ] })
  } }]
}

/** Verisium Anvil: the base turns into its Runeforged / Runemastered version. */
function forge(ds: Dataset): Action[] {
  return ds.forge.map((f): Action => ({ id: `anvil:${f.u ?? ''}:${f.b}:${f.r}`, name: f.r, group: 'Bench and Anvil', omens: [], icon: ds.bases[f.r]?.a ?? ds.bases[f.b]?.a ?? null, run: (item) => {
    if (f.u ? item.name !== f.u : item.rarity === 'Unique' || item.base !== f.b) return never(T('recipe for another base', 'başka tabanın tarifi'))
    const bad = locked(item)
    if (bad) return no(bad)
    return ok({ effect: T(`Turns the base into ${f.r} at the Verisium Anvil: ${f.c.map(([n, c]) => `${c}x ${n}`).join(' + ')}.`, `Verisium Anvil'de tabanı ${f.r} yapar: ${f.c.map(([n, c]) => `${c}x ${n}`).join(' + ')}.`), notes: [
      ...(ARMOURS.has(item.baseDef!.k) ? [{ text: T('Adds Runic Ward to armour. Bases above level 55 lose some of their normal defences.', 'Zırha Runic Ward ekler. Seviye 55 üstü tabanlarda normal savunmanın bir kısmı azalır.'), sure: true }] : []),
      { text: T('No source says whether the item keeps its mods. If the item is worth something, check the preview in the game first.', 'Itemdeki modların korunup korunmadığı kaynaklarda yazmıyor; değerli itemde önce oyundaki önizlemeye bak.'), sure: false },
    ] })
  } }))
}

/** Forgemaster's Bench recipes that use this item (the 3-to-1 rune and essence recipes are a note on their own rows). */
function bench(ds: Dataset): Action[] {
  const reforge: Action = { id: 'bench:reforge', name: T('Three into one', 'Üçten bir'), group: 'Bench and Anvil', omens: [], icon: ds.currencies['Liquid Verisium']?.a ?? null, run: (item) => {
    if (NON_GEAR[item.baseDef!.k] || item.rarity === 'Unique') return never(T('Magic and Rare gear only', 'yalnızca Magic ve Rare ekipman'))
    if (item.corrupted || item.mirrored) return no(item.corrupted ? 'item corrupted' : 'item mirrored')
    if (item.rarity === 'Normal') return no(T('Magic and Rare items only', 'yalnızca Magic ve Rare item'))
    return ok({ effect: T(`Forgemaster's Bench: 3x ${item.rarity} ${item.base} = a new, unidentified ${item.rarity} one with other mods.`, `Forgemaster's Bench: 3 adet ${item.rarity} ${item.base} = başka modlarla yeni, unidentified bir ${item.rarity} item.`), notes: [{ text: T('All three need the same base and the same rarity. The new one gets the lowest item level of the three (from a guide).', 'Üçünün de tabanı ve rarity\'si aynı olmalı. Yeni item, üçünün en düşük item level\'ını alır (bir rehberden).'), sure: false }] })
  } }
  return [reforge, ...ds.bench.filter((b) => /^[\x20-\x7e\u00c0-\u017f]+$/.test(b.r + b.i.map((x) => x[0]).join('')) && b.i.some(([n]) => ds.bases[n] || ds.uniqueArt[n])).map((b): Action => {
    const name = b.r.replace(' Item (rare, unidentified)', '')
    return { id: `bench:${b.r}`, name, group: 'Bench and Anvil', omens: [], icon: ds.bases[name]?.a ?? ds.uniqueArt[name] ?? ds.augments.find((a) => a.n === name)?.a ?? null, run: (item) => {
      if (!b.i.some(([n]) => (item.rarity === 'Unique' ? item.name === n : item.base === n && !ds.uniqueArt[n]))) return never(T('recipe for another item', 'başka itemin tarifi'))
      if (item.corrupted || item.mirrored) return no(item.corrupted ? 'item corrupted' : 'item mirrored')
      return ok({ effect: `Forgemaster's Bench: ${b.i.map(([n, c]) => `${c}x ${n}`).join(' + ')} = ${name}.`, notes: [{ text: T('The ingredients are used up. No source says their mods carry over to the result.', 'Malzemeler tüketilir; üzerlerindeki modların sonuca geçtiğine dair bir bilgi yok.'), sure: false }] })
    } }
  })]
}

/** Upgrading Forgemark: raises a mod by 1 tier; only up to item level 35. */
function upgradeMarks(ds: Dataset): Action[] {
  const mark = (name: string, fits: (k: string) => boolean, what: string) => plain('Forgemark', name, fits, what, (item) => {
    if (item.ilvl > 35) return no(T('needs item level 35 or lower', 'item level en fazla 35 olmalı'))
    if (item.mods.some((m) => m.fractured)) return no(T('the item has a Fractured mod', 'itemde Fractured mod var'))
    const tiers = new Map(families(ds, item).flatMap((f) => f.tiers.map((t, i) => [t.mod, f.tiers[i - 1] ?? null] as const)))
    const changes = affixes(item).flatMap((mod) => { const up = mod.def && tiers.get(mod.def); return up ? [{ mod, to: `T${up.tier}: ${text(up.mod)}` }] : [] })
    if (!changes.length) return no(T('no mod that can go up a tier', 'yükseltilebilecek mod yok'))
    return ok({ effect: T('Raises a mod of your choice by 1 tier at the Forgemaster\'s Bench.', 'Senin seçtiğin modu Forgemaster\'s Bench\'te 1 tier yükseltir.'), changes, notes: [{ text: T('Whether the item level limits the new tier is not verified.', 'Yeni tier\'ın item level sınırına takılıp takılmadığı doğrulanmadı.'), sure: false }] })
  })
  return [
    mark('Sanguar Resin', (k) => WEAPONS.has(k) || k === 'Quiver', T('weapons and quivers', 'silah veya quiver')),
    mark('Sanguar Thread', (k) => ARMOURS.has(k) || k === 'Belt', T('armour and belts', 'zırh veya belt')),
    mark('Sanguar Oil', (k) => k === 'Amulet' || k === 'Ring', T('amulets and rings', 'amulet veya ring')),
  ]
}

function corrupted(ds: Dataset): Action[] {
  const equip = (k: string) => !isFlask(k) && k !== 'UtilityFlask'
  /** The item's corruption enchantment after an Orb of Sacrifice. */
  const upgraded = (item: Item): string[] => {
    const pool = poolOf(ds, item)
    return item.extras.flatMap((l) => {
      const at = pool.corrupted.findIndex((i) => template(text(ds.mods[i]!)) === template(l)), up = at < 0 ? -1 : pool.corruptedUp[at]!
      return up < 0 ? [] : [`${l} → ${text(ds.mods[up]!)}`]
    })
  }
  const sacrifice = (name: string, fits: (k: string) => boolean, what: string) => onCorrupted(name, fits, what, (item) => {
    if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
    const gives = upgraded(item), gone = removable(item)
    if (!gives.length) return no(T('no corruption enchantment that can be upgraded', 'itemde yükseltilebilecek corruption enchantment yok'))
    return ok({ effect: T('Upgrades the corruption enchantment, but removes 1 random mod in return.', 'Corruption enchantment\'ı güçlendirir, karşılığında 1 rastgele modu siler.'), gives, removes: evenly(gone) })
  })
  return [
    onCorrupted("Architect's Orb", equip, T('gear and jewels', 'ekipman veya jewel'), () => ok({ effect: T('Changes a corrupted item unpredictably once more, or destroys it.', 'Corrupted itemi öngörülemez biçimde bir kez daha değiştirir ya da yok eder.'), notes: [{ text: T("The game text doesn't give the chance of losing the item.", 'Yok olma olasılığı oyun metninde yazmıyor.'), sure: true }] })),
    sacrifice("Yaomac's Orb of Sacrifice", (k) => WEAPONS.has(k) || k === 'Quiver', T('weapons and quivers', 'silah veya quiver')),
    sacrifice("Kopec's Orb of Sacrifice", (k) => ARMOURS.has(k), T('armour', 'zırh')),
    sacrifice("Kamasa's Orb of Sacrifice", isJewellery, T('amulets, rings and belts', 'amulet, ring veya belt')),
    sacrifice("Yugul's Orb of Sacrifice", (k) => k === 'Jewel', T('jewels', 'jewel')),
    onCorrupted('Vaal Siphoner', isJewellery, T('amulets, rings and belts', 'amulet, ring veya belt'), (item) => {
      if (item.rarity !== 'Rare') return no(T('Rare items only', 'yalnızca Rare item'))
      const mods = affixes(item)
      if (!mods.length) return no(T('no mods on the item', 'itemde mod yok'))
      return ok({ effect: T('Once you kill enough monsters, 1 random mod drops in tier and the values of the others go up.', 'Gereken sayıda canavar öldürünce 1 rastgele modun tier\'ı düşer, diğer modların değerleri yükselir.'), changes: mods.map((mod) => ({ mod, to: T(`${(100 / mods.length).toFixed(0)}% to drop in tier, otherwise up to 10% over its maximum`, `%${(100 / mods.length).toFixed(0)} tier düşer, yoksa en fazla %10 aşabilir`) })), notes: [{ text: T('Values that go up are rerolled between what they are now and 10% over the top of their range.', 'Yükselen değerler, şu anki değer ile aralığın en yükseğinin %10 üstü arasında yeniden atılır.'), sure: true }] })
    }),
    { id: 'Vaal Cultivation Orb', name: 'Vaal Cultivation Orb', group: 'Vaal (Corrupted)', omens: [], run: (item) => item.rarity !== 'Unique' ? never(T('Unique items only', 'yalnızca Unique item'))
      : ok({ effect: T('Replaces up to 2 mods on a corrupted Vaal Unique. Turns any other Unique into a different, corrupted Unique of the same item class.', 'Corrupted bir Vaal Unique\'te en fazla 2 modu değiştirir; diğer Unique\'leri aynı sınıftan corrupted başka bir Unique\'e çevirir.') }) },
  ]
}

function special(): Action[] {
  const any = () => true
  return [
    plain('Other', "Hinekora's Lock", any, '', () => ok({ effect: T('Lets you see what the next currency will do before you use it.', 'Bir sonraki currency\'nin sonucunu atmadan önce görmeni sağlar.'), notes: [{ text: T('Changing the item in any way removes the effect.', 'Itemi herhangi bir şekilde değiştirince bu özellik kalkar.'), sure: true }] })),
    { id: 'Mirror of Kalandra', name: 'Mirror of Kalandra', group: 'Other', omens: [], run: (item) => item.mirrored ? no('item mirrored') : item.rarity === 'Unique' ? never('') : ok({ effect: T("Makes a Mirrored copy of the item. The copy can't be crafted on.", 'Itemin Mirrored bir kopyasını oluşturur; kopya craftlanamaz.'), notes: item.corrupted ? [{ text: T('Whether it works on a corrupted item is not verified.', 'Corrupted iteme kullanılabildiği doğrulanmadı.'), sure: false }] : [] }) },
    plain('Vaal (Corrupted)', 'Ancient Infuser', (k) => k === 'TowerAugmentation', T('Tablets', 'tablet'), () => ok({ effect: T('Changes the Tablet unpredictably and corrupts it.', 'Tableti öngörülemez biçimde değiştirir ve Corrupted yapar.') })),
    plain('Forgemark', 'Bloodstone of Sevira', (k) => k === 'Jewel', T('jewels', 'jewel'), (item) => item.rarity !== 'Rare' ? no(T('Rare jewels only', 'yalnızca Rare jewel'))
      : ok({ effect: T('Goes on a Rare jewel. It looks like the jewel version of the Bloodvials.', 'Rare jewel\'e uygulanır; Bloodvial\'ların jewel karşılığı gibi görünüyor.'), notes: [{ text: T("The game has no description for it, and no source says what it does or which mods it gives. Don't try it on a valuable jewel.", 'Oyundaki açıklaması boş; etkisi ve modları hiçbir kaynakta yazmıyor. Değerli jewel\'de deneme.'), sure: false }] })),
    plain('Other', 'Perfect Flux', any, '', (item) => {
      const level = item.extras.map((l) => /^Grants Skill: Level (\d+)/.exec(l)?.[1]).find(Boolean)
      return !level ? never(T("the item doesn't grant a skill", 'itemin verdiği skill yok')) : Number(level) >= 20 ? no(T('the skill is already level 20', 'skill zaten level 20')) : ok({ effect: T(`Raises the skill the item grants to level 20 (${level} now).`, `Itemin verdiği skill'i level 20 yapar (şu an ${level}).`) })
    }),
  ]
}
