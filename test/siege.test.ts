import assert from 'node:assert/strict'
import test from 'node:test'
import { EMPTY, join, taskOf, type Board } from '../src/core/army/board.ts'
import type { Army, Stack } from '../src/core/army/fight.ts'
import { boxAt, placeOf, savedPlace, wishOf } from '../src/core/army/panel.ts'
import { planArmy } from '../src/core/army/plan.ts'
import type { Screen } from '../src/core/army/screen.ts'
import { LOOK, siegeAsked, siegeOf, siegePlace } from '../src/core/army/siege.ts'
import type { Troop } from '../src/core/army/troops.ts'
import type { Picture } from '../src/core/plates.ts'

type Color = readonly [number, number, number]
const ground = (w: number, h: number, c: Color): Picture => { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) data.set([...c, 255], i * 4); return { width: w, height: h, data } }
const box = (p: Picture, x: number, y: number, w: number, h: number, c: Color) => { for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) if (i >= 0 && j >= 0 && i < p.width && j < p.height) p.data.set(c, (j * p.width + i) * 4) }
const PLACES = Array.from({ length: 8 }, (_, i) => ({ x: (1280 + (i < 4 ? -602 : -749) + (i % 4) * 320.3) / 1440, y: ((i < 4 ? 457 : 565.5) + (i % 4) * 240) / 1440 }))
/** Uydurma savaş alanı: mancınığın kartı on'a dokuz gri kareyle çizilir. placed: tik işareti; fire: hangi yerin önünde ateş yanıyor. */
function field(H: number, o: { card?: boolean; dx?: number; dy?: number; placed?: boolean; fire?: number[] } = {}): Picture {
  const k = H / 1440, p = ground(Math.round(H * 16 / 9), H, [74, 58, 42]), { dx = 0, dy = 0 } = o
  if (o.card !== false) {
    box(p, (2 + dx) * k, (1076 + dy) * k, 126 * k, 112 * k, [90, 84, 86])
    for (let i = 0; i < LOOK.across * LOOK.down; i++) { const l = LOOK.light.slice(2 * i, 2 * i + 2), v = l === '--' ? 60 : Number(l); box(p, (2 + dx + LOOK.x + i % LOOK.across * LOOK.w) * k, (1076 + dy + LOOK.y + Math.floor(i / LOOK.across) * LOOK.h) * k, LOOK.w * k + 1, LOOK.h * k + 1, [v + 6, v - 3, v - 3]) }
    if (o.placed) { box(p, (100 + dx) * k, (1078 + dy) * k, 28 * k, 26 * k, [14, 12, 10]); box(p, (108 + dx) * k, (1086 + dy) * k, 12 * k, 8 * k, [214, 170, 60]) }
  }
  for (const i of o.fire ?? []) { const m = PLACES[i]!; box(p, (m.x * 1440 - 60 - 8) * k, (m.y * 1440 + 10) * k, 16 * k, 16 * k, [250, 150, 40]) }
  return p
}
const nobody = Array<boolean>(8).fill(false)

