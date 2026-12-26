import { useMemo } from 'preact/hooks'
import type { PriceBook } from '../core/price.ts'
import { T } from '../core/lang.ts'
import type { ScoutBook } from '../core/scout.ts'
import { byPicture, CELLS, cellsBy, gearOf, LOOKALIKES, type GearIcon } from '../core/stash/gear.ts'
import type { IconGroup } from '../core/stash/icons.ts'
import { ITEM_BG } from '../core/stash/image.ts'
import { offersOf } from '../core/stash/offers.ts'
import { GRID, iconOf, mergeSame, type StashReading } from '../core/stash/scan.ts'
import { BAG } from '../core/stash/taken.ts'
import type { Dataset } from '../core/types.ts'
import type { Picture } from '../core/plates.ts'
import { Labels, notice, type Tag } from './labels.tsx'
import { Art, Money, artUrl, iconByName, shown } from './parts.tsx'
import { artOf, usePriceList } from './prices.tsx'
import { noPicture, shoot } from './shoot.ts'
import type { GearAsk, StashAsk, StashSaid } from './stash-worker.ts'

/** The stash tab and the inventory that were read, or what to tell the player instead. */
export type StashScan = { busy: string } | { error: string } | (StashReading & { /** The uniques are still being looked for: what to tell the player. */ more?: string })

/** What the pictures of the items look like when they are small, by picture. Kept while the app runs (about 3 MB); the pictures themselves are on disk (main/art.ts). */
const seen = new Map<string, IconGroup>()
/** The same for the uniques and the bases that look like one (about 4 MB). */
const gear = new Map<string, GearIcon>()
/** How many are loaded at the same time, how long the first loading may take before the picture of the stash is too old, and the longest a reading may take. */
const AT_ONCE = 8, STALE_MS = 6000, WAIT_MS = 15_000

