import fs from 'node:fs'
import path from 'node:path'
import { addEvent, readLine, type Event } from '../core/guide.ts'

/**
 * Follows the game's own log for the campaign guide, and only while the player has turned that on. The file is read, never written, and not a key is
 * ever sent because of it. It also holds chat: every line that isn't one of the two in core/guide.ts is dropped here, and nothing that was read is
 * written to the disk or to the app's log.
 */
/** Read in small pieces into one piece of memory, so a log of any size costs next to nothing. No line of the game is nearly this long. */
const CHUNK = 1 << 16
/** Enough for months of play. Going further back only matters for a character that old. */
const BACK = 1 << 25
/** A copy of its own. A piece cut out of a longer text keeps all of that text in memory, chat included. */
const own = (s: string): string => Buffer.from(s).toString()
const NAMES = ['Client.txt', 'KakaoClient.txt']
export const isGameLog = (f: string): boolean => NAMES.includes(path.basename(f)) && path.isAbsolute(f)

/** Where the game usually is: Steam and its extra library folders, the standalone client, Epic Games. */
export async function findGameLog(drives: string[] = [...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map((d) => `${d}:\\`)): Promise<string | null> {
  const steam = ['Program Files (x86)\\Steam', 'Program Files\\Steam', 'Steam', 'SteamLibrary', 'Games\\Steam', 'Games\\SteamLibrary'].map((d) => `${d}\\steamapps\\common\\Path of Exile 2`)
  const others = ['Program Files (x86)\\Grinding Gear Games\\Path of Exile 2', 'Program Files\\Grinding Gear Games\\Path of Exile 2', 'Grinding Gear Games\\Path of Exile 2', 'Program Files\\Epic Games\\PathOfExile2', 'Epic Games\\PathOfExile2', 'Games\\Path of Exile 2', 'Path of Exile 2']
  for (const d of drives) {
    try { await fs.promises.access(d) } catch { continue }
    const libraries: string[] = []
    for (const s of ['Program Files (x86)\\Steam', 'Program Files\\Steam', 'Steam']) try {
      const list = await fs.promises.readFile(path.join(d, s, 'steamapps', 'libraryfolders.vdf'), 'utf8')
      libraries.push(...[...list.matchAll(/"path"\s+"([^"]+)"/g)].map((m) => path.join(m[1]!.replace(/\\\\/g, '\\'), 'steamapps\\common\\Path of Exile 2')))
    } catch { /* no Steam here */ }
    const found: { f: string; t: number }[] = []
    for (const dir of new Set([...[...steam, ...others].map((x) => path.join(d, x)), ...libraries])) for (const n of NAMES) {
      const f = path.join(dir, 'logs', n)
      try { found.push({ f, t: (await fs.promises.stat(f)).mtimeMs }) } catch { /* not here */ }
    }
    if (found.length) return found.sort((a, b) => b.t - a.t)[0]!.f
  }
  return null
}

export function createGameLog(d: { onEvents: (events: Event[]) => void; log: (s: string) => void }) {
  let file: string | null = null, pos = 0, rest = Buffer.alloc(0), events: Event[] = [], busy = false, broken = false
  /** Goes through the whole lines and says where the last, unfinished one starts. */
  function take(bytes: Buffer): number {
    const end = bytes.lastIndexOf(10) + 1
    for (const line of bytes.toString('utf8', 0, end).split('\n')) { const e = readLine(line); if (e) events = addEvent(events, [own(e[0]), own(e[1])]) }
    return end
  }
  /** Reads what was added since the last time. The file is opened for a moment and closed again, so the game can do with it what it wants. */
  async function read(): Promise<void> {
    const name = file
    if (busy || !name) return
    busy = true
    let h: fs.promises.FileHandle | null = null
    try {
      h = await fs.promises.open(name, 'r')
      const { size } = await h.stat(), before = events
      if (size < pos) { pos = 0; rest = Buffer.alloc(0) } // the file was emptied
      if (!pos && size > BACK) pos = size - BACK
      broken = false
      if (pos >= size) return
      const buffer = Buffer.allocUnsafeSlow(Math.min(CHUNK, rest.length + size - pos))
      let held = rest.copy(buffer)
      while (pos < size && file === name) {
        const { bytesRead } = await h.read(buffer, held, Math.min(buffer.length - held, size - pos), pos)
        if (!bytesRead || file !== name) break
        pos += bytesRead
        const full = held + bytesRead, end = take(buffer.subarray(0, full))
        buffer.copyWithin(0, end, full)
        held = full - end
        if (held === CHUNK) held = 0 // not a log
      }
      if (file === name) rest = Buffer.from(buffer.subarray(0, held))
      if (events !== before && file === name) d.onEvents(events)
    } catch (e) {
      if (!broken) d.log(`guide: the game's log can't be read (${(e as NodeJS.ErrnoException).code ?? 'error'})`)
      broken = true
    } finally { await h?.close().catch(() => {}); busy = false }
  }
  return {
    /** null: stop, and forget everything that was read. */
    follow(f: string | null): void {
      if (f === file) return
      file = f; pos = 0; rest = Buffer.alloc(0); events = []; broken = false
      if (f) void read()
    },
    read,
    events: (): Event[] => events,
  }
}
