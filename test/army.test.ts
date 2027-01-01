import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { EMPTY, afterPlacing, changesOf, fit, isSameArmy, isSameBattle, isSameEnemy, join, powerOf, steps, taskOf, type Board, type Cell } from '../src/core/army/board.ts'
import { readNumber } from '../src/core/army/digits.ts'
import { endsOf, isEnd } from '../src/core/army/ends.ts'
import { fight, guesses, type Army, type Stack } from '../src/core/army/fight.ts'
import { createFinder, unpackLooks, type Look } from '../src/core/army/look.ts'
import { chanceOf, planArmy } from '../src/core/army/plan.ts'
import { facesOf, readScreen, type Screen } from '../src/core/army/screen.ts'
import type { Troop } from '../src/core/army/troops.ts'
import type { Picture } from '../src/core/plates.ts'
import { DIGITS } from '../src/core/stash/digit-shapes.ts'
import { readTroops } from '../src/data/troops.ts'

const packed = JSON.parse(fs.readFileSync('data/troop-looks.json', 'utf8')) as Record<string, { tr: string; card: string; round: string }>, looks = unpackLooks(packed)
const troops = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')).troops as Troop[], by = new Map(troops.map((t) => [t.id, t])), named = (n: string) => troops.find((t) => t.n === n)!
const random = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

/** Oyun ekranı yerine uydurma resimler: benekli zemin, askerin küçük resminden büyütülmüş kart, oyunun rakamları. */
function ground(width: number, height: number, tone: readonly number[], seed = 7, rough = 22): Picture {
  const data = new Uint8ClampedArray(width * height * 4), r = random(seed)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const o = (y * width + x) * 4, d = (r() - 0.5) * rough; for (let k = 0; k < 3; k++) data[o + k] = tone[k]! + d; data[o + 3] = 255 }
  return { width, height, data }
}
const dot = (p: Picture, x: number, y: number, c: readonly number[], a = 1) => { const X = Math.round(x), Y = Math.round(y); if (X < 0 || Y < 0 || X >= p.width || Y >= p.height) return; const o = (Y * p.width + X) * 4; for (let k = 0; k < 3; k++) p.data[o + k] = p.data[o + k]! * (1 - a) + c[k]! * a }
const box = (p: Picture, x: number, y: number, w: number, h: number, c: readonly number[]) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(p, x + i, y + j, c) }
/** Küçük resmi yumuşatarak büyütür. */
function blow(p: Picture, small: Uint8Array, w: number, h: number, x: number, y: number, W: number, H: number, round = false): void {
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (round && Math.hypot(i + 0.5 - W / 2, j + 0.5 - H / 2) > W / 2) continue
    const u = Math.max(0, Math.min(w - 1.001, (i + 0.5) * w / W - 0.5)), v = Math.max(0, Math.min(h - 1.001, (j + 0.5) * h / H - 0.5)), a = Math.floor(u), b = Math.floor(v), at = (q: number, s: number, k: number) => small[(s * w + q) * 3 + k]!
    dot(p, x + i, y + j, [0, 1, 2].map((k) => (at(a, b, k) * (1 - u + a) + at(a + 1, b, k) * (u - a)) * (1 - v + b) + (at(a, b + 1, k) * (1 - u + a) + at(a + 1, b + 1, k) * (u - a)) * (v - b)))
  }
}
/** Yazılan sayının ortası cx; tall: rakamın yüksekliği. Oyundaki gibi: 6 ve 8 yukarı, 3, 4, 5, 7 ve 9 aşağı taşar. gap: rakamların arası; point: binlikten sonra nokta. */
function digits(p: Picture, n: number, cx: number, top: number, tall: number, gap = 2, point = false): void {
  const all = [...String(n)].map((c) => { const t = DIGITS.templates.find((d) => d.digit === Number(c))!; let x0 = t.w, x1 = 0, y0 = t.h, y1 = 0; for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) if (t.ink[j * t.w + i]! > 0.42) { x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j); y1 = Math.max(y1, j + 1) } return { t, x0, x1, y0, y1, k: tall / 13.5 } })
  const room = point && all.length > 3 ? tall * 0.24 : 0
  let x = cx - (all.reduce((a, d) => a + (d.x1 - d.x0) * d.k + gap, -gap) + room) / 2
  for (const [i, { t, x0, x1, y0, y1, k }] of all.entries()) {
    if (room && i === all.length - 3) { box(p, x, top + tall * 0.85, tall * 0.15, tall * 0.15, [238, 232, 214]); x += room }
    const y = top - (t.digit === 6 || t.digit === 8 ? (y1 - y0 - 13) * k : 0)
    // Bir ekran pikseline düşen mürekkebin ortalaması
    const X = Math.floor(x), Y = Math.floor(y), ink = (u: number, v: number) => { const a = Math.floor(x0 + (u - x) / k), b = Math.floor(y0 + (v - y) / k); return a < x0 || a >= x1 || b < 0 || b >= t.h ? 0 : Math.min(1, Math.max(0, t.ink[b * t.w + a]!)) }
    for (let j = 0; j <= (y1 - y0) * k + 1; j++) for (let i = 0; i <= (x1 - x0) * k + 1; i++) { let s = 0; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) s += ink(X + i + (u + 0.5) / 4, Y + j + (v + 0.5) / 4); dot(p, X + i, Y + j, [238, 232, 214], s / 16) }
    x += (x1 - x0) * k + gap
  }
}
const look = (id: string): Look => looks.find((l) => l.id === id)!
const GOLD = [206, 185, 129], RED = [230, 65, 53]
function card(p: Picture, id: string | null, n: number, x: number, y: number, frame = GOLD, size = 1): void {
  const k = p.height / 1440 * size, w = Math.round(126 * k), h = Math.round(72 * k), all = Math.round(108 * k)
  box(p, x - 2, y - 2, w + 4, all + 4, frame); box(p, x - 1, y - 1, w + 2, all + 2, [6, 6, 6]); box(p, x, y, w, all, [30, 28, 26])
  if (id) { blow(p, look(id).card, 28, 16, x, y, w, h); box(p, x + 40 * k, y + 79 * k, 48 * k, 21 * k, [8, 8, 8]); digits(p, n, x + 63 * k, y + 83 * k, 13.5 * k) } else box(p, x, y, w, all, [16, 15, 15])
}
type Who = [string, number] | null
const line = (p: Picture, x: number, y: number, X: number, Y: number) => { const n = Math.ceil(Math.hypot(X - x, Y - y)); for (let i = 0; i <= n; i++) if (i % 12 < 9) dot(p, x + (X - x) * i / n, y + (Y - y) * i / n, [236, 226, 190]) }
/** Savaş alanı: düşman işaretleri, sekiz yer, köşede kendi ordu, altta iki güç sayısı. */
function field(H: number, own: Who[], enemy: Who[], more: { dx?: number; dy?: number; placed?: number; shown?: number; places?: boolean; /** Engebeli zeminde kayan işaretler: hangisi, ne kadar. */ off?: Record<number, readonly [number, number]> } = {}): Picture {
  const W = Math.round(H * 16 / 9), k = H / 1440, p = ground(W, H, [74, 58, 42]), { dx = 0, dy = 0 } = more
  const own8 = Array.from({ length: 8 }, (_, i) => ({ x: W / 2 + ((i < 4 ? -602 : -749) + (i % 4) * 320.3 + dx) * k, y: ((i < 4 ? 457 : 565.5) + (i % 4) * 240 + dy) * k }))
  if (more.places !== false) for (const m of own8) { const at = (a: number, b: number) => [m.x + (251 * a - 93 * b) * k, m.y + (194 * a + 70 * b) * k] as const, c = [at(-.5, -.5), at(.5, -.5), at(.5, .5), at(-.5, .5)]; c.forEach(([x, y], i) => line(p, x, y, ...c[(i + 1) % 4]!)) }
  enemy.forEach((e, i) => { if (!e) return; const m = own8[i % 4]!, [ox, oy] = more.off?.[i] ?? [0, 0], x = Math.round(m.x + ((i < 4 ? 245.5 : 391) - 29.5 + ox) * k), y = Math.round(m.y + ((i < 4 ? -276.5 : -382) - 29.5 + oy) * k), w = Math.round(59 * k); blow(p, look(e[0]).round, 28, 28, x, y, w, w, true); box(p, x + 3 * k, y + 62 * k, 54 * k, 25 * k, [150, 146, 138]); box(p, x + 4 * k, y + 63 * k, 52 * k, 24 * k, [12, 12, 12]); digits(p, e[1], x + 29.5 * k, y + 67 * k, 17 * k) })
  box(p, 60 * k, 1160 * k, 600 * k, 280 * k, [22, 20, 18]); own.forEach((c, i) => card(p, c?.[0] ?? null, c?.[1] ?? 0, Math.round((85 + (i % 4) * 135) * k), Math.round((1210 + Math.floor(i / 4) * 117) * k)))
  const sum = (l: Who[]) => l.reduce((a, c) => a + (c ? by.get(c[0])!.p * c[1] : 0), 0)
  // The game fits a Power into its place: up to four digits are large, five are smaller
  const power = (n: number, x: number, middle: number) => { const tall = n < 10000 ? 20 : 15.5; digits(p, n, x, (middle - tall / 2) * k, tall * k) }
  power(sum(own), 565 * k, 1185)
  for (const s of [-1, 1]) box(p, W / 2 + (122.5 * s - 60) * k, 1228 * k, 120 * k, 44 * k, s < 0 ? [60, 52, 30] : [70, 22, 20])
  power(more.placed ?? 0, W / 2 - 122.5 * k, 1250); power(more.shown ?? sum(enemy), W / 2 + 122.5 * k, 1250)
  return p
}
const told = (l: Screen['own']) => l?.map((c) => c && [c.id, c.n, c.sure])
const id = (n: string) => named(n).id
const OWN: Who[] = [[id('Faridun Spearwoman'), 7], [id('Cultist Witch'), 47], [id('Faridun Impaler'), 9], [id('Skeleton Spriggan'), 56], [id('Faridun Tormentor'), 9], [id('Ezomyte Sharpshooter'), 212], [id('Hedge Knight'), 3], [id('Feral Kin'), 89]]
const FOES: Who[] = [[id('Gemling Shieldbearer'), 23], null, [id('Gemling Shieldbearer'), 33], [id('Lost Men Brute'), 18], null, [id('Gemling Sniper'), 39], [id('Lost Men Zealot'), 16], null]
const sure = (l: Who[]) => l.map((c) => c && [...c, true])

