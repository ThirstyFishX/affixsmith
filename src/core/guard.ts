/**
 * Pazar aramasının emniyeti. limits.ts sitenin yazdığı sınırı izler; buradaki kurallar siteden ve limits.ts'ten bağımsızdır,
 * bir hata olsa bile istek sayısı bunları aşamaz:
 *  1. Tavan: sitenin izin verdiğinin üçte ikisi (beş dakikada 30 yerine 20), uygulama kapanıp açılsa da sıfırlanmaz.
 *     Kullanıcıya hak olarak görünür: 10 hak vardır, harcanan her 30 saniyede bir geri gelir. Hepsi biterse arama 10 dakika kilitlenir.
 *  2. Susma: site bir isteği reddederse (4xx) her seferinde daha uzun ara verilir. GGG kötüye kullanımı reddedilen
 *     isteklerden aradığını yazdı; reddedildiği halde sürdüren hesapları kilitlemişti.
 *  3. Bilet (createTicket): gerçek bir tıklama veya tuş basışı olmadan arama başlamaz, bir basış en çok bir arama eder.
 */
export type Kind = 'search' | 'fetch'
const DAY = 86_400_000
export const CEILING: Record<Kind, readonly (readonly [max: number, seconds: number])[]> = {
  search: [[3, 10], [10, 60], [20, 300], [80, 3600], [300, 86_400]],
  fetch: [[4, 10], [14, 60], [30, 300], [150, 3600], [600, 86_400]],
}
/** Son bir gündeki kaçıncı redse o kadar saniye susulur; sonuncusu yinelenir. */
export const LADDER = [30, 120, 900, 3600, 21_600] as const
/** Arama hakkı: en çok max tane birikir, every ms'de bir geri gelir; bitince arama lock ms kapanır. */
export const RIGHTS = { max: 10, every: 30_000, lock: 600_000 } as const
/** sent: son bir günün aramaları, eskiden yeniye. Şu an elde kalan hak (küsuratlı). */
export function rightsLeft(sent: readonly number[], now: number): number {
  let n: number = RIGHTS.max, at = -Infinity
  for (const t of sent) { n = Math.max(0, Math.min(RIGHTS.max, n + (t - at) / RIGHTS.every) - 1); at = t }
  return Math.min(RIGHTS.max, n + (now - at) / RIGHTS.every)
}
/** Aramanın neden kapalı olduğu: hak bitti, saatlik veya günlük tavan doldu, site reddetti. */
export interface Lock { until: number; why: 'spent' | 'hour' | 'day' | 'site' }
/** Yanıt gelmeyince (internet yok, site çöktü) art arda kaçıncıysa. */
const SILENT = [5, 30, 120, 600] as const
const step = (l: readonly number[], n: number) => l[Math.min(n, l.length) - 1]! * 1000

export interface GuardState { sent: Record<Kind, number[]>; faults: number[]; silent: number; until: number; /** Haklar bittiği için kilidin bitişi. */ lock: number }
const times = (x: unknown, now: number): number[] => (Array.isArray(x) ? x : []).filter((t): t is number => Number.isFinite(t) && t > now - DAY).map((t) => Math.min(t, now)).sort((a, b) => a - b)

