import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import type { Dataset } from '../src/core/types.ts'
import { MADE, P2DB, PROMISES, REPOE, askable, chanceNow, fitsWeapon, onSite, rowMods } from '../src/data/build.ts'
import { buildActions } from '../src/core/actions.ts'
import { OUT_OF_SCOPE, adoptNames, unknownItems } from '../src/core/coverage.ts'
import { changesOf, lessThan, rejectReason, rejectStale, sameData, summaryOf } from '../src/data/compare.ts'
import { handsNeeded, untranslated } from '../src/data/hands.ts'
import { accept, isBetter, readVersion, sha256 } from '../src/data/remote.ts'
import { agesFor, createSource, pagesFrom, waitsForMore } from '../src/data/source.ts'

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
  assert.deepEqual(handsNeeded(a, b, [], b).map((l) => l.split(',')[0]), ['works differently now'], 'uygulamayla gelen veride olan şeye sürümden önce bakılmıştır')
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

  const page = (s: string) => `<html>${s}</html>`
  answer = (u) => new Response(page(u.endsWith('Rings') ? 'eski' : 'eski2'))
  for (const n of ['Rings', 'Belts']) await createSource(dir, now).get(`${P2DB}${n}`, `${n}.html`)
  answer = () => new Response('hayır', { status: 429 })
  const p = createSource(dir, now)
  assert.equal(await p.get(`${P2DB}Rings`, 'Rings.html'), page('eski')); assert.equal(await p.get(`${P2DB}Belts`, 'Belts.html'), page('eski2'))
  assert.equal(calls.length, 5, '429 sonrası aynı siteye ikinci istek gitmez'); assert.equal(p.stats.stale, 2)
})
test('indirici: boş ya da yarım gelen sayfa eldeki iyi kopyanın yerine geçmez', async (t) => {
  let body = '<html>ModsView({"a":1})</html>'
  t.mock.method(globalThis, 'fetch', async () => new Response(body)); t.mock.method(globalThis, 'setTimeout', (f: () => void) => { queueMicrotask(f); return 0 })
  const dir = tmp(), now = { repoe: 0, pages: 0, currencyPages: 0 }, whole = (x: string) => x.includes('ModsView({'), ask = (s = createSource(dir, now)) => s.get(`${P2DB}Rings`, 'Rings.html', whole).then((x) => [x, s.stats.stale])
  const good = body; assert.deepEqual(await ask(), [good, 0])
  for (body of ['', '<html>ModsView({"a"', '<html>bakımdayız</html>']) assert.deepEqual(await ask(), [good, 1], body)
  // Elde hiç kopya yoksa gelen neyse o; ama saklanmaz, sonraki çalışma yeniden sorar
  body = '<html>bakımdayız</html>'; const s = createSource(dir, now); assert.equal(await s.get(`${P2DB}Belts`, 'Belts.html', whole), body); assert.equal(fs.readdirSync(dir).some((f) => /Belts/.test(f)), false)
})
test('eski sayfalarla yapılan veri, çıkmış verinin gerisine düşüyorsa yayınlanmaz', () => {
  const a = load(), less = { ...a, forge: a.forge.slice(5) }, more = { ...a, notables: [...a.notables, a.notables[0]!] }
  assert.equal(rejectReason(a, less), null, 'azalma küçük: sayfalar yeniyse yama kaldırmıştır'); assert.match(rejectStale(a, less)!, /Verisium Anvil recipes/); assert.deepEqual([rejectStale(a, a), rejectStale(a, more)], [null, null])
})

