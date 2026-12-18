import type { Offer } from './bulk.ts'
import type { Lock } from './guard.ts'
import { place } from './origin.ts'
import { atLeast, skillOf, type Sockets } from './skill.ts'
import type { ModDef, Rarity } from './types.ts'

/** Pazar sitesinin ilan yanıtından pencerede gösterilecek kısım. Yanıt dışarıdan gelir: hiçbir alanın varlığına güvenilmez. */
export interface ListingMod { text: string; kind: 'skill' | 'enchant' | 'rune' | 'implicit' | 'explicit' | 'fractured' | 'desecrated' | 'crafted' | 'unrevealed'; /** "P2" gibi. */ tier: string | null; /** Arama filtresiyle karşılaştırmak için: "explicit.stat_123". */ stat: string | null; /** Her sayının kendi aralığındaki yeri, 0-1. */ roll?: number[]; /** Yalnızca kendi iteminde. */ def?: ModDef | null; /** Yalnızca yetenek satırında. */ sockets?: Sockets | null }
export interface Listing {
  id: string
  amount: number | null
  currency: string | null
  /** İlanın konduğu an. */
  at: string | null
  seller: string
  state: 'online' | 'afk' | 'offline'
  /** Anında satın alınabilir (satıcının çevrimiçi olması gerekmez). */
  instant: boolean
  /** Oyunda satıcıya yazılacak hazır mesaj; yalnızca kullanıcı düğmeye basınca panoya kopyalanır. */
  whisper: string | null
  gone: boolean
  name: string
  base: string
  rarity: Rarity
  ilvl: number | null
  quality: number
  sockets: number
  runes: string[]
  props: string[]
  mods: ListingMod[]
  flags: string[]
}
export interface Problem { why: 'wait' | 'check' | 'error'; text: string; /** why 'wait' ise ne zaman yeniden aranabileceği (ms). */ until?: number }
export interface Found { ok: true; /** Sitenin yanıtladığı an. */ at: number; no: number; total: number; left: number; list: Listing[]; problem?: Problem }
export type Answer = Found | ({ ok: false } & Problem)
/** Toplu ilanların yanıtı; hepsi tek istekte gelir. */
export interface Bulk { ok: true; at: number; no: number; total: number; list: Offer[] }
export type BulkAnswer = Bulk | ({ ok: false } & Problem)
export interface TradeState { /** Yeniden aranabilecek an; şimdi aranabiliyorsa 0. */ until: number; /** Toplu ilanlar için aynısı. */ bulk: number; /** Sınır dolmadı; site reddettiği veya yanıt vermediği için ara verildi. */ resting: boolean; /** Fiyat ekranı kilitli: hak bitti ya da site reddetti. */ lock: Lock | null; rights: { left: number; max: number; /** Sıradaki hakkın geleceği an; hepsi doluysa 0. */ nextAt: number; every: number } }

type Any = Record<string, any>
export const str = (x: unknown): string => (typeof x === 'string' ? x.slice(0, 400) : '')
const arr = (x: unknown): any[] => (Array.isArray(x) ? x.slice(0, 60) : [])
/** "[EnergyShield|Energy Shield]" -> "Energy Shield", "[Efficiency]" -> "Efficiency" */
export const unmark = (t: string): string => t.replace(/\[(?:[^\][|]*\|)?([^\][|]*)\]/g, '$1')

export const state = (account: Any | undefined): Listing['state'] => (!account?.online ? 'offline' : account.online.status === 'afk' ? 'afk' : 'online')
const RARITY: readonly string[] = ['Normal', 'Magic', 'Rare', 'Unique']
const MODS: [field: string, kind: ListingMod['kind']][] = [['enchantMods', 'enchant'], ['runeMods', 'rune'], ['implicitMods', 'implicit'], ['fracturedMods', 'fractured'], ['explicitMods', 'explicit'], ['craftedMods', 'crafted'], ['desecratedMods', 'desecrated']]

