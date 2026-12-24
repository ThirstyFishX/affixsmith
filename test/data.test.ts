import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import type { Dataset } from '../src/core/types.ts'
import { P2DB, REPOE, askable, chanceNow, fitsWeapon, onSite, rowMods } from '../src/data/build.ts'
import { buildActions } from '../src/core/actions.ts'
import { OUT_OF_SCOPE, adoptNames, unknownItems } from '../src/core/coverage.ts'
import { changesOf, rejectReason, sameData, summaryOf } from '../src/data/compare.ts'
import { handsNeeded, untranslated } from '../src/data/hands.ts'
import { createSource } from '../src/data/source.ts'

const load = (): Dataset => JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'craft-'))

test('güncelleme: aynı veri aynı sayılır, gerçek değişiklik özetlenir', () => {
  const a = load(), b = load()
  b.builtAt = '2030-01-01T00:00:00.000Z'
  assert.ok(sameData(a, b)); assert.equal(rejectReason(a, b), null)
  b.mods[5]!.l += 1; b.mods.push({ ...b.mods[0]!, id: 'YeniMod' }); b.gameVersion = '1.0.1'
  assert.ok(!sameData(a, b)); assert.equal(rejectReason(a, b), null)
  assert.equal(summaryOf(changesOf(a, b)), 'oyun sürümü 1.0.1, 1 yeni mod, 1 mod değişti')
})
test('güncelleme bildirimi: yeni eşya, rün ve taban adıyla yazılır', () => {
  const a = load(), b = load()
  b.currencies['Orb of Tests'] = { ...b.currencies['Chaos Orb']!, id: 'CurrencyTests' }
  b.augments.push({ ...b.augments[0]!, n: 'Test Rune' })
  delete b.currencies['Chaos Orb']
  const c = changesOf(a, b), of = (w: string) => c.lines.find((l) => l.what === w)?.names
  assert.deepEqual(of('item'), ['Orb of Tests']); assert.deepEqual(of('rune'), ['Test Rune']); assert.deepEqual(of('lostItem'), ['Chaos Orb'])
  assert.equal(summaryOf(c), '1 yeni eşya, 1 yeni rune, 1 kalkan eşya')
  // Uygulamanın tanımadığı eşya sessizce kaybolmaz: pencere "henüz önerilmez" diye yazar
  assert.deepEqual(unknownItems(b, buildActions(b)), ['Orb of Tests'])
  assert.equal(summaryOf(changesOf(a, { ...a, pools: a.pools.map((p) => ({ ...p, wq: [1, 1, 1] as [number, number, number] })) })), 'mod şansları veya açıklamalar güncellendi')
})
test('güncelleme bildirimi: işlevi değişen eşya ve rün, yeni unique, skill ve tarif de adıyla yazılır', () => {
  const a = load(), b = load(), of = (w: string) => c.lines.find((l) => l.what === w)?.names
  b.currencies['Chaos Orb']!.d = 'Bambaşka bir şey yapar'; b.currencies['Divine Orb']!.d = `${b.currencies['Divine Orb']!.d} `; const rune = b.augments[0]!; rune.fx[0]!.x = ['+1 to Tests']
  b.uniques![Object.keys(b.uniques!)[0]!]!.push('Yeni Unique'); b.skillArt['Yeni Skill'] = 'x'; b.skillArt['[DNT] Kullanılmayan'] = 'x'; b.bench[0]!.i[0]![1] += 1
  const c = changesOf(a, b); assert.deepEqual(of('works'), ['Chaos Orb'], 'yalnızca boşluğu değişen sayılmaz'); assert.deepEqual(of('runeWorks'), [rune.n]); assert.deepEqual(of('unique'), ['Yeni Unique']); assert.deepEqual(of('skill'), ['Yeni Skill']); assert.equal(of('recipe')?.length, 1); assert.ok(of('recipe')![0]!.startsWith(`${b.bench[0]!.r}: `))
  assert.equal(summaryOf(c), '1 işlevi değişen eşya, 1 etkisi değişen rune, 1 yeni unique, 1 yeni skill, 1 yeni veya değişen tarif')
})
test('yama elle tutulan bir şeyi eksik bırakınca sahibine bir kez haber verilir', () => {
  const a = load(), b = load(), tr = JSON.parse(fs.readFileSync(new URL('../data/game-turkish.json', import.meta.url), 'utf8'))
  assert.deepEqual(handsNeeded(a, load()), []); b.gameVersion = '9.9.9'; assert.deepEqual(handsNeeded(a, b), []); assert.deepEqual(untranslated(a, b, tr), [])
  b.currencies['Orb of Tests'] = { ...b.currencies['Chaos Orb']!, id: 'CurrencyTests' }; b.currencies['Chaos Orb']!.d = 'Bambaşka bir şey yapar'; b.guide!.gaps = ['G1_3: Mud Burrow has changed']
  b.bases['Test Whip'] = { ...Object.values(b.bases)[0]!, k: 'Whip' }; b.mods.push({ ...b.mods[0]!, id: 'YeniMod', x: 'Hiç görülmemiş 5 satır', h: [123456789] }); b.mods.push({ ...b.mods[0]!, id: 'SanctumYeni', x: 'Relic satırı', h: [123456789] })
  const said = handsNeeded(a, b), has = (what: string, x: string) => assert.ok(said.some((l) => l.startsWith(what) && l.includes(x)), `${what}: ${x}\n${said.join('\n')}`)
  has('campaign guide', 'Mud Burrow'); has('no crafting method', 'Orb of Tests'); has('no category', 'Whip'); has('no filter', 'Hiç görülmemiş 5 satır'); has('works differently', 'Chaos Orb ("Bambaşka'); assert.ok(!said.join().includes('Relic satırı')); assert.equal(said.length, 5)
  assert.deepEqual(untranslated(a, b, tr), ['Orb of Tests', 'Test Whip'], 'yalnızca günlüğe yazılır, iş akışını kırmızı yapmaz')
  assert.deepEqual(handsNeeded(b, b), [], 'aynı şey için ikinci kez haber verilmez')
})
test('oyun bir eşyanın adını değiştirince yöntem çalışmaya devam eder, bildirim bunu söyler', () => {
  const a = load(), text = JSON.stringify(a).split('"Fracturing Orb"').join('"Orb of Locks"'), b = JSON.parse(text) as Dataset
  const c = changesOf(a, b)
  assert.equal(summaryOf(c), '1 eşyanın adı değişti'); assert.deepEqual(c.lines, [{ what: 'renamed', names: ['Fracturing Orb → Orb of Locks'], total: 1 }])
  assert.deepEqual(unknownItems(b, buildActions(b)), ['Orb of Locks']) // bağlanmasa tanınmazdı
  const d = JSON.parse(adoptNames(a, text)) as Dataset
  assert.deepEqual(d.renamed, { 'Fracturing Orb': 'Orb of Locks' }); assert.deepEqual(unknownItems(d, buildActions(d)), [])
  assert.deepEqual(d.currencies['Fracturing Orb'], a.currencies['Fracturing Orb']); assert.ok(Object.values(d.priceIds).includes('Fracturing Orb'), 'fiyatı da bağlı kalır')
  assert.equal(adoptNames(a, JSON.stringify(a)), JSON.stringify(a))
})
test('kapsam: verideki her eşya ya bir yöntemde ya da gerekçeli kapsam dışı listesinde', () => {
  const ds = load(), actions = buildActions(ds), used = new Set(actions.flatMap((a) => [a.name, ...a.omens]))
  assert.deepEqual(unknownItems(ds, actions), [], 'yeni eşya gelmiş: yöntem ekle ya da OUT_OF_SCOPE\'a nedeniyle yaz')
  // Liste, kullandığımız bir eşyayı yanlışlıkla dışarıda bırakmasın
  for (const [n, c] of Object.entries(ds.currencies)) if (used.has(n)) assert.ok(!OUT_OF_SCOPE.some((x) => x.ids.test(c.id)), `${n} hem yöntemde hem kapsam dışında`)
})
test('güncelleme: yarım veya bozuk veri çalışan verinin yerine geçmez', () => {
  const a = load()
  const broken = (f: (d: Dataset) => void) => { const d = load(); f(d); return rejectReason(a, d) }
  assert.match(broken((d) => { d.mods.length = 500 })!, /^mods/)
  assert.match(broken((d) => { d.bases = Object.fromEntries(Object.entries(d.bases).slice(0, 900)) })!, /item bases/)
  assert.match(broken((d) => { d.augments = [] })!, /runes/)
  assert.match(broken((d) => { d.pools[3]!.normal = [] })!, /empty mod pool/)
  assert.match(broken((d) => { for (const p of d.pools) p.wq = [0, 0, 10] })!, /known weights/) // poe2db biçim değiştirirse
  assert.match(broken((d) => { for (const p of d.pools) p.guaranteed = [] })!, /guaranteed mods/)
})
test('indirici: değişmeyen dosyayı yeniden indirmez, yabancı adrese gitmez, site reddederse üstelemez', async (t) => {
  const calls: { url: string; etag: string | null }[] = []
  let answer = (_u: string): Response => new Response('v1', { headers: { etag: '"a"' } })
  t.mock.method(globalThis, 'fetch', async (u: string, o: RequestInit) => { calls.push({ url: u, etag: new Headers(o.headers).get('if-none-match') }); return answer(u) })
  const dir = tmp(), now = { repoe: 0, pages: 0, currencyPages: 0 }
  assert.equal(await createSource(dir, now).get(`${REPOE}x`, 'x'), 'v1')
  answer = () => new Response(null, { status: 304 })
  const s = createSource(dir, now)
  assert.equal(await s.get(`${REPOE}x`, 'x'), 'v1')
  assert.deepEqual([calls[1]!.etag, s.stats.unchanged, s.stats.downloaded], ['"a"', 1, 0])
  await assert.rejects(s.get('https://example.com/a', 'a'), /not allowed/)
  assert.equal(await createSource(dir, { ...now, repoe: Infinity }).get(`${REPOE}x`, 'x'), 'v1')
  assert.equal(calls.length, 2, 'süresi dolmamış dosya hiç sorulmaz')

  answer = (u) => new Response(u.endsWith('Rings') ? 'eski' : 'eski2')
  for (const n of ['Rings', 'Belts']) await createSource(dir, now).get(`${P2DB}${n}`, `${n}.html`)
  answer = () => new Response('hayır', { status: 429 })
  const p = createSource(dir, now)
  assert.equal(await p.get(`${P2DB}Rings`, 'Rings.html'), 'eski'); assert.equal(await p.get(`${P2DB}Belts`, 'Belts.html'), 'eski2')
  assert.equal(calls.length, 5, '429 sonrası aynı siteye ikinci istek gitmez')
})

