import { language } from '../core/lang.ts'
import { useEffect, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { SNAPSHOT } from '../core/price-snapshot.ts'
import type { Gamble } from '../core/howto.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { unpack, work, type Done, type Job, type Plan, type ToWorker } from './wire.ts'

/** What came of a request: undefined means still working on it, null means it couldn't be worked out. */
type Result = Plan | null | undefined
type Out = Plan | Gamble[] | null
interface Ask { key: string; kind: Job['kind']; groups: string[] | null; item: Item; targets: ModDef[]; base: number; gone: number[]; exact: boolean }

let ds: Dataset | null = null, text = '', actions: Action[] = [], byAction = new Map<string, Action>(), byMod = new Map<string, ModDef>()
let worker: Worker | null = null, local = false, told = false, busy: Ask | null = null, queue: Ask[] = [], ids = 0, tell: () => void = () => {}
let price: (n: string) => number | null = () => null
const cache = new Map<string, Out>()
/** Goes up with every new version of the data: what was worked out with the old one is asked for again. */
let version = 0

export function setPlanData(d: Dataset, raw: string, a: Action[]): void {
  ds = d; text = raw; actions = a; byAction = new Map(a.map((x) => [x.id, x])); byMod = new Map(d.mods.map((m) => [m.id, m]))
  cache.clear(); stop(); version++
}
function stop(): void { worker?.terminate(); worker = null; busy = null }
/** When the window is hidden the worker is closed and its memory freed; it starts again when needed. */
document.addEventListener('visibilitychange', () => { if (document.hidden && !busy) stop() })
function start(): Worker | null {
  if (worker || local) return worker
  try {
    const w = new Worker('route-worker.js', { name: language() })
    w.onmessage = (e: MessageEvent<Done>) => { if (!told) { told = true; window.helper.planner(`in its own thread (${Math.round(e.data.ms)} ms)`) } finish(read(e.data.out)) }
    w.onerror = () => { local = true; window.helper.planner('in the window (the worker thread did not start)'); const again = busy; stop(); if (again) queue.unshift(again); next() } // no worker: calculate in the window
    w.postMessage({ type: 'data', text } satisfies ToWorker)
    return (worker = w)
  } catch { local = true; window.helper.planner('in the window (the worker thread did not start)'); return null }
}
/** Plans arrive with mod and currency ids; the full Abyss result is plain data. */
const read = (out: string | null): Out => (out === null ? null : busy?.kind === 'gamble' ? JSON.parse(out) as Gamble[] : unpack(out, byMod, byAction))
function finish(plan: Out): void { if (busy) cache.set(busy.key, plan); busy = null; if (document.hidden && !queue.length) stop(); if (cache.size > 60) cache.delete(cache.keys().next().value!); tell(); next() }
function next(): void {
  if (busy || !ds) return
  const job = queue.shift()
  if (!job) return
  busy = job
  const w = start()
  if (w) { w.postMessage({ type: 'job', id: ++ids, kind: job.kind, groups: job.groups, item: job.item, targets: job.targets.map((t) => t.id), prices: prices(), base: job.base, gone: job.gone, exact: job.exact } satisfies ToWorker); return }
  setTimeout(() => { let p: Out = null; try { p = read(work(ds!, actions, job, job.targets, price)) } catch { /* counts as no plan */ } finish(p) }, 30)
}
const prices = (): [string, number][] => actions.flatMap((a) => [a.name, ...a.omens]).filter((n, i, l) => l.indexOf(n) === i).flatMap((n): [string, number][] => { const p = price(n); return p === null ? [] : [[n, p]] })

/** The stored price when there's no live one: the plan still works, and the window says so. */
export const withFallback = (live: (n: string) => number | null) => (n: string): number | null => live(n) ?? SNAPSHOT[n] ?? null

const sign = (i: Item) => JSON.stringify([i.base, i.rarity, i.ilvl, i.corrupted, i.sanctified, i.mirrored, i.unidentified, i.runes, i.mods.map((m) => [m.def?.id ?? m.lines, m.affix, m.fractured, m.desecrated, m.crafted])])
/** The jobs asked for: plans and full Abyss trials, filled in as they finish. A job nobody needs anymore is cut short. */
export interface Want { targets: ModDef[]; kind?: Job['kind']; groups?: readonly string[] | null; /** Places in item.mods of mods that have to go. */ gone?: number[]; /** Nothing but the targets may be on the item in the end. */ exact?: boolean }
export function useJobs(item: Item, wants: Want[], base: number, live: (n: string) => number | null, stamp: string): (Out | undefined)[] {
  const [, redraw] = useState(0), head = `${sign(item)}|${base}|${stamp}|`
  const keys = wants.map((w) => `${head}${w.kind ?? 'plan'}|${w.groups?.join(',') ?? '*'}|${w.targets.map((t) => t.id).sort().join()}|${w.gone?.join() ?? ''}|${w.exact ? 1 : 0}`)
  useEffect(() => {
    tell = () => redraw((n) => n + 1); price = live
    queue = wants.map((w, i) => ({ key: keys[i]!, kind: w.kind ?? 'plan', groups: w.groups ? [...w.groups] : null, item, targets: w.targets, base, gone: w.gone ?? [], exact: !!w.exact })).filter((a) => (a.targets.length || a.gone.length || a.exact) && !cache.has(a.key) && a.key !== busy?.key)
    if (busy && !keys.includes(busy.key)) stop()
    next()
  }, [keys.join('\n'), version])
  return keys.map((k) => cache.get(k))
}
/** Plans for the given sets of targets. */
export const usePlans = (item: Item, sets: ModDef[][], base: number, live: (n: string) => number | null, stamp: string): Result[] => useJobs(item, sets.map((targets) => ({ targets })), base, live, stamp) as Result[]

/** The plan for one job; null: nothing to work out. */
export const usePlan = (item: Item, want: Want | null, base: number, live: (n: string) => number | null, stamp: string): Result => useJobs(item, want ? [want] : [], base, live, stamp)[0] as Result

/** The price the user typed for a white base, in Exalted; remembered for each base. */
export function useBase(name: string): [number, (n: number) => void] {
  const key = `base:${name}`, read = () => Number(localStorage.getItem(key)) || 2, [base, set] = useState(read)
  useEffect(() => set(read()), [key])
  return [base, (n) => { set(n); localStorage.setItem(key, String(n)) }]
}
