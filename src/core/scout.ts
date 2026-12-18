import { goodCode } from './bulk.ts'

/**
 * Unique ve takas penceresinde satılmayan eşyaların fiyatı: poe2scout.com'un herkese açık API'si. Giriş istemez, GGG'ye
 * gidilmez; istekte yalnızca lig adı vardır. Fiyat o siteye göre en ucuz ilandır ve unique'lerde günde yaklaşık iki kez
 * ölçülür; bu yüzden ölçüm saati her yerde yanında yazar.
 * Fiyatı açılan tek eşyanın yedi günlük geçmişi ayrıca sorulur; o istekte lig adından başka yalnızca eşyanın numarası vardır.
 */
const UNIQUE = new Set(['accessory', 'armour', 'flask', 'jewel', 'map', 'weapon', 'sanctum'])
export const KINDS = ['Unique', 'Orb', 'Essence', 'Abyss', 'Omen', 'Rune', 'Gem', 'Other'] as const
export type Kind = (typeof KINDS)[number]
const KIND: Record<string, Kind> = { currency: 'Orb', essences: 'Essence', abyss: 'Abyss', ritual: 'Omen', runes: 'Rune', idol: 'Rune', ultimatum: 'Rune', uncutgems: 'Gem', lineagesupportgems: 'Gem' }

/** p: Exalted, t: ölçüm (ms), q: ilan adedi, d: bir gün öncesine göre değişim (0,1 = %10 arttı). */
export interface Quote { n: string; k: Kind; p: number; t: number | null; q: number; d: number | null; /** Unique'in tabanı. */ b?: string }
/** Eşyanın poe2scout numarası ve pazar sitesinde toplu satılıyorsa oradaki kodu. */
export type Ref = readonly [id: number, code: string | null]
export interface ScoutBook { league: string; /** Siteden alındığı an (ms). */ at: number; divine: number | null; quotes: Quote[]; /** Fiyatı bilinmeyenler de dahil bütün eşyalar, ada göre. */ refs: Record<string, Ref> }
/** Bir günün ortalama fiyatı (Exalted) ve adedi. */
export interface Day { d: string; p: number; v: number }

/** Kodu olsa da sitede toplu satılmayanlar: lineage gem'ler tek tek ilana konur, talisman'lar artık düşmüyor. */
const SINGLE = new Set(['lineagesupportgems', 'talismans'])

const num = (x: unknown): number => { const n = typeof x === 'string' || typeof x === 'number' ? Number(x) : NaN; return Number.isFinite(n) ? n : 0 }
const DAY = 86_400_000
/** İki yanıtı denetleyip küçültür. Biçim beklenmedikse hata verir; eldeki veri korunur. */
export function readScout(league: string, items: unknown, history: unknown, now: number): ScoutBook {
  const logs = (history as { ItemHistories?: unknown } | null)?.ItemHistories
  if (!Array.isArray(items) || !Array.isArray(logs)) throw new Error('beklenmeyen yanıt')
  const past = new Map<unknown, { p: number; t: number; q: number }[]>(logs.filter((x) => x && Array.isArray(x.History)).map((x) => [x.ItemId, (x.History as Record<string, unknown>[]).filter(Boolean).map((h) => ({ p: num(h.Price), t: Date.parse(String(h.Time)), q: num(h.Quantity) })).filter((h) => h.p > 0 && h.t > 0 && h.t <= now + 3_600_000).sort((a, b) => b.t - a.t)]))
  const refs: Record<string, Ref> = {}
  for (const x of items as (Record<string, unknown> | null)[]) {
    const cat = String(x?.CategoryApiId ?? ''), n = UNIQUE.has(cat) ? x!.Name : x?.Text
    if (typeof n === 'string' && n && Number.isSafeInteger(x!.ItemId)) refs[n] ??= [x!.ItemId as number, !UNIQUE.has(cat) && !SINGLE.has(cat) && goodCode(x!.ApiId) ? x!.ApiId : null]
  }
  const quotes = items.flatMap((x: Record<string, unknown> | null): Quote[] => {
    const cat = String(x?.CategoryApiId ?? ''), unique = UNIQUE.has(cat), n = unique ? x!.Name : x?.Text
    const h = past.get(x?.ItemId) ?? [], p = h[0]?.p ?? num(x?.CurrentPrice)
    if (typeof n !== 'string' || !n || !(p > 0)) return []
    const old = h.find((y) => y.t <= h[0]!.t - 0.8 * DAY)
    return [{ n, k: unique ? 'Unique' : KIND[cat] ?? 'Other', p, t: h[0]?.t ?? null, q: h[0]?.q ?? 0, d: old && old.t > h[0]!.t - 2 * DAY ? p / old.p - 1 : null, ...(unique && typeof x!.Type === 'string' ? { b: x!.Type } : {}) }]
  })
  if (quotes.length < 50) throw new Error(`yalnızca ${quotes.length} fiyat geldi`)
  return { league, at: now, divine: quotes.find((x) => x.n === 'Divine Orb')?.p ?? null, quotes, refs }
}

/** Eskiden yeniye son sekiz gün: yedi günlük değişim ilk ve son günden okunur. Biçim beklenmedikse boş. */
export function readDays(raw: unknown): Day[] {
  const list = (raw as { DailyStats?: unknown } | null)?.DailyStats
  return (Array.isArray(list) ? list : []).map((x) => ({ d: String(x?.Time ?? '').slice(0, 10), p: num(x?.Average), v: Math.round(num(x?.Volume)) }))
    .filter((x) => /^\d{4}-\d\d-\d\d$/.test(x.d) && x.p > 0).sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-8)
}
