import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { DIGITS } from '../src/core/stash/digit-shapes.ts'
import { favoursAt, STRIP, WINDOW } from '../src/core/stash/favours.ts'
import { byPicture, CELLS, cellsBy, gearOf, LOOKALIKES, withUniques } from '../src/core/stash/gear.ts'
import { ITEM_BG } from '../src/core/stash/image.ts'
import { latticeAt } from '../src/core/stash/lattice.ts'
import { readAmount, shapesFor } from '../src/core/stash/number.ts'
import { iconOf, mergeSame, readStash, SINGLE, TAB, GRID } from '../src/core/stash/scan.ts'
import { LINES, offersOf } from '../src/core/stash/offers.ts'
import { byLevel, levelIn, MARKS } from '../src/core/stash/numeral.ts'
import { byTier, byTierCovered } from '../src/core/stash/tier.ts'
import type { Picture } from '../src/core/plates.ts'
import { BAG, afterClick, afterTab, afterWheel, spotsOf } from '../src/core/stash/taken.ts'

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
/** Hücresini dolduran resim: ince desen, zemin yalnızca köşelerde görünür; bir iki piksel yanlış ölçülen hücreyle eşleşmez. */
function full(seed: number): Picture { const p = blank(104, 104, ITEM_BG), r = random(seed * 7919 + 13); for (let y = 0; y < 104; y += 5) for (let x = 0; x < 104; x += 5) { const c = [30 + r() * 225, 30 + r() * 225, 30 + r() * 225]; if (Math.hypot(x - 48, y - 48) < 46) for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) dot(p, x + i, y + j, c) } return p }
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

test('stash: altın çerçeveli, zemini kızıla kaymış hücreler (1.0.1 Currency sekmesi) komşularının hizasından bulunur; boş hücreye ve süslemeye fiyat çıkmaz', () => {
  const names = Array.from({ length: 12 }, (_, i) => `Item ${i}`), pics = names.map((_, i) => drawing(i + 1)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!])))
  const screen = blank(1440, 1440, [20, 19, 17]), at = (i: number): [number, number] => [120 + (i % 3) * 82, 300 + Math.floor(i / 3) * 90]
  for (let i = 0; i < 12; i++) {
    const [X, Y] = at(i), gold = i % 3 === 2; if (i === 11) { for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) dot(screen, X + x, Y + y, Math.hypot(x - 34, y - 34) < 22 ? [24, 24, 26] : [12, 11, 11]); continue } // boş, soluk resimli
    put(screen, pics[i]!, X, Y)
    if (gold) for (let y = -4; y < CELL + 4; y++) for (let x = -4; x < CELL + 4; x++) { const o = ((Y + y) * 1440 + X + x) * 4, edge = x < 0 || y < 0 || x >= CELL || y >= CELL; if (edge) dot(screen, X + x, Y + y, [120, 92, 44]); else if (Math.max(screen.data[o]!, screen.data[o + 1]!) < 14) dot(screen, X + x, Y + y, [24, 13, 29]) }
    write(screen, 7, X, Y)
  }
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) dot(screen, 366 + x, 300 + y, (x + y) % 9 < 4 ? [70, 62, 40] : [28, 26, 20]) // sütunun bir adım sağında oyma süs
  const r = readStash(screen, icons)
  assert.deepEqual(r.items.map((i) => i.names[0]).sort(), names.slice(0, 11).sort()); assert.equal(r.other.length, 0)
  for (let i = 0; i < 11; i++) { const [X, Y] = at(i), s = r.items.find((o) => Math.abs(o.x * 1440 - X) < 6 && Math.abs(o.y * 1440 - Y) < 6); assert.deepEqual([s?.names[0], s?.count], [names[i], 7]) }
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

test('envanter: aynı resmin sağ yanından okunur; stash açık olsun olmasın yeri, adedi ve fiyatsızları doğru', () => {
  const names = Array.from({ length: 10 }, (_, i) => `Item ${i}`), pics = names.map((_, i) => drawing(i + 51)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!]))), H = 1440, P = CELL + 1
  for (const wide of [16 / 9, 21 / 9, 16 / 10]) for (const open of [true, false]) {
    const W = Math.round(wide * H), bagX = W - Math.round(BAG.wide * H), left = blank(Math.min(H, bagX), H, [20, 19, 17]), right = blank(W - bagX, H, [12, 12, 13]), at = (i: number, row: number): [number, number] => [27 + i * P, 789 + row * P]
    if (open) for (let i = 0; i < 4; i++) { put(left, pics[i]!, 120 + i * 82, 300); write(left, i + 2, 120 + i * 82, 300) }
    // İki item yan yana, biri köşede, biri tanınmıyor; yukarıda, kuşanılanların yerinde duran sayılmaz
    for (const [i, x, y, n] of [[4, 0, 0, 7], [5, 1, 0, 24], [6, 11, 4, 3], [7, 5, 2, 120]] as const) { put(right, pics[i]!, ...at(x, y)); write(right, n, ...at(x, y)) }
    put(right, drawing(199), ...at(8, 1)); put(right, pics[8]!, 300, 400)
    const r = readStash(left, icons, { picture: right, x: bagX / H }), bag = r.items.filter((i) => i.bag), tab = r.items.filter((i) => !i.bag), why = `${wide} ${open}: ${r.note}`
    assert.deepEqual(tab.map((i) => i.names[0]), open ? names.slice(0, 4) : [], why); assert.deepEqual(r.other.map((o) => !!o.bag), [true], why)
    for (const [i, x, y, n] of [[4, 0, 0, 7], [5, 1, 0, 24], [6, 11, 4, 3], [7, 5, 2, 120]] as const) { const s = bag.find((b) => b.names[0] === names[i])!, [X, Y] = at(x, y); assert.ok(s && Math.abs(s.x * H - bagX - X) < 6 && Math.abs(s.y * H - Y) < 6, `${why} ${names[i]}`); if (s.sure) assert.equal(s.count, n) }
    assert.equal(bag.length, 4, why)
  }
  // Yalnızca ekipman varsa ya da envanter kapalıysa stash olduğu gibi kalır
  const left = blank(1440, 1440, [20, 19, 17]), right = blank(892, 1440, [12, 12, 13]); for (let i = 0; i < 3; i++) put(left, pics[i]!, 120 + i * 82, 300); const alone = readStash(left, icons)
  assert.deepEqual(readStash(left, icons, { picture: right, x: 1.158 }), alone); put(right, drawing(199), 97, 789); assert.deepEqual(readStash(left, icons, { picture: right, x: 1.158 }), alone)
})

test('ekipman orb sanılmaz: oyunun ızgara çizgileri büyük itemin içinden geçer, ince resimli bir item boş köşeye benzer', () => {
  // İnce resimli item: neredeyse hepsi zemin, ortasında küçük soluk bir şekil
  const thin = blank(104, 104, ITEM_BG); for (let y = 40; y < 70; y++) for (let x = 30; x < 78; x++) if ((x - 54) ** 2 / 196 + (y - 55) ** 2 / 49 < 1) dot(thin, x, y, [70 + (x % 7) * 6, 62, 50])
  const names = Array.from({ length: 10 }, (_, i) => `Item ${i}`), icons = mergeSame([iconOf(thin, ['Thin']), ...names.map((n, i) => iconOf(drawing(i + 91), [n]))]), P = CELL + 1
  for (const side of ['stash', 'bag'] as const) {
    const left = blank(1440, 1440, [20, 19, 17]), right = blank(892, 1440, [12, 12, 13]), on = side === 'bag' ? right : left, at = (i: number, row: number): [number, number] => [27 + i * P, 789 + row * P]
    // 2x4 bir silah: çapraz bir sap, hücreler çizgiyle bölünmüş; yanında gerçek itemler
    const empty = blank(104, 104, ITEM_BG); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { const [X, Y] = at(i, j); put(on, empty, X, Y); for (let k = 0; k < P; k++) { dot(on, X + CELL, Y + k, [21, 18, 45]); dot(on, X + k, Y + CELL, [21, 18, 45]) } }
    for (let k = 0; k < 270; k++) for (let t = -5; t < 6; t++) dot(on, 27 + 22 + Math.round(k * 0.36) + t, 789 + 4 + k, [96, 84, 66])
    put(on, thin, ...at(4, 0)); put(on, drawing(91), ...at(5, 0)); put(on, drawing(92), ...at(7, 1))
    const r = readStash(left, icons, { picture: right, x: 1.158 }); assert.deepEqual(r.items.map((i) => i.names[0]).sort(), ['Item 0', 'Item 1', 'Thin'], `${side}: ${r.note}`)
  }
})

test('küçük ekran: aradaki çizgi bulanıkken yan yana duran, hücresini dolduran itemler de tanınır', () => {
  const names = Array.from({ length: 8 }, (_, i) => `Item ${i}`), pics = names.map((_, i) => i < 4 ? full(i + 1) : drawing(i + 1)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!])))
  const screen = blank(1440, 1440, [20, 19, 17]), edge = (X: number, Y: number, w: number) => { for (let k = 0; k < 2; k++) { for (let i = 0; i < w; i++) { dot(screen, X + i, Y + k, [20, 19, 24]); dot(screen, X + i, Y + CELL - 1 - k, [20, 19, 24]) } for (let j = 0; j < CELL; j++) { dot(screen, X + k, Y + j, [20, 19, 24]); dot(screen, X + w - 1 - k, Y + j, [20, 19, 24]) } } }
  for (let i = 4; i < 8; i++) { const X = 120 + i * 90; put(screen, pics[i]!, X, 300); edge(X, 300, CELL) }
  for (let i = 0; i < 4; i += 2) { const X = 120 + i * 120; put(screen, pics[i]!, X, 500); put(screen, pics[i + 1]!, X + CELL, 500); edge(X, 500, CELL * 2) }
  const r = readStash(screen, icons); assert.deepEqual(r.items.map((i) => i.names[0]).sort(), names, r.note); assert.equal(r.other.length, 0)
})

