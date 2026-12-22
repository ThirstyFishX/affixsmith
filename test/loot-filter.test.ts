import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { COLORS, END, FILE, GOLD, MAPS, MARK, SHAPES, blocksOf, currencyOf, fateOf, isLook, isOrder, linesOf, lookFrom, lookOf, planOf, safeName, safeSound, topOf, type Look, type Order } from '../src/core/loot-filter.ts'
import type { Dataset } from '../src/core/types.ts'
import { createLootFile } from '../src/main/loot-file.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset, names = currencyOf(ds)
/** Kendi yazdığım küçük bir filtre: örnek filtrelerin yaptığı her şeyden biraz. */
const FILTER = `# başlık "tırnaklı # yorum"
Show # süs
	Rarity Rare
	SetBorderColor 0 0 0 255
	Continue

Show # en değerliler
	Class == "Incubators" "Stackable Currency"
	BaseType == "Divine Orb" "Mirror of Kalandra"
	SetFontSize 45
	SetTextColor 255 0 0 255 # kırmızı
	PlayAlertSound 6 300
	PlayEffect Red
	MinimapIcon 0 Red Star

Hide
	Class == "Stackable Currency"
	BaseType == "Scroll of Wisdom"
	StackSize < 5
	AreaLevel >= 65

Show
	Class "Currency"
	Rarity <= Rare
	Corrupted False
	SetFontSize 36
	PlayAlertSound 2 100
	MinimapIcon 2 White Circle

#Show
#	Class == "Augment"
#	SetFontSize 45

Show
	Class == "Augment"
	WaystoneTier >= 1
	MinimapIcon 0 Red Star

Hide
	Class == "Augment"
	AreaLevel <= 90
`
const blocks = blocksOf(FILTER), RED: Look = { size: 45, text: [255, 0, 0, 255], border: GOLD.border, back: GOLD.back, sound: '6', volume: 300, beam: 'Red', icon: [0, 'Red', 'Star'] }
const order = (x: Partial<Order> = {}): Order => ({ league: 'Test Ligi', own: [], look: RED, hide: [['Orb of Transmutation', 2], ['Scroll of Wisdom', 26], ['Orb of Augmentation', 2]], raise: ['Fracturing Orb'], ...x })

