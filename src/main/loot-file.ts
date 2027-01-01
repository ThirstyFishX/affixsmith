import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { FILE, MARK, blocksOf, edited, isOrder, opsOf, safeSound, soundsOf, topOf } from '../core/loot-filter.ts'
import { T } from '../core/lang.ts'

/**
 * The only file the app ever writes outside its own folder: Affixsmith.filter, next to the player's own filters, and only when the player
 * presses the button for it. Their filter is read and never written. A file of that name that the app didn't make stays as it is.
 */
export interface FilterState { /** The game has a folder for filters. */ folder: boolean; /** The player's filter, which goes below the app's part. */ base: { name: string; text: string } | null; /** The one that was picked is gone or can't be read. */ lost: boolean; /** When the app's filter was written (ms). */ saved: number | null; /** Sound files next to the filters, and the ones picked from somewhere else with their whole path. */ sounds: string[]; /** Filters the player follows on the site of the game, FilterBlade's included. The game keeps them on disk and up to date. */ online: Online[]; /** The player's filter isn't the one anymore that went into ours. */ changed: boolean }
export interface Online { /** Its file in the game's folder. */ id: string; name: string; /** The one that is picked. */ on: boolean }
const ONLINE = 'OnlineFilters', LIMIT = 8 * 1024 * 1024, SOUND_LIMIT = 10 * 1024 * 1024
/** Synced filters are named by a number. Their name stands in the first lines. */
const nameOf = (file: string, text: string): string => (/\.filter$/i.test(file) ? path.basename(file).replace(/\.filter$/i, '') : /^#\s*name:\s*(\S.*?)\s*$/im.exec(text.slice(0, 2000))?.[1] ?? path.basename(file))

export function createLootFile(d: { /** Windows' own Documents folder. */ documents: () => string; /** Moves a file to the Recycle Bin. */ trash: (file: string) => Promise<void>; now: () => Date }) {
  const folder = (): string => path.join(d.documents(), 'My Games', 'Path of Exile 2'), ours = (): string => path.join(folder(), FILE)
  const isOurs = (file: string): boolean => { let h: number | undefined; try { h = fs.openSync(file, 'r'); const b = Buffer.alloc(MARK.length); fs.readSync(h, b, 0, b.length, 0); return b.toString('latin1') === MARK } catch { return false } finally { if (h !== undefined) fs.closeSync(h) } }
  /** The bytes of a filter, without the mark some editors put in front. */
  const bytes = (file: string): Buffer | null => { try { if (fs.statSync(file).size > LIMIT) return null; const b = fs.readFileSync(file); return b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? b.subarray(3) : b } catch { return null } }
  const filterIn = (b: Buffer | null): string | null => { if (!b || b.includes(0)) return null; const t = b.toString('utf8'); return blocksOf(t).length ? t : null }
  const soundsIn = (): string[] => { try { return fs.readdirSync(folder(), { withFileTypes: true }).filter((e) => e.isFile() && safeSound(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b, 'tr')).slice(0, 300) } catch { return [] } }
  const onlineIn = (base: string | null): Online[] => {
    try {
      return fs.readdirSync(path.join(folder(), ONLINE), { withFileTypes: true }).filter((e) => e.isFile()).slice(0, 50).flatMap((e): Online[] => {
        const file = path.join(folder(), ONLINE, e.name), text = filterIn(bytes(file)); return text === null ? [] : [{ id: e.name, name: nameOf(file, text), on: !!base && path.resolve(base).toLowerCase() === file.toLowerCase() }]
      }).sort((a, b) => a.name.localeCompare(b.name, 'tr'))
    } catch { return [] }
  }
  /** What is in a filter, as a short mark. Read again only when the file was written since. */
  let last = { file: '', at: 0, size: 0, mark: '' }
  const markOf = (file: string): string | null => {
    try {
      const s = fs.statSync(file); if (last.file === file && last.at === s.mtimeMs && last.size === s.size) return last.mark
      const b = bytes(file); if (!b || filterIn(b) === null) return null // being written right now, or gone
      last = { file, at: s.mtimeMs, size: s.size, mark: createHash('sha256').update(b).digest('hex').slice(0, 32) }; return last.mark
    } catch { return null }
  }
  /** mark: what the filter was when ours was written. Ours from before 0.37.5 has none, there the times have to do. */
  const changed = (base: string | null, mark: string | undefined): boolean => {
    if (!base || !isOurs(ours())) return false
    const now = markOf(base); if (now === null) return false
    try { return mark ? now !== mark : fs.statSync(base).mtimeMs > fs.statSync(ours()).mtimeMs } catch { return false }
  }
  return {
    folder, changed, markOf,
    /** The file of a followed filter, only if it is one from the list. */
    followed: (id: unknown): string | null => { const o = onlineIn(null).find((x) => x.id === id); return o ? path.join(folder(), ONLINE, o.id) : null },
    /** The bytes of a sound, to listen to it. Only one from the list: a name from the game's folder, or a file the player picked. */
    sound(name: unknown, picked: string[]): Uint8Array | null {
      if (!safeSound(name)) return null
      const file = soundsIn().includes(name) ? path.join(folder(), name) : picked.includes(name) ? name : null
      try { return file && fs.statSync(file).size <= SOUND_LIMIT ? new Uint8Array(fs.readFileSync(file)) : null } catch { return null }
    },
    /** A sound in the game's folder goes by its name, any other one by its path. Null if the game couldn't read it. */
    soundName: (file: string): string | null => { const n = path.dirname(file).toLowerCase() === folder().toLowerCase() ? path.basename(file) : file; return safeSound(n) ? n : null },
    state(base: string | null, picked: string[] = [], mark?: string): FilterState {
      const text = base ? filterIn(bytes(base)) : null
      let saved: number | null = null; try { if (isOurs(ours())) saved = fs.statSync(ours()).mtimeMs } catch { /* not there */ }
      return { folder: fs.existsSync(folder()), base: base && text !== null ? { name: nameOf(base, text), text } : null, lost: !!base && text === null, saved, sounds: [...soundsIn(), ...picked.filter((f) => fs.existsSync(f))], online: onlineIn(base), changed: changed(base, mark) }
    },
    /** Why this file can't be the player's filter, or null if it can. */
    refuse(file: string): string | null {
      if (isOurs(file)) return T('That is the filter this app made. Pick your own one, the app adds its part again by itself.', 'Bu, uygulamanın yaptığı filtre. Kendi filtreni seç, uygulama kendi bölümünü yeniden ekler.')
      return filterIn(bytes(file)) === null ? T("That isn't a loot filter. Their names end in “.filter”.", 'Bu dosya bir loot filter değil. Adları “.filter” ile biter.') : null
    },
    /** Null when it's written, otherwise what went wrong. */
    save(base: string | null, order: unknown): string | null {
      if (!isOrder(order)) return T('Something in the list is wrong, so nothing was written.', 'Listede bir yanlışlık var, hiçbir şey yazılmadı.')
      if (!fs.existsSync(folder())) return T("The game's folder for filters wasn't found. Start the game once, then try again.", 'Oyunun filtre klasörü bulunamadı. Oyunu bir kere aç, sonra yeniden dene.')
      const gone = soundsOf(order).find((x) => !fs.existsSync(path.isAbsolute(x) ? x : path.join(folder(), x)))
      if (gone) return T(`The sound “${path.basename(gone)}” isn't there anymore, and the game wouldn't load the filter without it. Pick another one.`, `“${path.basename(gone)}” sesi artık yerinde yok, oyun da filtreyi onsuz açmaz. Başka bir ses seç.`)
      const file = ours(), own = base ? bytes(base) : null, text = filterIn(own), part = `${file}.tmp`
      if (base && text === null) return T("Your filter can't be read anymore. Pick it again.", 'Filtren artık okunamıyor. Yeniden seç.')
      if (fs.existsSync(file) && !isOurs(file)) return T(`There is already a filter called ${FILE} that this app didn't make. Rename it first.`, `Bu uygulamanın yapmadığı ${FILE} adında bir filtre zaten var. Önce onun adını değiştir.`)
      try {
        const day = d.now(), top = topOf(order, `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`, base && text !== null ? nameOf(base, text) : null)
        // Edited byte by byte, so that the rest of the copy stays exactly what the player has
        const copy = own && text !== null ? Buffer.from(edited(own.toString('latin1'), opsOf(blocksOf(text), order.groups), (l) => Buffer.from(l, 'utf8').toString('latin1')), 'latin1') : Buffer.alloc(0)
        fs.writeFileSync(part, Buffer.concat([Buffer.from(top, 'utf8'), copy])); fs.renameSync(part, file); return null
      } catch { try { fs.rmSync(part, { force: true }) } catch { /* stays behind */ } return T("The filter couldn't be written. Windows didn't allow it.", 'Filtre yazılamadı. Windows izin vermedi.') }
    },
    /** To the Recycle Bin, and only the app's own one. */
    async remove(): Promise<string | null> {
      if (!isOurs(ours())) return null
      try { await d.trash(ours()); return null } catch { return T("The filter couldn't be removed.", 'Filtre kaldırılamadı.') }
    },
  }
}
export type LootFile = ReturnType<typeof createLootFile>
