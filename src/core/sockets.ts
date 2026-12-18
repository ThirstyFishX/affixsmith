import { template } from './parse.ts'
import type { Augment, Dataset, Item } from './types.ts'

/** Bu item sınıfına takılınca verdiği satırlar; takılamıyorsa null. */
export function effectOn(a: Augment, kind: string): { x: string[]; b: string[] } | null {
  const fx = a.fx.filter((f) => f.k.includes(kind))
  return fx.length ? { x: fx.flatMap((f) => f.x), b: fx.flatMap((f) => f.b) } : null
}

export interface Sockets {
  total: number
  /** Rün satırlarını birebir açıklayan diziler; ilki en olası. Boşsa hangi rünler olduğu çıkarılamadı. */
  options: Augment[][]
}

const nums = (s: string) => [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))

/**
 * Oyun metninde takılı rünlerin adı yazmaz, yalnızca toplam etkileri yazar. Aynı toplamı veren rün
 * dizilerini arar; birden fazla olabilir (ör. 50% = 1 Greater Iron ya da 2 Lesser Iron).
 */
export function resolveSockets(ds: Dataset, item: Item): Sockets {
  const total = item.sockets
  const lines = item.runes.filter((l) => !/^Bonded/i.test(l))
  if (!total || !lines.length || !item.baseDef) return { total, options: [] }

  const want = new Map<string, number[]>()
  for (const l of lines) {
    const t = template(l), v = nums(l), prev = want.get(t)
    want.set(t, prev ? prev.map((x, i) => x + (v[i] ?? 0)) : v)
  }
  const usable = ds.augments.flatMap((a) => {
    const lines = effectOn(a, item.baseDef!.k)?.x.map((l) => ({ t: template(l), v: nums(l) })) ?? []
    return lines.length && lines.every((l) => want.has(l.t)) ? [{ a, lines }] : []
  }).slice(0, 40)

  const found: Augment[][] = []
  const left = new Map([...want].map(([t, v]) => [t, [...v]]))
  const hit = new Map<string, number>()
  const search = (from: number, picked: Augment[]): void => {
    if (found.length >= 4) return
    if ([...left.values()].every((v) => v.every((x) => Math.abs(x) < 1e-6)) && [...want.keys()].every((t) => hit.get(t))) { found.push([...picked]); return }
    if (picked.length >= total) return
    for (let i = from; i < usable.length; i++) {
      const u = usable[i]!
      if (!u.lines.every((l) => left.get(l.t)!.every((x, n) => x - (l.v[n] ?? 0) > -1e-6))) continue
      for (const l of u.lines) { left.set(l.t, left.get(l.t)!.map((x, n) => x - (l.v[n] ?? 0))); hit.set(l.t, (hit.get(l.t) ?? 0) + 1) }
      search(i, [...picked, u.a])
      for (const l of u.lines) { left.set(l.t, left.get(l.t)!.map((x, n) => x + (l.v[n] ?? 0))); hit.set(l.t, hit.get(l.t)! - 1) }
    }
  }
  search(0, [])
  return { total, options: found.sort((a, b) => a.length - b.length) }
}