export function readListing(r: Any | null): Listing | null {
  const item = r?.item as Any | undefined, l = r?.listing as Any | undefined
  if (!r || !item || !l || typeof r.id !== 'string') return null
  const mods = MODS.flatMap(([field, kind]) => arr(item[field]).map((m): ListingMod => {
    const text = unmark(str(typeof m === 'string' ? m : m?.description)), hash = str(m?.hash).replace(/^stat\./, '')
    const seen = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((x) => Number(x[0])), roll = arr(m?.mods?.[0]?.magnitudes).map((g: Any, i) => (seen[i] === undefined ? null : place(seen[i]!, Math.abs(Number(g?.min)), Math.abs(Number(g?.max))))).filter((x): x is number => x !== null)
    return { text, kind, tier: str(m?.mods?.[0]?.tier) || null, stat: /^\w+\.stat_\d+/.test(hash) ? hash : null, ...(roll.length ? { roll } : {}) }
  })).filter((m) => m.text && !(m.kind === 'rune' && m.text.startsWith('Bonded:')))
  // Yeteneğin kendisi de socketedItems'ta durur: rün değildir, soketleri gemSockets'tedir
  const worn = arr(item.socketedItems), isGem = (s: Any) => Array.isArray(s?.gemSockets) || s?.frameTypeId === 'Gem', gems = worn.filter(isGem)
  mods.unshift(...arr(item.grantedSkills).map((g: Any): ListingMod | null => {
    const text = `Grants Skill: ${unmark(str(arr(g?.values)[0]?.[0]))}`, name = skillOf(text)?.[1], gem = gems.find((s) => str(s?.typeLine) === name), n = arr(gem?.gemSockets).length || arr(gem?.sockets).length
    return name ? { text, kind: 'skill', tier: null, stat: null, sockets: n ? { n, sure: true } : atLeast(text) } : null
  }).filter((x): x is ListingMod => !!x))
  for (const m of arr(item.veiledMods)) mods.push({ text: str(typeof m === 'string' ? m : m?.description).startsWith('Prefix') ? 'Unrevealed Prefix' : 'Unrevealed Suffix', kind: 'unrevealed', tier: null, stat: null })
  const props = arr(item.properties).map((p: Any) => {
    const name = unmark(str(p?.name)), value = arr(p?.values).map((v) => unmark(String(v?.[0] ?? ''))).join(', ')
    return name.includes('{0}') ? name.replace('{0}', value) : value ? `${name}: ${value}` : ''
  }).filter(Boolean)
  const name = str(item.name), base = str(item.baseType) || str(item.typeLine)
  return {
    id: r.id, amount: Number.isFinite(l.price?.amount) ? l.price.amount : null, currency: str(l.price?.currency) || null, at: str(l.indexed) || null,
    seller: str(l.account?.name) || str(l.account?.lastCharacterName), state: state(l.account), instant: l.fee !== undefined && l.fee !== null, whisper: str(l.whisper) || null, gone: r.gone === true,
    name: name || str(item.typeLine) || base, base, rarity: RARITY.includes(item.rarity) ? (item.rarity as Rarity) : 'Normal', ilvl: Number.isFinite(item.ilvl) && item.ilvl > 0 ? item.ilvl : null, quality: Number(props.map((p) => /^Quality\b.*?(\d+)%/.exec(p)?.[1]).find(Boolean)) || 0,
    sockets: arr(item.sockets).length, runes: worn.filter((s) => !isGem(s)).map((s: Any) => str(s?.typeLine)).filter(Boolean), props, mods,
    flags: [item.identified === false && 'Unidentified', item.corrupted && 'Corrupted', item.duplicated && 'Mirrored', item.sanctified && 'Sanctified'].filter((x): x is string => !!x),
  }
}

/** Sitenin para kodu -> oyundaki ad. Listede olmayan kod olduğu gibi yazılır. */
export const CURRENCY: Record<string, string> = {
  exalted: 'Exalted Orb', divine: 'Divine Orb', chaos: 'Chaos Orb', annul: 'Orb of Annulment', regal: 'Regal Orb', alch: 'Orb of Alchemy', transmute: 'Orb of Transmutation', aug: 'Orb of Augmentation', vaal: 'Vaal Orb', mirror: 'Mirror of Kalandra', chance: 'Orb of Chance',
  'greater-exalted-orb': 'Greater Exalted Orb', 'perfect-exalted-orb': 'Perfect Exalted Orb', 'greater-chaos-orb': 'Greater Chaos Orb', 'perfect-chaos-orb': 'Perfect Chaos Orb', 'greater-regal-orb': 'Greater Regal Orb', 'perfect-regal-orb': 'Perfect Regal Orb',
}