test('envanter: renkleri kaymış ekranda (HDR, parlaklık) stash\'in ayarıyla tek item de okunur', () => {
  const names = Array.from({ length: 12 }, (_, i) => `Item ${i}`), pics = names.map((_, i) => drawing(i + 71)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!]))), left = blank(1440, 1440, [20, 19, 17]), right = blank(892, 1440, [12, 12, 13])
  const shift = (p: Picture) => { for (let i = 0; i < p.data.length; i++) if (i % 4 < 3) p.data[i] = 22 + (p.data[i]! / 255) ** 0.8 * 215 }
  for (let i = 0; i < 11; i++) { const X = 120 + (i % 6) * 82, Y = 300 + Math.floor(i / 6) * 82; put(left, pics[i]!, X, Y); write(left, i + 2, X, Y) } put(right, pics[11]!, 97, 859); write(right, 8, 97, 859); shift(left); shift(right)
  const r = readStash(left, icons, { picture: right, x: 1.158 }), bag = r.items.filter((i) => i.bag); assert.ok(r.items.length - bag.length >= 10, r.note); assert.deepEqual(bag.map((b) => b.names), [['Item 11']], r.note)
})

test('envanter: ekipmanın arasındaki tek tük item de okunur, hücresini doldursa ve kenarı bulanık olsa da', () => {
  const names = Array.from({ length: 6 }, (_, i) => `Item ${i}`), icon = (seed: number): Picture => { const p = blank(104, 104, ITEM_BG), r = random(seed * 7919 + 13); for (let y = 0; y < 104; y += 8) for (let x = 0; x < 104; x += 8) { const c = [30 + r() * 225, 30 + r() * 225, 30 + r() * 225]; if (x < 72 || y < 72) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) dot(p, x + i, y + j, c) } return p }
  const pics = names.map((_, i) => icon(i + 11)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!]))), P = 0.0487 * 1440, at = (i: number, row: number): [number, number] => [Math.round(28 + i * P), Math.round(788.4 + row * P)], cellAt = (k: number) => at(cells[k]![0], cells[k]![1])
  const cells = [[2, 1], [3, 1], [6, 3], [7, 3], [11, 4], [0, 4]] as const
  // Zemin yalnızca sağ alt köşede görünür
  for (const few of [[0], [1, 2], [0, 1, 2, 3, 4, 5]]) for (const gear of [true, false]) {
    const left = blank(1440, 1440, [20, 19, 17]), right = blank(892, 1440, [12, 12, 13])
    // Ekipman: hücreleri dolduran, zemini hiç görünmeyen parçalar
    if (gear) for (const [x, y] of [[2, 0], [3, 0], [2, 2], [3, 2], [5, 3], [6, 2], [7, 2], [8, 3], [6, 4], [7, 4]] as const) { const r = random(x * 31 + y * 7 + 1), [X, Y] = at(x, y); for (let j = 0; j < CELL + 1; j++) for (let i = 0; i < CELL + 1; i++) dot(right, X + i, Y + j, [58 + r() * 40, 50 + r() * 34, 44 + r() * 30]) }
    few.forEach((n, k) => { const [X, Y] = cellAt(k); put(right, pics[n]!, X, Y); write(right, n + 2, X, Y) })
    const r = readStash(left, icons, { picture: right, x: 1.158 }), why = `${few} ${gear}: ${r.note}`; assert.deepEqual(r.items.map((i) => i.names[0]).sort(), few.map((n) => names[n]), why)
    few.forEach((n, k) => { const s = r.items.find((i) => i.names[0] === names[n])!, [X, Y] = cellAt(k); assert.ok(Math.abs((s.x - 1.158) * 1440 - X) < 4 && Math.abs(s.y * 1440 - Y) < 4, why); if (s.sure) assert.equal(s.count, n + 2, why) })
  }
})

test('stash: üstünde sayı yazmayan, yığılmayan item için adet kesindir', () => {
  const pics = [drawing(1), drawing(2), drawing(3), drawing(4)], names = ['Lavish Wombgift', 'Cryptic Key', 'Chaos Orb', 'Uncut Skill Gem'], s = blank(1440, 1440, [20, 19, 17]); pics.forEach((p, i) => put(s, p, 120 + i * 82, 300))
  assert.deepEqual(readStash(s, pics.map((p, i) => iconOf(p, [names[i]!]))).items.map((i) => [i.names[0], i.count, i.sure]).sort(), [['Chaos Orb', 1, false], ['Cryptic Key', 1, true], ['Lavish Wombgift', 1, true], ['Uncut Skill Gem', 1, true]])
})

test('stash: boss anahtarları yığılmaz; resmindeki parlak bir yer sayı sanılıp fiyatı katlanmaz, yığılanın adedi yine okunur', () => {
  for (const n of ['An Audience with the King', 'Origin Core', 'Ancient Crisis Fragment', 'Primary Calamity Fragment', 'Victorious Fate', "The Arbiter's Reliquary Key", "Zarokh's Reliquary Key: Temporalis", "Kulemak's Invitation", 'Breachstone', 'Simulacrum', 'Head of the King', 'Warding Starlit Ore', "Raven's Reflection"]) assert.ok(SINGLE.test(n), n)
  for (const n of ['Call of the Shadows', 'Expedition Logbook', "Yriel's Key", 'Idol of Estazunti', 'Simulacrum Splinter', 'Breach Splinter', 'Vial of Fate', 'Chaos Orb', 'Starlit Ore Dust']) assert.ok(!SINGLE.test(n), n)
  const pics = [drawing(1), drawing(2), drawing(3)], icons = pics.map((p, i) => iconOf(p, [['Breachstone', 'Call of the Shadows', 'Chaos Orb'][i]!])), step = GRID.step * 1440, s = blank(1440, 1440, [20, 19, 17])
  // Normal sekmenin hücreleri, sonra kendi yeri olan bir sekme: orada anahtarın da sayısı vardır
  const at = (x: number, y: number) => [Math.round(TAB.left * 1440 + x * step), Math.round(TAB.top * 1440 + y * step)] as const
  pics.forEach((p, i) => { const [x, y] = at(i * 2, 1); put(s, p, x, y); write(s, [9, 3, 24][i]!, x, y) })
  assert.deepEqual(readStash(s, icons).items.map((i) => [i.names[0], i.count, i.sure]).sort(), [['Breachstone', 1, true], ['Call of the Shadows', 3, true], ['Chaos Orb', 24, true]])
  const own = blank(1440, 1440, [20, 19, 17]); pics.forEach((p, i) => { const x = 140 + i * 110, y = 330; put(own, p, x, y); write(own, [9, 3, 24][i]!, x, y) })
  assert.deepEqual(readStash(own, icons).items.map((i) => [i.names[0], i.count]).sort(), [['Breachstone', 9], ['Call of the Shadows', 3], ['Chaos Orb', 24]])
})
test('stash: çok hücreli boss anahtarları yan yana dursa da hücre hücre bakılınca bulunur ve Unique sayılmaz; Head of the King 2x1 yer kaplar', () => {
  const size: [number, number][] = [[2, 2], [2, 2], [2, 1]], file: [number, number][] = [[2, 2], [2, 2], [3, 2]], names = ['Origin Core', 'Breachlord Sac', 'Head of the King'], art = file.map(([w, h], i) => gearDrawing(i + 21, w, h)), H = 1440, step = 0.0487 * H
  const icons = art.map((a, i) => ({ ...gearOf(a, [names[i]!], CELLS[names[i]!]), thing: true as const })); assert.deepEqual(icons.map((g) => [g.w, g.h]), size)
  const W = Math.round(0.62 * H), bag = blank(W, H, [9, 8, 10]), x0 = W - 0.6 * H, y0 = 0.5475 * H, at = [[0, 0], [2, 0], [4, 0]] as const
  for (const i of [0, 1]) wear(bag, art[i]!, x0 + at[i]![0] * step, y0, 2, 2, step)
  // Dosyası 3x2, oyunda 2x1: sığana kadar küçülür, ortada durur
  put(bag, blank(Math.round(2 * step), Math.round(step), NAVY), Math.round(x0 + 4 * step), Math.round(y0)); wear(bag, art[2]!, x0 + 4.25 * step, y0, 3, 2, step / 2)
  const r = withUniques({ ...NONE, other: [{ x: 1 + x0 / H, y: y0 / H, w: 6 * 0.0487, h: 2 * 0.0487, bag: true }] }, blank(40, H, [0, 0, 0]), { picture: bag, x: 1 }, icons)
  assert.deepEqual(r.items.map((i) => [i.names[0], Math.round((i.x - 1 - x0 / H) / 0.0487), Math.round(i.w / 0.0487), Math.round(i.h / 0.0487), i.count, i.sure, i.unique]).sort(), [['Breachlord Sac', 2, 2, 2, 1, true, undefined], ['Head of the King', 4, 2, 1, 1, true, undefined], ['Origin Core', 0, 2, 2, 1, true, undefined]])
})