test('yeni Runeshape gelince haber verilir, liste eksik inerse yeni veri alınmaz', () => {
  const a = load(), b = load(); b.runeshapes.push({ n: 'Deneme Orb', q: 2, l: [70, null], r: ['Rage', 'Time'] }); const gone = b.runeshapes.shift()!
  const c = changesOf(a, b), of = (w: string) => c.lines.find((l) => l.what === w)?.names
  assert.deepEqual(of('runeshape'), ['2x Deneme Orb (Rage + Time)']); assert.equal(of('lostRuneshape')?.length, 1); assert.ok(of('lostRuneshape')![0]!.includes(gone.n)); assert.equal(rejectReason(a, b), null)
  assert.match(rejectReason(a, { ...a, runeshapes: a.runeshapes.slice(0, 100) }) ?? '', /Runeshape combinations/)
})

test('a new mod the site has no filter for yet is never asked for', () => {
  const ds = load(), life = ds.mods.find((m) => m.h?.length === 1 && !m.x.includes('\n') && /to maximum Life$/.test(m.x))!, fresh = { id: 'Fresh1', x: 'Critical Hits sing\nfor 5 seconds', h: [4294967291] }
  assert.equal(askable(life), life); assert.deepEqual(askable(fresh).h, [0]); assert.deepEqual(askable({ ...fresh, h: [life.h![0]!, 4294967291] }).h, [life.h![0]!, 0])
  assert.equal(onSite(askable(fresh)), false, 'the owner still hears about it')
  // Every filter in the data that ships is one the site has
  assert.deepEqual(ds.mods.filter((m) => askable(m) !== m && m.h!.some((h, i) => askable(m).h![i] !== h)).map((m) => m.id), [])
})