/** Everything with a price that isn't a unique, by its picture. Runes without a price are in it too, or they would be taken for the one that looks most like them. */
function pictures(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null): Map<string, string[]> {
  const unique = new Set((scout?.quotes ?? []).filter((q) => q.k === 'Unique').map((q) => q.n)), out = new Map<string, string[]>()
  const names = new Set([...Object.keys(scout?.refs ?? {}), ...(scout?.quotes ?? []).map((q) => q.n), ...Object.keys(book?.items ?? {}).map((id) => ds.priceIds[id] ?? ''), ...ds.augments.map((a) => a.n)])
  for (const n of names) { const a = n && !unique.has(n) && iconByName(ds, n); if (a) out.set(a, [...out.get(a) ?? [], n]) }
  return out
}
/** The uniques by their picture, also those without a price, and without a name the bases that look like one. With them everything else that takes several cells, like Origin Core: next to each other their backgrounds are one large box, and only a look at every cell finds them. */
function gearPictures(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null): Map<string, { names: string[]; size?: readonly [number, number] | undefined; thing?: true }> {
  const all = [...Object.entries(ds.uniqueArt), ...(scout?.quotes ?? []).filter((q) => q.k === 'Unique' && !ds.uniqueArt[q.n]).map((q): [string, string | undefined, string?] => (q.b ? [q.n, q.a, q.b] : [q.n, q.a]))], out = byPicture(all, ds.bases), sizes = cellsBy(all, ds.uniques ?? {}, ds.bases)
  for (const n of LOOKALIKES) { const a = ds.bases[n]?.a ?? iconByName(ds, n); if (a && !out.has(a)) out.set(a, []) }
  const large = [...pictures(ds, scout, book)].filter(([a]) => { const s = seen.get(a); return !out.has(a) && !!s && s.w * s.h > 1 })
  return new Map([...[...out].map(([a, names]) => [a, { names, size: sizes.get(a) }] as const), ...large.map(([a, names]) => [a, { names, size: CELLS[names[0]!], thing: true as const }] as const)])
}
/** The pixels of a picture, on this color or see-through. */
async function pixels(path: string, behind?: readonly number[]): Promise<Picture> {
  const img = new Image()
  img.crossOrigin = 'anonymous'; img.src = artUrl(path)
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no })
  const ctx = new OffscreenCanvas(img.naturalWidth, img.naturalHeight).getContext('2d', { willReadFrequently: true })!
  if (behind) { ctx.fillStyle = `rgb(${behind.join()})`; ctx.fillRect(0, 0, img.naturalWidth, img.naturalHeight) }
  ctx.drawImage(img, 0, 0)
  return { width: img.naturalWidth, height: img.naturalHeight, data: ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight).data }
}
/** Loads what isn't in the list yet, a few at a time. One that can't be loaded is left out. */
async function loadAll(paths: Iterable<string>, have: ReadonlyMap<string, unknown>, one: (path: string) => Promise<void>, tell: (done: number, of: number) => void): Promise<void> {
  const todo = [...paths].filter((p) => !have.has(p)), of = todo.length
  let done = 0
  const next = async () => { for (let p; (p = todo.pop()) !== undefined;) { if (!have.has(p)) await one(p).catch(() => {}); tell(++done, of) } }
  await Promise.all(Array.from({ length: AT_ONCE }, next))
}
/** Gets the pictures of the items ready. Each one is downloaded once; after that they come from the disk. null: too many are missing. */
export async function readyIcons(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null, tell: (done: number, of: number) => void = () => {}): Promise<IconGroup[] | null> {
  const all = pictures(ds, scout, book)
  await loadAll(all.keys(), seen, async (p) => { seen.set(p, iconOf(await pixels(p, ITEM_BG), [])) }, tell)
  const have = [...all].flatMap(([p, names]) => { const s = seen.get(p); return s ? [{ ...s, names }] : [] })
  return have.length && have.length >= all.size * 0.9 ? mergeSame(have) : null
}
/** The same for the uniques. Without some of them the others are still found; without most of them it isn't worth it. */
export async function readyGear(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null, tell: (done: number, of: number) => void = () => {}): Promise<GearIcon[]> {
  const all = gearPictures(ds, scout, book)
  await loadAll(all.keys(), gear, async (p) => { gear.set(p, gearOf(await pixels(p), [], all.get(p)!.size)) }, tell)
  const have = [...all].flatMap(([p, { names, thing }]) => { const g = gear.get(p); return g ? [{ ...g, names, ...(thing ? { thing } : {}) }] : [] })
  return have.length >= all.size * 0.8 ? have : []
}
/** show: gets what is known so far. The stacks come first; if the uniques can't be looked for, they stay as they are. */
const read = (ask: StashAsk, uniques: (tell: (text: string) => void) => Promise<GearIcon[]>, show: (s: StashScan) => void): Promise<StashReading> => new Promise((done, no) => {
  const w = new Worker('stash-worker.js')
  let timer: ReturnType<typeof setTimeout>, stacks: StashReading | null = null
  const end = (why?: string) => { clearTimeout(timer); w.terminate(); if (stacks) done(stacks); else no(new Error(why)) }, wait = () => { timer = setTimeout(() => end(T('it took too long', 'okuma uzun sürdü')), WAIT_MS) }
  const follow = async (read: StashReading) => {
    const tell = (more: string) => show({ ...read, more })
    tell(T('Looking for uniques…', 'Unique aranıyor…'))
    const pictures = await uniques(tell).catch(() => [])
    if (!pictures.length) { end(); return }
    wait(); w.postMessage({ gear: pictures } satisfies GearAsk)
  }
  w.onmessage = ({ data }: MessageEvent<StashSaid>) => {
    if (data.has === 'tab') { show(data.read); return }
    clearTimeout(timer); stacks = data.read
    if (data.has === 'all') end(); else void follow(data.read)
  }
  w.onerror = () => end(T('it stopped halfway', 'okuma yarıda kaldı'))
  wait(); w.postMessage(ask, [ask.picture, ask.bag.picture, ...(ask.mid ? [ask.mid.picture] : [])].map((p) => p.data.buffer as ArrayBuffer))
})

/** What the middle leaves out on both sides, in game heights. */
const MID = { left: 0.2, right: 0.15 }
/** The stash on the left, without reaching into the inventory, the inventory at the right edge, and the middle, where War Spoils stands. */
const halves = (width: number, height: number) => { const x = Math.max(0, 2 * Math.ceil((width - BAG.wide * height) / 2)); return [{ x: 0, w: Math.min(height, x || width) }, { x, w: width - x }, { x: MID.left * height, w: width - (MID.left + MID.right) * height }] }

