import { buildActions, type Action } from '../core/actions.ts'
import type { Dataset, ModDef } from '../core/types.ts'
import { relink, work, type Done, type ToWorker } from './wire.ts'

/* A craft plan can take a few seconds, so it's worked out in its own thread and the window doesn't freeze. */
let ds: Dataset | null = null, actions: Action[] = [], mods = new Map<string, ModDef>()
const scope = self as unknown as { onmessage: (e: { data: ToWorker }) => void; postMessage: (m: Done) => void }
scope.onmessage = ({ data }) => {
  if (data.type === 'data') { ds = JSON.parse(data.text) as Dataset; actions = buildActions(ds); mods = new Map(ds.mods.map((m) => [m.id, m])); return }
  const at = performance.now()
  try {
    const price = new Map(data.prices)
    const out = work(ds!, actions, { ...data, item: relink(ds!, data.item, mods) }, data.targets.map((t) => mods.get(t)!), (n) => price.get(n) ?? null)
    scope.postMessage({ id: data.id, out, ms: performance.now() - at })
  } catch (e) { scope.postMessage({ id: data.id, out: null, ms: performance.now() - at, error: String(e) }) }
}
