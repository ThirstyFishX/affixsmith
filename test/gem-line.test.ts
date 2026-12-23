import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { namesInGame } from '../src/core/game-names.ts'
import { findNames, gemNamed, gemText, linesOf, supportGems, tierOf, type Line } from '../src/core/gem-line.ts'
import { parseItem } from '../src/core/parse.ts'
import type { Dataset } from '../src/core/types.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset, names = supportGems(ds.others), called = namesInGame(JSON.parse(fs.readFileSync('data/game-turkish.json', 'utf8')))
const TEAL = [128, 192, 176], PALE = [128, 144, 144], GREY = [160, 160, 160]
/** Harf yerine dikdörtgenler: [x, y, genişlik, yükseklik]. Oyundan alınmış resim kullanılmaz. */
function screen(W: number, H: number, put: { c: number[]; at: [number, number, number, number][] }[], light = 1) {
  const data = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) data.set([20, 16, 12, 255], i * 4)
  for (const { c, at } of put) for (const [x0, y0, w, h] of at) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data.set(c.map((v) => Math.min(255, v * light)), (y * W + x) * 4)
  return { width: W, height: H, data }
}
/** Bir kelime gibi duran, içi boş harfler. */
const word = (x: number, y: number, n: number, h: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => { const X = x + i * Math.round(h * 0.75), t = Math.max(2, Math.round(h * 0.14)); return [[X, y, t, h], [X, y, Math.round(h * 0.55), t]] as [number, number, number, number][] }).flat()
const strokes = (x: number, y: number, n: number, h: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => [x + i * Math.round(h * 0.36), y, Math.max(2, Math.round(h * 0.15)), h])

