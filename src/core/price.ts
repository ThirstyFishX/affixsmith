/**
 * Craft eşyalarının fiyatı: GGG'nin herkese açık "Currency Exchange" özetlerinden, oyundaki takas penceresinde gerçekten
 * yapılmış işlemlerle hesaplanır. Veri saatliktir; içinde bulunulan saat hiçbir zaman gelmez.
 */
export const HOUR = 3600
const EX = 'CurrencyAddModToRare', DIVINE = 'CurrencyModValues', CHAOS = 'CurrencyRerollRare'
const QUOTES = [EX, DIVINE, CHAOS]
/** Yeterli sayılan adet; buna ulaşınca daha eski saatlere bakılmaz. */
const ENOUGH = 30

/** [lig, eşya, para, eşya adedi, para adedi]; eşyalar oyun kimliğinin son parçasıyla. */
export type Trade = [league: string, item: string, quote: string, items: number, paid: number]
export interface Digest { id: number; trades: Trade[] }
/** p: Exalted cinsinden birim fiyat, n: hesaba giren adet. */
export interface Price { p: number; n: number }
export interface PriceBook {
  league: string
  /** Son özetin kapsadığı saatin bitişi (saniye). */
  at: number
  divine: number | null
  items: Record<string, Price>
  /** En çok işlem görenden aza, verideki herkese açık ligler. Yeni lig ilk takaslarıyla buraya kendiliğinden girer. */
  leagues: string[]
  /** Kaç saatlik özete dayanıyor. */
  hours: number
}
/** Az takas edilen lig tek saatte görünmeyebilir; seçimi değiştirmek için en az bu kadar saat gerekir. */
const SURE_HOURS = 6
/** Kayıtlı lig: takas verisinde kalmadıysa (bitmiş ya da hatalı ad) en kalabalık lig. */
export const leagueFor = (saved: string, b: Pick<PriceBook, 'leagues' | 'hours'>): string => (b.hours >= SURE_HOURS && b.leagues.length && !b.leagues.includes(saved) ? b.leagues[0]! : saved)

interface RawMarket { league: string; market_pair: [string, string]; volume_traded: Record<string, number> }
/** Sunucunun yanıtını denetleyip küçültür; saat henüz kapanmadıysa null. */
export function readDigest(id: number, raw: unknown): Digest | null {
  const d = raw as { next_change_id?: unknown; markets?: unknown }
  if (!d || typeof d.next_change_id !== 'number' || !Array.isArray(d.markets)) throw new Error('beklenmeyen fiyat yanıtı')
  if (d.next_change_id <= id) return null
  const last = (s: string) => s.slice(s.lastIndexOf('/') + 1)
  const trades = (d.markets as RawMarket[]).flatMap((m): Trade[] => {
    const [a, b] = m.market_pair ?? [], va = Number(m.volume_traded?.[a]), vb = Number(m.volume_traded?.[b])
    if (!(va > 0 && vb > 0)) return []
    const x = last(a), y = last(b), one = (i: string, q: string, n: number, paid: number): Trade[] => (QUOTES.includes(q) ? [[m.league, i, q, n, paid]] : [])
    return [...one(x, y, va, vb), ...one(y, x, vb, va)]
  })
  return { id, trades }
}

/** Adetle ağırlıklı orta fiyat: tek bir saçma işlem sonucu kaydırmaz. Yeterli adet bulununca eski saatlere inilmez. */
function middle(list: { id: number; p: number; n: number }[]): Price | null {
  const used: { p: number; n: number }[] = []
  let units = 0, hour = Infinity
  for (const x of [...list].sort((a, b) => b.id - a.id)) {
    if (x.id < hour && units >= ENOUGH) break
    hour = x.id; units += x.n; used.push(x)
  }
  let left = units / 2
  for (const x of used.sort((a, b) => a.p - b.p)) if ((left -= x.n) <= 0) return { p: x.p, n: units }
  return null
}

export function priceBook(digests: Digest[], league: string): PriceBook | null {
  if (!digests.length) return null
  const count = new Map<string, number>(), by = new Map<string, { id: number; q: string; n: number; paid: number }[]>()
  for (const d of digests) for (const [l, i, q, n, paid] of d.trades) {
    count.set(l, (count.get(l) ?? 0) + 1)
    if (l !== league) continue
    const list = by.get(i) ?? []
    if (!list.length) by.set(i, list)
    list.push({ id: d.id, q, n, paid })
  }
  const rate = (i: string, quotes: Record<string, number>) => middle((by.get(i) ?? []).filter((t) => quotes[t.q]).map((t) => ({ id: t.id, p: (t.paid / t.n) * quotes[t.q]!, n: t.n })))
  const quotes: Record<string, number> = { [EX]: 1 }
  for (const q of [DIVINE, CHAOS]) { const r = rate(q, quotes); if (r) quotes[q] = r.p }
  const items: Record<string, Price> = {}
  for (const i of by.keys()) if (i !== EX) { const r = rate(i, quotes); if (r) items[i] = r }
  items[EX] = { p: 1, n: ENOUGH }
  return { league, at: Math.max(...digests.map((d) => d.id)) + HOUR, divine: quotes[DIVINE] ?? null, items, leagues: [...count].sort((a, b) => b[1] - a[1]).map(([l]) => l).filter((l) => !l.includes('(PL')), hours: digests.length }
}

/** Eşyaların toplamı; fiyatı bilinmeyenler ayrıca sayılır. */
export interface Cost { ex: number; missing: string[]; /** En az işlem gören eşyanın adedi: küçükse fiyat güvenilmez. */ thin: number }
export function costOf(price: (name: string) => Price | null, names: Iterable<string>): Cost {
  const out: Cost = { ex: 0, missing: [], thin: Infinity }
  for (const n of names) { const x = price(n); if (x) { out.ex += x.p; out.thin = Math.min(out.thin, x.n) } else out.missing.push(n) }
  return out
}
/** Karşılaştırılacak fiyatlar: hepsi aynı birimde. En büyüğü bir Divine'ı geçiyorsa Divine, değilse Exalted. */
export function sameUnit(ex: number, among: number[], divine: number | null): string {
  const big = divine !== null && Math.max(ex, ...among) >= divine, v = big ? ex / divine : ex
  const text = v > 0 && v < 0.01 ? '<0,01' : v.toLocaleString('tr-TR', { maximumFractionDigits: v < 0.1 ? 2 : v < 10 ? 1 : 0 })
  return `${text} ${big ? 'Divine' : 'Exalted'}`
}
/** Divine'ı geçen fiyat Divine ile söylenir. */
export function money(ex: number, divine: number | null): { amount: string; unit: 'Divine Orb' | 'Exalted Orb' } {
  const big = divine !== null && ex >= divine, v = big ? ex / divine : ex
  return { amount: v > 0 && v < 0.1 ? '<0,1' : v.toLocaleString('tr-TR', { maximumFractionDigits: v < 10 ? 1 : 0 }), unit: big ? 'Divine Orb' : 'Exalted Orb' }
}