/** The key was pressed: one picture of the game is taken and read on this computer, then it is dropped. */
export async function scanStash(ds: Dataset, scout: ScoutBook | null, book: PriceBook | null, source: string, show: (s: StashScan) => void): Promise<StashScan> {
  const at = performance.now()
  let wide = 0
  const pictures = await shoot(source, 1600, (w, h) => { wide = w / h; return halves(w, h) }).catch(() => []), [picture, right, mid] = pictures
  if (!picture || !right) return { error: noPicture() }
  if (!scout && !book) return { error: T('the prices have not arrived yet', 'fiyatlar henüz gelmedi') }
  const icons = await readyIcons(ds, scout, book, (n, of) => {
    if (performance.now() - at < 1500 || n % 10) return
    show({ busy: T(`Getting the item pictures, only needed the first time: ${n} of ${of}`, `Item resimleri alınıyor, yalnızca ilk seferde gerekir: ${n} / ${of}`) })
  })
  if (!icons) return { error: T("the item pictures couldn't be downloaded", 'item resimleri indirilemedi') }
  if (performance.now() - at > STALE_MS) return { busy: T('Ready. Press the key again.', 'Hazır. Tuşa yeniden bas.') } // the stash may show something else by now
  return read({ picture, bag: { picture: right, x: wide - right.width / right.height }, ...(mid ? { mid: { picture: mid, x: MID.left } } : {}), icons }, (tell) => readyGear(ds, scout, book, (n, of) => { if (of > 50 && n % 10 === 0) tell(T(`Getting the pictures of the uniques, only needed the first time: ${n} of ${of}`, `Unique resimleri alınıyor, yalnızca ilk seferde gerekir: ${n} / ${of}`)) }), show).catch((e: Error) => ({ error: e.message }))
}

/** The Favours window and War Spoils close when the character walks away; a click next to it takes the prices of any tab. */
const FAVOURS = { at: [], within: null, walks: true }
/** Where the note at the top left starts, and how wide it is with the list of the Favours, so that it ends before their window. All in game heights. */
const NOTE = 0.03, GAP = 0.015, LIST = { least: 0.2, most: 0.34 }