test('mancınık: kartı her ekran boyunda ve birkaç piksel kaymışken bulunur; kart yoksa mancınık yoktur', () => {
  for (const [H, dx, dy] of [[1440, 0, 0], [1080, 0, 0], [1600, 4, -8], [1440, -4, 10]] as const) { const s = siegeOf(field(H, { dx, dy }), PLACES, nobody); assert.equal(s?.at, null, `${H} ${dx} ${dy}`); assert.ok(Math.abs(s!.card!.x * 1440 - 2 - dx) <= 3 && Math.abs(s!.card!.y * 1440 - 1076 - dy) <= 3) }
  assert.equal(siegeOf(field(1440, { card: false }), PLACES, nobody), null); assert.equal(siegeOf(ground(2560, 1440, [90, 90, 90]), PLACES, nobody), null)
  let s = 7; const noise = field(1440, { card: false }), r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 400; i++) { const v = r() * 200; box(noise, r() * 160, 1040 + r() * 180, 8 + r() * 40, 8 + r() * 40, [v, v, v]) } assert.equal(siegeOf(noise, PLACES, nobody), null, 'başka bir resim kart sanılmaz')
})
test('mancınık: konduysa yeri bulunur, belli değilse uydurulmaz', () => {
  const on = (...i: number[]) => nobody.map((_, k) => i.includes(k))
  assert.equal(siegeOf(field(1440, { placed: true }), PLACES, on(4, 5, 7))?.at, 6, 'arkada boş kalan tek yer'); assert.equal(siegeOf(field(1440, { placed: true }), PLACES, on(4, 6, 7, 0))?.at, 5)
  for (const H of [1080, 1440]) for (const i of [5, 6]) assert.equal(siegeOf(field(H, { placed: true, fire: [i] }), PLACES, nobody)?.at, i, `önünde ateş yanan yer, ${H}`)
  assert.equal(siegeOf(field(1440, { placed: true, fire: [5, 6] }), PLACES, nobody)?.at, null, 'iki yer de olabilir'); assert.equal(siegeOf(field(1440, { placed: true }), PLACES, nobody)?.at, null); assert.equal(siegeOf(field(1440, { placed: true }), null, nobody)?.at, null); assert.equal(siegeOf(field(1440), PLACES, on(4, 5, 7))?.at, null, 'tik yoksa henüz konmamıştır')
})
test('mancınık: görev kartındaki yazı, yalnız bej harfler varsa', () => {
  const card = (c: Color | null) => { const p = ground(1200, 1200, [30, 14, 14]); if (c) for (let i = 0; i < 12; i++) box(p, 500 - 34 + i * 10, 100 + 330, 5, 12, c); return siegeAsked(p, 500, 100, 1) }
  assert.deepEqual([card([226, 200, 140]), card(null), card([200, 200, 200]), card([200, 40, 30])], [true, false, false, false])
})

const troop = (id: string, more: Partial<Troop> = {}): Troop => ({ id, n: id, f: '', p: 10, l: 100, d: 10, kinds: ['Human'], has: [], ...more }), T8 = Array.from({ length: 8 }, (_, i) => troop(`T${i}`, { l: 60 + i * 20 })), by = new Map(T8.map((t) => [t.id, t]))
const foe: Army = [...T8.slice(0, 4).map((t): Stack => ({ t, n: 12 })), null, null, null, null]
test('mancınık: planda yeri boş kalır, en çok yedi birlik girer, önü boş bırakılmaz', () => {
  for (const closed of [6, 5, 4, 7]) for (const n of [8, 5]) {
    const p = planArmy(T8.slice(0, n).map((t) => ({ t, n: 15 })), foe, n, closed); assert.equal(p.from[closed], null); assert.equal(p.army[closed], null)
    const used = p.from.filter((i) => i !== null); assert.equal(used.length, Math.min(7, n), `${closed} ${n}`); assert.equal(new Set(used).size, used.length); assert.ok(p.army[closed - 4], 'önünde biri durur')
  }
  assert.equal(planArmy(T8.map((t) => ({ t, n: 15 })), foe).from.filter((i) => i !== null).length, 8, 'mancınık yoksa sekizi de girer')
  const reserve = planArmy([...T8, troop('Güçlü', { l: 400, d: 40, p: 60 })].map((t) => ({ t, n: 15 })), foe, 8, 6); assert.ok(reserve.from.includes(8)); assert.equal(reserve.from[6], null)
})
test('mancınık: görevden savaşa hatırlanır; oyuncunun seçtiği yer, resimde görülene kadar geçerlidir', () => {
  const cells = T8.map((t) => ({ id: t.id, n: 12, sure: true, x: 0, y: 0, w: 0.1, h: 0.1 })), screen = (kind: Screen['kind'], more: Partial<Screen>): Screen => ({ kind, enemy: null, own: null, reserve: [], power: { own: null, enemy: null, placed: null }, places: null, slots: null, ...more })
  const enemy = [...cells.slice(0, 4), null, null, null, null], card = join(EMPTY, screen('mission', { enemy, siege: { at: null } }), by), own = join(card, screen('army', { own: cells }), by); assert.deepEqual(own.siege, { at: null }); assert.equal(taskOf(own, by)!.closed, 6, 'yeri bilinmiyorsa genelde durduğu yer')
  const field = (b: Board, siege?: Screen['siege']) => join(b, screen('field', { enemy, own: cells, ...(siege ? { siege } : {}) }), by); assert.equal(taskOf(field(own), by)!.closed, 6); assert.equal(taskOf(field(own, { at: 5 }), by)!.closed, 5)
  const hand: Board = { ...own, siege: { at: 4, hand: true } }; assert.equal(taskOf(field(hand, { at: null }), by)!.closed, 4); assert.equal(taskOf(field(hand, { at: 5 }), by)!.closed, 5); assert.equal(join(hand, screen('mission', { enemy, siege: { at: null } }), by).siege!.at, 4)
  const other = join(hand, screen('mission', { enemy: cells.slice(0, 8) }), by); assert.equal(other.siege, undefined, 'başka görev istemiyorsa yer kapanmaz'); assert.equal(join(own, screen('map', { own: cells }), by).siege, undefined); assert.equal(siegePlace(null), null); assert.equal(siegePlace({ at: null }), 6)
})

