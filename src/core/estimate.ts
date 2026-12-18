import { T } from './lang.ts'

/**
 * Estimated value from the listings that came back. The site sorts from the cheapest; what we see here is the cheap end of the
 * asking prices, not the price things sold for. That's why the confidence never says "high".
 */
export interface Asked { amount: number | null; currency: string | null; seller: string; gone: boolean }
/** All in Exalted. n: number of sellers counted; sure: 0 very low, 1 low, 2 medium. */
export interface Estimate { value: number; low: number; high: number; n: number; sure: 0 | 1 | 2 }
export const SURE = () => [T('Very low', 'Çok düşük'), T('Low', 'Düşük'), T('Medium', 'Orta')] as const

const at = (s: number[], q: number) => { const x = (s.length - 1) * q, i = Math.floor(x); return s[i]! + (s[Math.min(i + 1, s.length - 1)]! - s[i]!) * (x - i) }
/** rate: what one unit of a currency code is worth in Exalted; if that isn't known, the listing isn't counted. */
export function estimate(list: readonly Asked[], rate: (code: string) => number | null): Estimate | null {
  const by = new Map<string, number>() // cheapest listing per seller: ten listings from one person shouldn't set the price
  for (const l of list) {
    const r = l.gone || !l.currency || !l.amount || !(l.amount > 0) ? null : rate(l.currency)
    if (r) by.set(l.seller, Math.min(by.get(l.seller) ?? Infinity, l.amount! * r))
  }
  let s = [...by.values()].sort((a, b) => a - b)
  if (!s.length) return null
  while (s.length >= 4 && s[0]! < at(s, 0.5) * 0.3) s = s.slice(1) // less than a third of the others is bait most of the time
  const spread = at(s, 0.75) / at(s, 0.25)
  return { value: at(s, 0.5), low: s[0]!, high: s.at(-1)!, n: s.length, sure: s.length < 4 || spread > 3 ? 0 : s.length >= 8 && spread <= 1.6 ? 2 : 1 }
}
