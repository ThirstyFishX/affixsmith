import { state, str } from './listings.ts'

/**
 * Seller listings of orbs and other stackable items. The site keeps them at a separate address, not in the item search; one request
 * brings the price, the stock and the seller together. The body of the request is built here from the code of the item alone: the
 * window can't add anything else.
 */
export const PAY = [['exalted', 'Exalted Orb'], ['divine', 'Divine Orb'], ['chaos', 'Chaos Orb']] as const
export const goodCode = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9][a-z0-9-]{1,79}$/.test(x)
export const bulkBody = (want: string) => ({ engine: 'new', query: { status: { option: 'online' }, have: PAY.map(([c]) => c).filter((c) => c !== want), want: [want] }, sort: { have: 'asc' } })

export interface Offer { id: string; seller: string; state: 'online' | 'afk' | 'offline'; /** When it was listed. */ at: string | null; stock: number; /** Units you get in one trade. */ get: number; /** What you pay for them. */ pay: number; currency: string }
const more = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0

/** Only listings with a single offer and a known currency are read; the rest are skipped. */
export function readOffer(r: any): Offer | null {
  const l = r?.listing, o = Array.isArray(l?.offers) && l.offers.length === 1 ? l.offers[0] : null, currency = str(o?.exchange?.currency)
  if (typeof r?.id !== 'string' || !o || !PAY.some(([c]) => c === currency) || !more(o.exchange.amount) || !more(o.item?.amount)) return null
  return { id: r.id, seller: str(l.account?.name) || str(l.account?.lastCharacterName), state: state(l.account), at: str(l.indexed) || null, stock: more(o.item.stock) ? o.item.stock : 0, get: o.item.amount, pay: o.exchange.amount, currency }
}

/** Price note for a stash tab in the game: "~b/o 20 divine", in bulk "~b/o 33/1000 exalted". */
export const priceNote = (pay: number, currency: string, get = 1): string => `~b/o ${pay}${get === 1 ? '' : `/${get}`} ${currency}`
export const isNote = (x: unknown): x is string => typeof x === 'string' && /^~b\/o \d+(\.\d+)?(\/\d+(\.\d+)?)? [a-z][a-z-]{1,40}$/.test(x)
