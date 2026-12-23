import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { gaps, paperOf, recognize } from '../src/core/compare.ts'
import { readListing } from '../src/core/listings.ts'
import { originOf, place, rangeOf, rollOf } from '../src/core/origin.ts'
import { candidatesOf, parseItem } from '../src/core/parse.ts'
import { beside } from '../src/core/place.ts'
import { findPlates, textOf } from '../src/core/plates.ts'
import { createMatcher, distance, gemIn, unsure } from '../src/core/rewards.ts'
import { atLeast, skillOf } from '../src/core/skill.ts'
import type { Dataset, ModDef } from '../src/core/types.ts'
import { readRuneshapes } from '../src/data/build.ts'

const ds: Dataset = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8'))

test('yetenek soketleri: level 10 ve 15\'te artar, seviye yazmıyorsa uydurulmaz', () => {
  assert.deepEqual([1, 9, 10, 14, 15, 17, 20].map((l) => atLeast(`Grants Skill: Level ${l} Malice`)!.n), [2, 2, 3, 3, 4, 4, 4])
  assert.equal(atLeast('Grants Skill: Spear Throw'), null); assert.deepEqual(skillOf('Grants Skill: Level 18 Power Siphon'), [18, 'Power Siphon']); assert.equal(skillOf('+5 to Strength'), null)
  for (const n of ['Power Siphon', 'Mana Drain', 'Malice', 'Firebolt', 'Explosive Shot', 'Blasphemy', 'Cast on Critical']) assert.match(ds.skillArt[n] ?? '', /^SkillIcons\//, n)
})
/** Sitenin gerçek yanıtının biçimi: yetenek hem grantedSkills'te hem takılı gem gibi socketedItems'ta durur. */
test('ilan: yeteneğin gerçek soket sayısı okunur, yetenek rün sayılmaz', () => {
  const l = readListing({ id: 'x'.repeat(64), listing: { account: { name: 'Deneme#0000' }, price: { amount: 1, currency: 'divine' } }, item: {
    name: '', typeLine: 'Wand', baseType: 'Wand', rarity: 'Rare', ilvl: 80, sockets: [{ type: 'rune' }], explicitMods: [], grantedSkills: [{ name: 'Grants Skill', values: [['Level 18 Power Siphon', 25]] }, { name: 'Grants Skill', values: [['Level 20 Malice', 25]] }],
    socketedItems: [{ typeLine: 'Power Siphon', gemSockets: ['W', 'W', 'W', 'W', 'W'], frameTypeId: 'Gem' }, { typeLine: 'Iron Rune' }] } })!
  assert.deepEqual(l.mods.filter((m) => m.kind === 'skill').map((m) => [m.text, m.sockets]), [['Grants Skill: Level 18 Power Siphon', { n: 5, sure: true }], ['Grants Skill: Level 20 Malice', { n: 4, sure: false }]])
  assert.deepEqual(l.runes, ['Iron Rune'])
})
test('kaynak ve zar: satırı ekleyen eşya ve zarın aralıktaki yeri', () => {
  assert.deepEqual([place(5, 0, 10), place(0, 0, 10), place(12, 0, 10)], [0.5, 0, 1]); assert.equal(rollOf(['+35(30-40) to maximum Life']).length, 1)
  const on = { base: 'Vile Robe', runes: [] as string[], corrupted: true }
  assert.ok(originOf(ds, on, { kind: 'desecrated', text: '+94 to maximum Energy Shield' })?.art.length); assert.equal(originOf(ds, on, { kind: 'explicit', text: '+5 to Strength' }), null)
})
const ITEM = ['Item Class: Body Armours', 'Rarity: Rare', 'Corpse Keep', 'Vile Robe', '--------', 'Energy Shield: 300', '--------', 'Item Level: 80', '--------', '{ Enhancement }', '15% of Damage taken Recouped as Mana (enchant)', '--------', '{ Prefix Modifier "Unfaltering" (Tier: 1) — Defences }', '88(80-91)% increased Energy Shield', '{ Suffix Modifier "of the Salamander" (Tier: 6) — Elemental, Fire, Resistance }', '+18(16-20)% to Fire Resistance'].join('\n')
test('karşılaştırma: enchant bir kez yazılır, fark işaretiyle gelir', () => {
  const r = parseItem(ds, ITEM); assert.ok(r.ok); const p = paperOf(r.item, [], () => 'P1', [])
  assert.deepEqual(p.mods.filter((m) => /Recouped/.test(m.text)).map((m) => m.kind), ['enchant'])
  const own = { ...p, mods: p.mods.map((m, i) => ({ ...m, stat: `explicit.stat_${i}` })) }, g = gaps(own, { ...own, mods: own.mods.map((m) => ({ ...m, text: m.text.replace('88', '80') })) })
  assert.ok([...g.mods.values()].some((x) => x.by === 8 || x.by === -8), JSON.stringify([...g.mods.values()]))
})
test('yan pencere her zaman ekranda kalır', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 }
  for (const x of [0, 700, 1440]) for (const off of [undefined, { dx: 9000, dy: 50 }, { dx: -5000, dy: -900 }]) { const b = beside({ x, y: 80, width: 480, height: 900 }, area, 640, 500, off); assert.ok(b.x >= 0 && b.x + b.width <= 1920 && b.y >= 0 && b.y + b.height <= 1040, JSON.stringify([x, off, b])) }
})

