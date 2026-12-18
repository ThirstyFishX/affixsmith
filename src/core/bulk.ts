import { state, str } from './listings.ts'

/**
 * Orb ve yığınlanan eşyaların satıcı ilanları. Site bunları item aramasından ayrı bir adreste tutar; tek istekle fiyat, stok
 * ve satıcı birlikte gelir. İsteğin gövdesi burada, yalnızca eşyanın kodundan kurulur: pencere başka bir şey ekleyemez.
 */
export const PAY = [['exalted', 'Exalted Orb'], ['divine', 'Divine Orb'], ['chaos', 'Chaos Orb']] as const
export const goodCode = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9][a-z0-9-]{1,79}$/.test(x)
export const bulkBody = (want: string) => ({ engine: 'new', query: { status: { option: 'online' }, have: PAY.map(([c]) => c).filter((c) => c !== want), want: [want] }, sort: { have: 'asc' } })

export interface Offer { id: string; seller: string; state: 'online' | 'afk' | 'offline'; /** İlanın konduğu an. */ at: string | null; stock: number; /** Tek takasta alınan adet. */ get: number; /** Karşılığında ödenen. */ pay: number; currency: string }
const more = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0

/** Yalnızca tek takaslı ve bilinen para birimli ilanlar okunur; gerisi atlanır. */
export function readOffer(r: any): Offer | null {
  const l = r?.listing, o = Array.isArray(l?.offers) && l.offers.length === 1 ? l.offers[0] : null, currency = str(o?.exchange?.currency)
  if (typeof r?.id !== 'string' || !o || !PAY.some(([c]) => c === currency) || !more(o.exchange.amount) || !more(o.item?.amount)) return null
  return { id: r.id, seller: str(l.account?.name) || str(l.account?.lastCharacterName), state: state(l.account), at: str(l.indexed) || null, stock: more(o.item.stock) ? o.item.stock : 0, get: o.item.amount, pay: o.exchange.amount, currency }
}

/** Oyundaki sandık fiyatı notu: "~b/o 20 divine", toplu satışta "~b/o 33/1000 exalted". */
export const priceNote = (pay: number, currency: string, get = 1): string => `~b/o ${pay}${get === 1 ? '' : `/${get}`} ${currency}`
export const isNote = (x: unknown): x is string => typeof x === 'string' && /^~b\/o \d+(\.\d+)?(\/\d+(\.\d+)?)? [a-z][a-z-]{1,40}$/.test(x)