test('the chances that patch 1.0.1 changed on Rings and Amulets, as long as the page has the old ones', () => {
  assert.deepEqual([chanceNow('CastSpeedJewellery1', 'Amulet', 1000), chanceNow('ChaosDamagePercent6', 'Ring', 500), chanceNow('LifeRegeneration10__', 'Amulet', 1000)], [1250, 750, 800])
  assert.deepEqual([chanceNow('LifeRegeneration1', 'Belt', 1000), chanceNow('FireDamagePercent1', 'Ring', 620), chanceNow('CastSpeedJewellery2', 'Ring', 0), chanceNow('Strength1', 'Ring', 1000)], [1000, 620, 0, 1000], 'other items, a newer number and one nobody knows stay')
  const ds = load(), of = (k: string) => ds.pools[Object.values(ds.bases).find((b) => b.k === k)!.p]!.normal.map(([i, w]) => [ds.mods[i]!.id, w] as const)
  for (const k of ['Ring', 'Amulet']) for (const [id, w] of of(k)) assert.equal(chanceNow(id, k, w), w, `${k} ${id}: the data that ships has the new one`)
})

test('an essence that names its weapons gets no mod for anything else', () => {
  const sanguar = 'Removes a random modifier and augments a Rare Caster Weapon with a new guaranteed modifier', blood = 'Removes a random modifier and augments a Rare Martial\nWeapon with a new guaranteed modifier', any = 'Removes a random modifier and augments a Rare item with a new guaranteed modifier'
  const kinds = ['Staff', 'Wand', 'Sceptre', 'Bow', 'Dagger', 'TrapTool', 'Helmet', 'Ring']
  assert.deepEqual(kinds.filter((k) => fitsWeapon(sanguar, k)), ['Staff', 'Wand']); assert.deepEqual(kinds.filter((k) => fitsWeapon(blood, k)), ['Bow', 'Dagger', 'TrapTool']); assert.deepEqual(kinds.filter((k) => fitsWeapon(any, k)), kinds)
})