/**
 * 5 simge ve onlara yaklaşan uzun bir ad, 19 Aralık 2026 listesinin ölçüleriyle (1440 yükseklikte simge 46, aralık 54, kelime arası 10 piksel).
 * near: son simge ile yazı arası; split: simge, küçük ekranda olduğu gibi parçalı.
 */
function tight(H: number, near: number, split = false) {
  const k = H / 1440, u = (v: number) => Math.round(v * k), data = new Uint8Array(H * H * 4), fill = (x0: number, y0: number, x1: number, y1: number, c: number[]) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.set([...c, 255], (y * H + x) * 4) }, INK = [40, 34, 30]
  fill(0, 0, H, H, [60, 55, 45])
  const words = [21, 80, 34, 22, 187], text = u(337 + near), right = text + u(words.reduce((a, b) => a + b) + 40)
  for (let r = 0; r < 4; r++) {
    const y = u(203 + r * 63); fill(u(69), y, right + u(11), y + u(52), [205, 190, 165])
    for (let i = 0; i < 5; i++) { const x = u(76 + i * 54); if (split) { fill(x + u(6), y + u(9), x + u(28), y + u(28), INK); fill(x + u(38), y + u(33), x + u(45), y + u(47), INK) } else for (const [a, b, c, d] of [[0, 4, 46, 6], [0, 46, 46, 48], [0, 4, 2, 48], [44, 4, 46, 48], [10, 12, 36, 40]] as const) fill(x + u(a), y + u(b), x + Math.max(u(a) + 1, u(c)), y + Math.max(u(b) + 1, u(d)), INK) }
    let x = text; for (const w of words) { for (let a = 0; a < u(w); a += u(9)) fill(x + a, y + u(17), x + Math.min(u(w), a + u(5)), y + u(35), INK); x += u(w + 10) }
  }
  return { img: { width: H, height: H, data }, text }
}
test('uzun ödül adı son simgeye yaklaşınca simgeler yazı sanılmaz (3x Greater Orb of Transmutation)', () => {
  for (const [H, near] of [[2160, 17], [1440, 200], [1440, 23], [1440, 17], [1200, 17], [1080, 33], [1080, 17], [900, 17]] as const) for (const split of [false, true]) {
    const { img, text } = tight(H, near, split), p = findPlates(img); assert.equal(p.length, 4); for (const r of p) assert.ok(Math.abs(r.textX - text) <= 1, `${H} ${near} ${split}: ${r.textX}, yazı ${text}`)
  }
  // "Skill Level 20: Remnants of Kalguur": çerçeveyle yazı arası 6 piksel, iki kelimenin arasından dar; ilk kelime simgeye sayılıp kaybolmaz
  for (const [H, near] of [[2160, 7], [1440, 7], [1200, 8], [1080, 8]] as const) { const { img, text } = tight(H, near), p = findPlates(img); assert.equal(p.length, 4); for (const r of p) assert.ok(Math.abs(r.textX - text) <= 1, `${H} ${near}: ${r.textX}, yazı ${text}`) }
})