test('loot filter: filtre oyunun okuduğu gibi okunur', () => {
  assert.equal(blocks.length, 6)
  const fate = (n: string, cls = names.get(n) ?? null) => { const f = fateOf(blocks, n, cls); return [f.show, f.loud] }
  assert.deepEqual(fate('Divine Orb'), [true, true]); assert.deepEqual(fate('Scroll of Wisdom'), [false, false]); assert.deepEqual(fate('Chaos Orb'), [true, false], 'küçük simge öne çıkmak sayılmaz')
  assert.deepEqual(fate('Adept Rune'), [false, false], 'yorumdaki blok ile Waystone sorusu sayılmaz'); assert.deepEqual(fate('Test Kartı', null), [true, false], 'hiçbir bloğa uymayan görünür')
  // Continue: öndeki blok yalnızca süsler, ardındaki karar verir
  const two = blocksOf('Show\n BaseType == "A"\n SetFontSize 30\n PlayEffect Red\n Continue\nHide\n BaseType == "A"\n SetFontSize 20'), f = fateOf(two, 'A', null); assert.equal(f.show, false); assert.deepEqual(f.look, ['PlayEffect Red', 'SetFontSize 20'])
  // Ses ve ışın: simge kullanmayan filtrelerde yeter, "None" sayılmaz
  const loud = (acts: string) => fateOf(blocksOf(`Show\n${acts}`), 'A', null).loud; assert.equal(loud(' PlayAlertSound 1 300\n PlayEffect Red'), true); assert.equal(loud(' PlayAlertSound None\n PlayEffect Red'), false); assert.equal(loud(' MinimapIcon -1'), false); assert.equal(loud(' MinimapIcon 1 Red Star\n PlayAlertSound 1 300\n PlayEffect Red'), false)
  assert.deepEqual(blocksOf('rastgele bir metin\nbaşka satır'), []); assert.ok(blocksOf(`Show\n${'"'.repeat(5000)}`).length === 1)
})
test('loot filter: yalnızca güvenilir fiyatı olan ucuzlar gizlenir, yalnızca iyi görünmeyen pahalılar öne çıkar', () => {
  const p = (n: string, x: number, sure = true) => ({ n, p: x, sure }), prices = [p('Scroll of Wisdom', 0.012), p('Orb of Transmutation', 0.2), p('Orb of Augmentation', 0.3), p('Chaos Orb', 0.1, false), p('Shattered Triskelion', 0.01), p('Divine Orb', 280), p('Mirror of Kalandra', 9000), p('Fracturing Orb', 60), p('Adept Rune', 90), p('Exalted Orb', 1), p('Uydurma Orb', 0.01), p('Uydurma Pahalı', 900)]
  const plan = planOf(names, prices, FILTER, 0.3, 50)
  assert.deepEqual(plan.hide, [{ n: 'Scroll of Wisdom', p: 0.012, below: 25 }, { n: 'Orb of Transmutation', p: 0.2, below: 2 }]); assert.deepEqual(plan.raise, [{ n: 'Adept Rune', p: 90, was: 'hidden' }, { n: 'Fracturing Orb', p: 60, was: 'quiet' }])
  for (const h of plan.hide) assert.ok(h.p * h.below >= 0.3 - 1e-9 && (h.p * (h.below - 1) < 0.3), h.n) // sınırı geçen yığın görünür
  assert.deepEqual(planOf(names, prices, '', 0, 0), { hide: [], raise: [] }); assert.equal(planOf(names, prices, '', 0.3, 50).raise.length, 4, 'filtre yoksa hepsi')
  assert.deepEqual(planOf(names, prices, '', 60, 50).raise, [], 'aynı şey hem gizlenip hem öne çıkmaz'); assert.equal(planOf(names, prices, '', 0, 50).hide.length, 0)
})
test('loot filter: adlar oyunun verisinden gelir; gem, harita ve ekipman adı yok', () => {
  assert.ok(names.size > 700); for (const n of ['Divine Orb', 'Omen of Whittling', 'Perfect Chaos Orb', 'Scroll of Wisdom']) assert.ok(names.has(n), n)
  for (const [n, cls] of names) { assert.ok(safeName(n), n); assert.ok(!/^Uncut|Waystone|Tablet$/.test(n), n); assert.ok(!(n in ds.bases), n); assert.match(cls, /^(?:Stackable Currency|Omen|Augment|Incubators)$/) }
  for (const bad of ['', 'a', 'x"y', 'a\nHide', 'a#b', ' a', 'a'.repeat(99), 3, null]) assert.equal(safeName(bad), false, String(bad))
})
test('loot filter: yazılan bölüm geçerli bloklardır, adı geçmeyen hiçbir şeye dokunmaz', () => {
  const top = topOf(order(), '2026-12-22', 'Filtrem'), whole = blocksOf(`${top}${FILTER}`); assert.ok(top.startsWith(`${MARK}\r\n`) && top.endsWith(`${END}\r\n`)); assert.ok(top.split('\r\n').every((l) => !l.includes('\n')))
  assert.equal(blocksOf(top).length, 3); assert.equal((top.match(/^\tAreaLevel >= (\d+)\r$/gm) ?? []).length, 2); assert.equal(MAPS, 65)
  assert.match(top, /Hide\r\n\tBaseType == "Orb of Transmutation" "Orb of Augmentation"\r\n\tStackSize < 2\r\n/)
  assert.deepEqual([fateOf(whole, 'Orb of Transmutation', 'Stackable Currency').show, fateOf(whole, 'Fracturing Orb', 'Stackable Currency').loud], [false, true])
  for (const [n, cls] of names) if (!top.includes(`"${n}"`)) assert.deepEqual(fateOf(whole, n, cls), fateOf(blocks, n, cls), n)
  // Lig ve dosya adı yorumdan taşamaz
  const evil = topOf(order({ league: 'X\r\nHide\r\n\tClass "Currency"' }), '2026-12-22', 'a\nShow'); assert.equal(blocksOf(evil).length, 3)
  for (const bad of [null, {}, { ...order(), hide: [['a"b', 2]] }, { ...order(), hide: [['Chaos Orb', 1]] }, { ...order(), hide: [['Chaos Orb', 2.5]] }, { ...order(), raise: ['x\ny'] }, { ...order(), raise: Array(2001).fill('Chaos Orb') }, { ...order(), hide: [['Silver Coin', 2]] }, { ...order(), own: [{ n: 'Silver Coin', look: null }] }, { ...order(), own: [{ n: 'Chaos Orb' }] }, { ...order(), look: { ...RED, sound: 'a"\nHide.mp3' } }, { ...order(), look: null }]) assert.equal(isOrder(bad), false)
})
test('loot filter: görünüm oyuncunun Divine Orb bloğundan gelir, yazılıp okununca değişmez', () => {
  assert.deepEqual(lookOf(blocks), RED); assert.deepEqual(lookOf([]), GOLD); assert.deepEqual(lookOf(blocksOf('Hide\n BaseType == "Divine Orb"')), GOLD)
  for (const l of [GOLD, RED, { ...RED, sound: '', beam: '', icon: null }, { ...RED, size: 18, sound: 'İyi currency.mp3', volume: 120, back: [1, 2, 3, 40], icon: [2, 'Cyan', 'UpsideDownHouse'] }] as Look[]) { assert.ok(isLook(l)); assert.deepEqual(lookFrom(linesOf(l)), l) }
  // Dosya silinirse oyun kendi sesini çalar; birden çok dosyada ilki alınır
  assert.deepEqual(linesOf({ ...RED, sound: 'Divine.mp3', volume: 200 }).slice(4, 6), ['PlayAlertSound 6 200', 'CustomAlertSoundOptional "Divine.mp3" 200']); assert.equal(lookFrom(['CustomAlertSound "a.mp3;b.mp3" 90']).sound, 'a.mp3'); assert.equal(lookFrom(['CustomAlertSound "None"', 'PlayAlertSound 3 300']).sound, '3')
  assert.deepEqual(lookFrom(['SetTextColor 1 2 3', 'SetFontSize 99', 'PlayEffect Red Temp', 'MinimapIcon 0 Mavi Yok']), GOLD, 'oyunun bilmediği renk alınmaz')
  for (const bad of [{ ...RED, size: 60 }, { ...RED, text: [1, 2, 3] }, { ...RED, text: [1, 2, 3, 256] }, { ...RED, sound: '17' }, { ...RED, sound: 'a.exe' }, { ...RED, volume: 301 }, { ...RED, beam: 'Siyah' }, { ...RED, icon: [3, 'Red', 'Star'] }, { ...RED, icon: [0, 'Red', 'Star\nHide'] }, null]) assert.equal(isLook(bad), false, JSON.stringify(bad))
  for (const x of ['a.mp3', 'C:\\Sesler\\Düz currency.wav', 'İyi Kart.ogg']) assert.ok(safeSound(x)); for (const x of ['a.mp3;b.mp3', 'a".mp3', 'a\n.mp3', 'a.txt', '', 'x'.repeat(300) + '.mp3']) assert.ok(!safeSound(x), x); assert.ok(COLORS.length === 11 && SHAPES.length === 12)
})
test('loot filter: oyuncunun tek tek seçtikleri her şeyden önce gelir', () => {
  const own: Order['own'] = [{ n: 'Divine Orb', look: { ...RED, sound: 'Divine.mp3' } }, { n: 'Chaos Orb', look: { ...RED, sound: 'Divine.mp3' } }, { n: 'Regal Orb', look: null }, { n: 'Adept Rune', look: GOLD }], top = topOf(order({ own }), '2026-12-22', null), all = blocksOf(`${top}${FILTER}`)
  assert.ok(isOrder(order({ own }))); assert.match(top, /Show\r\n\tBaseType == "Divine Orb" "Chaos Orb"\r\n/); assert.ok(top.indexOf('"Divine Orb"') < top.indexOf('"Fracturing Orb"'))
  assert.equal(fateOf(all, 'Regal Orb', 'Stackable Currency').show, false); assert.deepEqual(lookFrom(fateOf(all, 'Adept Rune', 'Augment').look), GOLD); assert.ok(fateOf(all, 'Divine Orb', 'Stackable Currency').look.includes('CustomAlertSoundOptional "Divine.mp3" 300'))
  assert.deepEqual(planOf(names, [{ n: 'Regal Orb', p: 0.1, sure: true }, { n: 'Adept Rune', p: 90, sure: true }], FILTER, 0.3, 50, new Set(own.map((o) => o.n))), { hide: [], raise: [] }, 'seçilenler aşağıdaki listelere girmez')
})
test('loot filter: yalnızca listedeki sesler okunur', () => {
  const docs = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-')), f = createLootFile({ documents: () => docs, trash: async () => {}, now: () => new Date() }), dir = f.folder(), other = path.join(docs, 'Başka.wav'), secret = path.join(docs, 'gizli.mp3')
  assert.deepEqual(f.state(null).sounds, []); fs.mkdirSync(path.join(dir, 'Klasör.mp3'), { recursive: true }); fs.writeFileSync(path.join(dir, 'Ses.mp3'), 'ses'); fs.writeFileSync(path.join(dir, 'not.txt'), 'x'); fs.writeFileSync(other, 'wav'); fs.writeFileSync(secret, 'x')
  assert.deepEqual(f.state(null, [other, path.join(docs, 'yok.mp3')]).sounds, ['Ses.mp3', other]); assert.equal(Buffer.from(f.sound('Ses.mp3', [])!).toString(), 'ses'); assert.equal(Buffer.from(f.sound(other, [other])!).toString(), 'wav')
  for (const bad of [secret, '..\\..\\..\\gizli.mp3', '../gizli.mp3', 'not.txt', 'Klasör.mp3', null, 3]) assert.equal(f.sound(bad, [other]), null, String(bad))
  assert.equal(f.soundName(path.join(dir, 'Ses.mp3')), 'Ses.mp3'); assert.equal(f.soundName(other), other); assert.equal(f.soundName(path.join(docs, 'x.exe')), null); fs.rmSync(docs, { recursive: true })
})
test('loot filter: kendi dosyasını yazar; oyuncunun filtresi bayt bayt aynı kalır, başkasının dosyası ezilmez ve silinmez', async () => {
  const docs = fs.mkdtempSync(path.join(os.tmpdir(), 'loot-')), binned: string[] = [], f = createLootFile({ documents: () => docs, trash: async (x) => { binned.push(x); fs.rmSync(x) }, now: () => new Date(2026, 11, 22) }), dir = f.folder(), ours = path.join(dir, FILE), mine = path.join(dir, 'Filtrem.filter')
  assert.equal(f.state(null).folder, false); assert.match(f.save(null, order())!, /klasörü bulunamadı/); assert.equal(fs.existsSync(dir), false, 'oyunun klasörünü uygulama açmaz')
  fs.mkdirSync(path.join(dir, 'OnlineFilters'), { recursive: true })
  // Bozuk bayt, satır sonu karışık, başta BOM: hepsi olduğu gibi taşınır
  const own = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(FILTER.replace('Hide', 'Hide\r'), 'utf8'), Buffer.from([0x23, 0xfe, 0xff])]); fs.writeFileSync(mine, own); const seen = fs.statSync(mine).mtimeMs
  assert.equal(f.refuse(mine), null); assert.equal(f.state(mine).base!.name, 'Filtrem'); assert.equal(f.state(mine).saved, null)
  assert.equal(f.save(mine, order()), null); const out = fs.readFileSync(ours); assert.ok(out.subarray(-own.length + 3).equals(own.subarray(3))); assert.ok(out.toString('utf8').startsWith(MARK)); assert.ok(f.state(mine).saved! > 0)
  assert.ok(fs.readFileSync(mine).equals(own)); assert.equal(fs.statSync(mine).mtimeMs, seen); assert.deepEqual(fs.readdirSync(dir).sort(), [FILE, 'Filtrem.filter', 'OnlineFilters'].sort())
  assert.equal(f.save(mine, order({ raise: [] })), null); assert.equal(fs.readFileSync(ours, 'utf8').split(MARK).length, 2, 'yeniden kaydedince üst üste binmez')
  // Eşitlenmiş filtre: adı dosyanın içinde yazar, dosyaya yine dokunulmaz
  const sync = path.join(dir, 'OnlineFilters', 'aB3xYz'); fs.writeFileSync(sync, `#Online Item Filter\n#name: Eşitlenen\n${FILTER}`); assert.equal(f.state(sync).base!.name, 'Eşitlenen'); assert.equal(f.save(sync, order()), null); assert.match(fs.readFileSync(ours, 'utf8'), /your own filter: Eşitlenen/)
  // Seçilemeyecek dosyalar
  assert.match(f.refuse(ours)!, /uygulamanın yaptığı/); const txt = path.join(docs, 'not.txt'); fs.writeFileSync(txt, 'merhaba'); assert.match(f.refuse(txt)!, /loot filter değil/); assert.match(f.refuse(path.join(docs, 'yok.filter'))!, /değil/)
  assert.match(f.save(mine, { ...order(), raise: ['a"b'] })!, /hiçbir şey yazılmadı/); fs.rmSync(mine); assert.equal(f.state(mine).lost, true); assert.match(f.save(mine, order())!, /artık okunamıyor/)
  // Kaldırınca yalnızca bizimki, geri dönüşüm kutusuna
  assert.equal(await f.remove(), null); assert.deepEqual(binned, [ours]); fs.writeFileSync(ours, FILTER); assert.match(f.save(null, order())!, /zaten var/); assert.equal(await f.remove(), null); assert.equal(fs.readFileSync(ours, 'utf8'), FILTER); assert.equal(binned.length, 1)
  fs.rmSync(docs, { recursive: true })
})
test('kural: uygulama kendi klasörünün dışına yalnızca loot-file.ts ile, oyuncu düğmeye basınca yazar', () => {
  const src = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => [f.replace(/\\/g, '/'), fs.readFileSync(path.join('src', f), 'utf8')] as const)
  assert.deepEqual(src.filter(([, s]) => /getPath\('documents'\)|My Games|trashItem/.test(s)).map(([f]) => f).sort(), ['main/loot-file.ts', 'main/main.ts'])
  const main = src.find(([f]) => f === 'main/main.ts')![1]; assert.equal(main.split('loot.save(').length, 2); assert.match(main, /ipcMain\.handle\('filter-save'/); assert.equal(src.flatMap(([, s]) => [...s.matchAll(/lootFilter\.save\(/g)]).length, 1)
  assert.match(src.find(([f]) => f === 'ui/loot-filter.tsx')![1], /onClick=\{\(\) => tell\(window\.helper\.lootFilter\.save\(order\), 'saved'\)\}/)
  assert.doesNotMatch(src.find(([f]) => f === 'main/loot-file.ts')![1], /setInterval|setTimeout|fs\.watch/)
})