test('Favours: köşe süsü sayının başını kapatırsa adet kesin sayılmaz; kapatmazsa okunduğu gibidir', () => {
  const names = Array.from({ length: 6 }, (_, i) => `Item ${i}`), pics = names.map((_, i) => drawing(i + 131)), icons = mergeSame(pics.map((p, i) => iconOf(p, [names[i]!]))), P = CELL + 1, counts = [24, 24, 35, 35, 7, 7]
  const ornament = (p: Picture, X: number, Y: number) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 20; x++) { dot(p, X + x, Y + y, [150, 82, 30]); dot(p, X + CELL - 1 - x, Y + CELL - 1 - y, [150, 82, 30]) } }
  const s = blank(1440, 1440, [20, 19, 17]); for (let i = 0; i < 6; i++) { const X = 420 + i * 2 * P, Y = 400; put(s, pics[i]!, X, Y); if (i % 2) ornament(s, X, Y); write(s, counts[i]!, X, Y); if (i === 1 || i === 3) ornament(s, X, Y) }
  const r = readStash(s, icons), of = (i: number) => r.items.find((x) => x.names[0] === names[i]); assert.deepEqual(r.items.map((i) => i.names[0]).sort(), names, r.note)
  for (const i of [0, 2, 4, 5]) assert.deepEqual([of(i)!.count, of(i)!.sure], [counts[i], true], names[i]); for (const i of [1, 3]) assert.equal(of(i)!.sure, false, `${names[i]}: ${of(i)!.count}`)
})

test('Favours: köşe süsü Greater ya da Perfect çizgilerini kapatırsa kalanlara uyan her item söylenir', () => {
  const tiers = ['Chaos Orb', 'Greater Chaos Orb', 'Perfect Chaos Orb']
  assert.deepEqual([0, 1, 2, 3].map((n) => byTierCovered(tiers, n)), [['Chaos Orb'], tiers, tiers.slice(1), ['Perfect Chaos Orb']]); assert.deepEqual([0, 2, 3].map((n) => byTier(tiers, n)), [['Chaos Orb'], ['Greater Chaos Orb'], ['Perfect Chaos Orb']])
  for (const n of [0, 1, 2, 3]) { assert.deepEqual(byTierCovered(['A', 'B'], n), ['A', 'B']); assert.deepEqual(byTierCovered(['A'], n), ['A']) }
})

test('bir item çekilince yalnızca onun fiyatı gider; başka sekmeye veya düğmeye basılınca sekmeninkilerin hepsi', () => {
  const spots = [{ x: 0.1, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.15, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.3, y: 0.4, w: 0.1, h: 0.15 }], wide = 16 / 9, at = (x: number, y: number) => afterClick(x, y, wide, spots), only = (...gone: number[]) => ({ gone, old: false })
  assert.deepEqual([at(0.12, 0.22), at(0.1501, 0.249), at(0.39, 0.54)], [only(0), only(1), only(2)]); assert.deepEqual(at(0.12, 0.22), only(0), 'boşalan yere yeniden basmak da ötekileri götürmez')
  assert.deepEqual(at(wide - 0.3, 0.65), only(), 'fiyatı olmayan envantere bırakmak'); assert.deepEqual(afterClick(wide - 0.3, 0.65, wide, spots, true), { gone: [0, 1, 2], old: true }, 'Ctrl ile envanterden stash\'e giden item bir yığını büyütebilir'); assert.deepEqual(afterClick(0.12, 0.22, wide, spots, true), only(0), 'Ctrl ile stash\'ten çekmek'); for (const [x, y] of [[0.2, 0.1], [0.45, 0.5], [0.7, 0.3], [wide - 0.3, 0.2], [wide - 0.3, 0.95]] as const) assert.equal(at(x, y), 'gone', `${x} ${y}`)
  assert.equal(afterClick(0.12, 0.22, wide, []), 'gone', 'Expedition listesi ve mesajlar eskisi gibi ilk tıklamada gider'); assert.equal(afterWheel(0.2, wide, [], false), 'gone')
  for (const bad of [null, 5, 'x', { x: 1 }]) assert.deepEqual(spotsOf(bad), []); assert.deepEqual(afterClick(0.5, 0.55, 1, spotsOf([{ x: 'a' }, null])), only()); assert.equal(spotsOf(Array(5000).fill(spots[0])).length, 2000)
})

test('envanterin fiyatları: eşya yer değiştirince yanlış kalabilecek her fiyat gider, sekme değişince envanterinkiler kalır', () => {
  const wide = 16 / 9, b = wide - 0.6, tab = [{ x: 0.1, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.15, y: 0.2, w: 0.05, h: 0.05 }], bag = [{ x: b, y: 0.55, w: 0.048, h: 0.048 }, { x: b + 0.049, y: 0.55, w: 0.048, h: 0.048 }], both = [...tab, ...bag]
  const click = (x: number, y: number, ctrl = false, spots = both) => afterClick(x, y, wide, spots, ctrl), tabGone = { gone: [0, 1], old: true }
  assert.deepEqual(click(b + 0.02, 0.57), { gone: [2], old: false }, 'envanterden elle almak'); assert.deepEqual(click(b + 0.3, 0.7), { gone: [2, 3], old: true }, 'envantere bir şey bırakmak: toplam artık yanlış, stash doğru')
  assert.deepEqual(click(0.12, 0.22), { gone: [0], old: false }, 'stash\'ten elle almak'); assert.deepEqual(click(0.12, 0.22, true), { gone: [0, 2, 3], old: true }, 'Ctrl ile envantere giden, oradaki bir yığını büyütebilir')
  assert.deepEqual(click(b + 0.02, 0.57, true), { gone: [2, 0, 1], old: true }, 'Ctrl ile stash\'e giden, oradaki bir yığını büyütebilir'); assert.deepEqual(click(b + 0.3, 0.7, true), tabGone)
  assert.deepEqual(click(b + 0.02, 0.57, true, bag), { gone: [0], old: false }, 'stash kapalıyken yalnızca o item'); assert.deepEqual(click(b + 0.3, 0.7, true, bag), { gone: [], old: false }); assert.equal(click(0.3, 0.05, false, bag), null, 'yürümek envanteri değiştirmez')
  for (const [x, y] of [[0.3, 0.05], [0.45, 0.5], [0.9, 0.5]] as const) assert.deepEqual(click(x, y), tabGone, 'başka sekme'); assert.equal(click(b + 0.2, 0.3), null, 'giyili ekipmana tıklamak')
  assert.deepEqual(afterWheel(0.3, wide, both, false), tabGone); assert.deepEqual(afterWheel(b + 0.1, wide, both, true), tabGone); assert.equal(afterWheel(b + 0.1, wide, both, false), null); assert.equal(afterTab(wide, tab), 'gone'); assert.equal(afterTab(wide, bag), null)
})

/** Uydurma ekipman resmi: saydam zeminde, w'ye h hücre, oyunun resimleri gibi 4 piksel kenarlı. */
function gearDrawing(seed: number, w: number, h: number): Picture {
  const W = w * 104 + 4, H = h * 104 + 4, p: Picture = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) }, r = random(seed * 7919 + 13)
  for (let n = 0; n < 10 * w * h; n++) { const c = [30 + r() * 225, 30 + r() * 225, 30 + r() * 225], cx = 20 + r() * (W - 40), cy = 20 + r() * (H - 40), s = 8 + r() * 16; for (let y = Math.max(0, Math.floor(cy - s)); y < Math.min(H, cy + s); y++) for (let x = Math.max(0, Math.floor(cx - s)); x < Math.min(W, cx + s); x++) if (Math.hypot(x - cx, y - cy) < s) { const o = (y * W + x) * 4; p.data[o] = c[0]!; p.data[o + 1] = c[1]!; p.data[o + 2] = c[2]!; p.data[o + 3] = 255 } }
  return p
}
/** Ekipmanı hücrelerine, item zemininin üstüne çizer. Karakterin kullanamadığının zemini kırmızıdır. */
const NAVY = [6, 6, 30], RED = [41, 3, 2]
function wear(p: Picture, icon: Picture, X: number, Y: number, w: number, h: number, step: number, ground: readonly number[] = NAVY): void {
  for (let y = 1; y < h * step - 1; y++) for (let x = 1; x < w * step - 1; x++) { const a = [0, 0, 0]; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const o = (Math.floor(2 + (y + (j + .5) / 2) * 104 / step) * icon.width + Math.floor(2 + (x + (i + .5) / 2) * 104 / step)) * 4, s = icon.data[o + 3]! / 255; for (let k = 0; k < 3; k++) a[k]! += (icon.data[o + k]! * s + ground[k]! * (1 - s)) / 4 } dot(p, Math.round(X) + x, Math.round(Y) + y, a) }
}
const NONE = { items: [], other: [], cell: 0, note: '' }
/** Aynı resmin koyu ve zemini daha çok gösteren hali. */
const thin = (p: Picture): Picture => { const q = { ...p, data: p.data.map((v, i) => (i % 4 < 3 ? v * 0.4 : v)) }; for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if ((x + 2 * y) % 104 > 46) q.data.fill(0, (y * p.width + x) * 4, (y * p.width + x) * 4 + 4); return q }