/** The price of every item in the tab and the inventory, on top of the game. taken: the items the player has clicked since then, by their place in the list. */
export function StashLabels({ ds, scout, scan, taken, priceKey, h }: { ds: Dataset; scout: ScoutBook | null; scan: StashScan; taken: ReadonlySet<number>; /** What prices the item under the mouse, "Ctrl+G". */ priceKey: string | null; h: number }) {
  const rows = usePriceList(ds, scout), spots = useMemo(() => ('items' in scan ? [...scan.items, ...scan.other].map(({ x, y, w, h }) => ({ x, y, w, h })) : undefined), [scan])
  const tags = useMemo((): Tag[] => {
    if ('busy' in scan) return notice(scan.busy, 'busy')
    if ('error' in scan) return notice(T(`Couldn't read it: ${scan.error}. Press the key again.`, `Okunamadı: ${scan.error}. Tuşa yeniden bas.`), 'bad')
    const more = taken.size ? undefined : scan.more // after a click the rest isn't added anymore: the picture is old
    const by = new Map(rows.filter((r) => r.k !== 'Unique').map((r) => [r.n, r.p])), uniques = new Map(rows.filter((r) => r.k === 'Unique').map((r) => [r.n, r.p]))
    const all = scan.items.map((i, at) => {
      const each = i.names.map((n) => (i.unique ? uniques : by).get(n)).filter((p) => p !== undefined), low = Math.min(...each)
      return { ...i, name: i.names.find((n) => (i.unique ? uniques : by).get(n) === low) ?? i.names[0]!, taken: taken.has(at), total: each.length ? low * i.count : null, /** Several items with the same picture: the cheapest one counts. */ more: each.some((p) => p > low) }
    })
    const priced = all.filter((i) => i.total !== null), left = priced.filter((i) => !i.taken), /** The tab, then the inventory: a total and a best one each. What a unique goes for depends on its rolls, so they have a total of their own. */ sides = [left.filter((i) => !i.bag), left.filter((i) => i.bag)].map((of) => ({ n: of.length, stacks: of.some((i) => !i.unique), sum: of.reduce((a, i) => a + (i.unique ? 0 : i.total!), 0), top: Math.max(0, ...of.map((i) => i.total!)), unsure: of.some((i) => !i.sure) })), unique = left.filter((i) => i.unique), without = all.filter((i) => i.total === null && !i.taken).length, /** Not counted: the lines of the grid can cut a sword into pieces, and it would say 8. */ rest = scan.other.some((_, k) => !taken.has(all.length + k))
    /** What lies in the inventory but has no list price: a tablet, a waystone, a rare ring. A mark says that it was seen, and what to do for its price. A sliver of a box isn't an item. */
    const cell = 0.8 * GRID.step, marks = scan.other.flatMap((o, k): Tag[] => (o.bag && o.w > cell && o.h > cell ? [{ x: o.x + o.w / 2, y: o.y + o.h, under: true, cls: 'ask', taken: taken.has(all.length + k), body: '?' }] : [])), asked = marks.some((m) => !m.taken)
    if (more && !priced.length) return notice(more, 'busy')
    if (!all.length && !scan.other.length && !scan.favours && !scan.window) return notice(T("There's no open stash tab on the screen, and nothing with a list price in an open inventory. Open one, then press the key again.", 'Ekranda açık bir stash sekmesi ya da envanterde liste fiyatı olan bir şey görünmüyor. Birini aç, sonra tuşa yeniden bas.'), 'bad')
    if (!priced.length) return notice(priceKey ? T(`Nothing here has a list price. For rare and magic gear, hover one and press ${priceKey}.`, `Burada liste fiyatı olan bir şey yok. Rare ve Magic ekipman için birinin üstüne gelip ${priceKey} tuşuna bas.`) : T('Nothing here has a list price. Rare and magic gear is priced one by one, with the price check key.', 'Burada liste fiyatı olan bir şey yok. Rare ve Magic ekipmanın fiyatına tek tek, fiyat tuşuyla bakılır.'), 'bad')
    if (!left.length) return [] // all of them were taken
    const unsure = left.some((i) => !i.sure), names = [scan.favours ? 'Favours' : scan.window ? T('This window', 'Bu pencere') : T('This tab', 'Bu sekme'), T('Inventory', 'Envanter')]
    // In the Favours window the player compares what to spend the Tribute on, so what has a price is also listed, the best first
    const { list, rest: others } = offersOf(scan.favours ? left.filter((i) => !i.bag).map((i) => ({ ...i, total: i.total! })) : []), from = scan.start?.x ?? Math.min(...[...scan.items, ...scan.other.filter((o) => o.w > cell && o.h > cell)].filter((i) => !i.bag).map((i) => i.x))
    return [
      { x: NOTE, y: NOTE, cls: `note lines ${list.length ? 'offers' : ''}`, wide: list.length ? Math.min(LIST.most, Math.max(LIST.least, from - NOTE - GAP)) : 0.5, body: <><div>{sides.map((s, k) => s.stacks && <span class="sum">{names[k]} <Money ex={s.sum} approx={s.unsure} /></span>)}{unique.length > 0 && <span class="sum">{T('Uniques', 'Unique')} <Money ex={unique.reduce((a, i) => a + i.total!, 0)} approx /></span>}{more && <small>{more}</small>}{without > 0 && <small>{T(`${without} without a price`, `${without} item fiyatsız`)}</small>}{unsure && <small>{T('~ amount not certain', '~ adedi kesin değil')}</small>}</div>{list.length > 0 && <ol>{list.map((o) => <li><Art class="ico" a={artOf(ds, rows.find((r) => r.n === o.name && (r.k === 'Unique') === o.unique) ?? { n: o.name, k: 'Other' })} /><span lang="en">{o.count > 1 ? `${o.count}x ` : ''}{shown(o.name)}</span><b>{o.least ? '≥' : ''}<Money ex={o.total} approx={o.rough} /></b></li>)}{others && <li class="rest"><span>{T(`${others.n} more`, `${others.n} item daha`)}</span><b>{others.least ? '≥' : ''}<Money ex={others.total} approx={others.rough} /></b></li>}</ol>}{!more && <small>{T("Prices are read from the picture and don't count the mods.", "Fiyatlar resimden okunur, item'ın özellikleri hesaba katılmaz.")}{(rest || unique.length > 0) && <> {((what: string, ne: string) => (priceKey ? T(`For ${what}, hover it and press ${priceKey}.`, `${ne} için üstüne gel, ${priceKey} tuşuna bas.`) : T(`Price ${what} one by one, with the price check key.`, `${ne} için fiyat tuşuyla tek tek bak.`)))(...(asked && unique.length ? ['a ? or a unique', '? ve Unique'] : asked ? ['a ?', '? olanlar'] : unique.length ? ['a unique', 'Unique'] : ['the rest', 'Kalanı']) as [string, string])}</>}</small>}</> },
      ...priced.map((i): Tag => ({ x: i.x + i.w / 2, y: i.y + i.h, under: true, cls: !i.sure ? 'unsure' : i.total === sides[i.bag ? 1 : 0]!.top && sides[i.bag ? 1 : 0]!.n > 1 ? 'best' : '', taken: i.taken, body: <>{i.more ? '≥' : ''}<Money ex={i.total!} approx={!i.sure || !!i.unique} /></> })),
      ...(more ? [] : marks),
    ]
  }, [scan, rows, taken, priceKey])
  return <Labels h={h} tags={tags} spots={spots} ends={'items' in scan && (scan.favours || scan.window) ? FAVOURS : undefined} />
}
/** A line for the log: what was read, without saying what the player owns. */
export const stashLog = (s: StashScan): string => ('error' in s ? s.error : 'busy' in s ? 'item pictures downloaded, not read' : `${s.items.length} items read (${s.items.filter((i) => i.bag).length} in the inventory, ${s.items.filter((i) => i.unique).length} uniques), ${s.items.filter((i) => !i.sure).length} amounts not certain, ${s.other.length} unknown${s.note ? ` (${s.note})` : ''}`)
