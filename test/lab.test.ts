import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { MAX_URL, TRADE_PAGE, tradeUrl } from '../src/main/site.ts'
import { canVaalSocket, interactions, lordOf, omensOf, stageOf, vaalChecklist } from '../src/core/abyss.ts'
import { buildActions, type Action } from '../src/core/actions.ts'
import { affixes, families, rollable, slots } from '../src/core/engine.ts'
import { buildQuery, buildsUrl, lowered, marketRows, presetEdits, targetRows, type Form } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import { canTry, reveal, revealOptions, rollText, tryAction, tryVaal, vaalOutcomes } from '../src/core/simulate.ts'
import type { Dataset, Item } from '../src/core/types.ts'
import * as S from './samples.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const actions = buildActions(ds)
const act = (name: string): Action => { const a = actions.find((x) => x.name === name); assert.ok(a, `${name} yok`); return a }
const read = (t: string): Item => { const r = parseItem(ds, t); assert.ok(r.ok, JSON.stringify(r)); return r.item }
/** Tekrarlanabilir rastgele sayı (mulberry32). */
const seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const none = new Set<string>()
const ok = (r: ReturnType<typeof tryAction>) => { assert.ok(typeof r !== 'string', String(r)); return r.item }
const SAMPLES = [S.RING_RARE, S.RING_OPEN, S.RING_NORMAL, S.BOW_MAGIC, S.RING_BASIC, S.JEWEL, S.UNIQUE, S.RING_MAGIC, S.RING_UNREVEALED, S.WAND_REAL]

/** Oyunda olamayacak bir item: slot aşımı, aynı gruptan iki mod, aralık dışı değer. */
function legal(it: Item, why: string) {
  if (it.rarity === 'Unique') return
  const list = affixes(it), s = slots(it, it.rarity, []), groups = list.flatMap((m) => [...new Set(m.def?.g ?? [])])
  for (const a of ['p', 's'] as const) assert.ok(list.filter((m) => m.affix === a).length <= s[a].max, `${why}: ${a} slotu aşıldı`)
  assert.equal(new Set(groups).size, groups.length, `${why}: aynı gruptan iki mod (${groups})`)
  for (const m of list) for (const l of m.lines) for (const x of l.matchAll(/(-?\d+(?:\.\d+)?)\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g)) {
    const [v, p, q] = [Number(x[1]), Number(x[2]), Number(x[3])]
    assert.ok(v >= Math.min(p, q) && v <= Math.max(p, q), `${why}: ${l}`)
  }
}

test('deneme: hiçbir eşya oyunda olamayacak bir item üretmez', () => {
  let tried = 0
  for (const [n, text] of SAMPLES.entries()) {
    const it = read(text), before = JSON.stringify(it.mods.map((m) => m.lines))
    for (const a of actions) if (canTry(a)) for (const omens of [none, ...a.omens.map((o) => new Set([o]))]) for (let seed = 0; seed < 4; seed++) {
      const r = tryAction(ds, it, a, omens, seeded(seed * 97 + n))
      if (typeof r === 'string') continue
      tried++
      legal(r.item, `${a.name} [${[...omens]}] örnek ${n}`)
    }
    assert.equal(JSON.stringify(it.mods.map((m) => m.lines)), before, 'gerçek item değişmemeli')
  }
  assert.ok(tried > 1000, `yalnızca ${tried} deneme`)
})
test('deneme: uzun rastgele craft zincirleri de kurallara uyar', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rand = seeded(seed)
    let it = read(SAMPLES[seed % SAMPLES.length]!)
    const usable = actions.filter((a) => canTry(a) && a.name !== 'Vaal Orb')
    for (let i = 0; i < 25; i++) {
      const hidden = it.mods.find((m) => m.pending && m.desecrated)
      if (hidden) { const o = revealOptions(ds, it, hidden, rand); if (o.length) { it = reveal(it, hidden, o[Math.floor(rand() * o.length)]!, rand).item; legal(it, 'açma') } }
      const a = usable[Math.floor(rand() * usable.length)]!, r = tryAction(ds, it, a, none, rand)
      if (typeof r !== 'string') { it = r.item; legal(it, `${a.name} (zincir ${seed})`) }
    }
  }
})
test('deneme: Exalted sonuçları ekrandaki yüzdelerle aynı dağılır', () => {
  const it = read(S.RING_OPEN), rand = seeded(5), seen = new Map<string, number>(), N = 20000
  for (let i = 0; i < N; i++) { const m = affixes(ok(tryAction(ds, it, act('Exalted Orb'), none, rand))).at(-1)!.def!; seen.set(m.g[0]!, (seen.get(m.g[0]!) ?? 0) + 1) }
  const want = new Map<string, number>()
  for (const r of rollable(ds, it)) want.set(r.mod.g[0]!, (want.get(r.mod.g[0]!) ?? 0) + r.p)
  for (const [g, p] of want) assert.ok(Math.abs((seen.get(g) ?? 0) / N - p) < 0.012, `${g}: ${(seen.get(g) ?? 0) / N} beklenen ${p}`)
})
test('deneme: değerler aralığın içinde ve ondalığı korur', () => {
  assert.equal(rollText('(10-20)% x', () => 0), '10(10-20)% x')
  assert.equal(rollText('(10-20)% x', () => 0.999999), '20(10-20)% x')
  assert.equal(rollText('Regenerate (1.5-3) Life', () => 0.5), 'Regenerate 2.3(1.5-3) Life')
})

