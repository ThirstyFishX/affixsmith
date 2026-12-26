import test from 'node:test'
import assert from 'node:assert/strict'
import { ALL, IN, at, colOf, placeName, rowOf } from '../src/core/temple/board.ts'
import { readConsole, refsOf, type Mark, type Seen } from '../src/core/temple/look.ts'
import { roomsOf, type RoomId } from '../src/core/temple/rooms.ts'

/** Oyunun resmi depoya girmez: konsol burada ölçülerine göre çizilir, simgeler uydurma desenlerdir. */
const KINDS = Object.keys(roomsOf(undefined)).filter((k) => k !== 'path' && k !== 'reward') as RoomId[]
const MARKS: Mark[] = [...KINDS, 'atziri' as const].map((id, n) => {
  let s = n * 7919 + 13; const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, tiles = Array.from({ length: 36 }, () => [next() * 220 + 20, next() * 220 + 20, next() * 220 + 20]), px = new Uint8ClampedArray(48 * 48 * 4)
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = tiles[Math.floor(y / 8) * 6 + Math.floor(x / 8)]!; px.set([c[0]!, c[1]!, c[2]!, Math.hypot(x - 23.5, y - 23.5) < 23 ? 255 : 0], (y * 48 + x) * 4) }
  return { id, size: 48, px }
}), REFS = refsOf(MARKS)
type Rgb = readonly [number, number, number]
const GOLD: Rgb = [100, 92, 62], GREEN: Rgb = [58, 70, 45], [UR, DR, DL, UL] = [1, 2, 4, 8]
interface Scene { width: number; height: number; places: Record<string, string>; roads: Record<string, number>; hand: (RoomId | number)[]; /** Fareyle gösterilen, daha konmamış oda. */ shadow?: Record<string, RoomId>; /** Oyunun yeşil yaktığı yerler. */ lit?: string[]; light?: number; bare?: boolean }
function draw({ width, height: H, places, roads, hand, shadow = {}, lit = [], light = 1, bare }: Scene) {
  const data = new Uint8ClampedArray(width * H * 4), sx = 0.04836 * H, sy = 0.04142 * H, x0 = width / 2 - 0.1929 * H, y0 = 0.6484 * H, k = H / 1125
  const dot = (x: number, y: number, c: Rgb) => { const X = Math.round(x), Y = Math.round(y); if (X >= 0 && Y >= 0 && X < width && Y < H) data.set([c[0] * light, c[1] * light, c[2] * light, 255], (Y * width + X) * 4) }
  for (let i = 0; i < width * H; i++) data.set([12 * light, 12 * light, 11 * light, 255], i * 4)
  /** Bir yerin içinde nokta: a harf yönünde, b sayılara karşı. */
  const on = (X: number, Y: number, a: number, b: number, c: Rgb) => dot(X + (a + b) * sx, Y + (a - b) * sy, c), floor = (X: number, Y: number, r: number, c: Rgb) => { for (let a = -r; a <= r; a += 0.006) for (let b = -r; b <= r; b += 0.006) on(X, Y, a, b, c) }
  const line = (X: number, Y: number, f: (t: number, w: number) => [number, number], from: number, to: number, c: Rgb) => { for (let t = from; t <= to; t += 0.004) for (let w = -0.012; w <= 0.012; w += 0.004) on(X, Y, ...f(t, w), c) }
  const WAYS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const
  const road = (X: number, Y: number, exits: number) => { floor(X, Y, 0.19, [32, 26, 16]); WAYS.forEach(([a, b], n) => { if (exits >> n & 1) for (const s of [-0.2, 0.2]) line(X, Y, (t, w) => [a * t + b * (s + w), b * t + a * (s + w)], 0.2, 0.5, GOLD); else line(X, Y, (t, w) => [a * (0.2 + w) + b * t, b * (0.2 + w) + a * t], -0.17, 0.17, GOLD) }) }
  const icon = (X: number, Y: number, id: Mark['id']) => { const m = MARKS.find((x) => x.id === id)!, z = 0.0382 * H; for (let y = 0; y < z; y++) for (let x = 0; x < z; x++) { const o = (Math.floor(y / z * 48) * 48 + Math.floor(x / z * 48)) * 4; if (m.px[o + 3]) dot(X - z / 2 + x, Y - z / 2 + y, [m.px[o]!, m.px[o + 1]!, m.px[o + 2]!]) } }
  const room = (X: number, Y: number, id: RoomId, tier: number, frame: Rgb) => { floor(X, Y, 0.4, [24, 22, 16]); WAYS.forEach(([a, b]) => line(X, Y, (t, w) => [a * (0.4 + w) + b * t, b * (0.4 + w) + a * t], -0.4, 0.4, frame)); icon(X, Y, id); if (tier > 1) { for (let x = 7.5; x < 26; x += 0.5) for (let y = 11; y < 21; y += 0.5) dot(X + x * k, Y + y * k, [24, 22, 16]); for (let n = 0; n < tier; n++) for (let y = 12; y < 20; y += 0.5) for (let x = 0; x < 2; x += 0.5) dot(X + (10 + n * 5.5 + x) * k, Y + y * k, [70, 150, 70]) } }
  const spot = (i: number): [number, number] => { const c = colOf(i) - colOf(IN), r = rowOf(IN) - rowOf(i); return [x0 + (c + r) * sx, y0 + (c - r) * sy] }
  if (!bare) icon(x0 + 9 * sx, y0 - 9 * sy, 'atziri')
  for (const [p, e] of Object.entries(roads)) road(...spot(at(p)), e)
  for (const [p, t] of Object.entries(places)) { const [, id, n] = /^(\D+)(\d?)$/.exec(t)!; room(...spot(at(p)), id as RoomId, Number(n || 1), GOLD) }
  for (const p of lit) { const [X, Y] = spot(at(p)); WAYS.forEach(([a, b]) => line(X, Y, (t, w) => [a * (0.42 + w) + b * t, b * (0.42 + w) + a * t], -0.42, 0.42, [18, 26, 16])) }
  for (const [p, id] of Object.entries(shadow)) room(...spot(at(p)), id, 1, GREEN)
  hand.forEach((c, n) => { const X = 0.2624 * H, Y = (0.4862 + (n - (hand.length - 1) / 2) * 0.1003) * H; if (typeof c === 'number') road(X, Y, c); else room(X, Y, c, 1, GOLD) })
  return { width, height: H, data }
}
const SCENE: Scene = {
  width: 1920, height: 1080, roads: { E9: 15, E8: 15, E7: 15, E6: UR! | DL! | UL!, E5: 15, F7: DL! | UL!, F2: DR! | UL! }, places: { D9: 'generator', C9: 'smithy2', B9: 'golem3', F5: 'synthflesh2', G2: 'architect', A2: 'currency', H7: 'gem', I9: 'key' },
  hand: [DL! | UL!, 'vault', 'generator', 'alchemy', 'spymaster'], shadow: { D5: 'corruption' },
}
const told = (s: Seen) => ({ places: Object.fromEntries(ALL.filter((i) => s.board[i] && s.board[i] !== 'path').map((i) => [placeName(i), `${s.board[i]}${s.tier[i]! > 1 ? s.tier[i] : ''}`])), roads: { ...Object.fromEntries(Object.entries(s.exits).map(([i, e]) => [placeName(Number(i)), e])) }, hand: s.hand.map((c) => (c.k === 'path' ? c.exits : c.k)) })
const want = (s: Scene) => ({ places: s.places, roads: s.roads, hand: s.hand })