test('support gem adı: camgöbeği başlık bulunur; soluk ve gri yazılar, geniş camgöbeği alan ve boş ekran satır sayılmaz', () => {
  for (const [W, H] of [[1920, 1080], [2560, 1440], [1280, 720]] as const) for (const light of [0.8, 1, 1.3]) {
    const h = Math.round(H * 0.015), x = Math.round(W * 0.5), p = screen(W, H, [{ c: TEAL, at: word(x, 20, 9, h) }, { c: PALE, at: word(x, 20 + h * 2, 7, h) }, { c: GREY, at: word(x, 20 + h * 5, 12, h) }], light), at = findNames(p)
    assert.equal(at.length, 1, `${H} ${light}`); assert.ok(Math.abs(at[0]!.x0 - x) <= 1 && at[0]!.y0 === 20 && at[0]!.y1 === 19 + h)
  }
  assert.deepEqual(linesOf(screen(800, 600, [])), { lines: [], tiers: [] }); assert.equal(findNames(screen(800, 600, [{ c: TEAL, at: [[0, 0, 800, 600]] }])).length, 0)
  const many = screen(1920, 1080, [{ c: TEAL, at: Array.from({ length: 30 }, (_, i) => word(200, 20 + i * 34, 8, 16)).flat() }]); assert.equal(findNames(many).length, 4, 'en çok dört satır okunur')
  assert.equal(findNames(screen(2560, 1440, [{ c: TEAL, at: word(10, 60, 90, 14) }])).length, 0, 'ad olamayacak kadar uzun satır ötekilerin okunmasını engellemez')
})
test('kademe harf okuyarak değil, resimdeki çizgiler sayılarak bulunur; iki boyda tutmazsa söylenmez', () => {
  for (const h of [11, 15, 20, 27]) for (const n of [1, 2, 3]) { const p = screen(1200, 1080, [{ c: TEAL, at: [...word(100, 40, 6, h), ...strokes(100 + Math.round(h * 0.75) * 5 + Math.round(h * 0.55) + Math.round(h * 0.45), 40, n, h)] }]); assert.deepEqual(linesOf(p).tiers, [n, n], `${h} ${n}`) }
  assert.deepEqual(linesOf(screen(1200, 1080, [{ c: TEAL, at: word(100, 40, 9, 16) }])).tiers, [0, 0], 'kelimeyle biten ad')
  // V ve IV: ortada iki ve üç çizgi, altta birleşir
  const draw = (rows: string[]): Line => { const z = 6, w = rows[0]!.length, gray = new Uint8Array(w * rows.length * z * z).fill(255); rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') for (let i = 0; i < z; i++) for (let k = 0; k < z; k++) gray[(y * z + i) * w * z + x * z + k] = 0 })); return { width: w * z, height: rows.length * z, gray } }
  const V = ['#.....#', '#.....#', '#.....#', '.#...#.', '.#...#.', '.#...#.', '..#.#..', '..#.#..', '...#...', '...#...']
  assert.equal(tierOf(draw(V)), 5); assert.equal(tierOf(draw(V.map((r) => `#..${r}`))), 4); assert.equal(tierOf({ width: 40, height: 20, gray: new Uint8Array(800).fill(255) }), null)
})
test('okunan ad: kademe karışmaz, belirsizse boş kalır; yanlış okunan harf yalnızca başka ada benzemiyorsa bağışlanır', () => {
  const one = (text: string, tier: number | null, tr = false) => gemNamed(names, [{ text, tier }], tr ? called : undefined)[0] ?? null
  assert.ok(names.length > 600); assert.equal(one("BHATAIR'S VENGEANCE", 0), "Bhatair's Vengeance"); assert.equal(one("BHATAİR'İN İNTİKAMI", 0, true), "Bhatair's Vengeance"); assert.equal(one("BHATA1R'S VENGEANOE", 0), "Bhatair's Vengeance")
  assert.deepEqual([one('IGNITE III', 3), one('IGNITE HI', 3), one('IGNITE II', 3), one('IGNITE', 1), one('IGNITEI', 1), one('TUTUŞTUR II', 3, true)], ['Ignite III', 'Ignite III', 'Ignite III', 'Ignite I', 'Ignite I', 'Ignite III'])
  assert.deepEqual([one('IGNITE III', null), one('IGNITE', 0), one('IGNITE V', 5)], [null, null, null], 'sayısı bilinmeyen ya da olmayan kademe açılmaz')
  for (const t of ['CATEGORY:', 'Support', 'MAP CONTENT', '—', '', 'Cost Multiplier', 'Varric']) assert.equal(one(t, 0), null, t)
  // Ekranda iki ayrı gem varsa hangisi olduğu bilinmez; aynı adın iki boyu tek gem'dir
  assert.equal(gemNamed(names, [{ text: 'IGNITE II', tier: 2 }, { text: "BHATAIR'S VENGEANCE", tier: 0 }]).length, 2); assert.deepEqual(gemNamed(names, [{ text: 'IGNITE II', tier: 2 }, { text: 'Support', tier: 0 }, { text: 'IGNITE HI', tier: 2 }]), ['Ignite II'])
  // Bütün adlar kendilerine döner, iki dilde de
  const tierIn = (s: string) => { const T = / (I|II|III|IV|V)$/.exec(s)?.[1]; return T ? ['', 'I', 'II', 'III', 'IV', 'V'].indexOf(T) : 0 }
  for (const n of names) { assert.equal(one(n.toUpperCase(), tierIn(n)), n); const tr = called(n)[0]!; if (tr !== n) { const up = tr.toLocaleUpperCase('tr'), got = one(up, tierIn(up), true); /* bir gem'in kademesi Türkçede yazılıp İngilizcede yazılmayabilir */ assert.ok(got === n || called(got ?? '').includes(tr), `${tr}: ${got}`) } }
})
test('ekrandan okunan gem, kopyalanmış gem ile aynı yoldan gider', () => {
  const r = parseItem(ds, gemText("Bhatair's Vengeance")); assert.ok(!r.ok && r.why === 'unsupported'); assert.deepEqual([r.names, r.level ?? null, r.stack, r.gem?.sockets], [["Bhatair's Vengeance"], null, 1, 0])
})
