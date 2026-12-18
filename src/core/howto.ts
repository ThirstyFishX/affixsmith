import { bonesFor } from './abyss.ts'
import type { Action } from './actions.ts'
import type { Rating } from './advice.ts'
import { affixes } from './engine.ts'
import { fits, type PriceOf } from './route.ts'
import { revealOptions, reveal, tryAction, type Rand } from './simulate.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'

/** "Bu item nasıl yapılır?": bitmiş bir itemi beyaz tabandan yeniden yapmanın yolları. */

/** Karşılaştırılan yöntemler: planlayıcı yalnızca bu gruplardaki eşyaları kullanır. null: hepsi. */
export const METHODS = [
  { id: 'orb', name: "Yalnızca orb'lar", groups: ['Basic orbs', 'Other'] },
  { id: 'essence', name: 'Orb + Essence, Alloy', groups: ['Basic orbs', 'Other', 'Essence', 'Alloy'] },
  { id: 'abyss', name: 'Orb + Abyss kemiği', groups: ['Basic orbs', 'Other', 'Abyss (Desecration)'] },
  { id: 'all', name: 'Hepsi birlikte', groups: null },
] as const satisfies readonly { id: string; name: string; groups: readonly string[] | null }[]
export type MethodId = (typeof METHODS)[number]['id'] | 'putrefaction'
export const allowed = (actions: Action[], groups: readonly string[] | null): Action[] => (groups ? actions.filter((a) => groups.includes(a.group)) : actions)

export interface Targets {
  /** Alıcıların aradığı modlar; işe yaramayan ve düşük kademeli olanlar yok. */
  valued: ModDef[]
  /** Itemdeki bütün modlar, aynı ya da daha iyi kademede. */
  exact: ModDef[]
  /** Birebir aynısı için gereken en düşük item level. */
  ilvl: number
}
export function targetsOf(item: Item, rating: Rating | null): Targets {
  const own = affixes(item).filter((m) => m.def && !m.pending)
  const exact = own.map((m) => m.def!)
  const good = own.filter((m) => rating?.mods.find((j) => j.mod === m)?.verdict === 'good').map((m) => m.def!)
  const valued = good.length ? good : own.filter((m) => rating?.mods.find((j) => j.mod === m)?.verdict === 'low').map((m) => m.def!)
  return { valued: valued.length < exact.length ? valued : [], exact, ilvl: Math.max(1, ...exact.map((m) => m.l)) }
}

/** Bütün modların Desecrated, itemin Corrupted olması Omen of Putrefaction'ın izidir. */
export const fullAbyss = (item: Item): boolean => item.corrupted && affixes(item).filter((m) => m.desecrated && !m.pending).length >= 4

/** Itemin üstünden okunabilen craft izleri. */
export function clues(item: Item): string[] {
  const own = affixes(item), out: string[] = []
  const dese = own.filter((m) => m.desecrated && !m.pending).length
  if (fullAbyss(item)) out.push(`Tam Abyss: ${dese} mod Desecrated ve item Corrupted. Omen of Putrefaction ile bütün modlar silinmiş, yenileri Well of Souls'ta üç seçenekten tek tek seçilmiş görünüyor.`)
  else if (dese) out.push(`${dese === 1 ? 'Bir mod' : `${dese} mod`} Abyss kemiğiyle gelmiş (Desecrated).`)
  if (own.some((m) => m.fractured)) out.push('Bir mod kalıcı kilitli (Fractured): Fracturing Orb ya da Forgemark kullanılmış.')
  if (own.some((m) => m.crafted)) out.push('Crafted mod var: jewel\'de Liquid Emotion, diğerlerinde bench ya da Bloodmark.')
  if (item.runes.length) out.push(`Soketlerde rün var (${item.sockets} soket): Artificer's Orb ile açılıp rün takılmış.`)
  if (item.quality && item.quality.value >= 20) out.push(`Kalite %${item.quality.value}: ${item.quality.type ? 'catalyst' : 'kalite eşyası'} atılmış.`)
  if (item.corrupted && !fullAbyss(item)) out.push(item.extras.length ? 'Corrupted ve enchantment\'lı: en son Vaal Orb atılmış.' : 'Corrupted: en son Vaal Orb atılmış olabilir.')
  if (item.sanctified) out.push('Sanctified: en son Omen of Sanctification ile Divine Orb atılmış.')
  return out
}