test('ordu: verideki her askerin resmi ve sayıları var', () => {
  assert.ok(troops.length >= 70); for (const t of troops) { const l = look(t.id); assert.ok(l, t.id); assert.equal(l.card.length, 28 * 16 * 3); assert.equal(l.round.length, 28 * 28 * 3); assert.ok(t.p > 0 && t.l > 0 && t.d > 0 && t.n); assert.equal(t.odd, undefined, t.n); assert.ok(packed[t.id]!.tr, t.n) }
  assert.ok(fs.statSync('data/troop-looks.json').size < 260_000)
})
test('ordu: sayfadan asker okunur; aynı askerin rütbeleri bir kez sayılır, bilinmeyen özellik ayrı yazılır', () => {
  const troop = (who: string, name: string, tags: string[], lines: string[], power = '1,234') => `<div class="col"><img src="x/Conquerors/Portraits/Test/SmallPortrait${who}.webp"><span class="a" data-hover="?s=x">${name}</span>${tags.map((t) => `<img alt="${t}">`).join('')}Faction: <span class='colourDefault'>Ezomytes</span> Power: <span class='colourDefault'>${power}</span> Life: <span class='colourDefault'>50</span> Damage: <span class='colourDefault'>7</span>${lines.map((l) => `<img alt="FeatureIconX" a="b"/><div>${l}</div>`).join('')}</div>`
  const [a, b] = readTroops([troop('One', 'First Man', ['IconTagHuman', 'IconTagRanged', 'IconEnemyResistanceFireWeak', 'IconEnemyArmourStrong'], ['Deals Damage twice', 'Resistant to Cold', 'Sings <b>loudly</b>']), troop('One', 'First Man', [], [], '9,999'), troop('Two', 'Second &#39;Man', ['IconTagBeast'], [])].join(''))
  assert.deepEqual(a, { id: 'Test/One', n: 'First Man', f: 'Ezomytes', p: 1234, l: 50, d: 7, kinds: ['Human'], has: ['twice', 'sturdy'], ranged: 1, weak: ['fire'], odd: ['Sings loudly'] }); assert.deepEqual([b!.n, b!.p, b!.kinds, b!.odd], ["Second 'Man", 1234, ['Beast'], undefined])
  assert.deepEqual(readTroops('<html>'), [])
  // 27 December 2026: every troop on the page had the picture of the first one
  const same = [troop('One', 'First Man', [], []), troop('One', 'First Man', [], [], '9,999'), troop('One', 'Second &#39;Man', [], []), troop('One', 'New Man', [], [])].join(''), known = [{ id: 'Test/One', n: 'First Man' }, { id: 'Test/Two', n: "Second 'Man" }]
  assert.deepEqual(readTroops(same, known).map((t) => [t.id, t.n, t.p]), [['Test/One', 'First Man', 1234], ['Test/Two', "Second 'Man", 1234]], 'ortak resim tanıtmaz, ad tanıtır; bilinmeyen ada başkasının resmi verilmez')
})
test('ordu: sayılar okunur, süs ve boşluk sayı sayılmaz', () => {
  for (const tall of [10, 13.5, 21]) for (const n of [1, 7, 23, 48, 90, 212, 569, 1644, 3807]) { const p = ground(120, 40, [10, 10, 10], n, 6); digits(p, n, 60, 9, tall); const r = readNumber(p, 10, 4, 100, 34, tall); assert.equal(r?.n, n, `${tall}: ${n}`); assert.ok(r!.low > 0.42) }
  const p = ground(160, 40, [10, 10, 10], 3, 6); digits(p, 1865, 80, 9, 21); box(p, 12, 6, 14, 26, [240, 240, 240]); assert.equal(readNumber(p, 5, 4, 150, 34, 21, true)?.n, 1865)
  assert.equal(readNumber(ground(120, 40, [10, 10, 10], 5, 6), 10, 4, 100, 34, 13.5), null)
  // Binlik noktası 2'ye değer, kutunun ince çerçevesi bakılan yerin içinde kalır: yine de 56.028 olmaz
  for (const n of [2028, 2295, 1524, 2100, 1603, 2369]) { const p = ground(80, 40, [10, 10, 10], n, 4); box(p, 12, 8, 56, 1, [214, 208, 184]); box(p, 12, 8, 1, 24, [214, 208, 184]); digits(p, n, 40, 13, 13.5, 0.4, true); const r = readNumber(p, 12, 8, 56, 22, 13.5); assert.ok(r?.n === n || r?.others.some((o) => o.n === n), `${n} yerine ${r?.n}`); if (r!.gap >= 0.05) assert.equal(r!.n, n) }
})
test('ordu: birbirine değen küçük rakamlar da okunur: 6 ile 1 ve 5, 8 ile 5 ve 3 karışmaz', () => {
  // Son haritada kartlar küçük çizilir, rakamların arası bir pikselden azdır
  let clear = 0, all = 0
  for (const tall of [10.8, 13.5]) for (const n of [127, 197, 205, 313, 362, 393, 417, 448, 538, 578, 615, 644, 658, 702, 713, 791, 815, 869, 877, 885, 914, 1134, 1524, 1603]) for (const x of [40, 40.4]) {
    const p = ground(80, 30, [10, 10, 10], n, 4); digits(p, n, x, 9, tall, 0.4); const r = readNumber(p, 40 - tall * 1.75, 5, tall * 3.5, tall * 1.5, tall); all++
    const sure = !!r && r.low >= 0.42 && r.gap >= 0.05; if (sure) clear++; if (r?.n !== n) assert.ok(!sure && r?.others.some((o) => o.n === n), `${tall} ${x}: ${n} yerine ${r?.n}`)
  }
  assert.ok(clear > all * 0.9, `${clear}/${all}`)
})
test('ordu: her asker kartından ve savaş alanındaki işaretinden tanınır, başka resim asker sanılmaz', () => {
  for (const H of [1080, 1440]) for (let from = 0; from < looks.length; from += 40) {
    const k = H / 1440, some = looks.slice(from, from + 40), p = ground(Math.round(1200 * k), H, [40, 36, 30]), w = Math.round(126 * k), h = Math.round(72 * k), at = (i: number) => [Math.round((30 + (i % 8) * 140) * k), Math.round((20 + Math.floor(i / 8) * 120) * k)] as const
    some.forEach((l, i) => blow(p, l.card, 28, 16, ...at(i), w, h))
    const found = createFinder(p, looks, 'card').all(), said = some.map((l, i) => { const f = found.find((f) => Math.abs(f.x - at(i)[0]) < 5 && Math.abs(f.y - at(i)[1]) < 5); return f?.id === l.id })
    assert.ok(said.filter(Boolean).length / some.length >= 0.94, `${H}: ${some.filter((_, i) => !said[i]).map((l) => l.id).join()}`)
    const near = createFinder(p, looks, 'card'); some.forEach((l, i) => assert.equal(near.near(...at(i))?.id, l.id, l.id))
  }
  const p = ground(900, 700, [70, 60, 50]), r = random(5); for (let i = 0; i < 160; i++) box(p, r() * 860, r() * 660, 10 + r() * 60, 8 + r() * 40, [r() * 255, r() * 255, r() * 255])
  assert.deepEqual([...createFinder(p, looks, 'card').all(), ...createFinder(p, looks, 'round').all()], [])
})
test('ordu: savaş alanı tek resimden okunur: iki ordu, sekiz yer, güçler', () => {
  for (const [H, dx, dy] of [[1440, 0, 0], [1080, 0, 0], [1440, 34, -26]] as const) {
    const r = readScreen(field(H, OWN, FOES, { dx, dy }), looks)
    assert.equal(r?.kind, 'field'); assert.deepEqual(told(r!.own), sure(OWN)); assert.deepEqual(told(r!.enemy), sure(FOES)); assert.equal(r!.power.placed, 0)
    for (const [side, l] of [['own', OWN], ['enemy', FOES]] as const) assert.equal(r!.power[side], powerOf(l.map((c) => c && { id: c[0], n: c[1], sure: true }), by), side)
    r!.places!.forEach((p, i) => { assert.ok(Math.abs(p.x * 1440 - (1280 + (i < 4 ? -602 : -749) + (i % 4) * 320.3 + dx)) < 6, `${H} ${i}`); assert.ok(Math.abs(p.y * 1440 - ((i < 4 ? 457 : 565.5) + (i % 4) * 240 + dy)) < 6) })
  }
})
test('ordu: noktalı dört haneli sayılar kutusunu doldurur; baştaki 1 kesilmez, sekizi de okunur ve yazan güce uyar', () => {
  // Oyuncunun gönderdiği görev: 75.018 güç, yedisi binin üstünde. Dar yere bakınca 1.704 kesin bir 704 oluyordu
  const foes: [string, number][] = [[id('Faridun Swordsman'), 1412], [id('Faridun Spearwoman'), 1225], [id('Faridun Heavy Infantry'), 1195], [id('Faridun Butcher'), 660], [id('Ancestral Channeler'), 1760], [id('Faridun Impaler'), 1141], [id('Faridun Spearwoman'), 1613], [id('Faridun Spearwoman'), 1756]]
  for (const H of [1440, 1200, 1080]) {
    const k = H / 1440, p = ground(Math.round(H * 16 / 9), H, [24, 20, 18])
    foes.forEach(([who, n], i) => { const x = Math.round((900 + (i % 4) * 135) * k), y = Math.round((520 + (i < 4 ? 117 : 0)) * k); card(p, who, n, x, y, RED); box(p, x + 38 * k, y + 79 * k, 50 * k, 21 * k, [8, 8, 8]); digits(p, n, x + 63 * k, y + 83 * k, 13.5 * k, 0.6 * k, true) })
    digits(p, 75018, (900 + 391) * k, 477 * k, 18.5 * k, 0.6 * k, true)
    const s = readScreen(p, looks); assert.equal(s?.kind, 'mission'); assert.ok([s!.power.enemy, ...(s!.power.maybe ?? []).map((o) => o.n)].includes(75018), `${H}: güç ${s!.power.enemy}`)
    const b = join(EMPTY, s!, by); assert.deepEqual(b.enemy!.map((c) => c?.n), foes.map(([, n]) => n), `${H}`); assert.equal(powerOf(b.enemy!, by), 75018)
    s!.enemy!.forEach((c, i) => { if (c!.sure) assert.equal(c!.n, foes[i]![1], `${H}: emin ama yanlış`) })
  }
})
test('ordu: yerler görünmüyorsa düşman uydurulmaz; köşede kalan askerler ve sahadaki güç okunur', () => {
  const r = readScreen(field(1440, OWN, [], { places: false }), looks); assert.equal(r?.kind, 'field'); assert.equal(r!.places, null); assert.equal(r!.enemy, null); assert.deepEqual(told(r!.own), sure(OWN))
  const some = OWN.map((c, i) => (i === 1 || i === 5 ? null : c)), s = readScreen(field(1440, some, FOES, { placed: 640 }), looks); assert.equal(s!.power.placed, 640); assert.deepEqual(told(s!.own), sure(some))
  assert.equal(readScreen(ground(1600, 900, [60, 50, 40]), looks), null)
})
test('ordu: görev kartında üst sıra II sayılır, boş sütun yerinde kalır; ordu penceresinde yedekler ayrılır', () => {
  const p = ground(2560, 1440, [24, 20, 18]), rows = [FOES.slice(4), FOES.slice(0, 4)]
  rows.forEach((r, j) => r.forEach((c, i) => card(p, c?.[0] ?? null, c?.[1] ?? 0, 900 + i * 135, 520 + j * 117, RED))); digits(p, 1663, 900 + 397, 476, 20)
  const m = readScreen(p, looks); assert.equal(m?.kind, 'mission'); assert.deepEqual(told(m!.enemy), sure(FOES)); assert.equal(m!.power.enemy, 1663); assert.equal(m!.own, null)
  const w = ground(2560, 1440, [20, 18, 16]), wait: [string, number][] = [[id('Karui Warrior'), 10], [id('Gargoyle Demon'), 20], [id('Azak Shaman'), 11], [id('Serpent Clan'), 8], [id('Winged Horror'), 46]]
  OWN.forEach((c, i) => card(w, i === 2 ? null : c![0], c![1], 600 + (i % 4) * 135, 300 + Math.floor(i / 4) * 117)); wait.forEach((c, i) => card(w, c[0], c[1], 600 + 614 + (i % 4) * 135, 300 + Math.floor(i / 4) * 117))
  const a = readScreen(w, looks); assert.equal(a?.kind, 'army'); assert.deepEqual(told(a!.own), sure(OWN.map((c, i) => (i === 2 ? null : c)))); assert.deepEqual(told(a!.reserve), sure(wait)); assert.equal(a!.enemy, null); assert.ok(Math.abs(a!.slots![5]!.x * 1440 - 735) < 4 && Math.abs(a!.slots![5]!.y * 1440 - 417) < 4)
})