/** Koyu sayfada açık şeritler; her şeridin solunda simge, sağında yazı yerine koyu çubuklar. */
function sheet(rows: number, gain = 1) {
  const W = 1080, H = 1080, data = new Uint8Array(W * H * 4).fill(255), dot = (x: number, y: number, r: number, g: number, b: number) => data.set([r, g, b].map((v) => Math.min(255, Math.round(v * gain))), (y * W + x) * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, 60, 55, 45)
  for (let i = 0; i < rows; i++) for (let y = 0; y < 46; y++) for (let x = 0; x < 580; x++) { const ink = (x < 40 && x > 6 && y > 6 && y < 40 && (x + y) % 9 < 3) || (x > 330 && x < 572 && y > 15 && y < 31 && x % 12 < 4); dot(60 + x, 180 + i * 56 + y, ...(ink ? [40, 34, 30] : [205, 190, 165]) as [number, number, number]) }
  return { width: W, height: H, data }
}
/** Yedi runelu ödül: simgeler üstte, yazı altta tek satır; hemen üstünde listenin aynı renkteki başlığı. Yazının ince çizgileri soluk. */
function alone(H: number, light: number) {
  const data = new Uint8Array(H * H * 4).fill(255), u = (n: number) => Math.round((n * H) / 1080), fill = (xa: number, ya: number, xb: number, yb: number, c: readonly number[]) => { for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) data.set(c.map((v) => Math.min(255, Math.round(v * light))), (y * H + x) * 4) }
  fill(0, 0, H, H, [18, 18, 18]); fill(u(40), u(150), u(548), u(178), [172, 152, 128]); fill(u(40), u(178), u(548), u(182), [128, 112, 96]); fill(u(40), u(182), u(548), u(258), [226, 212, 190])
  for (let i = 0; i < 7; i++) { const x = u(46 + i * 36); fill(x, u(186), x + u(32), u(218), [60, 45, 35]); fill(x + u(4), u(190), x + u(28), u(214), [215, 195, 165]) }
  const text = u(348), end = u(540); for (let x = text, i = 0; x < end; x += u(9), i++) { if (i % 8 === 7) continue; const thin = i % 8 > 1 && x < end - u(12); fill(x, u(230), Math.min(end, x + u(5)), u(246), thin ? [112, 98, 84] : [40, 34, 30]) }
  return { img: { width: H, height: H, data }, text }
}
test('yedi runelu ödül (Cadigan\'s Epiphany): başlık şeride yapışsa da yazının başı kesilmez', () => {
  for (const H of [720, 900, 1080, 1440]) for (const light of [0.8, 1, 1.15]) { const { img, text } = alone(H, light), p = findPlates(img); assert.equal(p.length, 1, `${H} ${light}`); assert.ok(p[0]!.textX <= text + 1, `${H} ${light}: yazı ${text}, okunan ${p[0]!.textX}`); assert.ok(p[0]!.textY0 >= H * 0.2, 'yalnızca yazının satırı') }
})
test('ödül satırları: şeritler sayılır, yazının yeri bulunur; boş veya başka ekranda satır uydurulmaz', () => {
  for (const n of [1, 3, 6, 11]) { const p = findPlates(sheet(n)); assert.equal(p.length, n); assert.ok(p.every((r, i) => !i || r.y0 > p[i - 1]!.y1)); const t = textOf(sheet(n), p[0]!); assert.ok(t.height >= 30 && t.width > 150 && t.gray.length === t.width * t.height) }
  assert.equal(findPlates(sheet(4, 0.75)).length, 4, 'koyu ekran'); assert.equal(findPlates(sheet(0)).length, 0)
  // Bright ground next to the list, wider than its strips
  const lit = (n: number) => { const s = sheet(n), data = s.data.slice(), strips = findPlates(s), far = Math.max(...strips.map((p) => p.x1)) + 12; for (let y = 0; y < s.height; y++) for (let x = far; x < s.width; x++) data.set([214, 200, 170, 255], (y * s.width + x) * 4); return { ...s, data } }
  for (const n of [2, 6]) assert.equal(findPlates(lit(n)).length, n, 'açık renkli zemin')
  const noise = { width: 600, height: 600, data: Uint8Array.from({ length: 600 * 600 * 4 }, (_, i) => (i * 7919) % 256) }; assert.ok(findPlates(noise).length <= 1)
})
test('ödül adı: okuma hataları düzelir, emin olunmayan satır boş kalır, okunamayan adet 1 sayılmaz', () => {
  const m = createMatcher(ds.runeshapes.map((r) => r.n), ds.runeshapes)
  assert.deepEqual(m('6x Blacksmith’s Whetstone'), { stack: 6, name: "Blacksmith's Whetstone" }); assert.deepEqual(m('3X Greater Chaos orb'), { stack: 3, name: 'Greater Chaos Orb' }); assert.deepEqual(m('lx Vorana‘s Saqa'), { stack: 1, name: "Vorana's Saga" })
  assert.deepEqual(m('1X Thaumaturgic Flux (Level 18)'), { stack: 1, name: 'Thaumaturgic Flux (Level 18)' }); assert.equal(m('x Thaumaturgic Flux (Level 12)')?.name, 'Thaumaturgic Flux (Level 12)')
  for (const x of ['', '???', 'zzz qqq', '4x', 'Undiscovered |']) assert.equal(m(x), null, x)
  assert.equal(m('Blacksmith’s Whetstone')?.stack, null); assert.equal(distance('kitten', 'sitting'), 3); assert.equal(distance('abc', 'xyz', 1), 2)
  for (const r of ds.runeshapes) assert.equal(m(`${r.q}x ${r.n}`)?.name, r.n, r.n)
})
test('Runeshape listesi: sayfadan okunur, veride tam', () => {
  const card = (name: string, cls: string, runes: string[]) => `<div class="col"><div class="d-flex justify-content-between"><div><span><a class="${cls}" href="x">${name}</a>  </span> <span class="small">Lv78+</span></div><div>43</div></div><div>${runes.map((r) => `<a href="${r}_Rune"><img/></a>`).join('')}</div></div>`
  const page = `<div id="RuneshapeCombinations">${card("Medved's Boon", 'questitem QuestItem', ['Rage', 'Wisdom'])}${card('Divine Orb</a> x10 <a>', 'item_currency', ['Death', 'Soul'])}</div><div id="Alloys" class="tab-pane"><div class="col">${card('Yanlış', '', ['Rage'])}</div>`
  assert.deepEqual(readRuneshapes(page), [{ n: "Medved's Boon", q: 1, l: [78, null], r: ['Rage', 'Wisdom'], quest: 1 }, { n: 'Divine Orb', q: 10, l: [78, null], r: ['Death', 'Soul'] }]); assert.deepEqual(readRuneshapes('boş'), [])
  assert.ok(ds.runeshapes.length >= 300); assert.equal(ds.runeshapes.filter((r) => r.quest).length, 4); assert.ok(ds.runeshapes.every((r) => r.r.length >= 2 && r.q > 0 && r.l[0] > 0))
})