test('unique: envanterdeki uniqueler resimlerinden bulunur; benzeyen taban, tanınmayan ekipman ve yığınlar fiyat almaz', () => {
  const size: [number, number][] = [[2, 2], [2, 3], [1, 1], [2, 1], [1, 2], [2, 4]], art = size.map(([w, h], i) => gearDrawing(i + 1, w, h)), base = gearDrawing(50, 2, 2), rare = gearDrawing(60, 2, 3)
  const icons = [...art.map((a, i) => gearOf(a, [`U${i}`])), gearOf(base, [])]
  assert.deepEqual(icons.map((g) => [g.w, g.h]), [...size, [2, 2]])
  for (const H of [1080, 1440]) for (const pale of [false, true]) {
    const step = 0.0487 * H, W = Math.round(0.62 * H), bag = blank(W, H, [9, 8, 10]), x0 = W - 0.6 * H, y0 = 0.5475 * H, place: [number, number][] = [[0, 0], [2, 0], [4, 0], [5, 0], [4, 1], [7, 0]]
    art.forEach((a, i) => wear(bag, a, x0 + place[i]![0] * step, y0 + place[i]![1] * step, ...size[i]!, step)); wear(bag, base, x0 + 9 * step, y0, 2, 2, step); wear(bag, rare, x0 + 9 * step, y0 + 2 * step, 2, 3, step)
    if (pale) for (let i = 0; i < bag.data.length; i++) if (i % 4 < 3) bag.data[i] = 40 + 200 * (bag.data[i]! / 255) ** 0.7
    const r = withUniques({ ...NONE, other: [{ x: 1 + (x0 + 3) / H, y: (y0 + 3) / H, w: 0.05, h: 0.05, bag: true }, { x: 1 + (x0 + 9.2 * step) / H, y: (y0 + 2.2 * step) / H, w: 0.05, h: 0.05, bag: true }] }, blank(40, H, [0, 0, 0]), { picture: bag, x: 1 }, icons)
    assert.deepEqual(r.items.map((i) => [i.names.join(), Math.round((i.x - 1 - x0 / H) / 0.0487), Math.round((i.y - 0.5475) / 0.0487), i.count, i.bag, i.unique]).sort(), place.map(([x, y], i) => [`U${i}`, x, y, 1, true, true]), `${H} ${pale}`)
    assert.equal(r.other.length, 1, 'uniquein olduğu yer artık bilinmeyen sayılmaz')
    // Okunmuş bir yığının durduğu hücre başka bir şey olmaz
    const stack = { x: 1 + (x0 + 4 * step) / H, y: y0 / H, w: 0.0487, h: 0.0487, names: ['Orb'], count: 3, sure: true, bag: true as const }
    assert.deepEqual(withUniques({ ...NONE, items: [stack] }, blank(40, H, [0, 0, 0]), { picture: bag, x: 1 }, icons).items.filter((i) => i.unique).map((i) => i.names[0]).sort(), ['U0', 'U1', 'U3', 'U4', 'U5'])
  }
})

test('unique: sekmede de bulunur, küçük hücreli sekmede ve soketlerin kapattığı resimde de; boş ekranda bir şey uydurulmaz', () => {
  const art = [gearDrawing(1, 2, 2), gearDrawing(2, 1, 1), gearDrawing(3, 2, 4)], icons = art.map((a, i) => gearOf(a, [`U${i}`])), H = 1440, none = { picture: blank(900, H, [9, 8, 10]), x: 1 }
  for (const times of [1, 2]) {
    const tab = blank(900, H, [9, 8, 10]), step = 0.0487 * H / times, x0 = 0.0153 * H + 2, y0 = 0.1174 * H + 1, at = [[3, 2], [8, 11], [10, 4]] as const, size = [[2, 2], [1, 1], [2, 4]] as const
    at.forEach(([x, y], i) => wear(tab, art[i]!, x0 + x * step, y0 + y * step, size[i]![0], size[i]![1], step))
    const X = x0 + 4 * step, Y = y0 + 3 * step; for (let y = -step * 0.33; y < step * 0.33; y++) for (let x = -step * 0.33; x < step * 0.33; x++) if (Math.hypot(x, y) < step * 0.33) dot(tab, Math.round(X + x), Math.round(Y + y), [14, 13, 11])
    const r = withUniques({ ...NONE, cell: 0.0487 / times, other: [{ x: (x0 + 8 * step) / H, y: (y0 + 11 * step) / H, w: step / H, h: step / H }] }, tab, none, icons)
    assert.deepEqual(r.items.map((i) => [i.names[0], Math.round((i.x * H - x0) / step), Math.round((i.y * H - y0) / step), i.bag]).sort(), at.map(([x, y], i) => [`U${i}`, x, y, undefined])); assert.deepEqual(r.other, [])
  }
  const r = random(5), noise = blank(900, H, [40, 44, 38]); for (let i = 0; i < noise.data.length; i += 4) { const v = r() * 60; noise.data[i] = v + 30; noise.data[i + 1] = v + 25; noise.data[i + 2] = v }
  assert.deepEqual(withUniques({ ...NONE, other: [{ x: 0.1, y: 0.3, w: 0.05, h: 0.05 }] }, noise, { picture: noise, x: 1 }, icons).items, [])
})