const game = { x: 100, y: 50, width: 1600, height: 1000 }, screens = [{ x: 0, y: 0, width: 1920, height: 1080 }, { x: 1920, y: 0, width: 1280, height: 720 }], near = (p: { x: number }) => screens[p.x < 1920 ? 0 : 1]!
test('plan kutusu: ilk yerinde açılır, sürüklendiği yeri hatırlar ve ekrandan çıkmaz', () => {
  const w = wishOf('field', { x: 30, y: 15, width: 300.4, height: 400 }, null)!; assert.deepEqual(boxAt(w, null, game, near), { x: 130, y: 65, width: 301, height: 400, moved: false })
  const at = placeOf({ x: 900, y: 450 }, game); assert.deepEqual(at, { x: 0.8, y: 0.4 }); assert.deepEqual(boxAt(w, at, game, near), { x: 900, y: 450, width: 301, height: 400, moved: true })
  assert.deepEqual(boxAt(w, at, { ...game, height: 500, x: 0, y: 0 }, near).x, 400, 'çözünürlük değişince oyunun aynı yerinde durur')
  const out = boxAt(w, { x: 1.6, y: 0.9 }, game, near); assert.ok(out.x + out.width <= 1920 && out.y + out.height <= 1080); const second = boxAt(w, { x: 2, y: 0.1 }, game, near); assert.equal(second.x, 2100, 'ikinci ekrana da taşınabilir'); assert.equal(boxAt({ ...w, box: { ...w.box, height: 5000 } }, null, game, near).height, 1080)
})
test('plan kutusu: görev kartını kapatacaksa o sefer kartın yanında açılır; bozuk ayar yok sayılır', () => {
  const keep = { x: 700, y: 300, width: 430, height: 450 }, w = wishOf('mission', { x: 1140, y: 300, width: 385, height: 400 }, keep)!; assert.equal(boxAt(w, { x: 0.8, y: 0.3 }, game, near).moved, false); assert.equal(boxAt(w, { x: 0.8, y: 0.3 }, game, near).x, 1240); assert.equal(boxAt(w, { x: 0.1, y: 0.3 }, game, near).moved, true)
  assert.deepEqual(savedPlace({ field: { x: 0.2, y: 0.3 } }, 'field'), { x: 0.2, y: 0.3 }); for (const bad of [null, undefined, 5, {}, { field: null }, { field: { x: 'a', y: 1 } }, { field: { x: 1e9, y: 0 } }, { army: { x: 0, y: 0 } }]) assert.equal(savedPlace(bad, 'field'), null)
  for (const [k, b] of [['map', { x: 0, y: 0, width: 5, height: 5 }], ['field', { x: 0, y: 0, width: 0, height: 5 }], ['field', { x: NaN, y: 0, width: 5, height: 5 }], ['field', null]] as const) assert.equal(wishOf(k, b, null), null)
})