test('ilandaki item kendi itemin gibi tanınır: mod, dolu yerler, hibrit tek mod sayılır, toplanan satır iki modu söyler', () => {
  const line = (text: string, stat: number, kind: string, ...mods: { name: string; tier: string }[]) => ({ description: text, hash: `stat.${kind}.stat_${stat}`, mods: mods.map((m) => ({ ...m, magnitudes: [] })) })
  const base = 'Vile Robe', all = candidatesOf(ds, ds.bases[base]!), num = (d: ModDef, i = 0) => Math.abs(d.h![i]!), says = (d: ModDef) => d.x.replace(/\(([\d.]+)-[\d.]+\)/g, '$1').split('\n')
  const find = (re: RegExp) => all.find((d) => re.test(d.x) && d.h?.length === d.x.split('\n').length)!, life = find(/^\+\(\d+-\d+\) to maximum Life$/), hybrid = find(/increased Energy Shield\n\+.*Life$/), fire = find(/% to Fire Resistance$/), es = find(/^\(\d+-\d+\)% increased Energy Shield$/)
  const raw = (item: object) => readListing({ id: 'x', listing: { account: { name: 'a#1' } }, item: { name: 'Torment Keep', typeLine: base, baseType: base, rarity: 'Rare', ilvl: 80, corrupted: true, sockets: [{}, {}], socketedItems: [{ typeLine: 'Greater Iron Rune' }], ...item } })!
  const l = raw({ fracturedMods: [line(says(fire)[0]!, num(fire), 'fractured', { name: fire.n, tier: 'S3' })], explicitMods: [line(says(hybrid)[0]!, num(hybrid), 'explicit', { name: es.n, tier: 'P4' }, { name: hybrid.n, tier: 'P2' }), line(says(hybrid)[1]!, num(hybrid, 1), 'explicit', { name: hybrid.n, tier: 'P2' }), line(says(life)[0]!, num(life), 'explicit', { name: life.n, tier: 'P5' })] })
  const p = recognize(ds, l)
  assert.deepEqual([p.slots!.p.used, p.slots!.s.used, p.slots!.p.max], [3, 1, 3]); assert.equal(p.mods.find((m) => m.kind === 'fractured')!.def, fire); assert.ok(p.mods.some((m) => m.def === life) && p.mods.some((m) => m.def === hybrid))
  assert.equal(p.mods.find((m) => m.from?.length === 2)!.def, undefined); assert.ok(p.tiers!.get(life)!.of > 3); assert.deepEqual([p.sockets, p.runes, p.flags], [2, ['Greater Iron Rune'], ['Corrupted']])
  for (const odd of [raw({ baseType: 'Yeni Taban', explicitMods: [] }), raw({ rarity: 'Unique' }), raw({ explicitMods: [line('bilinmeyen mod', 1, 'explicit', { name: 'Yok', tier: 'P1' })] })]) assert.ok(recognize(ds, odd).mods.every((m) => !m.def), 'tanınmayan şey kartı bozmaz')
})
test('unique: tier yerine aralık yazılır; gereksinim ve DPS iki kartta da aynıdır', () => {
  assert.deepEqual([rangeOf(['97(80-100)% more Spell Damage']), rangeOf(['Adds 5(3-6) to 10(8-12) Fire Damage', '+3 to Level of all Spell Skills']), rangeOf(['-15(-20--10)% to Fire Resistance']), rangeOf(['+3(3-3) to Strength'])], [['80–100'], ['3–6', '8–12'], ['-20…-10'], []])
  const mod = (description: string, ...range: [string, string][]) => ({ description, hash: 'stat.explicit.stat_1', mods: [{ name: '', tier: '', magnitudes: range.map(([min, max]) => ({ min, max })) }] })
  const l = readListing({ id: 'x', listing: { account: { name: 'a#1' } }, item: { name: 'Deneme', typeLine: 'Heavy Bow', baseType: 'Heavy Bow', rarity: 'Unique', ilvl: 80,
    properties: [{ name: '[Physical] Damage', values: [['10-30', 1]] }, { name: '[Fire] Damage', values: [['20-20', 1]] }, { name: 'Attacks per Second', values: [['1.50', 1]] }],
    requirements: [{ name: 'Level', values: [['65', 0]] }, { name: '[Dexterity|Dex]', values: [['121', 0]] }], explicitMods: [mod('97% more Spell Damage', ['80', '100']), mod('+30 to Intelligence', ['30', '30'])] } })!
  assert.equal(l.needs, 'Level 65, 121 Dex'); assert.deepEqual(l.props.slice(-3), ['DPS: 60', 'Physical DPS: 30', 'Elemental DPS: 30'])
  assert.deepEqual(l.mods.map((m) => [m.range, m.roll?.map((x) => Math.round(x * 100))]), [[['80–100'], [85]], [undefined, undefined]])
  const own = parseItem(ds, ['Item Class: Bows', 'Rarity: Unique', 'Deneme', 'Heavy Bow', '--------', 'Physical Damage: 10-30', 'Attacks per Second: 1.50', '--------', 'Requires: Level 65, 121 (unmet) Dex', '--------', 'Item Level: 80', '--------', '{ Unique Modifier }', '+50(40-60) to maximum Life'].join('\n')); assert.ok(own.ok)
  const p = paperOf(own.item, [], () => null, []); assert.equal(p.needs, 'Level 65, 121 Dex'); assert.deepEqual(p.mods.map((m) => m.range), [['40–60']]); assert.ok(p.props.includes('DPS: 30') && !p.props.some((x) => x.startsWith('Physical DPS')))
  assert.equal(gaps(p, l).props.get('DPS: 30')?.by, -30)
})
test('ödül adı: önünde simge kırıntısı olan satır da okunur, kısa bir ad araya girmez', () => {
  const m = createMatcher([...ds.runeshapes.flatMap((r) => [r.n, ...r.r]), ...Object.keys(ds.currencies)], ds.runeshapes)
  // Kullanıcının ekranından okunan satırlar
  for (const t of ['IES ky AF [5] 3x Greater Orb of Transmutation', 'EES NF [5] 3x Greater Orb of Transmutation', '3 3x Greater Orb of Transmutation', '59 3x Greater Orb of Transmutation |']) assert.deepEqual(m(t), { stack: 3, name: 'Greater Orb of Transmutation' }, t)
  for (const t of ['EE 2 [6 3x Greater orb of Augmentation', 'J Bi IF] 6) 3x Greater orb of Augmentation']) assert.deepEqual(m(t), { stack: 3, name: 'Greater Orb of Augmentation' }, t)
  for (const t of ['Rare Unique Item |', 'Rare Unique item J', 'Rare Unique teem |f']) assert.equal(m(t)?.name, 'Rare Unique Item', t)
  assert.deepEqual(m(['5x Greater Orb of Augmentation', '3x Greater Orb of Augmentation']), { stack: 3, name: 'Greater Orb of Augmentation' }, 'oyunun verdiği adet seçilir')
  // Oyunun vermediği bir adet uydurulmaz
  assert.equal(m('IES ky AF [5] 77x Greater Orb of Transmutation'), null); assert.equal(m('IES ky AF [5] 3x bambaşka bir şey'), null)
})
test("ödül adedi: ince 1 kaybolduysa satıra ikinci kez bakılır; oyunun vermediği adet yazılmaz", () => {
  const m = createMatcher([...ds.runeshapes.flatMap((r) => [r.n, ...r.r]), ...Object.keys(ds.currencies)], ds.runeshapes), one = { stack: 1, name: 'Perfect Orb of Augmentation' }
  assert.deepEqual([unsure('x Perfect Orb of Augmentation', 95), unsure('Perfect Orb of Augmentation', 95), unsure('1x Perfect Orb of Augmentation', 95), unsure('5X Random Currency', 95), unsure('Support: Scouring Flame', 95)], [true, true, false, false, false])
  assert.deepEqual(m(['1x Perfect Orb of Augmentation', 'x Perfect Orb of Augmentation']), one); assert.deepEqual(m(['oN ix Perfect orb of Augmentation', 'Nx Perfect orb of Augmentation']), one, 'simgenin bir parçası öne girmiş')
  assert.deepEqual(m('x Perfect Orb of Augmentation'), { ...one, stack: null }, 'okunamayan adet 1 sayılmaz, çünkü 3 de olabilir'); assert.equal(m('x Swift Alloy')?.stack, 1, 'oyun yalnızca 1 tane veriyor')
})
test('ödül adı: oyunun "Skill Level 20:", "Skill:" ve "Support:" ekleri (19 Aralık 2026 listesi)', () => {
  const m = createMatcher([...ds.runeshapes.flatMap((r) => [r.n, ...r.r]), ...Object.keys(ds.currencies)], ds.runeshapes), name = (t: string) => m(t)?.name ?? null
  for (const n of ['Remnants of Kalguur', 'Grim Pillars', 'Bitter Dead', 'Powered by Verisium', 'Verisium Manifestations']) assert.deepEqual([name(`Skill Level 20: ${n}`), name(`| Level 2O: ${n}`), name(`EE. [5 Skill Level 20: ${n} |`), name(`Skill: ${n}`)], [`${n} (Level 20)`, `${n} (Level 20)`, `${n} (Level 20)`, n])
  for (const n of ['Scouring Flame', 'Runeforged Blades']) assert.equal(name(`Support: ${n}`), n)
  assert.equal(name('Verisium Pile'), 'Verisium Pile'); assert.equal(name('Skill Level ??: Grim Pillars'), null, 'seviyesi okunamayan, seviyesiz olan sayılmaz'); assert.equal(name('Skill: bambaşka bir şey'), null)
  // Listedeki seviyeli her yetenek iki yazılışıyla da aynı ödüldür
  for (const { n } of ds.runeshapes) { const l = /^(.+) \(Level (\d+)\)$/.exec(n); if (l) assert.equal(name(`Skill Level ${l[2]}: ${l[1]}`), n) }
  // Adında iki nokta olan bir şey yetenek sayılmaz
  assert.equal(gemIn("Zarokh's Reliquary Key: Temporalis"), null); assert.equal(gemIn('3x Greater Orb of Transmutation'), null)
  assert.deepEqual([unsure('Skill Level 20: Grim Pillars', 95), unsure('Uncut Skill Gem (Level 1', 95), unsure('Skill Level 20: Grim Pillars', 60)], [false, true, true])
})
test('resimler: her rune satırında onu veren rune durur, Bonded etkisi yazmıyorsa sayılmaz', () => {
  const on = { base: 'Conqueror Plate', corrupted: false, runes: ['Desert Rune', 'Body Rune'] }, names = (text: string) => originOf(ds, on, { kind: 'rune', text })?.names
  assert.deepEqual([names('+60 to maximum Life'), names('+14% to Fire Resistance'), names('Bonded: +20 to maximum Life'), names('+5 to Strength')], [['Body Rune'], ['Desert Rune'], ['Desert Rune', 'Body Rune'], undefined])
})
