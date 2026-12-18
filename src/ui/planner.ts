import { language } from '../core/lang.ts'
import { useEffect, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { SNAPSHOT } from '../core/price-snapshot.ts'
import type { Gamble } from '../core/howto.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { unpack, work, type Done, type Job, type Plan, type ToWorker } from './wire.ts'

/** Bir isteğin sonucu: undefined hesaplanıyor, null hesaplanamadı. */
type Result = Plan | null | undefined
type Out = Plan | Gamble[] | null
interface Ask { key: string; kind: Job['kind']; groups: string[] | null; item: Item; targets: ModDef[]; base: number }

let ds: Dataset | null = null, text = '', actions: Action[] = [], byAction = new Map<string, Action>(), byMod = new Map<string, ModDef>()
let worker: Worker | null = null, local = false, told = false, busy: Ask | null = null, queue: Ask[] = [], ids = 0, tell: () => void = () => {}
let price: (n: string) => number | null = () => null
const cache = new Map<string, Out>()

export function setPlanData(d: Dataset, raw: string, a: Action[]): void {
  ds = d; text = raw; actions = a; byAction = new Map(a.map((x) => [x.id, x])); byMod = new Map(d.mods.map((m) => [m.id, m]))
  cache.clear(); stop()
}
function stop(): void { worker?.terminate(); worker = null; busy = null }
/** Pencere gizlenince hesap iş parçacığı kapanır ve belleği geri verilir; gerektiğinde yeniden açılır. */
document.addEventListener('visibilitychange', () => { if (document.hidden && !busy) stop() })
function start(): Worker | null {
  if (worker || local) return worker
  try {
    const w = new Worker('route-worker.js', { name: language() })
    w.onmessage = (e: MessageEvent<Done>) => { if (!told) { told = true; window.helper.planner(`ayrı iş parçacığında (${Math.round(e.data.ms)} ms)`) } finish(read(e.data.out)) }
    w.onerror = () => { local = true; window.helper.planner('ana pencerede (ayrı iş parçacığı açılamadı)'); const again = busy; stop(); if (again) queue.unshift(again); next() } // iş parçacığı açılamazsa pencerede hesapla
    w.postMessage({ type: 'data', text } satisfies ToWorker)
    return (worker = w)
  } catch { local = true; window.helper.planner('ana pencerede (ayrı iş parçacığı açılamadı)'); return null }
}
/** Planlar mod ve eşya kimlikleriyle gelir; tam Abyss sonucu düz veridir. */
const read = (out: string | null): Out => (out === null ? null : busy?.kind === 'gamble' ? JSON.parse(out) as Gamble[] : unpack(out, byMod, byAction))
function finish(plan: Out): void { if (busy) cache.set(busy.key, plan); busy = null; if (document.hidden && !queue.length) stop(); if (cache.size > 60) cache.delete(cache.keys().next().value!); tell(); next() }
function next(): void {
  if (busy || !ds) return
  const job = queue.shift()
  if (!job) return
  busy = job
  const w = start()
  if (w) { w.postMessage({ type: 'job', id: ++ids, kind: job.kind, groups: job.groups, item: job.item, targets: job.targets.map((t) => t.id), prices: prices(), base: job.base } satisfies ToWorker); return }
  setTimeout(() => { let p: Out = null; try { p = read(work(ds!, actions, job, job.targets, price)) } catch { /* plan yok sayılır */ } finish(p) }, 30)
}
const prices = (): [string, number][] => actions.flatMap((a) => [a.name, ...a.omens]).filter((n, i, l) => l.indexOf(n) === i).flatMap((n): [string, number][] => { const p = price(n); return p === null ? [] : [[n, p]] })

/** Canlı fiyat yoksa yedek fiyat: plan yine çalışır, arayüz bunu söyler. */
export const withFallback = (live: (n: string) => number | null) => (n: string): number | null => live(n) ?? SNAPSHOT[n] ?? null

const sign = (i: Item) => JSON.stringify([i.base, i.rarity, i.ilvl, i.corrupted, i.sanctified, i.mirrored, i.unidentified, i.runes, i.mods.map((m) => [m.def?.id ?? m.lines, m.affix, m.fractured, m.desecrated, m.crafted])])
/** İstenen hesaplar: planlar ve tam Abyss denemeleri; hesaplandıkça dolar. Artık istenmeyen hesap yarıda kesilir. */
export interface Want { targets: ModDef[]; kind?: Job['kind']; groups?: readonly string[] | null }
export function useJobs(item: Item, wants: Want[], base: number, live: (n: string) => number | null, stamp: string): (Out | undefined)[] {
  const [, redraw] = useState(0), head = `${sign(item)}|${base}|${stamp}|`
  const keys = wants.map((w) => `${head}${w.kind ?? 'plan'}|${w.groups?.join(',') ?? '*'}|${w.targets.map((t) => t.id).sort().join()}`)
  useEffect(() => {
    tell = () => redraw((n) => n + 1); price = live
    queue = wants.map((w, i) => ({ key: keys[i]!, kind: w.kind ?? 'plan', groups: w.groups ? [...w.groups] : null, item, targets: w.targets, base })).filter((a) => a.targets.length && !cache.has(a.key) && a.key !== busy?.key)
    if (busy && !keys.includes(busy.key)) stop()
    next()
  }, [keys.join('\n')])
  return keys.map((k) => cache.get(k))
}
/** Verilen hedef setlerinin planları. */
export const usePlans = (item: Item, sets: ModDef[][], base: number, live: (n: string) => number | null, stamp: string): Result[] => useJobs(item, sets.map((targets) => ({ targets })), base, live, stamp) as Result[]

/** Beyaz tabanın kullanıcının yazdığı fiyatı, Exalted; tabana göre hatırlanır. */
export function useBase(name: string): [number, (n: number) => void] {
  const key = `base:${name}`, read = () => Number(localStorage.getItem(key)) || 2, [base, set] = useState(read)
  useEffect(() => set(read()), [key])
  return [base, (n) => { set(n); localStorage.setItem(key, String(n)) }]
}
