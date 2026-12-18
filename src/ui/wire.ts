import type { Action } from '../core/actions.ts'
import { putrefaction, allowed } from '../core/howto.ts'
import { planRoute, type Plan, type PriceOf, type Route, type Use } from '../core/route.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'

/** Plan, iş parçacıkları arasında taşınırken eşya ve modlar yerine kimlikleri gider. */
/** plan: planlayıcı (groups verilirse yalnızca o gruplardaki eşyalarla); gamble: tam Abyss denemesi. */
export interface Job { id: number; kind: 'plan' | 'gamble'; groups: string[] | null; item: Item; targets: string[]; prices: [string, number][]; base: number }
export type ToWorker = { type: 'data'; text: string } | ({ type: 'job' } & Job)
export interface Done { id: number; out: string | null; ms: number; error?: string }

export const pack = (p: Plan): string => JSON.stringify(p, (_k, v) => (v && typeof v === 'object' && 'run' in v && 'group' in v ? { $a: v.id } : v && typeof v === 'object' && 'id' in v && 'g' in v && 'x' in v ? { $m: v.id } : v))
export function unpack(text: string, mods: Map<string, ModDef>, actions: Map<string, Action>): Plan {
  return JSON.parse(text, (_k, v) => (v && typeof v === 'object' ? ('$a' in v ? actions.get(v.$a) : '$m' in v ? mods.get(v.$m) : v) : v)) as Plan
}
/** Kopyalanan itemin modlarını veri setindeki nesnelere yeniden bağlar. */
export const relink = (ds: Dataset, item: Item, mods: Map<string, ModDef>): Item => ({ ...item, baseDef: ds.bases[item.base] ?? item.baseDef, mods: item.mods.map((m) => (m.def ? { ...m, def: mods.get(m.def.id) ?? m.def } : m)) })
export type { Plan, Route, Use }
/** İki iş parçacığında da aynı hesap; tam Abyss denemesi aynı item için hep aynı sonucu versin diye sabit tohumla. */
export function work(ds: Dataset, actions: Action[], job: Pick<Job, 'kind' | 'groups' | 'item' | 'base'>, targets: ModDef[], price: PriceOf): string {
  if (job.kind === 'gamble') { let a = 7; const rand = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; return JSON.stringify(putrefaction(ds, job.item, targets, actions, price, job.base, rand, 3000)) }
  return pack(planRoute(ds, job.item, targets, allowed(actions, job.groups), price, { base: job.base }))
}
