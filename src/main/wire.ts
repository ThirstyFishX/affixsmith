/**
 * Uygulamanın internete çıkan tek kapısı: yalnızca aşağıdaki adreslere gidilir ve her birinin aşılamaz bir tavanı vardır.
 * Üstteki kuralların (guard.ts, limits.ts, prices.ts, scout.ts) hepsi bozulsa bile bir hata istek yağdıramaz.
 * Çerez hiçbir istekte gönderilmez, yönlendirme izlenmez. Veri güncelleyicinin kendi freni src/data/source.ts'tedir.
 */
const HOSTS: Record<string, readonly (readonly [max: number, seconds: number])[]> = {
  'www.pathofexile.com': [[6, 10], [24, 60], [55, 300], [240, 3600], [900, 86_400]],
  'web.poecdn.com': [[20, 60], [40, 600], [80, 3600]],
  'api.poe2scout.com': [[12, 60], [40, 600], [120, 3600]],
  'repoe-fork.github.io': [[300, 60], [2000, 3600]],
  'raw.githubusercontent.com': [[6, 60], [20, 3600]],
}
export type Send = (url: string, init?: RequestInit) => Promise<Response>

export function createWire(d: { fetch: Send; now: () => number; log: (s: string) => void }): Send {
  const sent = new Map<string, number[]>(), blown = new Set<string>()
  return async (url, init) => {
    const u = new URL(url), rules = HOSTS[u.hostname]
    if (u.protocol !== 'https:' || u.port || !rules) throw new Error('izin verilmeyen adres')
    const now = d.now(), list = (sent.get(u.hostname) ?? []).filter((t) => t > now - 86_400_000)
    if (rules.some(([max, s]) => list.filter((t) => t > now - s * 1000).length >= max)) {
      if (!blown.has(u.hostname)) d.log(`istek sigortası attı: ${u.hostname}`)
      blown.add(u.hostname)
      throw new Error('istek sigortası')
    }
    blown.delete(u.hostname)
    sent.set(u.hostname, [...list, now])
    return d.fetch(url, { ...init, credentials: 'omit', redirect: 'error' })
  }
}