test('abyss: işaret varken kemik yalnızca işareti siler', () => {
  let it = read(S.RING_RARE)
  it = ok(tryAction(ds, it, act('Essence of the Abyss'), none, seeded(3)))
  assert.equal(stageOf(it), 'mark')
  const keep = affixes(it).filter((m) => !/Mark of the Abyssal Lord/.test(m.lines.join())).map((m) => m.def!.id)
  const after = ok(tryAction(ds, it, act('Ancient Collarbone'), none, seeded(4)))
  assert.deepEqual(affixes(after).filter((m) => m.def).map((m) => m.def!.id), keep)
  assert.equal(stageOf(after), 'reveal')
})
test('abyss: lord omeni seçeneklerde o lordun modunu garanti eder, Ancient en az seviye 40 ister', () => {
  const it = read(S.RING_OPEN)
  for (let seed = 0; seed < 30; seed++) for (const lord of ['Ulaman', 'Amanamu', 'Kurgal']) {
    const a = act('Ancient Collarbone'), omens = omensOf({ side: 's', lord, echoes: false, putrefaction: false })
    if (a.run(it, omens).blocked) continue
    const x = ok(tryAction(ds, it, a, omens, seeded(seed))), hidden = x.mods.find((m) => m.pending)!, o = revealOptions(ds, x, hidden, seeded(seed + 100))
    assert.equal(o.length, 3); assert.ok(o.some((m) => lordOf(m) === lord), `${lord} yok`)
    assert.ok(o.every((m) => m.t === 's' && m.l >= 40 && m.l <= it.ilvl))
    assert.equal(new Set(o.flatMap((m) => m.g)).size, o.flatMap((m) => m.g).length, 'seçenekler farklı gruptan olmalı')
  }
})
test('abyss: Putrefaction 6 kapalı mod koyar, hepsi açılınca aynı mod iki kez gelmez', () => {
  for (let seed = 0; seed < 25; seed++) {
    const rand = seeded(seed)
    let it = ok(tryAction(ds, read(S.WAND_REAL), act('Ancient Jawbone'), new Set(['Omen of Putrefaction']), rand))
    assert.equal(it.corrupted, true); assert.equal(affixes(it).filter((m) => m.pending).length, 6)
    for (let m; (m = it.mods.find((x) => x.pending));) { const o = revealOptions(ds, it, m, rand); it = reveal(it, m, o[Math.floor(rand() * o.length)]!, rand).item }
    legal(it, `Putrefaction ${seed}`); assert.equal(affixes(it).length, 6)
  }
})
test('abyss: bilinmeyen birleşimler kesinmiş gibi gösterilmez', () => {
  const it = read(S.RING_OPEN)
  const n = interactions(it, { side: 'p', lord: 'Kurgal', echoes: true, putrefaction: true })
  assert.ok(n.filter((x) => !x.sure).length >= 2)
  assert.ok(interactions(it, { side: 'p', lord: null, echoes: false, putrefaction: false }).every((x) => x.sure))
})