export interface Gamble {
  /** Bir denemede hedeflerin hepsinin tutma oranı. */
  p: number
  trials: number
  /** Bir denemenin ortalama fiyatı (taban, Alchemy, kemik, omen, kullanıldıysa Echoes), Exalted. */
  perTry: number | null
  /** Tutana kadar ortalama, Exalted; tutmadıysa null. */
  cost: number | null
  bone: string
  echoes: boolean
}
const sideOk = (m: ItemMod, t: ModDef) => !!m.affix && m.affix === t.t

/**
 * Tam Abyss (Omen of Putrefaction) tek seferlik bir kumardır; planlayıcının durumlarına sığmaz. Deneme motoruyla
 * çok kez oynatılır: beyaz taban, Orb of Alchemy, kemik + Putrefaction, sonra her kapalı mod için hedeflerden biri
 * seçeneklerde varsa o seçilir. Echoes, yalnızca o yer gerçekten gerekiyorsa bir kez kullanılır.
 * Kaç kapalı mod geldiği ve seçeneklerin şansı oyun metninde yok; deneme motorunun varsayımları geçerlidir.
 */
export function putrefaction(ds: Dataset, item: Item, targets: ModDef[], actions: Action[], price: PriceOf, base: number, rand: Rand, trials = 600): Gamble[] {
  // Alchemy'nin getirdiği modları Putrefaction zaten siler; deneme doğrudan modsuz Rare'den başlar.
  const rare: Item = { ...item, rarity: 'Rare', mods: item.mods.filter((m) => !m.affix), corrupted: false, sanctified: false, mirrored: false, runes: [], sockets: 0 }
  if (!targets.length) return []
  const out: Gamble[] = []
  for (const name of bonesFor(item).filter((n) => !n.startsWith('Gnawed') || item.ilvl <= 64)) {
    const bone = actions.find((a) => a.name === name)
    if (!bone) continue
    for (const echoes of [false, true]) {
      let hits = 0, spent = 0, counted = 0, ok = true
      for (let n = 0; n < trials && ok; n++) {
        const opened = tryAction(ds, rare, bone, new Set(['Omen of Putrefaction']), rand)
        if (typeof opened === 'string') { ok = false; break }
        let cur = opened.item, echo = echoes, want = [...targets]
        const one = (price('Orb of Alchemy') ?? 0) + (price(name) ?? 0) + (price('Omen of Putrefaction') ?? 0)
        let cost = base + one
        for (const hidden of cur.mods.filter((m) => m.pending)) {
          const mine = (opts: ModDef[]) => opts.find((o) => want.some((t) => fits(o, t)))
          let opts = revealOptions(ds, cur, hidden, rand), hit = mine(opts)
          const left = cur.mods.filter((m) => m.pending && m.affix === hidden.affix).length, need = want.filter((t) => sideOk(hidden, t)).length
          if (!hit && echo && need >= left) { echo = false; cost += price('Omen of Abyssal Echoes') ?? 0; opts = revealOptions(ds, cur, hidden, rand); hit = mine(opts) }
          const take = hit ?? opts.find((o) => !want.some((t) => t.g.some((g) => o.g.includes(g)))) ?? opts[0]
          if (!take) continue
          cur = reveal(cur, hidden, take, rand).item
          if (hit) want.splice(want.findIndex((t) => fits(hit!, t)), 1)
        }
        if (!want.length) hits++
        spent += cost; counted++
      }
      if (!ok || !counted) continue
      const perTry = spent / counted, p = hits / counted
      out.push({ p, trials: counted, perTry, cost: hits ? perTry / p : null, bone: name, echoes })
    }
  }
  return out.sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity) || b.p - a.p)
}