/** Favours penceresi, paranın yettiği ve yetmediği ekipmanı böyle çizer: turuncu köşeler; ya da zemini gösteren bir gri, köşeleri de gri. Sonraya bırakılanın (kept) ince çerçevesi ve sağ altında mührü vardır. */
function offer(p: Picture, X: number, Y: number, w: number, h: number, afford: boolean, ground: readonly number[] = NAVY, kept = !afford): void {
  const c = 13, orange = [150, 82, 30], x0 = Math.round(X), y0 = Math.round(Y), W = Math.round(w), H = Math.round(h)
  const corners = (of: readonly number[]) => { for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) { dot(p, x0 + x, y0 + y, of); dot(p, x0 + W - 2 - x, y0 + H - 2 - y, of) } }
  if (afford) { corners(orange); return }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = ((y0 + y) * p.width + x0 + x) * 4, [r, g, b] = [p.data[o]!, p.data[o + 1]!, p.data[o + 2]!], l = 0.56 * (0.3 * r + 0.59 * g + 0.11 * b); if (Math.max(...[r, g, b].map((v, k) => Math.abs(v - ground[k]!))) > 8) dot(p, x0 + x, y0 + y, ground.map((v) => l + 0.32 * v)) }
  corners([55, 54, 58])
  if (kept) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (x === 2 || y === 2 || x === W - 4 || y === H - 4) dot(p, x0 + x, y0 + y, [70, 70, 76]); if (Math.hypot(x - W + 13, y - H + 13) < 9) dot(p, x0 + x, y0 + y, [88, 88, 92]) }
}
test('Favours: pencere stash sekmesinden ayırt edilir; hepsi gri de olsa, yalnız ekipman da olsa', () => {
  const pics = [0, 1, 2, 3].map((i) => drawing(i + 31)), icons = mergeSame(pics.map((p, i) => iconOf(p, [`I${i}`]))), P = CELL + 1
  for (const [how, want] of [['stash', undefined], ['yeten', true], ['gri', true], ['karışık', true], ['çoğu yeten', true], ['çoğu gri', true], ['sayılı', true]] as const) {
    const s = blank(1440, 1440, [20, 19, 17]); pics.forEach((p, i) => { const X = 407 + i * 2 * P, Y = 349; put(s, p, X, Y); if (how !== 'stash') offer(s, X, Y, CELL + 1, CELL + 1, how === 'yeten' || how === 'sayılı' || (how === 'karışık' && i % 2 > 0) || (how === 'çoğu yeten' && i > 0) || (how === 'çoğu gri' && i === 0)); if (how === 'sayılı') write(s, 12, X, Y) })
    const r = readStash(s, icons); assert.equal(r.favours, want, how); assert.deepEqual(r.items.map((i) => i.names[0]).sort(), ['I0', 'I1', 'I2', 'I3'], how)
  }
})
test('renksiz tek bir ekipman duran sekme Favours penceresi sanılmaz; hepsi gri ekipman olan pencere yine tanınır', () => {
  const H = 1440, step = 70, icons = mergeSame([0, 1, 2, 3].map((i) => iconOf(drawing(i + 31), [`I${i}`]))), gray = (seed: number): Picture => { const p = gearDrawing(seed, 1, 1); for (let o = 0; o < p.data.length; o += 4) { const l = 30 + 0.35 * (0.3 * p.data[o]! + 0.59 * p.data[o + 1]! + 0.11 * p.data[o + 2]!); p.data.set([l + 2, l + 1, l + 6], o) } return p }
  const tab = (n: number) => { const s = blank(H, H, [3, 2, 3]); for (let i = 0; i < n; i++) { const X = 372 + i * 2 * step, Y = 379; put(s, blank(step - 1, step - 1, [6, 6, 30]), X, Y); wear(s, gray(70 + i), X, Y, 1, 1, step) } return readStash(s, icons) }
  for (const [n, want] of [[1, undefined], [2, undefined], [4, true]] as const) { const r = tab(n); assert.equal(r.other.length, n, 'ekipman görülür'); assert.equal(r.favours, want, `${n} ekipman`) }
})
test('Favours: Unique, paran yetmediği için gri dursa da köşe süsü kapatsa da bulunur; gri taban ekipman fiyat almaz', () => {
  const size = [[2, 2], [1, 1], [2, 4], [2, 3]] as const, art = size.map(([w, h], i) => gearDrawing(i + 1, w, h)), base = gearDrawing(50, 2, 2), icons = [...art.map((a, i) => gearOf(a, [`U${i}`])), gearOf(base, [])], none = (H: number) => ({ picture: blank(Math.round(0.62 * H), H, [9, 8, 10]), x: 1.158 })
  for (const H of [1080, 1440]) for (const left of [0.283, 0.42]) for (const afford of [true, false]) {
    const tab = blank(H, H, [3, 2, 3]), step = 0.0487 * H, x0 = left * H, y0 = 0.242 * H, at = [[0, 0], [2, 0], [3, 0], [0, 2]] as const, gear = [...at.map((p, i) => [...p, ...size[i]!, art[i]!] as const), [5, 0, 2, 2, base] as const, [7, 0, 2, 2, gearDrawing(60, 2, 2)] as const]
    for (const [x, y, w, h, a] of gear) { wear(tab, a, x0 + x * step, y0 + y * step, w, h, step); offer(tab, x0 + x * step, y0 + y * step, w * step, h * step, afford) }
    const other = gear.map(([x, y]) => ({ x: (x0 + x * step) / H, y: (y0 + y * step) / H, w: step / H, h: step / H })), r = withUniques({ ...NONE, cell: 0.0487, favours: true, other }, tab, none(H), icons)
    assert.deepEqual(r.items.map((i) => [i.names[0], Math.round((i.x * H - x0) / step) + 0, Math.round((i.y * H - y0) / step) + 0]).sort(), at.map(([x, y], i) => [`U${i}`, x, y]), `${H} ${left} ${afford}`); assert.equal(r.other.length, 2)
  }
})
/** Favours penceresinin, hücrelerinin hemen üstündeki şeridi: iki düğme ve aralarında Tribute kutusu. Sayının yeri rastgele dolar. */
function strip(p: Picture, X: number, Y: number, step: number): void {
  const side = step / 4, r = random(7), up = STRIP.length
  STRIP.forEach((row, j) => [...row].forEach((c, i) => { const v = c === '.' ? r() * 200 : 4 * parseInt(c, 36); for (let y = Math.round(Y + (j - up) * side); y < Math.round(Y + (j + 1 - up) * side); y++) for (let x = Math.round(X + i * side); x < Math.round(X + (i + 1) * side); x++) dot(p, x, y, [v, v, v]) }))
}
/** Nerede ne durduğu, pencerenin hücreleriyle. */
const seenAt = (all: { names: string[]; x: number; y: number; unique?: true }[], H: number, x0: number, y0: number) => all.filter((i) => i.unique).map((i) => [i.names.join('/'), Math.round((i.x * H - x0) / (0.0487 * H)) + 0, Math.round((i.y * H - y0) / (0.0487 * H)) + 0]).sort()
test('Favours: içinde süssüz Omenlerle paranın yetmediği Uniqueler varken de pencere üst şeridinden tanınır ve hepsi okunur; şerit yoksa sekmedir', () => {
  const H = 1440, step = 0.0487 * H, pics = [0, 1].map((i) => drawing(i + 31)), icons = mergeSame(pics.map((p, i) => iconOf(p, [`I${i}`]))), at = [[0, 0], [0, 2], [2, 0], [2, 3]] as const, size: [number, number][] = [[2, 2], [2, 3], [2, 3], [2, 2]], art = size.map(([w, h], i) => gearDrawing(i + 1, w, h)), gear = art.map((a, i) => gearOf(a, [`U${i}`])), none = { picture: blank(Math.round(0.62 * H), H, [9, 8, 10]), x: 1.158 }
  for (const left of [0.198, 0.283, 0.39]) for (const top of [true, false]) {
    const s = blank(H, H, [12, 11, 10]), X = left * H, Y = 0.242 * H; if (top) strip(s, X, Y, step)
    at.forEach(([x, y], i) => { wear(s, art[i]!, X + x * step, Y + y * step, ...size[i]!, step); offer(s, X + x * step, Y + y * step, size[i]![0] * step, size[i]![1] * step, i > 1, NAVY, false) })
    pics.forEach((p, i) => { const x = Math.round(X + i * step), y = Math.round(Y + 9 * step); put(s, p, x, y); write(s, 1, x, y) })
    const r = readStash(s, icons); assert.equal(r.favours, top || undefined, `${left}`); assert.deepEqual(r.items.map((i) => [i.names[0], i.count]).sort(), [['I0', 1], ['I1', 1]], `${left}`)
    if (top) assert.deepEqual(seenAt(withUniques(r, s, none, gear).items, H, X, Y), at.map(([x, y], i) => [`U${i}`, x, y]), `${left}`)
  }
})
test('Favours: üst şerit her ekran boyunda ve parlaklıkta bulunur; bir kısmı kapalıysa eşyanın hücrelere oturması da aranır; başka ekranda bulunmaz', () => {
  for (const H of [900, 1080, 1440, 1600]) for (const left of [0.07, 0.283, 0.41]) {
    const step = 0.0487 * H, X = left * H, Y = 0.242 * H, draw = () => { const p = blank(H, H, [12, 11, 10]); strip(p, X, Y, step); return p }, near = (r: { x: number; y: number } | null, how: string) => assert.ok(r && Math.abs(r.x - X) <= 2 && Math.abs(r.y - Y) <= 2, `${H} ${left} ${how}: ${r?.x} ${r?.y}`)
    near(favoursAt(draw(), step, []), 'düz'); if (H !== 1080) continue
    for (const g of [0.6, 1.7]) { const p = draw(); for (let i = 0; i < p.data.length; i++) if (i % 4 < 3) p.data[i] = 20 + 235 * (p.data[i]! / 255) ** g; near(favoursAt(p, step, []), `ton ${g}`) }
    // Bir item'ın açıklaması sol üçte birini kapatıyor
    const p = draw(), box = (x: number, y: number) => ({ x: Math.round(X + x * step), y: Math.round(Y + y * step), w: Math.round(step), h: Math.round(step) }); for (let y = Math.round(Y - 2 * step); y < Y; y++) for (let x = Math.max(0, Math.round(X - step)); x < X + 3.4 * step; x++) dot(p, x, y, [8, 8, 9])
    near(favoursAt(p, step, [box(0, 9), box(1, 9), box(2.4, 3)]), 'kapalı'); assert.equal(favoursAt(p, step, []), null, 'eşya yoksa emin olunamaz'); assert.equal(favoursAt(p, step, [box(0.5, 9), box(1.5, 9)]), null, 'eşya hücrelere oturmuyor'); assert.equal(favoursAt(p, step, [box(0, 9), box(1, 9), box(-1.3, 9)]), null, 'pencerenin dışında eşya var')
  }
  const H = 1080, r = random(5), noise = blank(H, H, [40, 44, 38]); for (let i = 0; i < noise.data.length; i += 4) { const v = r() * 60; noise.data[i] = v + 30; noise.data[i + 1] = v + 25; noise.data[i + 2] = v }
  for (const p of [noise, blank(H, H, [0, 0, 0])]) assert.equal(favoursAt(p, 0.0487 * H, []), null); assert.ok(STRIP.every((row) => row.length === WINDOW.across * 4))
})
test('unique: kırmızı zeminde duran, karakterin kullanamadığı da bulunur: envanterde, sekmede, Favours\'da gri ya da renkli', () => {
  const H = 1440, step = 0.0487 * H, size = [[2, 2], [1, 3], [2, 1], [2, 3]] as const, art = size.map(([w, h], i) => thin(gearDrawing(i + 1, w, h))), icons = [...art.map((a, i) => gearOf(a, [`U${i}`])), gearOf(thin(gearDrawing(50, 2, 2)), [])], at = [[0, 0], [3, 0], [5, 0], [5, 1]] as const, want = at.map(([x, y], i) => [`U${i}`, x, y]), empty = blank(Math.round(0.62 * H), H, [9, 8, 10])
  const on = (p: Picture, X: number, Y: number, how?: boolean) => { [...at.map((a, i) => [...a, ...size[i]!, art[i]!] as const), [8, 0, 2, 2, thin(gearDrawing(60, 2, 2))] as const].forEach(([x, y, w, h, a]) => { wear(p, a, X + x * step, Y + y * step, w, h, step, RED); if (how !== undefined) offer(p, X + x * step, Y + y * step, w * step, h * step, how, RED, false) }); return p }
  const bagX = empty.width - 0.6 * H, bagY = 0.5475 * H, bag = on(blank(empty.width, H, [9, 8, 10]), bagX, bagY); assert.deepEqual(seenAt(withUniques(NONE, blank(40, H, [0, 0, 0]), { picture: bag, x: 0 }, icons).items, H, bagX, bagY), want, 'envanter')
  const X = 0.0153 * H, Y = 0.1174 * H, tab = on(blank(900, H, [9, 8, 10]), X, Y); assert.deepEqual(seenAt(withUniques({ ...NONE, cell: 0.0487, other: [{ x: 0.0153, y: 0.1174, w: 0.0974, h: 0.0974 }] }, tab, { picture: empty, x: 1.158 }, icons).items, H, X, Y), want, 'sekme')
  for (const afford of [true, false]) { const x = 0.283 * H, y = 0.242 * H, s = blank(H, H, [12, 11, 10]); strip(s, x, y, step); on(s, x, y, afford); const r = readStash(s, [iconOf(drawing(31), ['I'])]); assert.equal(r.favours, true, 'içinde lacivert zeminli hiçbir şey yokken de'); assert.deepEqual(seenAt(withUniques(r, s, { picture: empty, x: 1.158 }, icons).items, H, x, y), want, afford ? 'paran yetiyor' : 'gri') }
})
test('unique: renkleri başka, desenleri aynı iki Unique renkliyken ayrılır, griyken ikisi de söylenir; neredeyse aynı tabanından tam uyunca ayrılır', () => {
  const H = 1440, step = 0.0487 * H, a = gearDrawing(1, 2, 3), swap = { ...a, data: a.data.slice() }, base = { ...a, data: a.data.slice() }, bag = { picture: blank(Math.round(0.62 * H), H, [9, 8, 10]), x: 1.158 }; for (let o = 0; o < a.data.length; o += 4) { const l = 0.3 * a.data[o]! + 0.59 * a.data[o + 1]! + 0.11 * a.data[o + 2]!, r = 255 - a.data[o]!, b = 255 - a.data[o + 2]!, g = (l - 0.3 * r - 0.11 * b) / 0.59; if (g >= 0 && g <= 255) swap.data.set([r, g, b], o) }
  const other = gearDrawing(77, 2, 3); for (let y = 120; y < 185; y++) for (let x = 0; x < a.width; x++) { const o = (y * a.width + x) * 4; base.data.set(other.data.subarray(o, o + 4), o) }
  const look = (p: Picture, icons: ReturnType<typeof gearOf>[], afford: boolean) => { const s = blank(H, H, [12, 11, 10]), x = 0.283 * H, y = 0.242 * H; strip(s, x, y, step); wear(s, p, x, y, 2, 3, step); offer(s, x, y, 2 * step, 3 * step, afford, NAVY, false); return withUniques(readStash(s, [iconOf(drawing(31), ['I'])]), s, bag, icons).items.map((i) => i.names) }
  const two = [gearOf(a, ['Kırmızı']), gearOf(swap, ['Mavi'])]; assert.deepEqual([look(a, two, true), look(swap, two, true)], [[['Kırmızı']], [['Mavi']]]); assert.deepEqual([look(a, two, false), look(swap, two, false)].map((r) => r.map((n) => [...n].sort())), [[['Kırmızı', 'Mavi']], [['Kırmızı', 'Mavi']]])
  const near = [gearOf(a, ['Unique']), gearOf(base, [])]; for (const afford of [true, false]) assert.deepEqual([look(a, near, afford), look(base, near, afford)], [[['Unique']], []])
})
test('Favours listesi: en değerlisi üstte, aynı item tek satır; belirsizlik işaretleri kalır, sığmayanlar tek satırda toplanır', () => {
  const one = (name: string, total: number, more: Partial<Parameters<typeof offersOf>[0][number]> = {}) => ({ names: [name], name, count: 1, total, more: false, sure: true, ...more })
  const { list, rest } = offersOf([one('Omen', 8), one('Orb', 3, { count: 3 }), one('Idol', 11), one('Orb', 2, { count: 2, sure: false }), one('Taç', 9, { unique: true }), { ...one('Chaos', 4), names: ['Chaos', 'Greater Chaos'], more: true }])
  assert.deepEqual(list.map((o) => [o.name, o.count, o.total, o.least, o.rough]), [['Idol', 1, 11, false, false], ['Taç', 1, 9, false, true], ['Omen', 1, 8, false, false], ['Orb', 5, 5, false, true], ['Chaos', 1, 4, true, false]]); assert.equal(rest, null)
  assert.equal(offersOf([one('Aynı', 1), one('Aynı', 2, { unique: true })]).list.length, 2, 'aynı adlı Unique ayrı durur'); assert.deepEqual(offersOf([]), { list: [], rest: null })
  const many = offersOf(Array.from({ length: LINES + 3 }, (_, i) => one(`I${i}`, i + 1))); assert.equal(many.list.length, LINES - 1); assert.deepEqual(many.rest, { n: 4, total: 1 + 2 + 3 + 4, least: false, rough: false }); const vague = offersOf(Array.from({ length: LINES + 3 }, (_, i) => one(`I${i}`, i + 1, i === 1 ? { sure: false } : i === 2 ? { more: true } : {}))); assert.deepEqual([vague.rest!.least, vague.rest!.rough], [true, true], 'belirsizlik özet satırında da söylenir'); assert.equal(offersOf(Array.from({ length: LINES }, (_, i) => one(`I${i}`, i + 1))).rest, null, 'tam sığıyorsa özet satırı çıkmaz')
})