/** saved: diskteki hali. undefined ilk çalıştırma demektir; okunamayan kayıt "az önce reddedildi" sayılır. */
export function createGuard(saved: unknown, start: number) {
  const s = (saved ?? {}) as Partial<GuardState>, broken = saved !== undefined && (!saved || typeof saved !== 'object' || !s.sent || !Array.isArray(s.sent.search) || !Array.isArray(s.sent.fetch))
  let state: GuardState = {
    sent: { search: times(s.sent?.search, start), fetch: times(s.sent?.fetch, start) }, faults: times(s.faults, start), silent: Number(s.silent) || 0,
    until: broken ? start + 60_000 : Math.min(Number(s.until) || 0, start + DAY), lock: Math.min(Number(s.lock) || 0, start + RIGHTS.lock), // saat geri alınmışsa sonsuza dek kilitli kalmasın
  }
  const pause = (now: number, ms: number) => { state.until = Math.max(state.until, now + ms) }
  return {
    /** Şimdi istek atılabiliyorsa 0, atılamıyorsa atılabileceği an. */
    readyAt(kind: Kind, now: number): number {
      const sent = times(state.sent[kind], now)
      let at = state.until > now ? state.until : 0
      if (kind === 'search') { // son hakkın ilanları gelebilsin diye kilit yalnızca yeni aramayı durdurur
        if (state.lock > now) at = Math.max(at, state.lock)
        const n = rightsLeft(sent, now); if (n < 1) at = Math.max(at, Math.ceil(now + (1 - n) * RIGHTS.every))
      }
      for (const [max, sec] of CEILING[kind]) { const live = sent.filter((t) => t > now - sec * 1000); if (live.length >= max) at = Math.max(at, live[live.length - max]! + sec * 1000) }
      return at
    },
    /** İstekten önce çağrılır: yanıt hiç gelmese de sayılmış olur. */
    spend(kind: Kind, now: number): void { state = { ...state, sent: { ...state.sent, [kind]: [...times(state.sent[kind], now), now] } }; if (kind === 'search' && rightsLeft(state.sent.search, now) < 1) state.lock = now + RIGHTS.lock },
    /** Site reddetti. atLeast: sitenin yazdığı bekleme. */
    fault(now: number, atLeast = 0): void { state.faults = [...times(state.faults, now), now]; state.silent = 0; pause(now, Math.max(step(LADDER, state.faults.length), atLeast)) },
    /** Yanıt gelmedi veya site çöktü. */
    noAnswer(now: number): void { state.silent++; pause(now, step(SILENT, state.silent)) },
    fine(): void { state.silent = 0 },
    /** Arama ekranının kilidi; kısa beklemeler (on saniyede üç arama gibi) kilit değildir. */
    lock(now: number): Lock | null {
      if (state.until > now && !state.silent && state.until - (state.faults.at(-1) ?? now) >= RIGHTS.lock) return { until: state.until, why: 'site' } // filtre hatası gibi küçük retler kısa bekletir, kilitlemez
      const sent = times(state.sent.search, now), full = ([why, i]: ['hour' | 'day', number]): Lock | null => { const [max, sec] = CEILING.search[i]!, live = sent.filter((t) => t > now - sec * 1000); return live.length >= max ? { why, until: live[live.length - max]! + sec * 1000 } : null }
      const all = [state.lock > now ? { why: 'spent' as const, until: state.lock } : null, full(['hour', 3]), full(['day', 4])].filter((x): x is Lock => !!x)
      return all.sort((a, b) => b.until - a.until)[0] ?? null
    },
    /** Kalan hak ve sıradakinin geleceği an; hepsi doluysa 0. */
    rights(now: number): { left: number; max: number; nextAt: number; every: number } {
      const sent = times(state.sent.search, now), n = rightsLeft(sent, now), room = Math.min(...CEILING.search.slice(3).map(([max, sec]) => max - sent.filter((t) => t > now - sec * 1000).length))
      return { left: Math.max(0, Math.min(Math.floor(n + 1e-9), room)), max: RIGHTS.max, every: RIGHTS.every, nextAt: n >= RIGHTS.max ? 0 : Math.ceil(now + (Math.floor(n + 1e-9) + 1 - n) * RIGHTS.every) }
    },
    /** Susma sürüyor mu (sınır dolması değil). */
    resting: (now: number): boolean => state.until > now,
    /** Diske yazılan hali; biten ara yazılmaz ki saat geri alınınca yeniden başlamasın. */
    state: (now: number): GuardState => ({ ...state, until: state.until > now ? state.until : 0, lock: state.lock > now ? state.lock : 0 }),
  }
}

/** Tek kullanımlık: kullanıcı bir şeye bastığında verilir, arama başlarken harcanır. Birikmez. */
export function createTicket(now: () => number, life = 5000) {
  let at = -Infinity
  return { give(): void { at = now() }, take(): boolean { const ok = now() - at < life; at = -Infinity; return ok } }
}
