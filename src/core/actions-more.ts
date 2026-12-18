import { ARMOURS, WEAPONS, affixes, families, poolOf } from './engine.ts'
import { evenly, isJewellery, locked, never, no, ok, removable, type Action, type Group, type Note, type Outcome } from './outcome.ts'
import { template } from './parse.ts'
import { effectOn } from './sockets.ts'
import type { Dataset, Item, ModDef } from './types.ts'

const CASTER = new Set(['Wand', 'Staff', 'Sceptre'])
const MARTIAL = new Set([...WEAPONS].filter((k) => !CASTER.has(k)))
const FLASKS = new Set(['LifeFlask', 'ManaFlask'])
const isFlask = (k: string) => FLASKS.has(k)
/** Varsayılan sınır %20; "+20% to Maximum Quality" (Breach Ring, Greatbow…) ve "Maximum Quality is 40%" satırları yükseltir. */
export function maxQuality(item: Item): number {
  const lines = [...item.mods.flatMap((m) => m.lines), ...item.extras, ...item.runes]
  const set = lines.map((l) => /^Maximum Quality is (\d+)/i.exec(l)?.[1]).find(Boolean)
  return lines.reduce((s, l) => s + Number(/^\+(\d+)(?:\([^)]*\))?% to Maximum Quality/i.exec(l)?.[1] ?? 0), Number(set ?? 20))
}
const text = (m: ModDef) => m.x.replace(/\n/g, ' / ')

type Run = (item: Item) => Outcome
/** Normal durumda çalışan (corrupted olmayan item isteyen) eylem. */
const plain = (group: Group, name: string, fits: (k: string) => boolean, what: string, run: Run): Action => ({ id: name, name, group, omens: [], run: (item) => {
  if (!fits(item.baseDef!.k)) return never(`yalnızca ${what}`)
  const bad = locked(item)
  return bad ? no(bad) : run(item)
} })
/** Yalnızca corrupted iteme atılan eylem. */
const onCorrupted = (name: string, fits: (k: string) => boolean, what: string, run: Run): Action => ({ id: name, name, group: 'Vaal (Corrupted)', omens: [], run: (item) => {
  if (!fits(item.baseDef!.k)) return never(`yalnızca ${what}`)
  if (!item.corrupted) return no('yalnızca corrupted item')
  if (item.mirrored) return no('item mirrored')
  return run(item)
} })

export const moreActions = (ds: Dataset): Action[] => [...quality(), ...catalysts(ds), ...sockets(ds), ...upgradeMarks(ds), ...corrupted(ds), ...anoint(ds), ...forge(ds), ...bench(ds), ...special()]

function quality(): Action[] {
  const weaponText = 'her %1 kalite, %1 daha fazla Physical Damage verir', armourText = 'her %1 kalite, %1 daha fazla Armour, Evasion, Energy Shield ve Runic Ward verir'
  const casterText = 'kalite, itemin verdiği yeteneğe (Grants Skill) bonus ekler'
  const raise = (gain: string): Run => (item) => (item.quality?.value ?? 0) >= maxQuality(item) ? no(`kalite zaten en yüksek (%${item.quality!.value})`)
    : ok({ effect: `Kaliteyi artırır (şu an %${item.quality?.value ?? 0}, en fazla %${maxQuality(item)}): ${gain}.` })
  const infuse = (gain: string): Run => (item) => (item.quality?.value ?? 0) < maxQuality(item) ? no(`önce kaliteyi %${maxQuality(item)} yap (şu an %${item.quality?.value ?? 0})`)
    : item.quality!.value >= maxQuality(item) + 10 ? no('kalite sınırı aşılmış en yüksek değerde')
    : ok({ effect: `Kaliteyi %${maxQuality(item)} sınırının en fazla %10 üstüne çıkarabilir: ${gain}.`, notes: [{ text: 'Itemi corrupt etme ihtimali var; diğer craft\'ları bitirmeden kullanma. Olasılık oyun metninde yazmıyor.', sure: true }] })
  const martial = (k: string) => MARTIAL.has(k), caster = (k: string) => CASTER.has(k), armour = (k: string) => ARMOURS.has(k), jewel = (k: string) => k === 'Ring' || k === 'Amulet'
  return [
    plain('Breach and quality', "Blacksmith's Whetstone", martial, 'martial silah', raise(weaponText)),
    plain('Breach and quality', "Arcanist's Etcher", caster, 'wand, staff veya sceptre', raise(casterText)),
    plain('Breach and quality', "Armourer's Scrap", armour, 'zırh', raise(armourText)),
    plain('Breach and quality', "Glassblower's Bauble", isFlask, 'flask', raise('her %1 kalite, %1 daha fazla Life veya Mana yenilenmesi verir')),
    plain('Breach and quality', "Vaal Blacksmith's Infuser", martial, 'martial silah', infuse(weaponText)),
    plain('Breach and quality', "Vaal Arcanist's Infuser", caster, 'wand, staff veya sceptre', infuse(casterText)),
    plain('Breach and quality', "Vaal Armourer's Infuser", armour, 'zırh', infuse(armourText)),
    plain('Breach and quality', 'Vaal Catalysing Infuser', jewel, 'ring veya amulet', infuse('catalyst türüne uyan modların değerleri artar')),
  ]
}