test('konsol resimden okunur: odalar, kademeler, yolların açık tarafları ve kartlar', () => {
  const s = readConsole(draw(SCENE), REFS)!; assert.ok(s); assert.deepEqual(told(s), want(SCENE)); assert.deepEqual([s.unclear, s.unsure], [[], 0])
  assert.equal(s.board[at('D5')], null, 'fareyle gösterilen oda konmuş sayılmaz')
})
test('başka boyda, daha parlak ya da karanlık ekranda ve geniş ekranda aynı okunur', () => {
  for (const x of [{ width: 2560, height: 1440 }, { width: 1600, height: 900 }, { light: 1.4 }, { light: 0.7 }, { width: 2560, height: 1080 }] as Partial<Scene>[]) { const s = readConsole(draw({ ...SCENE, ...x }), REFS); assert.ok(s, JSON.stringify(x)); assert.deepEqual(told(s), want(SCENE), JSON.stringify(x)) }
})
test('oyun başlık çubuklu bir pencerede çalışınca da okunur', () => {
  for (const [bar, tone] of [[31, 32], [47, 243]] as const) {
    const g = draw(SCENE), width = g.width + 2, height = g.height + bar + 1, data = new Uint8ClampedArray(width * height * 4).fill(tone)
    for (let y = 0; y < g.height; y++) data.set(g.data.subarray(y * g.width * 4, (y + 1) * g.width * 4), ((y + bar) * width + 1) * 4)
    const s = readConsole({ width, height, data }, REFS); assert.ok(s, `${bar} piksel`); assert.deepEqual(told(s), want(SCENE), `${bar} piksel`)
  }
})
test('oyunun yeşil yaktığı boş yerler okunur, yanmıyorsa liste boştur', () => {
  const lit = ['A1', 'B1', 'G1'], hand = ['key', 'gem', 'currency'] as Scene['hand'], see = (x: Partial<Scene>) => readConsole(draw({ ...SCENE, shadow: {}, hand, ...x }), REFS)!
  for (const x of [{}, { width: 2560, height: 1440 }, { width: 2560, height: 1080 }, { light: 1.4 }] as Partial<Scene>[]) assert.deepEqual(see({ lit, ...x }).lit.map(placeName), lit, JSON.stringify(x))
  assert.deepEqual(see({}).lit, []); assert.deepEqual(see({ lit: ['A8'], shadow: { A8: 'gem' } }).lit, [], 'yalnız üstünde kart tutulan yer yeşilse ötekiler bilinmiyordur')
  assert.deepEqual(see({ lit: [...lit, 'A8'], shadow: { A8: 'gem' } }).lit.map(placeName), ['A1', 'B1', 'G1', 'A8'])
})
test('tek açık tarafı olan kart Path sayılmaz: tanınmayan bir simgedir', () => {
  const s = readConsole(draw({ ...SCENE, hand: ['key', DL!, 'gem'] }), REFS)!; assert.deepEqual([s.hand.map((c) => c.k), s.unsure], [['key', 'gem'], 1])
})
test('kart sayısı bire de altıya da çıksa okunur, kartsız konsol boş el verir', () => {
  for (const hand of [[], ['key'], ['gem', 'tablet'], [15, UR! | DL!, 'garrison', 'garrison', 'surgeon', 'legion']] as Scene['hand'][]) assert.deepEqual(told(readConsole(draw({ ...SCENE, hand }), REFS)!).hand, hand)
})
test('konsol olmayan resimden bir şey okunmaz', () => {
  const why: string[] = [], look = (s: Partial<Scene>) => readConsole(draw({ ...SCENE, ...s }), REFS, (w) => why.push(w))
  assert.equal(look({ bare: true }), null); assert.equal(look({ roads: {} }), null); assert.deepEqual(why, ['no console', 'no way in'])
  const width = 1280, height = 720, data = new Uint8ClampedArray(width * height * 4); let s = 5; for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : (s = (s * 1103515245 + 12345) % 2147483648) >> 16 & 255
  assert.equal(readConsole({ width, height, data }, REFS), null)
})
test('tanınmayan oda tahmin edilmez, yeri söylenir', () => {
  const s = readConsole(draw({ ...SCENE, places: { ...SCENE.places, D9: 'surgeon' } }), REFS.filter((r) => r.id !== 'surgeon'))!; assert.equal(s.board[at('D9')], null); assert.deepEqual(s.unclear.map(placeName), ['D9'])
})
