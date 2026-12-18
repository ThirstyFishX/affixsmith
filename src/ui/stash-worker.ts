import type { Picture } from '../core/plates.ts'
import type { IconGroup } from '../core/stash/icons.ts'
import { readStash, type StashReading } from '../core/stash/scan.ts'

/** Reads one picture of the stash and closes. It runs in its own thread, so nothing freezes, and its memory is free again afterwards. */
export interface StashAsk { picture: Picture; icons: IconGroup[] }
const scope = self as unknown as { onmessage: (e: { data: StashAsk }) => void; postMessage: (m: StashReading) => void }
scope.onmessage = ({ data }) => scope.postMessage(readStash(data.picture, data.icons))