test('oyun değişmeden veride bir şey azalırsa bir gün beklenir; ertesi gün de aynıysa ya da oyun değiştiyse yayınlanır', () => {
  const a = load(), less = lessThan(a, { ...a, notables: a.notables.slice(3) }), dir = tmp(), H = 3_600_000, t = 1_800_000_000_000
  assert.match(less!, /^anoints: \d+ instead of \d+$/); assert.equal(lessThan(a, a), null)
  assert.deepEqual([0, 1, 12, 20].map((h) => waitsForMore(dir, less, t + h * H)), [true, true, true, true]); assert.equal(waitsForMore(dir, less, t + 21 * H), false, 'o zamana kadar bütün sayfalar yeniden sorulmuştur')
  assert.equal(waitsForMore(dir, null, t + 22 * H), false); assert.equal(waitsForMore(dir, less, t + 23 * H), true, 'arada düzeldiyse süre baştan başlar'); assert.equal(waitsForMore(dir, `${less}, runes: 1 instead of 2`, t + 60 * H), true, 'başka bir eksilme'); assert.equal(waitsForMore(dir, less, t), true, 'saat geri alınmışsa')
  const job = fs.readFileSync(new URL('../scripts/publish-data.mjs', import.meta.url), 'utf8'); assert.match(job, /const less = old && !force && prev\.gameVersion === next\.gameVersion \? lessThan\(prev, next\) : null, waits = waitsForMore\(cache, less\)/); assert.match(job, /const same = waits \|\|/)
})
test('eski kodun yaptığı veri, ne kadar yeni olursa olsun, uygulamayla gelenin yerine geçmez', () => {
  const ship = load(); assert.equal(ship.made, MADE, 'data/craft-data.json bu kodla yapılmış olmalı')
  const later = new Date(Date.parse(ship.builtAt) + 3_600_000).toISOString(), of = (made: number | undefined, builtAt = later) => { const { made: _, ...d } = load(); return { ...d, builtAt, ...(made === undefined ? {} : { made }) } }
  assert.deepEqual([isBetter(of(undefined), ship), isBetter(of(MADE), ship), isBetter(of(MADE + 1), ship), isBetter(of(MADE, ship.builtAt), ship)], [false, true, true, false])
  const pack = (d: Dataset) => { const b = gzipSync(JSON.stringify(d)); return [b, sha256(b)] as const }
  assert.throws(() => accept(ship, ...pack(of(undefined))), /older code/); assert.equal(accept(ship, ...pack(of(MADE + 1))).changes, null, 'yalnız sürümü değişen veri haber verilmez')
  const file = (more: object) => readVersion(JSON.stringify({ schema: ship.schema, builtAt: later, gameVersion: '1', sha256: '0'.repeat(64), app: null, ...more })); assert.deepEqual([file({}).made, file({ made: 3 }).made], [0, 3])
})
test('yeni Runeshape gelince haber verilir, liste eksik inerse yeni veri alınmaz', () => {
  const a = load(), b = load(); b.runeshapes.push({ n: 'Deneme Orb', q: 2, l: [70, null], r: ['Rage', 'Time'] }); const gone = b.runeshapes.shift()!
  const c = changesOf(a, b), of = (w: string) => c.lines.find((l) => l.what === w)?.names
  assert.deepEqual(of('runeshape'), ['2x Deneme Orb (Rage + Time)']); assert.equal(of('lostRuneshape')?.length, 1); assert.ok(of('lostRuneshape')![0]!.includes(gone.n)); assert.equal(rejectReason(a, b), null)
  assert.match(rejectReason(a, { ...a, runeshapes: a.runeshapes.slice(0, 100) }) ?? '', /Runeshape combinations/)
})

test('pages from before a patch are never used for the new version, and a week long all of them are asked for daily', () => {
  const dir = tmp(), H = 3_600_000, t = 1_800_000_000_000
  assert.deepEqual(agesFor(dir, '1.0.1', t), { repoe: 0, pages: H, currencyPages: H }, 'nobody knows what these pages are from')
  pagesFrom(dir, '1.0.1', t); assert.deepEqual(agesFor(dir, '1.0.1', t + H), { repoe: 0, pages: 20 * H, currencyPages: 20 * H })
  pagesFrom(dir, '1.0.1', t + 100 * H) // the same version again: the week goes on
  assert.equal(agesFor(dir, '1.0.1', t + 7 * 24 * H).currencyPages, 7 * 24 * H)
  assert.deepEqual(agesFor(dir, '1.0.2', t + H), { repoe: 0, pages: H, currencyPages: H }); assert.equal(agesFor(dir, null, t + H).pages, 20 * H)
  // The workflow keeps the pages before the step that may fail
  const yml = fs.readFileSync(new URL('../.github/workflows/data.yml', import.meta.url), 'utf8')
  assert.ok(yml.indexOf('cache/save@') > yml.indexOf('publish-data.mjs') && yml.indexOf('cache/save@') < yml.indexOf('kept by hand still fits')); assert.doesNotMatch(yml, /cancelled\(\)|always\(\)/, 'the pages of a build that was turned down are not kept')
})

test('whatever promises a guaranteed mod has one in the data that ships', () => {
  const ds = load(), given = new Set(ds.pools.flatMap((p) => p.guaranteed.map(([n]) => n))), says = Object.entries(ds.currencies).filter(([, c]) => PROMISES.test(c.d)).map(([n]) => n)
  assert.ok(says.length > 100); assert.deepEqual(says.filter((n) => !given.has(n)), [])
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