/** Catalyst açıklamasındaki tür adı -> mod etiketi. */
const CATALYST_TAG: Record<string, string> = { 'Armour, Evasion and Energy Shield': 'defences' }

function catalysts(ds: Dataset): Action[] {
  return Object.entries(ds.currencies).flatMap(([name, c]): Action[] => {
    const m = /^Adds quality that enhances (.+) modifiers on a (ring or amulet|jewel)/.exec(c.d)
    if (!m) return []
    const kind = m[1]!, tag = CATALYST_TAG[kind] ?? kind.toLowerCase(), forJewel = m[2] === 'jewel'
    return [plain('Breach and quality', name, (k) => (forJewel ? k === 'Jewel' : k === 'Ring' || k === 'Amulet'), m[2]!.replace(' or ', ' veya '), (item) => {
      const q = item.quality, max = maxQuality(item), same = q?.type?.toLowerCase().startsWith(kind.toLowerCase().split(',')[0]!)
      if (same && q!.value >= max) return no(`${kind} kalitesi zaten en yüksek (%${q!.value})`)
      const hits = affixes(item).filter((x) => x.def?.tags.includes(tag))
      const notes: Note[] = []
      if (q && !same) notes.push({ text: `Itemdeki ${q.type ?? 'diğer'} kalitesinin (%${q.value}) yerine geçer.`, sure: true })
      if (!hits.length) notes.push({ text: `Itemde şu an ${kind} türünde mod yok; faydası olmaz.`, sure: true })
      return ok({ effect: `${kind} modlarını güçlendiren kalite ekler (en fazla %${max}).`, changes: hits.map((mod) => ({ mod, to: `değeri en fazla %${max} artar` })), notes })
    })]
  })
}

