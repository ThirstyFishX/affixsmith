import { template } from './parse.ts'
import type { Augment, Dataset, Item } from './types.ts'

/** The lines it gives in this item class; null if it can't be socketed there. */
export function effectOn(a: Augment, kind: string): { x: string[]; b: string[] } | null {
  const fx = a.fx.filter((f) => f.k.includes(kind))
  return fx.length ? { x: fx.flatMap((f) => f.x), b: fx.flatMap((f) => f.b) } : null
}

const KINDS: Record<string, string[]> = { helmet: ['Helmet'], gloves: ['Gloves'], boots: ['Boots'], 'body armour': ['Body Armour'], shield: ['Targe', 'TowerShield', 'CrestShield'] }
/** What the mods of an item do to the things in its sockets: make them stronger, or give them the effect they'd have in another type of item. */
function rulesOf(item: Item): (a: Augment) => { t: string; v: number[] }[] {
  let more = 0, runes = 0, cores = 0, as: string[] | null = null; const also: string[] = []
  for (const l of [...item.mods.flatMap((m) => m.lines), ...item.extras].map((l) => l.replace(/\([^)]*\)/g, ''))) {
    const m = /^(\d+)% (increased|reduced) effect of socketed (augment items|runes|soul cores)/i.exec(l), n = m ? Number(m[1]) * (/^i/i.test(m[2]!) ? 1 : -1) : 0, k = /^this item gains bonuses from socketed (items|soul cores) as though it was (?:also )?(?:an? )?(.+?)\s*$/i.exec(l), to = k && KINDS[k[2]!.toLowerCase()]
    if (m) { if (/^a/i.test(m[3]!)) more += n; else if (/^r/i.test(m[3]!)) runes += n; else cores += n }
    if (to) { if (/^i/i.test(k[1]!)) as = to; else also.push(...to) }
  }
  const own = as ?? [item.baseDef!.k]
  return (a) => {
    const plus = more + (a.t === 'Rune' ? runes : a.t === 'Soul Core' ? cores : 0), first = (kinds: string[]) => kinds.map((k) => effectOn(a, k)?.x).find((x) => x?.length) ?? []
    // The game shows the raised number, rounded down; a time or a "per 15" stays as it is
    return [...first(own), ...(a.t === 'Soul Core' ? first(also) : [])].map((l) => ({ t: template(l), v: [...l.matchAll(/\d+(?:\.\d+)?/g)].map((m) => { const v = Number(m[0]), fine = 10 ** (m[0].split('.')[1]?.length ?? 0); return !plus || /\b(?:for|per|every|within|last) $/.test(l.slice(0, m.index)) ? v : Math.floor(v * (1 + plus / 100) * fine + 0.001) / fine }) }))
  }
}

export interface Sockets {
  total: number
  /** Sets of runes that explain the rune lines exactly; the first is the most likely. Empty: no way to tell which runes they are. */
  options: Augment[][]
}

/** So many sets are compared before the likeliest ones are picked. */
const ENOUGH = 60
const nums = (s: string) => [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))

/**
 * The item text doesn't name the socketed runes, it only has their total effect. This looks for sets of runes
 * with the same total; there can be several (50% = 1 Greater Iron or 2 Lesser Iron).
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
  const effect = rulesOf(item), usable = ds.augments.flatMap((a) => {
    const lines = effect(a)
    return lines.length && lines.every((l) => want.has(l.t)) ? [{ a, lines }] : []
  }).slice(0, 40)

  const found: Augment[][] = []
  const left = new Map([...want].map(([t, v]) => [t, [...v]]))
  const hit = new Map<string, number>()
  const search = (from: number, picked: Augment[]): void => {
    if (found.length >= ENOUGH) return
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
  // Few runes are likelier than many, and the same one in every socket likelier than a mix that adds up to the same
  const kinds = (o: Augment[]) => new Set(o).size
  return { total, options: found.sort((a, b) => a.length - b.length || kinds(a) - kinds(b)).slice(0, 4) }
}
