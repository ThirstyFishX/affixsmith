/**
 * Pazar sitesinin arama sınırı. Sınırı ve ne kadarının dolduğunu site her yanıtta yazar:
 *   X-Rate-Limit-Rules: Ip            X-Rate-Limit-Ip: 5:10:60,30:300:1800       (en çok : saniye : aşınca ceza)
 *                                     X-Rate-Limit-Ip-State: 1:10:0,4:300:0      (kullanılan : saniye : süren ceza)
 * Sayaç IP'ye bağlı olduğu için aynı evdeki başka programlar da oradan yer; bu yüzden kendi sayımız değil
 * sitenin yazdığı esas alınır ve her sınırın dörtte üçünde durulur: kalanı tarayıcıya ve öbür programlara kalır.
 */
export interface Tier { rule: string; max: number; /** ms */ window: number; /** Pencereyi dolduran isteklerin zamanı, eskiden yeniye. */ hits: number[] }
export interface Limits { tiers: Tier[]; /** Sitenin verdiği cezanın bitişi (ms); yoksa 0. */ until: number }

type Get = (name: string) => string | null
const seed = (rule: string, list: [number, number][]): Limits => ({ tiers: list.map(([max, s]) => ({ rule, max, window: s * 1000, hits: [] })), until: 0 })
/** İlk yanıt gelene kadar varsayılan sınırlar; 18 Aralık 2026'da sitenin yazdıkları. */
export const SEARCH_SEED = (): Limits => seed('Ip', [[5, 10], [15, 60], [30, 300], [600, 21600]])
/** Toplu ilan adresinin sınırı önceden bilinmiyor; site yazana kadar çok yavaş gidilir. */
export const BULK_SEED = (): Limits => seed('Ip', [[2, 10], [6, 60], [15, 300], [200, 21600]])
export const FETCH_SEED = (): Limits => seed('Ip', [[12, 4], [16, 12], [50, 300], [1000, 21600]])

const alive = (t: Tier, now: number) => t.hits.filter((h) => h > now - t.window).map((h) => Math.min(h, now)) // saat geri alındıysa gelecekte kalan istek şimdi atılmış sayılır
const usable = (max: number) => Math.max(1, Math.min(max - 1, Math.floor(max * 0.75)))

/** Şimdi istek atılabiliyorsa 0, atılamıyorsa atılabileceği an (ms). */
export function readyAt(l: Limits, now: number): number {
  let at = l.until > now ? l.until : 0
  for (const t of l.tiers) {
    const live = alive(t, now), cap = usable(t.max)
    if (live.length >= cap) at = Math.max(at, live[live.length - cap]! + t.window)
  }
  return at
}
/** İstek atılırken: yanıt hiç gelmese bile sayılmış olsun. */
export const spend = (l: Limits, now: number): Limits => ({ ...l, tiers: l.tiers.map((t) => ({ ...t, hits: [...alive(t, now), now] })) })

/** Yanıttaki başlıklara göre sayacı düzeltir. Zamanı bilinmeyen istekler (başka program) şimdi atılmış sayılır. */
export function learn(l: Limits, get: Get, now: number): Limits {
  let until = l.until
  const tiers: Tier[] = []
  for (const rule of (get('x-rate-limit-rules') ?? '').split(',').map((r) => r.trim()).filter(Boolean)) {
    const limit = (get(`x-rate-limit-${rule}`) ?? '').split(','), state = (get(`x-rate-limit-${rule}-state`) ?? '').split(',')
    limit.forEach((text, i) => {
      const [max = 0, s = 0] = text.split(':').map(Number), [used = 0, , penalty = 0] = (state[i] ?? '').split(':').map(Number)
      if (!(max > 0) || !(s > 0)) return
      const old = l.tiers.find((t) => t.rule === rule && t.max === max && t.window === s * 1000), mine = old ? alive(old, now) : []
      tiers.push({ rule, max, window: s * 1000, hits: used <= mine.length ? mine.slice(mine.length - used) : [...mine, ...Array<number>(used - mine.length).fill(now)] })
      if (penalty > 0) until = Math.max(until, now + penalty * 1000)
    })
  }
  return { tiers: tiers.length ? tiers : l.tiers, until }
}
/** 429 yanıtı: site süre (saniye veya tarih) yazdıysa o, yazmadıysa bir dakika; ms. */
export function askedWait(retryAfter: string | null, now: number): number {
  const s = Number(retryAfter), date = Date.parse(retryAfter ?? '') - now
  return retryAfter && s > 0 ? s * 1000 : date > 0 ? Math.max(60_000, date) : 60_000
}
