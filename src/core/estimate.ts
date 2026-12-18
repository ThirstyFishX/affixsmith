/**
 * Gelen ilanlardan tahmini değer. Site en ucuzdan sıralar; burada görülen, istenen fiyatların en ucuz ucudur, satılan fiyat
 * değildir. Bu yüzden güvenilirlik hiçbir zaman "yüksek" yazmaz.
 */
export interface Asked { amount: number | null; currency: string | null; seller: string; gone: boolean }
/** Hepsi Exalted. n: hesaba giren satıcı sayısı; sure: 0 çok düşük, 1 düşük, 2 orta. */
export interface Estimate { value: number; low: number; high: number; n: number; sure: 0 | 1 | 2 }
export const SURE = ['Çok düşük', 'Düşük', 'Orta'] as const

const at = (s: number[], q: number) => { const x = (s.length - 1) * q, i = Math.floor(x); return s[i]! + (s[Math.min(i + 1, s.length - 1)]! - s[i]!) * (x - i) }
/** rate: para kodunun Exalted karşılığı; bilinmiyorsa o ilan sayılmaz. */
export function estimate(list: readonly Asked[], rate: (code: string) => number | null): Estimate | null {
  const by = new Map<string, number>() // satıcı başına en ucuz ilan: aynı kişinin on ilanı fiyatı belirlemesin
  for (const l of list) {
    const r = l.gone || !l.currency || !l.amount || !(l.amount > 0) ? null : rate(l.currency)
    if (r) by.set(l.seller, Math.min(by.get(l.seller) ?? Infinity, l.amount! * r))
  }
  let s = [...by.values()].sort((a, b) => a - b)
  if (!s.length) return null
  while (s.length >= 4 && s[0]! < at(s, 0.5) * 0.3) s = s.slice(1) // öbürlerinin üçte birinden ucuz olan çoğu zaman yemdir
  const spread = at(s, 0.75) / at(s, 0.25)
  return { value: at(s, 0.5), low: s[0]!, high: s.at(-1)!, n: s.length, sure: s.length < 4 || spread > 3 ? 0 : s.length >= 8 && spread <= 1.6 ? 2 : 1 }
}