test('unique: flask azaldıkça resmi değişir; yarı dolusu yine bulunur, benzer tabanı ve başka bir flask fiyat almaz', () => {
  const full = gearDrawing(21, 1, 2), H = 1440, step = 0.0487 * H, W = Math.round(0.62 * H), x0 = W - 0.6 * H, y0 = 0.5475 * H
  /** Üstten başlayarak sıvısı gitmiş: orada camın koyusu görünür. Tıpası durur. */
  const drunk = (of: Picture, left: number): Picture => { const p = { ...of, data: new Uint8ClampedArray(of.data) }; for (let y = Math.round(of.height * 0.2); y < of.height * (0.95 - 0.75 * left); y++) for (let x = 0; x < of.width; x++) { const o = (y * of.width + x) * 4; for (let k = 0; k < 3; k++) p.data[o + k] = 22 + p.data[o + k]! * 0.12 } return p }
  /** Üst kısmı aynı, gövdesi başka: tabanı böyledir. */
  const like = (share: number): Picture => { const p = { ...full, data: new Uint8ClampedArray(full.data) }, other = gearDrawing(22, 1, 2); for (let i = Math.round(full.height * share) * full.width * 4; i < p.data.length; i++) p.data[i] = other.data[i]!; return p }
  const base = like(0.2), belt = gearOf(gearDrawing(23, 2, 2), ['Kemer']), icons = [gearOf(full, ['Dolu']), gearOf(base, []), belt], close = [gearOf(full, ['Dolu']), gearOf(like(0.75), []), belt], other = gearDrawing(24, 1, 2)
  for (const [name, of, found, by] of [['dolu', full, 1, icons], ['yarı', drunk(full, 0.6), 1, icons], ['taban', base, 0, icons], ['yarı taban', drunk(base, 0.6), 0, icons], ['başka', other, 0, icons], ['yarı başka', drunk(other, 0.6), 0, icons], ['tabanı çok benzeyen, dolu', full, 1, close], ['tabanı çok benzeyen, yarı taban', drunk(like(0.75), 0.6), 0, close]] as const) {
    const bag = blank(W, H, [9, 8, 10]); wear(bag, of, x0 + 3 * step, y0 + step, 1, 2, step)
    assert.equal(withUniques({ ...NONE, other: [{ x: 1 + (x0 + 3 * step) / H, y: (y0 + step) / H, w: 0.05, h: 0.05, bag: true }] }, blank(40, H, [0, 0, 0]), { picture: bag, x: 1 }, by).items.length, found, name)
  }
})

