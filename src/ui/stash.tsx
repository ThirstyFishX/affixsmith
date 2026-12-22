import { useMemo } from 'preact/hooks'
import type { PriceBook } from '../core/price.ts'
import { T } from '../core/lang.ts'
import type { ScoutBook } from '../core/scout.ts'
import type { IconGroup } from '../core/stash/icons.ts'
import { ITEM_BG } from '../core/stash/image.ts'
import { iconOf, mergeSame, type StashReading } from '../core/stash/scan.ts'
import { BAG } from '../core/stash/taken.ts'
import type { Dataset } from '../core/types.ts'
import { Labels, notice, type Tag } from './labels.tsx'
import { Money, artUrl, iconByName } from './parts.tsx'
import { usePriceList } from './prices.tsx'
import { shoot } from './shoot.ts'
import type { StashAsk, StashSaid } from './stash-worker.ts'

/** The stash tab and the inventory that were read, or what to tell the player instead. */
export type StashScan = { busy: string } | { error: string } | StashReading

/** What the pictures of the items look like when they are small, by picture. Kept while the app runs (about 3 MB); the pictures themselves are on disk (main/art.ts). */
const seen = new Map<string, IconGroup>()
/** How many are loaded at the same time, how long the first loading may take before the picture of the stash is too old, and the longest a reading may take. */
const AT_ONCE = 8, STALE_MS = 6000, WAIT_MS = 15_000

/** Everything with a price that isn't a unique, by its picture. Runes without a price are in it too, or they would be taken for the one that looks most like them. */
function pictures(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null): Map<string, string[]> {
  const unique = new Set((scout?.quotes ?? []).filter((q) => q.k === 'Unique').map((q) => q.n)), out = new Map<string, string[]>()
  const names = new Set([...Object.keys(scout?.refs ?? {}), ...(scout?.quotes ?? []).map((q) => q.n), ...Object.keys(book?.items ?? {}).map((id) => ds.priceIds[id] ?? ''), ...ds.augments.map((a) => a.n)])
  for (const n of names) { const a = n && !unique.has(n) && iconByName(ds, n); if (a) out.set(a, [...out.get(a) ?? [], n]) }
  return out
}
async function load(path: string): Promise<void> {
  const img = new Image()
  img.crossOrigin = 'anonymous'; img.src = artUrl(path)
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no })
  const ctx = new OffscreenCanvas(img.naturalWidth, img.naturalHeight).getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = `rgb(${ITEM_BG.join()})`; ctx.fillRect(0, 0, img.naturalWidth, img.naturalHeight); ctx.drawImage(img, 0, 0)
  seen.set(path, iconOf({ width: img.naturalWidth, height: img.naturalHeight, data: ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight).data }, []))
}
/** Gets the pictures of the items ready. Each one is downloaded once; after that they come from the disk. null: too many are missing. */
export async function readyIcons(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null, tell: (done: number, of: number) => void = () => {}): Promise<IconGroup[] | null> {
  const all = pictures(ds, scout, book), todo = [...all.keys()].filter((p) => !seen.has(p)), of = todo.length
  let done = 0
  const one = async () => { for (let p; (p = todo.pop()) !== undefined;) { if (!seen.has(p)) await load(p).catch(() => {}); tell(++done, of) } }
  await Promise.all(Array.from({ length: AT_ONCE }, one))
  const have = [...all].flatMap(([p, names]) => { const s = seen.get(p); return s ? [{ ...s, names }] : [] })
  return have.length && have.length >= all.size * 0.9 ? mergeSame(have) : null
}
const read = (ask: StashAsk, early: (s: StashReading) => void): Promise<StashReading> => new Promise((done, no) => {
  const w = new Worker('stash-worker.js'), end = () => { clearTimeout(timer); w.terminate() }
  const timer = setTimeout(() => { end(); no(new Error(T('it took too long', 'okuma uzun sürdü'))) }, WAIT_MS)
  w.onmessage = ({ data }: MessageEvent<StashSaid>) => { if (!data.done) { early(data.read); return } end(); done(data.read) }
  w.onerror = () => { end(); no(new Error(T('it stopped halfway', 'okuma yarıda kaldı'))) }
  w.postMessage(ask, [ask.picture.data.buffer as ArrayBuffer, ask.bag.picture.data.buffer as ArrayBuffer])
})

/** The stash on the left, without reaching into the inventory, and the inventory at the right edge. */
const halves = (width: number, height: number) => { const x = Math.max(0, 2 * Math.ceil((width - BAG.wide * height) / 2)); return [{ x: 0, w: Math.min(height, x || width) }, { x, w: width - x }] }
/** The key was pressed: one picture of the game is taken and read on this computer, then it is dropped. */
export async function scanStash(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null, source: string, show: (s: StashScan) => void): Promise<StashScan> {
  const at = performance.now()
  let wide = 0
  const pictures = await shoot(source, 1600, (w, h) => { wide = w / h; return halves(w, h) }).catch(() => []), [picture, right] = pictures
  if (!picture || !right) return { error: T('no picture of the game window', 'resim alınamadı') }
  if (!scout && !book) return { error: T('the prices have not arrived yet', 'fiyatlar henüz gelmedi') }
  const icons = await readyIcons(ds, scout, book, (n, of) => {
    if (performance.now() - at < 1500 || n % 10) return
    show({ busy: T(`Getting the item pictures, only needed the first time: ${n} of ${of}`, `Item resimleri alınıyor, yalnızca ilk seferde gerekir: ${n} / ${of}`) })
  })
  if (!icons) return { error: T("the item pictures couldn't be downloaded", 'item resimleri indirilemedi') }
  if (performance.now() - at > STALE_MS) return { busy: T('Ready. Press the key again.', 'Hazır. Tuşa yeniden bas.') } // the stash may show something else by now
  return read({ picture, bag: { picture: right, x: wide - right.width / right.height }, icons }, show).catch((e: Error) => ({ error: e.message }))
}