const cells = (l: Who[]): (Cell | null)[] => l.map((c) => c && { id: c[0], n: c[1], sure: true }), seen = (l: Who[]): Screen['own'] & object => l.map((c) => c && { id: c[0], n: c[1], sure: true, x: 0, y: 0, w: 0.1, h: 0.1 })
const screen = (kind: Screen['kind'], more: Partial<Screen>): Screen => ({ kind, enemy: null, own: null, reserve: [], power: { own: null, enemy: null, placed: null }, places: null, slots: null, ...more })
test('ordu: görev kartındaki düşman ordu penceresinde hatırlanır; emin olunmayan düşmana karşı plan yapılmaz', () => {
  const a = join(EMPTY, screen('mission', { enemy: seen(FOES), power: { own: null, enemy: 1663, placed: null } }), by); assert.equal(taskOf(a, by), null, 'ordu henüz bilinmiyor')
  const b = join(a, screen('army', { own: seen(OWN), reserve: seen([[id('Karui Warrior'), 10]]) as Screen['reserve'] }), by); assert.deepEqual(b.enemy, cells(FOES)); assert.equal(taskOf(b, by)!.stacks.length, 9); assert.deepEqual(taskOf(b, by)!.from, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  const doubt = (x: Partial<Cell>): Board => ({ ...b, enemy: b.enemy!.map((c, i) => (i === 0 ? { ...c!, ...x } : c)) }); for (const x of [{ sure: false }, { id: null }, { n: 0 }, { id: 'Test/New' }]) assert.equal(taskOf(doubt(x), by), null)
  // Savaş alanında yerler bulunamazsa kart kullanılır, ama yalnız gösterilen güç aynıysa
  const power = powerOf(cells(FOES), by), field = (enemy: number) => join(a, screen('field', { own: seen(OWN), power: { own: null, enemy, placed: 0 } }), by); assert.deepEqual(field(power).enemy, cells(FOES)); assert.equal(field(power + 300).enemy, null)
})
test('ordu: oyuncunun düzelttiği yer yeniden okununca kalır, başka savaşa taşınmaz', () => {
  const read = seen(FOES); read[0] = { ...read[0]!, id: null, sure: false }; const a = join(EMPTY, screen('mission', { enemy: read }), by), right: Board = { ...a, enemy: a.enemy!.map((c, i) => (i === 0 ? { id: FOES[0]![0], n: 23, sure: true, hand: { id: null, n: 23 } } : i === 1 ? { id: id('Lost Men Brute'), n: 5, sure: true, hand: null } : c)) }
  assert.deepEqual(join(right, screen('mission', { enemy: read }), by).enemy, right.enemy)
  const other = [...read]; other[2] = { ...other[2]!, n: 34 }; const b = join(right, screen('mission', { enemy: other }), by); assert.equal(b.enemy![0]!.id, null); assert.equal(b.enemy![1], null)
})
test('ordu: güç toplamı tutmazsa söylenir; fazlası Veteran ve Elite sayılır ve ordu o kadar büyütülür', () => {
  // Oyunun yazdığı Güç tam tutuyorsa net okunmayan sayı da doğrudur
  const dim = seen(FOES).map((c, i) => (c && i === 0 ? { ...c, sure: false } : c)), at = (enemy: number | null) => join(EMPTY, screen('mission', { enemy: dim, power: { own: null, enemy, placed: null } }), by).enemy![0]!.sure, right = powerOf(cells(FOES), by); assert.deepEqual([at(right), at(right + 6), at(null)], [true, false, false])
  const foes = cells(FOES), sum = powerOf(foes, by); assert.deepEqual([sum, sum + 1, Math.round(sum * 1.5), sum * 2, sum * 2.2, sum - 40, null].map((n) => fit(foes, n, by)), ['fits', 'fits', 'more', 'more', 'off', 'off', 'unknown'])
  const b: Board = { enemy: foes, own: cells(OWN), reserve: [], shown: { enemy: sum * 1.5, own: null } }, t = taskOf(b, by)!; assert.equal(t.foe, 'more'); assert.equal(t.enemy[0]!.n, 23 * 1.5); assert.equal(t.stacks[0]!.n, 7)
})
test('ordu: sahaya asker konunca eski plan sürer, başka ordu ya da başka düşman yeni savaştır', () => {
  const b: Board = { enemy: cells(FOES), own: cells(OWN), reserve: [], shown: { enemy: null, own: null } }, left = (own: Who[], enemy = FOES): Board => ({ ...b, own: cells(own), enemy: cells(enemy) })
  assert.ok(isSameBattle(b, b)); assert.ok(isSameBattle(b, left([OWN[3]!, null, OWN[0]!]))); assert.ok(isSameBattle(b, left([])))
  assert.ok(!isSameBattle(b, left([OWN[3]!, OWN[3]!]))); assert.ok(!isSameBattle(b, left([[OWN[0]![0], 6]]))); assert.ok(!isSameBattle(b, left(OWN, FOES.map((c, i) => (i ? c : null)))))
})
test('ordu: kendi kartına ya da yerlere tıklayınca etiketler kalır, başka her tıklama hepsini götürür', () => {
  const spots = [{ x: 0.1, y: 0.8, w: 0.09, h: 0.07 }, { x: 0.5, y: 0.3, w: 0.2, h: 0.15 }]
  assert.equal(afterPlacing(0.12, 0.82, spots), 0); assert.equal(afterPlacing(0.6, 0.4, spots), 1); assert.equal(afterPlacing(0.88, 0.95, spots), null); assert.equal(afterPlacing(0.12, 0.82, []), null)
})

const troop = (more: Partial<Troop>): Troop => ({ id: `Test/${JSON.stringify(more)}`, n: 'Test', f: '', p: 10, l: 100, d: 10, kinds: ['Human'], has: [], ...more }), army = (...l: (Stack | null)[]): Army => [...l, ...Array<null>(8 - l.length).fill(null)], win = (a: Army, b: Army) => chanceOf(a, b).win
test('ordu: savaş hesabı oyunun yazdığı kurallara uyar', () => {
  const man = troop({}), many = { t: man, n: 30 }, few = { t: man, n: 15 }; assert.ok(win(army(many), army(few)) > 0.95); assert.equal(win(army(few), army(many)), 0)
  /** İki orduyu eşit başlatır; özellik kazananı belirler. */
  const better = (a: Partial<Troop>, b: Partial<Troop>, why: string) => { const x = win(army({ t: troop(a), n: 20 }), army({ t: troop(b), n: 20 })); assert.ok(x > 0.85, `${why}: ${x}`) }
  better({ has: ['fire'] }, { weak: ['fire'], l: 120 }, 'zayıf olduğu element'); better({ l: 120 }, { strong: ['cold'], has: ['sturdy'], l: 40 }, 'kontrol'); better({ has: ['vsHuman'] }, { l: 120 }, 'insana karşı'); better({ has: ['shield'] }, { ranged: 1, l: 60 }, 'kalkan oku keser'); better({ has: ['sturdy'] }, { l: 105 }, 'zırhlı'); better({ has: ['twice'] }, { l: 120 }, 'iki kez vurur')
  const one = guesses(1, 3)[0]!, r = fight(army(many), army(few), one); assert.ok(r.win && r.enemyLeft === 0 && r.enemyLost[0] === 1 && r.lost[0]! > 0 && r.lost[0]! < 1)
  // Vampiric yalnız oyuncunun ordusunda işler (1.0.0b)
  const v = { t: troop({ has: ['vampiric'] }), n: 20 }; assert.ok(win(army(v, v, v), army(v, v, v)) > 0.95)
})
test('ordu: yardımcı askerin yeri önemlidir ve plan onu bulur', () => {
  const foe = army({ t: troop({ d: 12 }), n: 40 }, { t: troop({ d: 12 }), n: 40 }), fighter = { t: troop({ kinds: ['Beast'] }), n: 40 }, helper = { t: troop({ l: 30, d: 1, p: 20, ranged: 1, has: ['invigorates'] }), n: 2 }
  const plan = planArmy([helper, fighter, { t: troop({ l: 30, d: 2, p: 1 }), n: 3 }], foe), at = plan.army.findIndex((s) => s?.t === helper.t), hit = plan.army.findIndex((s) => s?.t === fighter.t); assert.equal(at, hit + 4, 'güçlendiren, vuranın tam arkasında'); assert.ok(plan.chance.win > win(army(fighter, helper), foe))
})
test('ordu: plan her birliği bir kez koyar, aynı sonucu verir ve eldeki dizilişten kötü değildir', () => {
  const stacks = OWN.map((c) => ({ t: by.get(c![0])!, n: c![1] })), foe = FOES.map((c) => c && { t: by.get(c[0])!, n: c[1] }), a = planArmy(stacks, foe), b = planArmy(stacks, foe)
  assert.deepEqual(a, b); assert.deepEqual([...a.from].sort(), [0, 1, 2, 3, 4, 5, 6, 7]); a.from.forEach((s, i) => assert.equal(a.army[i], stacks[s!]))
  assert.ok(a.chance.win >= win(stacks, foe) - 0.1); assert.equal(a.first.length, FOES.filter(Boolean).length); assert.ok(a.first[0]!.win >= a.chance.win - 0.05)
  // Yedekle birlikte en çok sekiz birlik, ve yalnız kendi askerlerinden daha iyi
  const more = planArmy([...stacks, ...['Gargoyle Demon', 'Karui Warrior', 'Faridun Heavy Infantry', 'Wardrum Kin'].map((n) => ({ t: named(n), n: 25 }))], foe), used = more.from.filter((x) => x !== null); assert.equal(new Set(used).size, used.length); assert.ok(used.length <= 8 && used.some((x) => x >= 8)); assert.ok(more.chance.win >= a.chance.win)
  // Zayıf orduya kaç katı gerektiği söylenir
  const weak = planArmy(stacks.map((s) => ({ ...s, n: Math.ceil(s.n * 0.55) })), foe); assert.ok(weak.chance.win < 0.5); assert.ok(weak.need && weak.need > 1.1 && weak.need <= 4)
})
test('ordu: oran beşer beşer yazılır, hiçbir zaman %0 ya da %100 değildir', () => { assert.deepEqual([0, 0.02, 0.31, 0.5, 0.74, 0.99, 1].map(steps), [5, 5, 30, 50, 75, 95, 95]) })

test('ordu: her tanınan askerin resmi ekrandan bir kez kesilir, sayı kutusu ve tanınmayanlar olmadan', () => {
  const p = field(1440, OWN, FOES), s = readScreen(p, looks)!, all = facesOf(p, s), ids = (c: readonly ({ id: string | null } | null)[]) => [...new Set(c.flatMap((x) => (x?.id ? [x.id] : [])))].sort()
  assert.deepEqual(all.filter((f) => !f.round).map((f) => f.id).sort(), ids(s.own!)); assert.deepEqual(all.filter((f) => f.round).map((f) => f.id).sort(), ids(s.enemy!))
  for (const f of all) { assert.equal(f.picture.data.length, f.picture.width * f.picture.height * 4); assert.deepEqual([f.picture.width, f.picture.height], f.round ? [59, 59] : [122, 62]) }
  const c = s.own!.find(Boolean)!, f = all.find((x) => x.id === c.id && !x.round)!, o = ((Math.round(c.y * 1440 + 2) + 30) * p.width + Math.round(c.x * 1440 + 2) + 40) * 4
  assert.deepEqual([...f.picture.data.subarray((30 * 122 + 40) * 4, (30 * 122 + 40) * 4 + 4)], [...p.data.subarray(o, o + 4)])
  assert.deepEqual(facesOf(p, { ...s, own: [{ ...c, id: null }, { ...c, x: 5 }], enemy: null }), [], 'kimliği belirsiz olan ve resmin dışına taşan alınmaz')
})
/** Uydurma görev kartı, sol üst köşesi x, y. tone: ekranın soluk ya da karanlık hâli. */
function mission(enemy: Who[], x: number, y: number, tone = (v: number) => v, size = 1): Picture {
  const p = ground(1500, 1440, [24, 20, 18]), rows = [enemy.slice(4), enemy.slice(0, 4)]
  rows.forEach((r, j) => r.forEach((c, i) => card(p, c?.[0] ?? null, c?.[1] ?? 0, Math.round(x + i * 135 * size), Math.round(y + j * 117 * size), RED, size))); digits(p, powerOf(enemy.map((c) => c && { id: c[0], n: c[1], sure: true }), by), x + 397 * size, y - 44 * size, 20 * size)
  for (let i = 0; i < p.data.length; i++) if (i % 4 < 3) p.data[i] = tone(p.data[i]!)
  return p
}
test('ordu: görev kartı ekranın neresinde durursa dursun ve ekran soluk ya da karanlık olsa da tam okunur', () => {
  const eight: Who[] = FOES.map((c, i) => c ?? [id(i % 2 ? 'Lost Men Zealot' : 'Gemling Sniper'), 10 + i])
  for (const [x, y] of [[505, 401], [509, 405], [514, 409], [518, 414]] as const) for (const l of [FOES, eight]) { const m = readScreen(mission(l, x, y), looks); assert.equal(m?.kind, 'mission', `${x}`); assert.deepEqual(told(m!.enemy), sure(l), `${x} ${y}`) }
  for (const [name, tone] of [['soluk', (v: number) => v * 0.55 + 60], ['karanlık', (v: number) => 255 * (v / 255) ** 1.4]] as const) { const m = readScreen(mission(FOES, 509, 405, tone), looks); assert.equal(m?.kind, 'mission', name); assert.deepEqual(m!.enemy!.map((c) => c?.id ?? null), FOES.map((c) => c?.[0] ?? null), name) }
})
test('ordu: tek birlikli görev de okunur ve birlik doğru yere konur; güç yazısı yoksa uydurulmaz', () => {
  for (const at of [0, 2, 3, 5, 7]) { const l: Who[] = Array(8).fill(null); l[at] = [id('Lost Men Brute'), 18]; const m = readScreen(mission(l, 520, 420), looks); assert.equal(m?.kind, 'mission', `${at}`); assert.deepEqual(told(m!.enemy), sure(l), `${at}`) }
  const p = ground(1500, 1440, [24, 20, 18]); card(p, id('Lost Men Brute'), 18, 520, 420, RED); let why = ''; assert.equal(readScreen(p, looks, (s) => { why = s }), null); assert.match(why, /^1 cards, 0 small/)
})
test('ordu: yedekler savaş alanından sonra unutulmaz, sonraki görevde yeniden sayılır', () => {
  const wait = seen([[id('Karui Warrior'), 10]]) as Screen['reserve'], a = join(EMPTY, screen('army', { own: seen(OWN), reserve: wait }), by), b = join(a, screen('field', { own: seen(OWN), enemy: seen(FOES) }), by)
  assert.deepEqual(b.reserve, []); const c = join(join(b, screen('field', { own: seen(OWN), enemy: seen(FOES) }), by), screen('mission', { enemy: seen(FOES) }), by); assert.deepEqual(c.reserve, a.reserve); assert.equal(c.away, undefined); assert.equal(taskOf(c, by)!.stacks.length, 9)
  assert.deepEqual(join(b, screen('army', { own: seen(OWN) }), by).reserve, [], 'ordu penceresi ne gösteriyorsa odur'); assert.ok(isSameEnemy(b, c)); assert.ok(!isSameEnemy(a, c)); assert.ok(!isSameEnemy(c, { ...c, enemy: c.enemy!.map((x, i) => (i ? x : null)) }))
})
const cell = (c: Who, sure = true): Cell | null => c && { id: c[0], n: c[1], sure }
test('ordu: savaşta ölenler sonraki görevde sayılmaz: haritadaki yeni sayılarla Güç de iner, eksik asker Veteran sanılmaz', () => {
  const fought = join(EMPTY, screen('field', { own: seen(OWN), enemy: seen(FOES), power: { own: powerOf(cells(OWN), by), enemy: powerOf(cells(FOES), by), placed: null } }), by), now = OWN.map((c, i): Who => (i === 5 ? [c![0], 90] : i === 7 ? [c![0], 40] : c))
  const next = (b: Board, l: Who[]) => join(b, screen('mission', { enemy: seen(FOES), strip: seen([l[5]!, l[7]!]) as Screen['strip'] }), by), b = next(fought, now), t = taskOf(b, by)!
  assert.equal(b.own[5]!.n, 90); assert.equal(t.own, 'fits'); assert.deepEqual(t.stacks.map((x) => x.n), now.map((c) => c![1])); assert.equal(Math.round(b.shown.own!), powerOf(cells(now), by))
  assert.equal(next(fought, OWN).shown.own, fought.shown.own, 'kimse ölmediyse Güç aynı kalır')
  // Gerçekten Veteran varsa fazlası kalanlarda da aynı oranda sayılır
  const more = taskOf(next({ ...fought, shown: { ...fought.shown, own: fought.shown.own! * 1.4 } }, now), by)!; assert.equal(more.own, 'more'); assert.ok(Math.abs(more.stacks[0]!.n - 7 * 1.4) < 1e-9)
})
test('ordu: son haritadaki görev kartı askerleri küçük çizer; yine okunur, görevin adı da kesilip alınır', () => {
  const big: Who[] = [[id('Faridun Spearwoman'), 914], [id('Bewitching Serpent'), 205], [id('Serpent Clan'), 615], [id('Faridun Impaler'), 448], [id('Cultist Archer'), 417], [id('Serpent Clan'), 815], [id('Serpent Clan'), 428], [id('Bewitching Serpent'), 393]]
  for (const l of [big, FOES]) {
    const p = mission(l, 520, 760, undefined, 0.8); for (let i = 0; i < 14; i++) if (i !== 7) box(p, 640 + i * 17, 528, 11, 23, [214, 194, 140])
    const s = readScreen(p, looks); assert.equal(s?.kind, 'mission'); assert.deepEqual(told(s!.enemy), sure(l)); assert.equal(s!.power.enemy, powerOf(l.map((c) => cell(c)), by))
    assert.ok(Math.abs(s!.card!.x * 1440 - (520 + 284 * 0.8)) < 6 && s!.card!.y * 1440 < 528 && s!.card!.y * 1440 > 480, 'kartın ortası ve üstü'); const t = s!.card!.title!; assert.ok(t && t.height >= 23 && t.height < 40 && t.width > 230 && t.width < 270, `${t?.width} ${t?.height}`)
  }
  assert.equal(readScreen(mission(FOES, 520, 760, undefined, 0.8), looks)!.card!.title, null, 'ad yoksa uydurulmaz')
})
test('ordu: görev açık değilken haritadaki şeritten kendi ordun okunur; kartın altındaki şerit yeni sayıları verir', () => {
  const strip = (p: Picture, only: (i: number) => boolean, l = OWN) => { l.forEach((c, i) => { if (only(i)) card(p, c![0], c![1], Math.round(900 + (i % 4) * 135 * 0.75), Math.round(1240 + Math.floor(i / 4) * 117 * 0.75), GOLD, 0.75) }); return p }
  const m = readScreen(strip(ground(1800, 1440, [44, 50, 46]), () => true), looks); assert.equal(m?.kind, 'map'); assert.deepEqual(m!.own!.map((c) => c?.id), OWN.map((c) => c![0]))
  const now = OWN.map((c, i): Who => (i === 7 ? [c![0], 61] : c)), s = readScreen(strip(mission(FOES, 420, 500, undefined, 0.8), (i) => i % 4 === 3, now), looks); assert.equal(s?.kind, 'mission'); assert.deepEqual(told(s!.enemy), sure(FOES)); assert.deepEqual(s!.strip!.map((c) => c.id).sort(), [OWN[3]![0], OWN[7]![0]].sort())
  const had = join(EMPTY, screen('army', { own: seen(OWN) }), by), b = join(had, screen('mission', { enemy: seen(FOES), strip: seen([now[3]!, now[7]!]) as Screen['strip'] }), by); assert.equal(b.own[7]!.n, 61); assert.equal(b.own[3]!.n, OWN[3]![1]); assert.ok(!b.stale)
  assert.ok(join(had, screen('mission', { enemy: seen(FOES), strip: seen([[id('Karui Warrior'), 5]]) as Screen['strip'] }), by).stale, 'orada başkası duruyorsa ordu yeniden okunmalı')
  const away = join(b, screen('map', { own: seen(now) }), by); assert.equal(away.enemy, null, 'görev kapandı: eski düşmana karşı plan yapılmaz'); assert.equal(taskOf(away, by), null)
})
test('ordu: ordu penceresi yedek boşken de tanınır ve hangi düşmana karşı olduğu unutulmaz', () => {
  const p = ground(2000, 1440, [30, 28, 26]); OWN.forEach((c, i) => card(p, c![0], c![1], 370 + (i % 4) * 135, 160 + Math.floor(i / 4) * 117)); const s = readScreen(p, looks); assert.equal(s?.kind, 'army'); assert.deepEqual(told(s!.own), sure(OWN)); assert.deepEqual(s!.reserve, []); assert.equal(s!.slots!.length, 8)
  const b = join(join(EMPTY, screen('mission', { enemy: seen(FOES) }), by), s!, by); assert.equal(b.met, 'mission'); assert.deepEqual(b.enemy, join(EMPTY, screen('mission', { enemy: seen(FOES) }), by).enemy); assert.ok(taskOf(b, by))
})
test('ordu: tek rakamı belirsiz sayı, yazan güç tek yolla açıklıyorsa düzeltilir; yoksa soru işareti kalır', () => {
  const sum = powerOf(FOES.map((c) => cell(c)), by), wrong = (at: number, n: number) => seen(FOES).map((c, i) => (i === at ? { ...c!, n, sure: false } : c)), read = (e: Screen['enemy']) => join(EMPTY, screen('mission', { enemy: e, power: { own: null, enemy: sum, placed: null } }), by).enemy!
  assert.deepEqual(read(wrong(5, 89))[5], cell(FOES[5]!)); assert.deepEqual(read(wrong(5, 71))[5], { ...cell(FOES[5]!, false)!, near: true }, 'iki rakam yanlışsa güçten bulunur ama soru işareti kalır'); assert.equal(read(seen(FOES).map((c, i) => (i === 5 ? { ...c!, n: 89 } : c)))[5]!.n, 89, 'açık okunan sayı değişmez')
})
test('ordu: yazan güç belirsiz sayıyı bulur; birden çok belirsiz sayı düzelse de soru işareti kalır, tuşa yeniden basınca bilinen kalır', () => {
  const l: Who[] = [[id('Faridun Impaler'), 702], [id('Hedge Knight'), 877], ...FOES.slice(2)], sum = powerOf(l.map((c) => cell(c)), by), other = (n: number, cost: number) => ({ n, cost })
  const read = (change: Record<number, Partial<NonNullable<ReturnType<typeof seen>[number]>>>, old = EMPTY) => join(old, screen('mission', { enemy: seen(l).map((c, i) => (c && change[i] ? { ...c, ...change[i] } : c)), power: { own: null, enemy: sum, placed: null } }), by)
  assert.deepEqual(read({ 0: { n: 7132, sure: false } }).enemy![0], cell(l[0]!), 'tek belirsiz sayıyı güç kesin söyler')
  assert.deepEqual(read({ 0: { n: 702, sure: false }, 1: { n: 877, sure: false } }).enemy, l.map((c) => cell(c)), 'toplam tutuyorsa hepsi doğru okunmuştur')
  const two = read({ 0: { n: 700, sure: false, or: [other(705, 0.05), other(702, 0.08)] }, 1: { n: 377, sure: false, or: [other(577, 0.05), other(877, 0.06)] } })
  assert.deepEqual(two.enemy!.slice(0, 2), [{ ...cell(l[0]!, false)!, near: true }, { ...cell(l[1]!, false)!, near: true }], 'rastlantı da olabilir: soru işareti kalır'); assert.ok(taskOf({ ...two, own: cells(OWN) }, by), 'ama plan yapılır')
  // İlk basışta fare iki kartın üstündeydi, ikincisinde başka birinin
  const first = read({ 0: { id: null, n: 0, sure: false }, 1: { id: null, n: 0, sure: false } }), second = read({ 3: { id: null, n: 0, sure: false } }, first); assert.deepEqual(second.enemy!.map((c) => c?.sure ?? null), l.map((c, i) => c && true)); assert.equal(second.enemy![3]!.id, l[3]![0])
  const elsewhere = read({ 3: { id: null, n: 0, sure: false } }, { ...first, shown: { ...first.shown, enemy: sum + 500 } }); assert.equal(elsewhere.enemy![3]!.id, null, 'başka görevin bilgisi taşınmaz')
})
test('ordu: dört sayı birden belirsizken yazan güç hepsini bulur; gücün kendisi de belirsizse askerlerle tutan alınır, hiçbiri tutmuyorsa alınmaz', () => {
  // Kullanıcının gönderdiği görev: 74.722 Güç, dördü okunamamıştı
  const l: Who[] = [[id('Ngamahu Ravager'), 553], [id('Primal Spirit'), 605], [id('Honoured Warmaster'), 846], [id('Honoured Warmaster'), 559], [id('Jade Spearwoman'), 783], [id('Tasalio Trawler'), 1704], [id('Ancestral Channeler'), 1257], [id('Jade Spearwoman'), 522]], other = (n: number, cost: number) => ({ n, cost }); assert.equal(powerOf(l.map((c) => cell(c)), by), 74722)
  const bad: Record<number, { n: number; or: { n: number; cost: number }[] }> = { 0: { n: 533, or: [other(553, 0.05), other(503, 0.09)] }, 4: { n: 743, or: [other(783, 0.04), other(713, 0.2)] }, 5: { n: 704, or: [other(1704, 0.08), other(701, 0.02)] }, 6: { n: 51257, or: [other(1257, 0.06), other(4257, 0.02)] } }
  const read = (enemy: number | null, maybe?: { n: number; cost: number }[], change = bad) => join(EMPTY, screen('mission', { enemy: seen(l).map((c, i) => (change[i] ? { ...c!, ...change[i], sure: false } : c)), power: { own: null, enemy, placed: null, ...(maybe ? { maybe } : {}) } }), by), right = l.map((c, i) => (bad[i] ? { ...cell(c, false)!, near: true } : cell(c)))
  assert.deepEqual(read(74722).enemy, right); assert.deepEqual([read(null, [other(24722, 0), other(74722, 0.03), other(74712, 0.05)]).enemy, read(null, [other(24722, 0), other(74722, 0.03)]).shown.enemy], [right, null], 'tahmin edilen güç okunmuş sayılmaz')
  // Yalnızca son haneleri belirsizse paylaştırmaya yeter
  const last = read(null, [other(74777, 0), other(74772, 0.04), other(24777, 0.2)]); assert.ok(last.enemy!.every((c) => c!.sure || c!.near)); assert.ok(Math.abs(powerOf(last.enemy!, by) - 74777) < 120); assert.equal(last.shown.enemy, null)
  for (const b of [read(null, [other(24722, 0), other(74222, 0.02)]), read(null, [other(74722, 0.3)]), read(null)]) { assert.equal(b.shown.enemy, null); assert.equal(taskOf({ ...b, own: cells(OWN) }, by), null, 'uydurma düşmana karşı plan yapılmaz') }
  // Tek başına bile toplamdan büyük olan sayı bir şey söylemez: güç yine paylaştırılır
  const b = read(74722, undefined, { 6: { n: 51257, or: [] }, 0: { n: 553, or: [] } }); assert.ok(b.enemy!.every((c) => c!.n > 0 && (c!.sure || c!.near))); assert.equal(fit(b.enemy!, 74722, by), 'fits')
})
test('ordu: planın hangi tıklamayla biteceği ekrandan bulunur: kartın çarpısı, düğmesi ve dışı; ordu penceresinin çarpısı; savaşı başlatan düğme', () => {
  const m = readScreen(mission(FOES, 509, 405), looks)!, at = (x: number, y: number, s = m) => isEnd(x / 1440, y / 1440, s.ends!)
  for (const [x, y, end] of [[509 + 60, 405 + 60, false], [509 + 284, 405 + 400, false], [509 + 284, 405 + 630, false], [509 + 284, 405 + 805, true], [509 - 130, 405 + 100, true], [509 + 700, 405 + 100, true], [509 + 284, 405 - 100, false]] as const) assert.equal(at(x, y), end, `${x} ${y}`)
  const f = readScreen(field(1440, OWN, FOES), looks)!, W = f.ends!.at[0]!; assert.ok(isEnd(W.x + 0.1, 0.96, f.ends!)); for (const c of [...f.places!, ...f.own!.filter((c) => c !== null)]) assert.ok(!isEnd(c.x, c.y, f.ends!), 'askeri ve yeri tıklamak planı götürmez')
  assert.deepEqual(endsOf(undefined), { at: [], within: null }); assert.deepEqual(endsOf({ at: [{ x: 'a' }], within: { x: 1 } }), { at: [], within: null }); assert.ok(!isEnd(0.5, 0.5, endsOf(null)))
})
test('ordu: değişiklik listesi boş yeri önce doldurur, kimseyi iki kez saymaz', () => {
  const b: Board = { ...EMPTY, own: [...OWN.slice(0, 6).map((c) => cell(c)), { id: null, n: 4, sure: false }, null], reserve: [cell([id('Karui Warrior'), 10])!, cell([id('Gargoyle Demon'), 9])!, cell([id('Hedge Knight'), 8])!] }
  assert.deepEqual(changesOf(b, [0, 1, 2, 3, 4, 5, null, null]), []); assert.deepEqual(changesOf(b, [8, 1, 2, 3, 4, 5, 0, null]), [{ in: 8, out: 7 }]); assert.deepEqual(changesOf(b, [8, 9, 10, 3, 4, 5, 2, 1]), [{ in: 8, out: 7 }, { in: 9, out: 0 }, { in: 10, out: 6 }], 'tanınmayan en son çıkar')
  const same: Board = { ...b, own: [...b.own].reverse() }; assert.ok(isSameArmy(b, same)); assert.ok(!isSameArmy(b, { ...b, reserve: b.reserve.slice(1) }))
})
test('ordu: büyük ordularda da güçlü olan kazanır, savaş yarıda kalmaz; iş gören ordu değiştirilmez', () => {
  const own = OWN.map((c) => ({ t: by.get(c![0])!, n: c![1] })), foe = FOES.map((c) => c && { t: by.get(c[0])!, n: c[1] }), up = (a: Army, k: number): Army => a.map((s) => s && { ...s, n: Math.round(s.n * k) })
  for (const k of [1, 10, 40]) { assert.ok(win(up(foe, 3 * k), up(foe, k)) > 0.95, `üç katı, ${k}`); assert.ok(win(up(foe, k), up(foe, 3 * k)) < 0.05) }
  for (const r of [0.8, 1, 1.2]) { const all = [5, 10, 20, 40].map((k) => win(up(foe, k * r), up(own, k))); assert.ok(Math.max(...all) - Math.min(...all) < 0.2, `aynı oran, dört boy: ${r}: ${all.join()}`) }
  const strong = own.map((s) => ({ ...s, n: s.n * 4 })), plan = planArmy([...strong, { t: named('Karui Warrior'), n: 30 }, { t: named('Gargoyle Demon'), n: 20 }], foe, 8); assert.ok(plan.chance.win > 0.95); assert.ok(plan.from.every((i) => i === null || i < 8), 'zaten kazanan orduya yedekten asker alınmaz')
})
test('ordu: askerler belli, sayıların birkaçı belirsizse toplam güçle plan yine yapılır; kim olduğu ya da güç belirsizse yapılmaz', () => {
  const sum = powerOf(FOES.map((c) => cell(c)), by), vague = (more: Partial<Cell>, ...at: number[]) => seen(FOES).map((c, i) => (at.includes(i) ? { ...c!, sure: false, ...more } : c)), read = (e: Screen['enemy'], power: number | null = sum) => join(join(EMPTY, screen('army', { own: seen(OWN) }), by), screen('mission', { enemy: e, power: { own: null, enemy: power, placed: null } }), by)
  for (const n of [0, 21]) { const b = read(vague({ n }, 0, 2, 5)); assert.ok(b.enemy!.every((c, i) => !c || !!c.near === [0, 2, 5].includes(i))); assert.equal(fit(b.enemy!, sum, by), 'fits', `${n}`); assert.ok(taskOf(b, by), `${n}`) }
  assert.equal(taskOf(read(vague({ n: 21 }, 0, 2, 5), null), by), null, 'toplam güç okunamadı'); assert.equal(taskOf(read(vague({ id: null }, 2)), by), null, 'kim olduğu belli değil'); assert.equal(taskOf(read(vague({ n: 30 }, 5), sum * 6), by), null, 'güç çok başka: sayılar uydurulmaz')
  assert.ok(isSameEnemy(read(vague({ n: 21 }, 0, 2)), read(vague({ n: 21 }, 0, 2))))
})
test('savaş alanı: Güç, oyunun yazdığı boydan bağımsız okunur; dört haneli büyük, beş haneli küçük yazılır', () => {
  for (const H of [1080, 1440, 1600]) for (const [placed, shown] of [[0, 1644], [7208, 32867], [78021, 81222], [903, 10450]] as const) { const s = readScreen(field(H, OWN, FOES, { placed, shown }), looks)!; assert.deepEqual([s.power.placed, s.power.enemy], [placed, shown], `${H}: ${placed} ${shown}`) }
})
test('savaş alanı: ekranın başlığının yarı yarıya örttüğü birlik ve engebede biraz kaymış işaret de okunur; numarası da kapalıysa uydurulmaz', () => {
  const foes: Who[] = [[id('Gemling Shieldbearer'), 585], [id('Gemling Sniper'), 757], [id('Lost Men Brute'), 802], [id('Gemling Shieldbearer'), 585], [id('Lost Men Zealot'), 820], [id('Gemling Sniper'), 802], [id('Lost Men Brute'), 452], [id('Lost Men Brute'), 636]]
  for (const [H, part] of [[900, 0.6], [1080, 0.5], [1440, 0.6]] as const) {
    const k = H / 1440, draw = (to: number) => { const p = field(H, OWN, foes, { off: { 4: [9, -10], 7: [23, 11] } }), x = p.width / 2 + (-602 + 391 - 29.5 + 9) * k, y = (457 - 382 - 29.5 - 10) * k; box(p, x - 60 * k, 0, 180 * k, y + to * k, [20, 17, 14]); return p }
    assert.deepEqual(told(readScreen(draw(59 * part), looks)!.enemy), sure(foes), `${H} ${part}`)
    if (H === 1080) { const e = readScreen(draw(90), looks)!.enemy![4]; assert.ok(!e || !e.sure, `${H}: ${e?.id} ${e?.n}`) }
  }
})
test('savaş alanı: çizgili yerler görünmese de düşman simgelerinden bulunur, yerler onlardan hesaplanır; iki simge yetmez', () => {
  const foes: Who[] = [['Karui/PrimalSpirit', 970], null, ['Karui/KaruiWarrior', 1988], null, ['Ezomyte/Angel', 219], ['Karui/JadeSpearwoman', 839], null, null], mine: Who[] = [['Maraketh/BewitchingSerpent', 1633], ['Maraketh/ChainedChimera', 511], ['Maraketh/FaridunButcher', 582], null, null, null, null, null]
  for (const H of [1080, 1440]) {
    const s = readScreen(field(H, mine, foes, { places: false, dx: 24, dy: -18 }), looks)!; assert.equal(s.kind, 'field'); assert.deepEqual(told(s.enemy), sure(foes), `${H}`)
    const seen = readScreen(field(H, mine, foes, { dx: 24, dy: -18 }), looks)!; s.places!.forEach((p, i) => assert.ok(Math.hypot(p.x - seen.places![i]!.x, p.y - seen.places![i]!.y) * 1440 < 6, `${H} yer ${i}`))
  }
  const few = readScreen(field(1080, mine, [foes[0]!, null, foes[2]!, null, null, null, null, null], { places: false }), looks)!; assert.equal(few.places, null); assert.equal(few.enemy, null)
})