/** Artificer's Orb'un çıkabildiği soket sayısı. Oyun metninde yazmaz; 1.0 rehberlerindeki değer. */
export const maxSockets = (k: string) => (k === 'Body Armour' || ['Bow', 'Crossbow', 'Staff', 'Warstaff', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Talisman'].includes(k) ? 2 : 1)

function sockets(ds: Dataset): Action[] {
  const artificer = plain('Runes and sockets', "Artificer's Orb", (k) => MARTIAL.has(k) || k === 'Wand' || k === 'Staff' || ARMOURS.has(k), 'martial silah, wand, staff veya zırh', (item) => {
    const max = maxSockets(item.baseDef!.k)
    return item.sockets >= max ? no(`soket sınırında (${item.sockets}/${max}); sınırın üstü Vaal Orb veya Exceptional taban ister`) : ok({ effect: `1 Augment soketi ekler (şu an ${item.sockets}, en fazla ${max}).`, notes: [{ text: 'Soket sınırı (gövde zırhı ve iki elli silah 2, diğerleri 1) rehberlerden; oyun metninde yazmıyor.', sure: false }] })
  })
  const extraction: Action = { id: 'Orb of Extraction', name: 'Orb of Extraction', group: 'Runes and sockets', omens: [], run: (item) => !item.runes.length ? no('itemde takılı rün yok')
    : ok({ effect: 'Itemi yok eder, takılı rünleri geri verir.', notes: [{ text: 'Socket-bound rünler geri gelmez.', sure: true }] }) }
  const runes = ds.augments.map((a): Action => ({ id: `rune:${a.n}`, name: a.n, group: 'Runes and sockets', omens: [], run: (item) => {
    const fx = effectOn(a, item.baseDef!.k)
    if (!fx) return never('bu item türüne takılmaz')
    if (!item.sockets) return no('itemde soket yok')
    if (item.mirrored) return no('item mirrored')
    const theme = fx.x.map((l) => /^Can roll (.+) modifiers$/.exec(l)?.[1]?.toLowerCase()).find(Boolean)
    const notes: Note[] = [{ text: 'Takılan rün normal yolla çıkarılamaz; yalnızca başka bir rünle değiştirilebilir.', sure: true }]
    if (a.lim) notes.push({ text: `Sınır: ${a.lim === '1' ? 'aynı anda 1 tane takılabilir' : a.lim}.`, sure: true })
    if (a.l) notes.push({ text: `Gereken karakter seviyesi: ${a.l}.`, sure: true })
    if (fx.b.length) notes.push({ text: `Yalnızca Shaman (Wisdom of the Maji): ${fx.b.join(' / ')}`, sure: true })
    const next = a.t && ds.bench.find((b) => b.i.length === 1 && b.i[0]![0] === a.n)
    if (next) notes.push({ text: `Reforging Bench: ${next.i[0]![1]} adet ${a.n} = 1 ${next.r}.`, sure: true })
    if (theme) notes.push({ text: 'Bu modlar, rün takılıyken normal havuza katılır; gelme şansları bilinmiyor.', sure: false })
    return ok({ effect: fx.x.join(' / ') || 'Yalnızca Shaman bonusu verir.', gives: fx.x, options: theme ? (poolOf(ds, item).unlock[theme] ?? []).map((i) => ds.mods[i]!) : [], notes })
  } }))
  return [artificer, extraction, ...runes]
}

/** Anoint edilebilir mi: amulet ya da Raven-Touched helmet. */
export const canAnoint = (item: Item) => item.baseDef!.k === 'Amulet' || (item.baseDef!.k === 'Helmet' && [...item.runes, ...item.extras].some((l) => /Raven-Touched/.test(l)))

function anoint(ds: Dataset): Action[] {
  return [{ id: 'bench:anoint', name: 'Anoint (Instilling)', group: 'Delirium (Emotion)', omens: [], icon: ds.currencies['Concentrated Liquid Isolation']?.a ?? null, run: (item) => {
    if (!canAnoint(item)) return never('yalnızca amulet (veya Raven-Touched helmet)')
    if (item.mirrored) return no('item mirrored')
    return ok({ effect: `Withered Willow'da 3 Liquid Emotion ile pasif ağaçtan 1 Notable ekler. ${ds.notables.length} tarifin tamamı: "Ne gelebilir?" sekmesi, Anoint.`, notes: [
      { text: 'Pasif ağaçta zaten aldığın Notable ikinci kez etki etmez.', sure: true },
      ...(item.corrupted || item.sanctified ? [{ text: 'Corrupted veya Sanctified iteme anoint yapılabildiği doğrulanmadı.', sure: false }] : []),
    ] })
  } }]
}

/** Verisium Anvil: taban aynı kalıbın Runeforged / Runemastered haline döner. */
function forge(ds: Dataset): Action[] {
  return ds.forge.map((f): Action => ({ id: `anvil:${f.u ?? ''}:${f.b}:${f.r}`, name: f.r, group: 'Bench and Anvil', omens: [], icon: ds.bases[f.r]?.a ?? ds.bases[f.b]?.a ?? null, run: (item) => {
    if (f.u ? item.name !== f.u : item.rarity === 'Unique' || item.base !== f.b) return never('başka tabanın tarifi')
    const bad = locked(item)
    if (bad) return no(bad)
    return ok({ effect: `Verisium Anvil'de tabanı ${f.r} yapar: ${f.c.map(([n, c]) => `${c}x ${n}`).join(' + ')}.`, notes: [
      ...(ARMOURS.has(item.baseDef!.k) ? [{ text: 'Zırha Runic Ward ekler. Seviye 55 üstü tabanlarda normal savunmanın bir kısmı azalır.', sure: true }] : []),
      { text: 'Itemdeki modların korunup korunmadığı kaynaklarda yazmıyor; değerli itemde önce oyundaki önizlemeye bak.', sure: false },
    ] })
  } }))
}

/** Reforging Bench'te bu itemin malzeme olduğu tarifler (3'lü rün/essence tarifleri kendi satırlarında not olarak geçer). */
function bench(ds: Dataset): Action[] {
  return ds.bench.filter((b) => /^[\x20-\x7e\u00c0-\u017f]+$/.test(b.r + b.i.map((x) => x[0]).join('')) && b.i.some(([n]) => ds.bases[n] || ds.uniqueArt[n])).map((b): Action => {
    const name = b.r.replace(' Item (rare, unidentified)', '')
    return { id: `bench:${b.r}`, name, group: 'Bench and Anvil', omens: [], icon: ds.bases[name]?.a ?? ds.uniqueArt[name] ?? ds.augments.find((a) => a.n === name)?.a ?? null, run: (item) => {
      if (!b.i.some(([n]) => (item.rarity === 'Unique' ? item.name === n : item.base === n && !ds.uniqueArt[n]))) return never('başka itemin tarifi')
      if (item.corrupted || item.mirrored) return no(item.corrupted ? 'item corrupted' : 'item mirrored')
      return ok({ effect: `Reforging Bench: ${b.i.map(([n, c]) => `${c}x ${n}`).join(' + ')} = ${name}.`, notes: [{ text: 'Malzemeler tüketilir; üzerlerindeki modların sonuca geçtiğine dair bir bilgi yok.', sure: false }] })
    } }
  })
}

/** Upgrading Forgemark: modu 1 tier yükseltir; yalnızca item level 35'e kadar. */
function upgradeMarks(ds: Dataset): Action[] {
  const mark = (name: string, fits: (k: string) => boolean, what: string) => plain('Forgemark', name, fits, what, (item) => {
    if (item.ilvl > 35) return no('item level en fazla 35 olmalı')
    if (item.mods.some((m) => m.fractured)) return no('itemde Fractured mod var')
    const tiers = new Map(families(ds, item).flatMap((f) => f.tiers.map((t, i) => [t.mod, f.tiers[i - 1] ?? null] as const)))
    const changes = affixes(item).flatMap((mod) => { const up = mod.def && tiers.get(mod.def); return up ? [{ mod, to: `T${up.tier}: ${text(up.mod)}` }] : [] })
    if (!changes.length) return no('yükseltilebilecek mod yok')
    return ok({ effect: 'Senin seçtiğin modu Reforging Bench\'te 1 tier yükseltir.', changes, notes: [{ text: 'Yeni tier\'ın item level sınırına takılıp takılmadığı doğrulanmadı.', sure: false }] })
  })
  return [
    mark('Sanguar Resin', (k) => WEAPONS.has(k) || k === 'Quiver', 'silah veya quiver'),
    mark('Sanguar Thread', (k) => ARMOURS.has(k) || k === 'Belt', 'zırh veya belt'),
    mark('Sanguar Oil', (k) => k === 'Amulet' || k === 'Ring', 'amulet veya ring'),
  ]
}

function corrupted(ds: Dataset): Action[] {
  const equip = (k: string) => !isFlask(k) && k !== 'UtilityFlask'
  /** Itemdeki corruption enchantment'ın Orb of Sacrifice sonrası hali. */
  const upgraded = (item: Item): string[] => {
    const pool = poolOf(ds, item)
    return item.extras.flatMap((l) => {
      const at = pool.corrupted.findIndex((i) => template(text(ds.mods[i]!)) === template(l)), up = at < 0 ? -1 : pool.corruptedUp[at]!
      return up < 0 ? [] : [`${l} → ${text(ds.mods[up]!)}`]
    })
  }
  const sacrifice = (name: string, fits: (k: string) => boolean, what: string) => onCorrupted(name, fits, what, (item) => {
    if (item.rarity !== 'Rare') return no('yalnızca Rare item')
    const gives = upgraded(item), gone = removable(item)
    if (!gives.length) return no('itemde yükseltilebilecek corruption enchantment yok')
    return ok({ effect: 'Corruption enchantment\'ı güçlendirir, karşılığında 1 rastgele modu siler.', gives, removes: evenly(gone) })
  })
  return [
    onCorrupted("Architect's Orb", equip, 'ekipman veya jewel', () => ok({ effect: 'Corrupted itemi öngörülemez biçimde bir kez daha değiştirir ya da yok eder.', notes: [{ text: 'Yok olma olasılığı oyun metninde yazmıyor.', sure: true }] })),
    sacrifice("Yaomac's Orb of Sacrifice", (k) => WEAPONS.has(k) || k === 'Quiver', 'silah veya quiver'),
    sacrifice("Kopec's Orb of Sacrifice", (k) => ARMOURS.has(k), 'zırh'),
    sacrifice("Kamasa's Orb of Sacrifice", isJewellery, 'amulet, ring veya belt'),
    sacrifice("Yugul's Orb of Sacrifice", (k) => k === 'Jewel', 'jewel'),
    onCorrupted('Vaal Siphoner', isJewellery, 'amulet, ring veya belt', (item) => {
      if (item.rarity !== 'Rare') return no('yalnızca Rare item')
      const mods = affixes(item)
      if (!mods.length) return no('itemde mod yok')
      return ok({ effect: 'Gereken sayıda canavar öldürünce 1 rastgele modun tier\'ı düşer, diğer modların değerleri yükselir.', changes: mods.map((mod) => ({ mod, to: `%${(100 / mods.length).toFixed(0)} tier düşer, yoksa en fazla %10 aşabilir` })), notes: [{ text: 'Yükselen değerler, şu anki değer ile aralığın en yükseğinin %10 üstü arasında yeniden atılır.', sure: true }] })
    }),
    { id: 'Vaal Cultivation Orb', name: 'Vaal Cultivation Orb', group: 'Vaal (Corrupted)', omens: [], run: (item) => item.rarity !== 'Unique' ? never('yalnızca Unique item')
      : ok({ effect: 'Corrupted bir Vaal Unique\'te en fazla 2 modu değiştirir; diğer Unique\'leri aynı sınıftan corrupted başka bir Unique\'e çevirir.' }) },
  ]
}

function special(): Action[] {
  const any = () => true
  return [
    plain('Other', "Hinekora's Lock", any, '', () => ok({ effect: 'Bir sonraki currency\'nin sonucunu atmadan önce görmeni sağlar.', notes: [{ text: 'Itemi herhangi bir şekilde değiştirince bu özellik kalkar.', sure: true }] })),
    { id: 'Mirror of Kalandra', name: 'Mirror of Kalandra', group: 'Other', omens: [], run: (item) => item.mirrored ? no('item mirrored') : item.rarity === 'Unique' ? never('') : ok({ effect: 'Itemin Mirrored bir kopyasını oluşturur; kopya craftlanamaz.', notes: item.corrupted ? [{ text: 'Corrupted iteme kullanılabildiği doğrulanmadı.', sure: false }] : [] }) },
    plain('Vaal (Corrupted)', 'Ancient Infuser', (k) => k === 'TowerAugmentation', 'tablet', () => ok({ effect: 'Tableti öngörülemez biçimde değiştirir ve Corrupted yapar.' })),
    plain('Forgemark', 'Bloodstone of Sevira', (k) => k === 'Jewel', 'jewel', (item) => item.rarity !== 'Rare' ? no('yalnızca Rare jewel')
      : ok({ effect: 'Rare jewel\'e uygulanır; Bloodvial\'ların jewel karşılığı gibi görünüyor.', notes: [{ text: 'Oyundaki açıklaması boş; etkisi ve modları hiçbir kaynakta yazmıyor. Değerli jewel\'de deneme.', sure: false }] })),
    plain('Other', 'Perfect Flux', any, '', (item) => {
      const level = item.extras.map((l) => /^Grants Skill: Level (\d+)/.exec(l)?.[1]).find(Boolean)
      return !level ? never('itemin verdiği yetenek yok') : Number(level) >= 20 ? no('yetenek zaten level 20') : ok({ effect: `Itemin verdiği yeteneği level 20 yapar (şu an ${level}).` })
    }),
  ]
}
