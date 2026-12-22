import type { Picture } from '../core/plates.ts'
import type { IconGroup } from '../core/stash/icons.ts'
import { readStash, type Bag, type StashReading } from '../core/stash/scan.ts'

/** Reads one picture of the stash and the inventory and closes. It runs in its own thread, so nothing freezes, and its memory is free again afterwards. */
export interface StashAsk { picture: Picture; bag: Bag; icons: IconGroup[] }
/** It answers twice if a tab is open: first with the tab, then with the inventory too. */
export interface StashSaid { read: StashReading; done: boolean }
const scope = self as unknown as { onmessage: (e: { data: StashAsk }) => void; postMessage: (m: StashSaid) => void }
scope.onmessage = ({ data }) => scope.postMessage({ read: readStash(data.picture, data.icons, data.bag, (read) => scope.postMessage({ read, done: false })), done: true })
