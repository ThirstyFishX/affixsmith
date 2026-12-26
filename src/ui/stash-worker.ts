import type { Picture } from '../core/plates.ts'
import { withUniques, type GearIcon } from '../core/stash/gear.ts'
import type { IconGroup } from '../core/stash/icons.ts'
import { readStash, type Bag, type StashReading } from '../core/stash/scan.ts'

/** Reads one picture of the stash and the inventory and closes. It runs in its own thread, so nothing freezes, and its memory is free again afterwards. */
export interface StashAsk { picture: Picture; bag: Bag; /** The middle, where windows like War Spoils stand. */ mid?: Bag; icons: IconGroup[] }
/** The pictures of the uniques. They follow when they are ready, so the prices of the stacks don't wait for them. */
export interface GearAsk { gear: GearIcon[] }
/** What it answers: the tab, if one is open; then the inventory too; and once the uniques arrived, those as well. */
export interface StashSaid { read: StashReading; has: 'tab' | 'stacks' | 'all' }
const scope = self as unknown as { onmessage: (e: { data: StashAsk | GearAsk }) => void; postMessage: (m: StashSaid) => void }
let seen: { ask: StashAsk; read: StashReading } | null = null
scope.onmessage = ({ data }) => {
  if ('gear' in data) { if (seen) scope.postMessage({ read: withUniques(seen.read, seen.ask.picture, seen.ask.bag, data.gear, seen.ask.mid), has: 'all' }); return }
  const read = readStash(data.picture, data.icons, data.bag, (tab) => scope.postMessage({ read: tab, has: 'tab' }), data.mid)
  seen = { ask: data, read }
  scope.postMessage({ read, has: 'stacks' })
}