test('Favours: flask boş çizilir, süsleri boyunu söyleyince yine tanınır; üst üste iki küçük item ya da başka bir flask adını almaz', () => {
  const full = gearDrawing(21, 1, 2), other = gearDrawing(24, 1, 2), H = 1440, step = 0.0487 * H, x0 = 0.283 * H, y0 = 0.242 * H, none = { picture: blank(Math.round(0.62 * H), H, [9, 8, 10]), x: 1.158 }, icons = [gearOf(full, ['Dolu']), gearOf(gearDrawing(22, 1, 2), []), gearOf(gearDrawing(23, 2, 2), ['Kemer'])]
  /** Ortasındaki sıvı yok, koyu cam görünür; tıpası, dibi ve kenarları durur. */
  const empty = (of: Picture): Picture => { const p = { ...of, data: new Uint8ClampedArray(of.data) }; for (let y = Math.round(of.height * 0.35); y < of.height * 0.65; y++) for (let x = Math.round(of.width * 0.1); x < of.width * 0.9; x++) { const o = (y * of.width + x) * 4; for (let k = 0; k < 3; k++) p.data[o + k] = 22 + p.data[o + k]! * 0.12 } for (let y = 0; y < of.height; y++) for (let x = 0; x < of.width; x++) if ((x > of.width * 0.8 && y < of.height * 0.1) || (x < of.width * 0.2 && y > of.height * 0.9)) p.data[(y * of.width + x) * 4 + 3] = 0; return p }
  for (const [name, of, sizes, found] of [['dolu', full, [[1, 2]], 1], ['boş', empty(full), [[1, 2]], 1], ['başkası boş', empty(other), [[1, 2]], 0], ['iki küçük item', empty(full), [[1, 1], [1, 1]], 0], ['geniş itemin altında küçük item', empty(full), [[2, 1], [1, 1]], 0]] as const) {
    const s = blank(H, H, [12, 11, 10]); strip(s, x0, y0, step); wear(s, of, x0 + 3 * step, y0 + step, 1, 2, step)
    for (const [j, [w, h]] of sizes.entries()) offer(s, x0 + 3 * step, y0 + (1 + j) * step, w * step, h * step, true, NAVY, false)
    const r = readStash(s, [iconOf(drawing(31), ['I'])]); assert.equal(r.favours, true); assert.deepEqual(seenAt(withUniques(r, s, none, icons).items, H, x0, y0), found ? [['Dolu', 3, 1]] : [], name)
  }
})
test('unique: farenin altındaki itemin zemini yeşildir, üstünü ok ve iki tuş kapatır; yine de bulunur, başka bir şey sanılmaz', () => {
  const GREEN = [6, 40, 5], H = 1440, step = 0.0487 * H, x0 = 0.283 * H, y0 = 0.242 * H, art = [gearDrawing(41, 2, 2), gearDrawing(42, 2, 3), gearDrawing(43, 1, 2)], size: [number, number][] = [[2, 3], [2, 3], [1, 2]], icons = art.map((a, i) => gearOf(a, [`F${i}`], size[i]))
  /** Ok ve yanındaki "Alt Inspect, Shift Compare" kutusu. */
  const mouse = (p: Picture, X: number, Y: number) => { put(p, blank(Math.round(1.7 * step), Math.round(0.79 * step), [20, 18, 18]), Math.round(X + step), Math.round(Y - 0.1 * step)); for (const l of [0.05, 0.42]) for (let k = 0; k < 6; k++) put(p, blank(9, 14, [190, 180, 165]), Math.round(X + (1.1 + k * 0.24) * step), Math.round(Y + l * step)); put(p, blank(Math.round(0.4 * step), Math.round(0.55 * step), [120, 215, 40]), Math.round(X), Math.round(Y)) }
  for (const favours of [true, false]) for (const [mx, my] of [[0.3, 1.7], [0.8, 0.5]] as const) for (const q of [0, 1, 2]) {
    const s = blank(H, H, [12, 11, 10]), W = Math.round(0.62 * H), bag = blank(W, H, [9, 8, 10]), [p, X, Y] = favours ? [s, x0 + 2 * step, y0 + step] : [bag, W - 0.6 * H + 2 * step, 0.5475 * H], [w, h] = size[q]!
    if (favours) strip(s, x0, y0, step); put(p, blank(Math.round(w * step), Math.round(h * step), GREEN), Math.round(X), Math.round(Y)); wear(p, art[q]!, X, Y + (q === 0 ? 0.5 * step : 0), w, q === 0 ? 2 : h, step, GREEN); if (favours) offer(s, X, Y, w * step, h * step, true); mouse(p, X + mx * step, Y + my * step)
    const start = favours ? readStash(s, [iconOf(drawing(31), ['I'])]) : { ...NONE, other: [{ x: 1.158 + (X + 3) / H, y: (Y + 3) / H, w: 0.05, h: 0.05, bag: true as const }] }, got = withUniques(start, s, { picture: bag, x: 1.158 }, icons).items.map((i) => i.names.join())
    if (q === 2) assert.ok(!got.length || got.join() === 'F2', `${favours} ${mx} ${got}`) // küçük itemin çoğu kapanabilir: yanlış ad yerine ad yok
    else assert.deepEqual(got, [`F${q}`], `${favours} ${mx} ${q}`)
  }
})
test('unique: resmi, kapladığı hücrelerden küçük olan (Focus, Quarterstaff) hücrelerin ortasında aranır', () => {
  const ds = JSON.parse(readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8')) as { bases: Record<string, { a?: string; z: [number, number] }>; uniques: Record<string, string[]>; uniqueArt: Record<string, string> }
  const sizes = cellsBy([...Object.entries(ds.uniqueArt), ['Yeni', 'x', 'Twig Focus'], ['Resimsiz', undefined]], ds.uniques, ds.bases), of = (n: string) => sizes.get(ds.uniqueArt[n]!); assert.deepEqual([of('Carrion Call'), of("Nazir's Judgement"), of("Kalandra's Touch"), sizes.get('x'), sizes.get(ds.bases['Twig Focus']!.a!)], [[2, 3], [2, 4], [1, 1], [2, 3], [2, 3]])
  const H = 1440, step = 0.0487 * H, bag = { picture: blank(Math.round(0.62 * H), H, [9, 8, 10]), x: 1.158 }, x0 = 0.283 * H, y0 = 0.242 * H
  for (const [w, h, W, T] of [[2, 2, 2, 3], [1, 4, 2, 4]] as const) for (const afford of [true, false]) {
    const art = gearDrawing(41, w, h), s = blank(H, H, [12, 11, 10]); strip(s, x0, y0, step); put(s, blank(Math.round(W * step), Math.round(T * step), NAVY), Math.round(x0 + 2 * step), Math.round(y0 + step)); wear(s, art, x0 + (2 + (W - w) / 2) * step, y0 + (1 + (T - h) / 2) * step, w, h, step); offer(s, x0 + 2 * step, y0 + step, W * step, T * step, afford, NAVY, false)
    const look = (size?: [number, number]) => seenAt(withUniques(readStash(s, [iconOf(drawing(31), ['I'])]), s, bag, [gearOf(art, ['F'], size)]).items, H, x0, y0); assert.deepEqual(look([W, T]), [['F', 2, 1]], `${w}x${h} ${afford}`); assert.deepEqual(look(), [], 'boyu bilinmezse bulunmaz')
  }
})

test('unique: benzeyen tabanların hepsi oyunun verisinde var ve resimli', () => {
  const ds = JSON.parse(readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8')) as { bases: Record<string, { a?: string }>; augments: { n: string; a?: string }[] }
  assert.deepEqual(LOOKALIKES.filter((n) => !(ds.bases[n]?.a ?? ds.augments.find((a) => a.n === n)?.a)), []); assert.equal(new Set(LOOKALIKES).size, LOOKALIKES.length)
})
test('unique: resmi sıradan bir tabanınkiyle aynı olan Unique ad almaz, öbürleri alır', () => {
  const ds = JSON.parse(readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8')) as { bases: Record<string, { a?: string }>; uniqueArt: Record<string, string> }
  const axe = ds.bases['Splitting Greataxe']!.a!, all = byPicture([...Object.entries(ds.uniqueArt), ['INCOMPLETE', axe], ['Resimsiz', undefined]], ds.bases), of = (n: string) => all.get(ds.uniqueArt[n]!)
  assert.deepEqual([of('Loreweave'), of('Caged Mammoth'), all.get(axe)], [[], [], []]); assert.deepEqual([of("Kalandra's Touch"), of('Foxshade')], [["Kalandra's Touch"], ['Foxshade']])
  assert.equal(all.get(ds.bases['Ancient Mail']!.a!)?.length, 0); assert.ok([...all.values()].filter((n) => !n.length).length < 6, 'veri tabanlara Unique resmi vermeye başlarsa fark edilsin')
  assert.deepEqual([...byPicture([['A', 'x'], ['B', 'x'], ['A', 'x'], ['C', 'y']], { T: { a: 'y' } })], [['x', ['A', 'B']], ['y', []]])
})

/** War Spoils gibi bir pencere: karanlık zemin, hücrelerin arasında ince açık çizgiler, çevresinde çerçeve. rows: envanterde ve küçük pencerede beş satır vardır. */
function grid(p: Picture, X: number, Y: number, step: number, rows = 12, light = 1, cols = 12): void {
  const s = Math.round(step), W = Math.round(cols * step), H = Math.round(rows * step), on = (v: number) => v * light
  for (let y = -s; y < H + s; y++) for (let x = -s; x < W + s; x++) dot(p, Math.round(X) + x, Math.round(Y) + y, x < -8 || y < -8 || x > W + 8 || y > H + 8 ? [on(34), on(30), on(26)] : [on(4), on(4), on(5)])
  const line = (i: number, d: number) => Math.round(i * step) + d
  for (const [d, c] of [[1, [22, 16, 9]], [0, [54, 53, 46]]] as const) { for (let i = 0; i <= cols; i++) for (let y = 0; y < H; y++) dot(p, Math.round(X) + line(i, d), Math.round(Y) + y, c.map(on)); for (let i = 0; i <= rows; i++) for (let x = 0; x < W; x++) dot(p, Math.round(X) + x, Math.round(Y) + line(i, d), c.map(on)) }
}
/** Oyun çizgileri itemlerin üstüne de soluk çizer: kullanıcının resminde item olan yerde parçalarının yarısı kadarı görünür. */
function shine(p: Picture, X: number, Y: number, step: number, cols: number, rows: number, light: number): void {
  const r = random(9), more = (x: number, y: number) => { const o = ((Math.round(Y) + y) * p.width + Math.round(X) + x) * 4; if (r() < 0.55) for (let k = 0; k < 3; k++) p.data[o + k]! += 16 * light }
  for (let i = 0; i < cols; i++) for (let y = 0; y < rows * step; y++) more(Math.round(i * step), y)
  for (let j = 0; j < rows; j++) for (let x = 0; x < cols * step; x++) more(x, Math.round(j * step))
}
const world = (W: number, H: number, seed = 5): Picture => { const p = blank(W, H, [40, 36, 30]), r = random(seed); for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) { const v = r() * 70, c = [v + 12, v + 8, v]; for (let j = 0; j < 6 && y + j < H; j++) for (let i = 0; i < 6 && x + i < W; i++) dot(p, x + i, y + j, c) } return p }
test('War Spoils: hücreleri olan pencere nerede durursa dursun çizgilerinden bulunur; envanter, sekme ve oyunun kendisi o pencere sanılmaz', () => {
  for (const H of [900, 1080, 1440]) for (const [x, y] of [[0.05, 0.2], [0.37, 0.31]] as const) for (const light of [0.6, 1, 2]) {
    const step = 0.0487 * H, p = world(Math.round(1.43 * H), H), X = Math.round(x * H), Y = Math.round(y * H); grid(p, X, Y, step, 12, light); for (const [a, b, w, h] of [[0, 0, 2, 3], [2, 0, 2, 3], [0, 3, 2, 4], [2, 3, 2, 4], [0, 7, 2, 3], [0, 10, 2, 2]] as const) wear(p, gearDrawing(a + b + 1, w, h), X + a * step, Y + b * step, w, h, step, RED); shine(p, X, Y, step, 4, 12, light)
    const at = latticeAt(p, step); assert.ok(at && Math.abs(at.x - X) <= 2 && Math.abs(at.y - Y) <= 2, `${H} ${x} ${light}: ${at?.x} ${at?.y}, ${X} ${Y} olmalı`); assert.deepEqual([at.across, at.down], [12, 12], `${H} ${x} ${light}`)
    // Küçük olanı: 8'e 5 hücre, ilk sütunda üç Tablet. Envanter de açıksa yine o bulunur
    const small = world(Math.round(2.4 * H), H), open = { x: Math.round(1.7 * H), y: Math.round(0.55 * H), across: 12, down: 5 }; grid(small, X, Y, step, 5, light, 8); for (const b of [0, 1, 2]) wear(small, gearDrawing(b + 4, 1, 1), X, Y + b * step, 1, 1, step, RED); shine(small, X, Y, step, 1, 3, light)
    for (const bag of [false, true]) { if (bag) grid(small, open.x, open.y, step, 5, light); const s = latticeAt(small, step, open); assert.ok(s && Math.abs(s.x - X) <= 2 && Math.abs(s.y - Y) <= 2, `8x5 ${H} ${x} ${light} ${bag}: ${s?.x} ${s?.y}, ${X} ${Y} olmalı`); assert.deepEqual([s.across, s.down], [8, 5], `${H} ${x} ${light} ${bag}`) }
  }
  const H = 1080, step = 0.0487 * H, bag = world(Math.round(1.43 * H), H); assert.equal(latticeAt(bag, step), null, 'oyun'); grid(bag, 700, 500, step, 5); assert.equal(latticeAt(bag, step, { x: 701, y: 499, across: 12, down: 5 }), null, 'envanter')
  const tab = world(Math.round(1.43 * H), H); grid(tab, (0.0153 - 0.2) * H, 0.1174 * H, step); assert.equal(latticeAt(tab, step), null, 'solda açık sekmenin ortaya taşan parçası'); assert.equal(latticeAt(blank(300, 300, [0, 0, 0]), step), null)
})
test('War Spoils: penceredeki Uniqueler ve yığınlar okunur, yeri doğrudur; içi boşken ve kapalıyken fiyat çıkmaz', () => {
  const H = 1440, W = 2560, step = 0.0487 * H, size = [[2, 3], [2, 3], [2, 4], [2, 2]] as const, art = size.map(([w, h], i) => thin(gearDrawing(i + 1, w, h))), gear = art.map((a, i) => gearOf(a, [`U${i}`])), at = [[0, 0], [2, 0], [0, 3], [0, 10]] as const, pics = [0, 1].map((i) => drawing(i + 31)), icons = mergeSame(pics.map((p, i) => iconOf(p, [`I${i}`])))
  const part = (p: Picture, x: number, w: number): Picture => { x = Math.round(x) & ~1; w = Math.round(w) & ~1; const q = { width: w, height: H, data: new Uint8ClampedArray(w * H * 4) }; for (let y = 0; y < H; y++) q.data.set(p.data.subarray((y * W + x) * 4, (y * W + x + w) * 4), y * w * 4); return q }
  const read = (s: Picture) => { const rx = W - 0.62 * H, bag = { picture: part(s, rx, 0.62 * H), x: rx / H }, mid = { picture: part(s, 0.2 * H, W - 0.35 * H), x: 0.2 }, left = part(s, 0, H); return withUniques(readStash(left, icons, bag, undefined, mid), left, bag, gear, mid) }
  for (const X of [410, 860]) for (const [stacks, uniques] of [[true, true], [false, true], [false, false]]) {
    const Y = 350, s = world(W, H); grid(s, X, Y, step)
    if (uniques) at.forEach(([x, y], i) => wear(s, art[i]!, X + x * step, Y + y * step, size[i]![0], size[i]![1], step, RED))
    const where = [[5, 2], [9, 7]] as const; if (stacks) where.forEach(([x, y], i) => { const a = Math.round(X + x * step) + 1, b = Math.round(Y + y * step) + 1; put(s, pics[i]!, a, b); write(s, i + 3, a, b) })
    const r = read(s), why = `${X} ${stacks} ${uniques}`; assert.deepEqual(r.window, { across: 12, down: 12 }, why); assert.deepEqual(r.items.filter((i) => !i.unique).map((i) => [i.names[0], i.count, Math.round((i.x * H - X) / step), Math.round((i.y * H - Y) / step)]).sort(), stacks ? [['I0', 3, 5, 2], ['I1', 4, 9, 7]] : [], why)
    assert.deepEqual(seenAt(r.items, H, X, Y), uniques ? at.map(([x, y], i) => [`U${i}`, x, y]) : [], why)
  }
  const none = read(world(W, H)); assert.deepEqual([none.window, none.items], [undefined, []])
  // Küçük pencere ve ilk sütunları ekipmanla dolu, açık bir envanter: envanterin çizgileri daha çok olsa da pencere bulunur, içindeki yığın ve Unique yerinde okunur
  for (const full of [0, 2, 6]) {
    const X = 860, Y = 350, s = world(W, H), bx = W - 0.6 * H, by = 0.5475 * H, why = `${full} dolu sütun`; grid(s, X, Y, step, 5, 1, 8); grid(s, bx, by, step, 5)
    for (let a = 0; a < full; a += 2) { wear(s, gearDrawing(a + 60, 2, 3), bx + a * step, by, 2, 3, step); wear(s, gearDrawing(a + 61, 2, 2), bx + a * step, by + 3 * step, 2, 2, step) }
    for (const b of [0, 1, 2]) wear(s, gearDrawing(b + 80, 1, 1), X, Y + b * step, 1, 1, step, RED); wear(s, art[3]!, X + 4 * step, Y + 2 * step, 2, 2, step, RED)
    const a = Math.round(X + 6 * step) + 1, b = Math.round(Y + step) + 1; put(s, pics[1]!, a, b); write(s, 7, a, b)
    const r = read(s); assert.deepEqual(r.window, { across: 8, down: 5 }, why); assert.deepEqual(r.items.filter((i) => !i.unique).map((i) => [i.names[0], i.count]), [['I1', 7]], why); assert.deepEqual(seenAt(r.items, H, X, Y), [['U3', 4, 2]], why)
  }
})

/** Seviyeyi hücrenin sağ altına oyundaki gibi yazar. soft: oyunun küçülttüğü ya da resmin sıkıştırdığı kadar bulanık. */
function numeral(p: Picture, text: string, X: number, Y: number, cell: number, right: number, soft: boolean): void {
  const ink = new Float32Array(cell * cell), ring = new Float32Array(cell * cell), at = (m: { w: number; h: number }, s: readonly number[], x: number, y: number) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? 0 : s[y * m.w + x]!)
  let x0 = right * cell - [...text].reduce((a, c) => a + MARKS[c as 'I']!.step * cell, 0)
  for (const c of text) {
    const m = MARKS[c as 'I']!, k = cell / (69 / 1440) / m.height, left = x0 + (m.before - m.edge) * cell, top = 0.655 * cell - k
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) for (const [to, s] of [[ink, m.ink], [ring, m.ring]] as const) { let v = 0; for (const a of [0.17, 0.5, 0.83]) for (const b of [0.17, 0.5, 0.83]) v += at(m, s, Math.floor((x + a - left) / k), Math.floor((y + b - top) / k)) / 9; to[y * cell + x] = Math.max(to[y * cell + x]!, v) }
    x0 += m.step * cell
  }
  const blur = (s: Float32Array) => (soft ? s.map((v, i) => 0.6 * v + 0.1 * ((s[i - 1] ?? 0) + (s[i + 1] ?? 0) + (s[i - cell] ?? 0) + (s[i + cell] ?? 0))) : s), a = blur(ink), b = blur(ring)
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const i = y * cell + x; dot(p, X + x, Y + y, [5, 5, 5], Math.min(1, b[i]! + a[i]!)); dot(p, X + x, Y + y, [250, 250, 250], Math.min(1, a[i]!)) }
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX']
test('War Spoils ve stash: Uncut Gem\'in seviyesi köşesindeki Roma rakamından okunur; okunamayınca bir seviye uydurulmaz', () => {
  const all = ROMAN.map((_, i) => i + 1); let read = 0, tried = 0
  for (const cell of [43, 52, 58, 69, 103]) for (const soft of [false, true]) for (const [i, text] of ROMAN.entries()) for (const right of [0.895, 0.915]) {
    const p = blank(cell + 20, cell + 20, ITEM_BG), icon = i % 2 ? drawing(i + 200) : full(i + 200); for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const o = (Math.floor(y * 104 / cell) * 104 + Math.floor(x * 104 / cell)) * 4; dot(p, 10 + x, 10 + y, [0, 1, 2].map((k) => icon.data[o + k]! * 0.75)) }
    const box = { x: 10, y: 10, w: cell, h: cell }, before = levelIn(p, box, cell, all); numeral(p, text, 10, 10, cell, right, soft); const n = levelIn(p, box, cell, all)
    tried++; if (n === i + 1) read++; assert.ok(n === null || n === i + 1, `${text} ${cell} ${soft}: ${n}`); assert.equal(before, null, `yazısız ${i} ${cell}`)
  }
  assert.ok(read > tried * 0.97, `${read} / ${tried}`)
  const names = ['Uncut Skill Gem (Level 19)', 'Uncut Skill Gem (Level 20)', 'Uncut Skill Gem (Level 3)']
  assert.deepEqual(byLevel(names, () => 20), ['Uncut Skill Gem (Level 20)']); assert.deepEqual(byLevel(names, () => null), names); assert.deepEqual(byLevel(['Chaos Orb', 'Greater Chaos Orb'], () => 1), ['Chaos Orb', 'Greater Chaos Orb'])
})
