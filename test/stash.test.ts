import assert from 'node:assert/strict'
import test from 'node:test'
import { DIGITS } from '../src/core/stash/digit-shapes.ts'
import { ITEM_BG } from '../src/core/stash/image.ts'
import { readAmount, shapesFor } from '../src/core/stash/number.ts'
import { iconOf, mergeSame, readStash } from '../src/core/stash/scan.ts'
import type { Picture } from '../src/core/plates.ts'

const CELL = 69
const random = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647
const blank = (width: number, height: number, [r, g, b]: readonly number[]): Picture => { const data = new Uint8ClampedArray(width * height * 4); for (let i = 0; i < data.length; i += 4) { data[i] = r!; data[i + 1] = g!; data[i + 2] = b!; data[i + 3] = 255 } return { width, height, data } }
const dot = (p: Picture, x: number, y: number, c: readonly number[], a = 1) => { const o = (y * p.width + x) * 4; for (let k = 0; k < 3; k++) p.data[o + k] = Math.round(p.data[o + k]! * (1 - a) + c[k]! * a) }
/** Uydurma bir item resmi: lacivert zeminde renkli lekeler. */
function drawing(seed: number): Picture {
  const p = blank(104, 104, ITEM_BG), r = random(seed * 7919 + 13)
  for (let n = 0; n < 14; n++) { const c = [60 + r() * 195, 60 + r() * 195, 60 + r() * 195], cx = 22 + r() * 60, cy = 22 + r() * 60, s = 6 + r() * 13; for (let y = 0; y < 104; y++) for (let x = 0; x < 104; x++) if (Math.hypot(x - cx, y - cy) < s) dot(p, x, y, c) }
  return p
}
function put(p: Picture, icon: Picture, X: number, Y: number): void {
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const a = [0, 0, 0]; let n = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const o = (Math.min(103, Math.floor((y + (j + .5) / 3) * 104 / CELL)) * 104 + Math.min(103, Math.floor((x + (i + .5) / 3) * 104 / CELL))) * 4; for (let k = 0; k < 3; k++) a[k]! += icon.data[o + k]!; n++ } dot(p, X + x, Y + y, a.map((v) => v / n)) }
}
/** Sayıyı oyundaki gibi yazar: beyaz çizgi, çevresinde koyu halka. */
function write(p: Picture, n: number, X: number, Y: number): void {
  const all = [...String(n)].map((c) => DIGITS.templates.find((d) => d.digit === Number(c))!)
  for (const part of ['ring', 'ink'] as const) { let x = X + 4; for (const t of all) { for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) dot(p, x + i, Y + 4 + j, part === 'ink' ? [255, 255, 255] : [0, 0, 0], Math.min(1, t[part][j * t.w + i]!)); x += t.w - 3 } }
}

test('stash: tek resimden itemler ve adetleri okunur, tanınmayan item ayrı sayılır', () => {
  const names = Array.from({ length: 12 }, (_, i) => `Item ${i}`), pics = names.map((_, i) => drawing(i + 1)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!])))
  assert.equal(icons.length, 12)
  const screen = blank(1440, 1440, [20, 19, 17]), want: [string | null, number, number, number][] = []
  const counts = [1, 2, 3, 5, 7, 8, 10, 24, 36, 59, 68, 120]
  for (let i = 0; i < 13; i++) { const X = 120 + (i % 5) * 82, Y = 300 + Math.floor(i / 5) * 82; put(screen, i < 12 ? pics[i]! : drawing(99), X, Y); const n = counts[i] ?? 1; write(screen, n, X, Y); want.push([names[i] ?? null, n, X, Y]) }
  const r = readStash(screen, icons)
  assert.equal(r.items.length, 12, r.note); assert.equal(r.other, 1)
  for (const [name, n, X, Y] of want) { if (!name) continue; const s = r.items.find((x) => Math.abs(x.x * 1440 - X) < 12 && Math.abs(x.y * 1440 - Y) < 12); assert.deepEqual(s?.names, [name]); if (s!.sure) assert.equal(s!.count, n, `${name}: emin ama yanlış`) }
  assert.ok(r.items.filter((x) => x.sure).length >= 9, `emin: ${r.items.filter((x) => x.sure).length}`)
})

test('stash: ekranda sekme yoksa hiçbir şey okunmaz', () => {
  const r = random(5), noise = blank(1440, 1440, [40, 44, 38]); for (let i = 0; i < noise.data.length; i += 4) { const v = r() * 60; noise.data[i] = v + 30; noise.data[i + 1] = v + 25; noise.data[i + 2] = v }
  const out = readStash(noise, [iconOf(drawing(1), ['Item'])]); assert.deepEqual([out.items, out.other], [[], 0])
  assert.deepEqual(readStash(blank(1440, 1440, [0, 0, 0]), [iconOf(drawing(1), ['Item'])]).items, [])
})

test('stash: aynı resimli itemler tek simge olur, farklılar birleşmez', () => {
  const a = iconOf(drawing(1), ['Simulacrum']), b = iconOf(drawing(1), ['Another']), c = iconOf(drawing(2), ['Third'])
  assert.deepEqual(mergeSame([a, b, c]).map((g) => g.names), [['Another', 'Simulacrum'], ['Third']]); assert.deepEqual(a.names, ['Simulacrum'])
})

test('stash: boş köşede sayı uydurulmaz', () => {
  const p = blank(200, 200, ITEM_BG), shapes = shapesFor(DIGITS, CELL), box = { x: 60, y: 60, w: CELL, h: CELL }
  assert.equal(readAmount(p, box, CELL, shapes).low, 0)
  for (const n of [2, 35, 678]) { const q = blank(200, 200, ITEM_BG); write(q, n, 60, 60); const r = readAmount(q, box, CELL, shapes); assert.equal(r.count, n); assert.ok(r.low > 0.8, `${n}: ${r.low}`) }
})