test('vaal: +1 soket silah ve zırhta var, takı ve caster silahta yok; item her sonuçta corrupted', () => {
  assert.ok(canVaalSocket('Bow') && canVaalSocket('Body Armour') && canVaalSocket('Focus'))
  assert.ok(!canVaalSocket('Ring') && !canVaalSocket('Wand') && !canVaalSocket('Staff') && !canVaalSocket('Quiver'))
  const bow = read(S.BOW_MAGIC)
  assert.ok(vaalOutcomes(ds, bow).includes('socket')); assert.ok(!vaalOutcomes(ds, read(S.RING_RARE)).includes('socket'))
  assert.equal(tryVaal(ds, bow, 'socket', seeded(1)).item.sockets, bow.sockets + 1)
  for (const o of vaalOutcomes(ds, bow)) { const x = tryVaal(ds, bow, o, seeded(2)).item; assert.equal(x.corrupted, true); legal(x, o); assert.ok(act('Exalted Orb').run(x).blocked) }
  assert.ok(vaalChecklist(bow).some((c) => /Soket/.test(c.text)))
})

const FORM: Form = { league: 'Conquerors of Wraeclast', scope: 'class', rarity: 'any', status: 'securable', corrupted: 'any', currency: '', priceMin: '', priceMax: '', listed: '', anyKind: false }
const on = (rows: ReturnType<typeof marketRows>) => Object.fromEntries(rows.map((r) => [r.id, { on: true, min: r.value === null ? '' : String(r.value), max: '' }]))

