import assert from 'node:assert/strict'
import test from 'node:test'
import { DIGITS } from '../src/core/stash/digit-shapes.ts'
import { ITEM_BG } from '../src/core/stash/image.ts'
import { readAmount, shapesFor } from '../src/core/stash/number.ts'
import { iconOf, mergeSame, readStash } from '../src/core/stash/scan.ts'
import type { Picture } from '../src/core/plates.ts'
import { afterClick, spotsOf } from '../src/core/stash/taken.ts'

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
  assert.equal(r.items.length, 12, r.note); assert.equal(r.other.length, 1)
  for (const [name, n, X, Y] of want) { if (!name) continue; const s = r.items.find((x) => Math.abs(x.x * 1440 - X) < 12 && Math.abs(x.y * 1440 - Y) < 12); assert.deepEqual(s?.names, [name]); if (s!.sure) assert.equal(s!.count, n, `${name}: emin ama yanlış`) }
  assert.ok(r.items.filter((x) => x.sure).length >= 9, `emin: ${r.items.filter((x) => x.sure).length}`)
})

test('stash: ekranda sekme yoksa hiçbir şey okunmaz', () => {
  const r = random(5), noise = blank(1440, 1440, [40, 44, 38]); for (let i = 0; i < noise.data.length; i += 4) { const v = r() * 60; noise.data[i] = v + 30; noise.data[i + 1] = v + 25; noise.data[i + 2] = v }
  const out = readStash(noise, [iconOf(drawing(1), ['Item'])]); assert.deepEqual([out.items, out.other], [[], []])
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

test('Favours: paran yetmeyen gri eşya tanınır, yan yana duranlar ayrılır, pencere sağda dursa da okunur', () => {
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], pics = names.map((_, i) => drawing(i + 31)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!]))), P = CELL + 1
  for (const left of [40, 620]) {
    const s = blank(1440, 1440, [20, 19, 17]), at = (i: number, row: number): [number, number] => [left + i * P, 300 + row * P]
    // Üç sıra: renkli, gri ve aralarındaki çizgisi lacivertten az parlak olan komşular; bir de ikonu bilinmeyen gri eşya
    const grey = ([X, Y]: [number, number]) => { for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const o = ((Y + y) * 1440 + X + x) * 4, [r, g, b] = [s.data[o]!, s.data[o + 1]!, s.data[o + 2]!], far = b - Math.max(r, g) > 20 && r + g < 12, l = 0.4 * (0.3 * r + 0.59 * g + 0.11 * b), edge = x === 1 || y === 1 || x === CELL - 2 || y === CELL - 2; if (edge) dot(s, X + x, Y + y, [30, 30, 36]); else if (!far) dot(s, X + x, Y + y, [l + 2, l + 1, l + 8]) } }
    for (const [i, row] of [[0, 0], [2, 0], [4, 0]] as const) put(s, pics[i]!, ...at(i, row))
    for (const [i, n] of [[1, 5], [3, 6], [5, 7]] as const) { put(s, pics[n]!, ...at(i, 2)); grey(at(i, 2)) }
    put(s, drawing(99), ...at(7, 2)); grey(at(7, 2))
    for (const [i, n] of [[2, 1], [3, 3]] as const) put(s, pics[n]!, ...at(i, 4)); for (let y = 0; y < CELL; y++) dot(s, at(3, 4)[0] - 1, at(3, 4)[1] + y, [12, 11, 34])
    const r = readStash(s, icons), seen = r.items.map((i) => `${i.names.join('/')}@${Math.round((i.x * 1440 - left) / P)},${Math.round((i.y * 1440 - 300) / P)}`).sort()
    assert.deepEqual(seen, ['A@0,0', 'B@2,4', 'C@2,0', 'D@3,4', 'E@4,0', 'F@1,2', 'G@3,2', 'H@5,2'], `${left}: ${r.note}`)
  }
})

test('stash\'ten bir item çekilince yalnızca onun fiyatı gider; başka sekmeye veya düğmeye basılınca hepsi', () => {
  const spots = [{ x: 0.1, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.15, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.3, y: 0.4, w: 0.1, h: 0.15 }], wide = 16 / 9, at = (x: number, y: number) => afterClick(x, y, wide, spots)
  assert.deepEqual([at(0.12, 0.22), at(0.1501, 0.249), at(0.39, 0.54)], [0, 1, 2]); assert.equal(at(0.12, 0.22), 0, 'boşalan yere yeniden basmak da ötekileri götürmez')
  assert.equal(at(wide - 0.3, 0.65), 'keep', 'envantere bırakmak'); assert.equal(afterClick(wide - 0.3, 0.65, wide, spots, true), 'gone', 'Ctrl ile envanterden stash\'e giden item bir yığını büyütebilir'); assert.equal(afterClick(0.12, 0.22, wide, spots, true), 0, 'Ctrl ile stash\'ten çekmek'); for (const [x, y] of [[0.2, 0.1], [0.45, 0.5], [0.7, 0.3], [wide - 0.3, 0.2], [wide - 0.3, 0.95]] as const) assert.equal(at(x, y), 'gone', `${x} ${y}`)
  assert.equal(afterClick(0.12, 0.22, wide, []), 'gone', 'Expedition listesi ve mesajlar eskisi gibi ilk tıklamada gider')
  for (const bad of [null, 5, 'x', { x: 1 }]) assert.deepEqual(spotsOf(bad), []); assert.equal(afterClick(0.5, 0.5, 1, spotsOf([{ x: 'a' }, null])), 'keep'); assert.equal(spotsOf(Array(5000).fill(spots[0])).length, 2000)
})
