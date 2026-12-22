import assert from 'node:assert/strict'
import test from 'node:test'
import { DIGITS } from '../src/core/stash/digit-shapes.ts'
import { ITEM_BG } from '../src/core/stash/image.ts'
import { readAmount, shapesFor } from '../src/core/stash/number.ts'
import { iconOf, mergeSame, readStash } from '../src/core/stash/scan.ts'
import { byTier, byTierCovered } from '../src/core/stash/tier.ts'
import type { Picture } from '../src/core/plates.ts'
import { BAG, afterClick, spotsOf } from '../src/core/stash/taken.ts'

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
  const pics = [drawing(1), drawing(2), drawing(3), drawing(4)], names = ['Lavish Wombgift', 'Bronze Key', 'Chaos Orb', 'Uncut Skill Gem'], s = blank(1440, 1440, [20, 19, 17]); pics.forEach((p, i) => put(s, p, 120 + i * 82, 300))
  assert.deepEqual(readStash(s, pics.map((p, i) => iconOf(p, [names[i]!]))).items.map((i) => [i.names[0], i.count, i.sure]).sort(), [['Bronze Key', 1, true], ['Chaos Orb', 1, false], ['Lavish Wombgift', 1, true], ['Uncut Skill Gem', 1, true]])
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

test('bir item çekilince yalnızca onun fiyatı gider; başka sekmeye veya düğmeye basılınca hepsi', () => {
  const spots = [{ x: 0.1, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.15, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.3, y: 0.4, w: 0.1, h: 0.15 }], wide = 16 / 9, at = (x: number, y: number) => afterClick(x, y, wide, spots)
  assert.deepEqual([at(0.12, 0.22), at(0.1501, 0.249), at(0.39, 0.54)], [[0], [1], [2]]); assert.deepEqual(at(0.12, 0.22), [0], 'boşalan yere yeniden basmak da ötekileri götürmez')
  assert.deepEqual(at(wide - 0.3, 0.65), [], 'fiyatı olmayan envantere bırakmak'); assert.equal(afterClick(wide - 0.3, 0.65, wide, spots, true), 'gone', 'Ctrl ile envanterden stash\'e giden item bir yığını büyütebilir'); assert.deepEqual(afterClick(0.12, 0.22, wide, spots, true), [0], 'Ctrl ile stash\'ten çekmek'); for (const [x, y] of [[0.2, 0.1], [0.45, 0.5], [0.7, 0.3], [wide - 0.3, 0.2], [wide - 0.3, 0.95]] as const) assert.equal(at(x, y), 'gone', `${x} ${y}`)
  assert.equal(afterClick(0.12, 0.22, wide, []), 'gone', 'Expedition listesi ve mesajlar eskisi gibi ilk tıklamada gider')
  for (const bad of [null, 5, 'x', { x: 1 }]) assert.deepEqual(spotsOf(bad), []); assert.deepEqual(afterClick(0.5, 0.55, 1, spotsOf([{ x: 'a' }, null])), []); assert.equal(spotsOf(Array(5000).fill(spots[0])).length, 2000)
})

test('envanterin fiyatları: eşya yer değiştirince yanlış kalabilecek her fiyat gider', () => {
  const wide = 16 / 9, b = wide - 0.6, tab = [{ x: 0.1, y: 0.2, w: 0.05, h: 0.05 }, { x: 0.15, y: 0.2, w: 0.05, h: 0.05 }], bag = [{ x: b, y: 0.55, w: 0.048, h: 0.048 }, { x: b + 0.049, y: 0.55, w: 0.048, h: 0.048 }], both = [...tab, ...bag]
  const click = (x: number, y: number, ctrl = false, spots = both) => afterClick(x, y, wide, spots, ctrl)
  assert.deepEqual(click(b + 0.02, 0.57), [2], 'envanterden elle almak'); assert.deepEqual(click(b + 0.3, 0.7), [2, 3], 'envantere bir şey bırakmak: toplam artık yanlış, stash doğru')
  assert.deepEqual(click(0.12, 0.22), [0], 'stash\'ten elle almak'); assert.deepEqual(click(0.12, 0.22, true), [0, 2, 3], 'Ctrl ile envantere giden, oradaki bir yığını büyütebilir')
  assert.equal(click(b + 0.02, 0.57, true), 'gone', 'Ctrl ile stash\'e giden, oradaki bir yığını büyütebilir'); assert.equal(click(b + 0.3, 0.7, true), 'gone')
  assert.deepEqual(click(b + 0.02, 0.57, true, bag), [0], 'stash kapalıyken yalnızca o item'); assert.deepEqual(click(b + 0.3, 0.7, true, bag), []); assert.equal(click(0.3, 0.05, false, bag), 'gone')
})