test('pazar: bilinen stat numaraları resmi sitedekilerle aynı', () => {
  // PoE sitesinin yıllardır değişmeyen stat numaraları.
  const ids = new Map(ds.mods.filter((m) => m.h?.length === 1).map((m) => [m.x.replace(/\([\d.]+-[\d.]+\)/g, '#'), Math.abs(m.h![0]!)]))
  assert.equal(ids.get('+# to maximum Life'), 3299347043)
  assert.equal(ids.get('+#% to Fire Resistance'), 3372524247)
  assert.equal(ids.get('+#% to Cold Resistance'), 4220027924)
  assert.equal(ids.get('+#% to Lightning Resistance'), 1671376347)
})
test('pazar: modun değeri, türü ve işareti sorguya doğru geçer', () => {
  const it = read(S.WAND_REAL), rows = marketRows(ds, it), q = JSON.parse(JSON.stringify(buildQuery(it, rows, on(rows), FORM)))
  assert.deepEqual(q.query.filters.type_filters.filters.category, { option: 'weapon.wand' })
  const reduced = rows.find((r) => /reduced Attribute Requirements/.test(r.label))!
  const f = q.query.stats[0].filters.find((x: { id: string }) => x.id === reduced.ids[0])
  assert.deepEqual(f.value, { max: -35 }, '"35% reduced" sitede -35 olarak durur')
  assert.equal(rows.find((r) => /Cast Speed/.test(r.label))!.value, 20)
  const frac = marketRows(ds, read(S.RING_RARE)).find((r) => r.mark === 'fractured')!
  assert.match(frac.ids[0]!, /^fractured\.stat_\d+$/); assert.ok(frac.any.includes(frac.ids[0]!.replace('fractured', 'explicit')))
})
test('pazar: unique adıyla aranır, sabit sayılı satıra değer konmaz', () => {
  const it = read(S.UNIQUE), rows = marketRows(ds, it), q = JSON.parse(JSON.stringify(buildQuery(it, rows, on(rows), FORM))).query
  assert.equal(q.name, it.name); assert.equal(q.type, it.base); assert.equal(q.filters?.type_filters?.filters.rarity, undefined)
  const hh = marketRows(ds, read(['Item Class: Belts', 'Rarity: Unique', 'Headhunter', 'Heavy Belt', '--------', 'Item Level: 82', '--------', '{ Unique Modifier — Life }', '+50(40-60) to maximum Life', 'When you kill a Rare monster, you gain its Modifiers for 60 seconds'].join('\r\n')))
  assert.equal(hh.find((r) => /maximum Life/.test(r.label))!.value, 50)
  assert.equal(hh.find((r) => /Rare monster/.test(r.label))!.value, null, 'sabit sayı (60 saniye) filtreye konmaz')
})
test('pazar: kapalı filtre sorguya girmez, craft tabanı Normal item ve item level ister', () => {
  const it = read(S.RING_RARE), rows = marketRows(ds, it), e = presetEdits(rows, 'base', 10, () => 1)
  const q = JSON.parse(JSON.stringify(buildQuery(it, rows, e, { ...FORM, scope: 'type', rarity: 'normal' }))).query
  assert.equal(q.type, 'Gold Ring'); assert.deepEqual(q.stats, [{ type: 'and', filters: [] }])
  assert.deepEqual(q.filters.type_filters.filters, { ilvl: { min: 80 }, rarity: { option: 'normal' } })
})
test('pazar: hedef satırı seçilen kademenin en düşüğünü ister', () => {
  const it = read(S.RING_NORMAL), fam = families(ds, it).find((f) => f.label === '+# to maximum Life')!, t = fam.tiers[1]!.mod
  const [row] = targetRows([t]), lo = Number(/\((\d+)-/.exec(t.x)![1])
  assert.equal(row!.value, lo); assert.equal(lowered(20, 10), '18'); assert.equal(lowered(3, 10), '3')
})
test('pazar: adres yalnızca resmi siteye gider, her örnek item sığar ve geri okunur', () => {
  for (const text of SAMPLES) {
    const it = read(text), rows = marketRows(ds, it), q = buildQuery(it, rows, on(rows), FORM), url = tradeUrl(FORM.league, q)
    assert.ok(url.startsWith(TRADE_PAGE)); assert.equal(new URL(url).host, 'pathofexile2.com')
    assert.deepEqual(JSON.parse(gunzipSync(Buffer.from(url.split('/').at(-1)!, 'base64url')).toString()), JSON.parse(JSON.stringify(q.query)))
    assert.ok(url.length < MAX_URL, `${it.name}: ${url.length}`)
  }
  assert.equal(new URL(tradeUrl('../../evil?x=#', { query: {} })).pathname.startsWith('/trade/search/poe2/'), true)
  assert.throws(() => tradeUrl('Standard', { query: 'x' })); assert.throws(() => tradeUrl('Standard', null as never))
  // Sitenin kendi verdiği gerçek bir arama numarası: adresin sonu, aramanın sıkıştırılmış halidir
  const real = 'H4sIAAAAAAAAA6tWKi5JLCktVrKqVsovKMnMz1OyUipOTS4tSkzKSVWq1VEqqSxIBYqFZeakKgTlJ6Uq6YC1AHVEV8MkE_NSgMJpmTklqUUgidja2FoAcQz7Z1oAAAA'
  assert.deepEqual(JSON.parse(gunzipSync(Buffer.from(real, 'base64url')).toString()), { status: { option: 'securable' }, type: 'Vile Robe', stats: [{ type: 'and', filters: [] }] })
})

test('deneme maliyeti: Echoes yalnızca seçenekler yenilenince ve bir kez sayılır', () => {
  const echo = 'Omen of Abyssal Echoes', rand = seeded(5)
  const a = tryAction(ds, read(S.WAND_REAL), act('Preserved Jawbone'), new Set([echo, 'Omen of Sinistral Necromancy']), rand)
  assert.ok(typeof a !== 'string'); assert.deepEqual(a.used, ['Preserved Jawbone', 'Omen of Sinistral Necromancy'])
  const hidden = a.item.mods.find((m) => m.desecrated && m.pending)!, pick = revealOptions(ds, a.item, hidden, rand)[0]!
  assert.deepEqual(reveal(a.item, hidden, pick, rand).used, []); assert.deepEqual(reveal(a.item, hidden, pick, rand, true).used, [echo])
})

test('poe.ninja build adresi lig adından kurulur, başka siteye gidemez', () => {
  assert.equal(buildsUrl('Conquerors of Wraeclast'), 'https://poe.ninja/poe2/builds/conquerorsofwraeclast')
  assert.equal(buildsUrl('HC SSF Conquerors of Wraeclast'), 'https://poe.ninja/poe2/builds/conquerorsofwraeclasthcssf')
  assert.equal(buildsUrl('../../x?y=1#z'), 'https://poe.ninja/poe2/builds/xy1z')
})
