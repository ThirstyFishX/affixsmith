import { withChoice } from '../data/trade-choices.ts'
import type { Offer } from './bulk.ts'
import type { Lock, Pause } from './guard.ts'
import { RAISED, dpsLines, raised } from './market.ts'
import { place, span } from './origin.ts'
import { template } from './parse.ts'
import { atLeast, bareSkill, skillOf, type Sockets } from './skill.ts'
import type { ModDef, Rarity } from './types.ts'

/** The part of the market site's answer that the window shows. The answer comes from outside: no field is trusted to be there. */
export interface ListingMod { text: string; kind: 'skill' | 'enchant' | 'rune' | 'implicit' | 'explicit' | 'fractured' | 'desecrated' | 'crafted' | 'unrevealed'; /** Like "P2". */ tier: string | null; /** To compare with the search filter: "explicit.stat_123". */ stat: string | null; /** Where each number sits in its own range, 0-1. */ roll?: number[]; /** Those ranges, written out: "33–38". */ range?: string[]; /** Name and tier of every mod that adds to this line. */ from?: { name: string; tier: string }[]; /** The mod in our data: always there on the user's own item, on a listing once it is recognized. */ def?: ModDef | null; /** Only on a skill line. */ sockets?: Sockets | null }
export interface Listing {
  id: string
  amount: number | null
  currency: string | null
  /** When it was listed. */
  at: string | null
  seller: string
  state: 'online' | 'afk' | 'offline'
  /** Can be bought instantly (the seller doesn't have to be online). */
  instant: boolean
  gone: boolean
  name: string
  base: string
  rarity: Rarity
  ilvl: number | null
  quality: number
  /** Rune sockets; for a gem the sockets for support gems. */
  sockets: number
  /** It's a gem, not something you wear. */
  gem?: boolean
  runes: string[]
  props: string[]
  /** DPS and defences with 20% quality, which is what the site compares; by the id of the filter. */
  raised?: Record<string, number>
  /** "Level 65, 121 Int": what a character needs to use it. */
  needs?: string | undefined
  mods: ListingMod[]
  flags: string[]
}
export interface Problem { why: 'wait' | 'check' | 'error'; text: string; /** The site won't take this many filters without a login. */ complex?: true; /** For why 'wait': when the next search is possible (ms). */ until?: number }
export interface Found { ok: true; /** When the site answered. */ at: number; no: number; total: number; left: number; list: Listing[]; problem?: Problem }
export type Answer = Found | ({ ok: false } & Problem)
/** Answer with the bulk listings; they all come in one request. */
export interface Bulk { ok: true; at: number; no: number; total: number; list: Offer[] }
export type BulkAnswer = Bulk | ({ ok: false } & Problem)
export interface TradeState { /** When the next search is possible; 0 if it is now. */ until: number; /** The same for bulk listings. */ bulk: number; /** The limit isn't full; it is pausing because the site refused or didn't answer. */ resting: Pause | 'other' | null; /** The user agreed to listings inside the app. */ allowed: boolean; /** The price screen is locked: the site refused, or its limit for hours is full; text says what is known about it. */ lock: (Lock & { text?: string }) | null; /** So many searches went out that the site may close the connection: until when that is said; 0 if not. Nothing waits for it. */ hurry: number }