test('a row of an essence, alloy or liquid emotion is understood without the name of its mod', () => {
  const mod = (type: string, level: number, groups: string[], text: string, domain = 'item') => ({ generation_type: type, required_level: level, groups, text, domain })
  const missing = new Set<string>(), of = rowMods({
    IncreasedLife3: mod('prefix', 16, ['IncreasedLife'], '+(30-39) to maximum [Life]'), IncreasedLife4: mod('prefix', 24, ['IncreasedLife'], '+(40-54) to maximum Life'),
    ArmourA: mod('prefix', 16, ['DefencesPercent'], '(27-42)% increased [Armour]'), ArmourB: mod('prefix', 16, ['DefencesPercent'], '(27-42)% increased Armour, Evasion and Energy Shield'), ArmourC: mod('prefix', 16, ['DefencesPercent'], '(43-55)% increased Armour'),
    AlloyStacks1: mod('suffix', 65, ['Stacks'], '+(3-4) maximum stacks'), AbyssStacks: mod('suffix', 65, ['Stacks'], '+(3-4) maximum stacks', 'desecrated'),
    AlloyHybrid1: mod('prefix', 65, ['Strength', 'Dexterity'], '+(7-10) to all Attributes\n(15-20)% increased Physical Damage'),
    JewelLife: mod('suffix', 1, ['LifeJewel'], 'Recover 1% of maximum Life on Kill', 'misc'), JewelRadiusLife: mod('suffix', 1, ['LifeJewel'], 'Recover 1% of maximum Life on Kill', 'misc'), HandWrapsLife: mod('suffix', 1, ['LifeJewel'], 'Recover 1% of maximum Life on Kill'),
    RadiusLarge: mod('prefix', 1, ['Radius'], 'Upgrades Radius to Large\n25% reduced Effect', 'misc'), RadiusSmall: mod('prefix', 1, ['Radius'], 'Upgrades Radius to Medium', 'misc'),
  }, missing)
  const row = (type: 1 | 2, level: number, family: string[], str: string, more = {}, jewel = false) => of({ Name: '<a href="x">Deneme</a>', ModGenerationTypeID: String(type), Level: String(level), ModFamilyList: family, str, ...more }, jewel)
  assert.deepEqual(row(1, 16, ['IncreasedLife'], '+<span>(30—39)</span> to maximum Life'), ['IncreasedLife3'])
  assert.deepEqual(row(1, 16, ['DefencesPercent'], '(27—42)% increased Armour, Evasion and Energy Shield'), ['ArmourA', 'ArmourB'], 'every version with this range')
  assert.deepEqual(row(2, 65, ['Stacks'], '+(3—4) maximum stacks'), ['AlloyStacks1'], 'not the Abyss mod that says the same')
  assert.deepEqual(row(1, 65, ['Strength', 'Dexterity'], '(15—20)% increased Physical Damage<br>+(7—10) to all Attributes'), ['AlloyHybrid1'], 'lines in another order')
  assert.deepEqual(row(2, 1, ['LifeJewel'], 'Notable Passive Skills in Radius also grant Recover 1% of maximum Life on Kill', {}, true), ['JewelRadiusLife'], 'neither the mod of an ordinary jewel nor the one of gloves')
  assert.deepEqual(row(2, 1, ['LifeJewel'], 'Recover 1% of maximum Life on Kill', {}, true), ['JewelLife'])
  assert.deepEqual(row(2, 1, ['LifeJewel'], 'Recover 1% of maximum Life on Kill'), ['HandWrapsLife'])
  assert.deepEqual(row(1, 1, ['Radius'], 'Upgrades Radius to Large<br>25% reduced Effect<br>local jewel effect base radius [300]', {}, true), ['RadiusLarge'])
  assert.equal(missing.size, 0)
  assert.deepEqual(row(1, 1, ['Radius'], 'Something new'), [], 'nothing is guessed when several could be meant'); assert.deepEqual([...missing], ['Deneme: Something new'])
  assert.deepEqual(of({ Name: 'Deneme', ModGenerationTypeID: '0', Level: '16', ModFamilyList: ['IncreasedLife'], str: '+(30—39) to maximum Life' }, false), [], 'neither prefix nor suffix: a leftover, not a mod of the item')
  assert.deepEqual(row(1, 1, [], '', { Code: 'IncreasedLife4' }), ['IncreasedLife4'], 'a page that still names the mod'); assert.deepEqual(row(1, 1, [], '', { Code: 'Gone' }), []); assert.ok(missing.has('Gone'))
})