/** The price of every item in the tab and the inventory, on top of the game. taken: the items the player has clicked since then, by their place in the list. */
export function StashLabels({ ds, scout, scan, taken, priceKey, h }: { ds: Dataset; scout: ScoutBook | null; scan: StashScan; taken: ReadonlySet<number>; /** What prices the item under the mouse, "Ctrl+G". */ priceKey: string | null; h: number }) {
  const rows = usePriceList(ds, scout), spots = useMemo(() => ('items' in scan ? [...scan.items, ...scan.other].map(({ x, y, w, h }) => ({ x, y, w, h })) : undefined), [scan])
  const tags = useMemo((): Tag[] => {
    if ('busy' in scan) return notice(scan.busy)
    if ('error' in scan) return notice(T(`Couldn't read it: ${scan.error}. Press the key again.`, `Okunamadı: ${scan.error}. Tuşa yeniden bas.`), 'bad')
    const by = new Map(rows.filter((r) => r.k !== 'Unique').map((r) => [r.n, r.p]))
    const all = scan.items.map((i, at) => {
      const each = i.names.map((n) => by.get(n)).filter((p) => p !== undefined), low = Math.min(...each)
      return { ...i, taken: taken.has(at), total: each.length ? low * i.count : null, /** Several items with the same picture: the cheapest one counts. */ more: each.some((p) => p > low) }
    })
    const priced = all.filter((i) => i.total !== null), left = priced.filter((i) => !i.taken), /** The tab, then the inventory: a total and a best one each. */ sides = [left.filter((i) => !i.bag), left.filter((i) => i.bag)].map((of) => ({ n: of.length, sum: of.reduce((a, i) => a + i.total!, 0), top: Math.max(0, ...of.map((i) => i.total!)), unsure: of.some((i) => !i.sure) })), without = all.filter((i) => i.total === null && !i.taken).length, /** Not counted: the lines of the grid cut a sword into pieces, and it would say 8. */ rest = scan.other.some((_, k) => !taken.has(all.length + k))
    if (!all.length && !scan.other.length) return notice(T("There's no open stash tab on the screen, and nothing with a list price in an open inventory. Open one, then press the key again.", 'Ekranda açık bir stash sekmesi ya da envanterde liste fiyatı olan bir şey görünmüyor. Birini aç, sonra tuşa yeniden bas.'), 'bad')
    if (!priced.length) return notice(priceKey ? T(`Nothing here has a list price. For gear and uniques, hover one and press ${priceKey}.`, `Burada liste fiyatı olan bir şey yok. Ekipman ve unique için birinin üstüne gelip ${priceKey} tuşuna bas.`) : T('Nothing here has a list price. Gear and uniques are priced one by one, with the price check key.', 'Burada liste fiyatı olan bir şey yok. Ekipman ve uniquelerin fiyatına tek tek, fiyat tuşuyla bakılır.'), 'bad')
    if (!left.length) return [] // all of them were taken
    const unsure = left.some((i) => !i.sure), names = [T('This tab', 'Bu sekme'), T('Inventory', 'Envanter')]
    return [
      { x: 0.03, y: 0.03, cls: 'note', body: <>{sides.map((s, k) => s.n > 0 && <span class="sum">{names[k]} <Money ex={s.sum} approx={s.unsure} /></span>)}{without > 0 && <small>{T(`${without} without a price`, `${without} item fiyatsız`)}</small>}{unsure && <small>{T('~ amount not certain', '~ adedi kesin değil')}</small>}{rest && <small>{priceKey ? T(`The rest: hover it, press ${priceKey}`, `Kalanı: üstüne gel, ${priceKey} tuşuna bas`) : T('The rest is priced one by one', 'Kalanına tek tek bakılır')}</small>}</> },
      ...priced.map((i): Tag => ({ x: i.x + i.w / 2, y: i.y + i.h, under: true, cls: !i.sure ? 'unsure' : i.total === sides[i.bag ? 1 : 0]!.top && sides[i.bag ? 1 : 0]!.n > 1 ? 'best' : '', taken: i.taken, body: <>{i.more ? '≥' : ''}<Money ex={i.total!} approx={!i.sure} /></> })),
    ]
  }, [scan, rows, taken, priceKey])
  return <Labels h={h} tags={tags} spots={spots} />
}
/** A line for the log: what was read, without saying what the player owns. */
export const stashLog = (s: StashScan): string => ('error' in s ? s.error : 'busy' in s ? 'item pictures downloaded, not read' : `${s.items.length} items read (${s.items.filter((i) => i.bag).length} in the inventory), ${s.items.filter((i) => !i.sure).length} amounts not certain, ${s.other.length} unknown${s.note ? ` (${s.note})` : ''}`)