/** The same moments on another clock. The app counts its waits on one that nobody can set back; the window shows them with the clock of the computer, and that one may be put right while the app runs. */
export const onClock = (s: TradeState, ahead: number): TradeState => { const at = (t: number): number => (t ? t + ahead : 0); return { ...s, until: at(s.until), bulk: at(s.bulk), lock: s.lock && { ...s.lock, until: at(s.lock.until) }, hurry: at(s.hurry) } }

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
    const range = arr(m?.mods?.[0]?.magnitudes).flatMap((g: Any) => span(String(g?.min ?? ''), String(g?.max ?? '')))
    const from = arr(m?.mods).map((x: Any) => ({ name: str(x?.name), tier: str(x?.tier) })).filter((x) => /^[PS]\d*/.test(x.tier))
    return { text, kind, tier: str(m?.mods?.[0]?.tier) || null, stat: /^\w+\.stat_\d+/.test(hash) ? withChoice(hash, template(text.replace(/\n/g, ' '))) : null, ...(roll.length && arr(m?.mods).length === 1 ? { roll, range } : {}), ...(from.length ? { from } : {}) }
  })).filter((m) => m.text && !(m.kind === 'rune' && m.text.startsWith('Bonded:')))
  // The skill itself is in socketedItems too: it isn't a rune, and its sockets are in gemSockets
  const worn = arr(item.socketedItems), isGem = (s: Any) => Array.isArray(s?.gemSockets) || s?.frameTypeId === 'Gem', gems = worn.filter(isGem)
  mods.unshift(...arr(item.grantedSkills).map((g: Any): ListingMod | null => {
    const text = bareSkill(`Grants Skill: ${unmark(str(arr(g?.values)[0]?.[0]))}`), name = skillOf(text)?.[1], gem = gems.find((s) => str(s?.typeLine) === name), n = arr(gem?.gemSockets).length || arr(gem?.sockets).length
    return name ? { text, kind: 'skill', tier: null, stat: null, sockets: n ? { n, sure: true } : atLeast(text) } : null
  }).filter((x): x is ListingMod => !!x))
  for (const m of arr(item.veiledMods)) mods.push({ text: str(typeof m === 'string' ? m : m?.description).startsWith('Prefix') ? 'Unrevealed Prefix' : 'Unrevealed Suffix', kind: 'unrevealed', tier: null, stat: null })
  const props = arr(item.properties).map((p: Any) => {
    const name = unmark(str(p?.name)), value = arr(p?.values).map((v) => unmark(String(v?.[0] ?? ''))).join(', ')
    return name.includes('{0}') ? name.replace('{0}', value) : value ? `${name}: ${value}` : ''
  }).filter(Boolean)
  props.push(...dpsLines(props))
  /** "Level" comes before its number, the attributes after. */
  const needs = arr(item.requirements).map((p: Any) => { const name = unmark(str(p?.name)), value = str(p?.values?.[0]?.[0]); return value && (name === 'Level' ? `Level ${value}` : `${value} ${name}`) }).filter(Boolean).join(', ')
  const name = str(item.name), base = str(item.baseType) || str(item.typeLine), quality = Number(props.map((p) => /^Quality\b.*?(\d+)%/.exec(p)?.[1]).find(Boolean)) || 0
  // The site's own numbers where it sends them, else worked out from the lines
  const up = { ...raised(props, quality, !!(item.corrupted || item.duplicated || item.sanctified)), ...Object.fromEntries([...RAISED].flatMap((id) => { const v = Number(item.extended?.[id]); return v > 0 ? [[id, Math.round(v)]] : [] })) }
  return {
    id: r.id, amount: Number.isFinite(l.price?.amount) ? l.price.amount : null, currency: str(l.price?.currency) || null, at: str(l.indexed) || null,
    seller: str(l.account?.name) || str(l.account?.lastCharacterName), state: state(l.account), instant: l.fee !== undefined && l.fee !== null, gone: r.gone === true,
    name: name || str(item.typeLine) || base, base, rarity: RARITY.includes(item.rarity) ? (item.rarity as Rarity) : 'Normal', ilvl: Number.isFinite(item.ilvl) && item.ilvl > 0 ? item.ilvl : null, quality,
    sockets: arr(isGem(item) ? item.gemSockets : null).length || arr(item.sockets).length, ...(isGem(item) ? { gem: true } : {}), runes: worn.filter((s) => !isGem(s)).map((s: Any) => str(s?.typeLine)).filter(Boolean), props, ...(Object.keys(up).length ? { raised: up } : {}), ...(needs ? { needs } : {}), mods,
    flags: [item.identified === false && 'Unidentified', item.corrupted && 'Corrupted', item.duplicated && 'Mirrored', item.sanctified && 'Sanctified'].filter((x): x is string => !!x),
  }
}

/** Currency code on the site -> name in the game. A code that isn't listed is shown as it is. */
export const CURRENCY: Record<string, string> = {
  exalted: 'Exalted Orb', divine: 'Divine Orb', chaos: 'Chaos Orb', annul: 'Orb of Annulment', regal: 'Regal Orb', alch: 'Orb of Alchemy', transmute: 'Orb of Transmutation', aug: 'Orb of Augmentation', vaal: 'Vaal Orb', mirror: 'Mirror of Kalandra', chance: 'Orb of Chance',
  'greater-exalted-orb': 'Greater Exalted Orb', 'perfect-exalted-orb': 'Perfect Exalted Orb', 'greater-chaos-orb': 'Greater Chaos Orb', 'perfect-chaos-orb': 'Perfect Chaos Orb', 'greater-regal-orb': 'Greater Regal Orb', 'perfect-regal-orb': 'Perfect Regal Orb',
}
