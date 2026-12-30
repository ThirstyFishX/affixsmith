import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLICK_AWAY, DEFAULT_KEYS, KEY_ACTIONS, altNote, canCopy, goesWithClick, holdsOf, isClickAway, needsItem, pickKey, readMoved, skillNote, skillOffer, swapped, upgradeKeys, caps, codeOfKey, fromPress, keyProblem, readKeys, setSigns, split, usesAlt } from '../src/core/keys.ts'
import { hookCode } from '../src/main/hook-code.ts'

const press = (keyCode: number, m = '') => fromPress({ keyCode, ctrlKey: m.includes('c'), altKey: m.includes('a'), shiftKey: m.includes('s'), metaKey: m.includes('w') })
test('tuş adı: basılan tuştan okunur, yalnızca Ctrl/Alt beklenir, bilinmeyen tuş reddedilir', () => {
  assert.deepEqual([press(69, 'a'), press(104, 'c'), press(120), press(35, 'cs'), press(37, 'a')], ['Alt+E', 'Ctrl+num8', 'F9', 'Ctrl+Shift+End', 'Alt+Left'])
  assert.deepEqual([press(18, 'a'), press(17, 'c'), press(9, 'c'), press(69, 'w')], [null, null, '', ''])
  assert.deepEqual([caps('Ctrl+num8'), caps('Alt+Left')], [['Ctrl', 'Num 8'], ['Alt', '←']])
  for (const x of ['', 'Alt+', 'Alt+Alt+C', 'Shift+Ctrl+A', 'E+Alt', 'Alt+Enter', 'alt+c']) assert.equal(split(x), null, x)
})
test('tuş seçimi: oyunun kopyalama tuşu, yazmayı bozan, Windows\'un ve kullanılan tuşlar reddedilir', () => {
  for (const x of ['Ctrl+C', 'Ctrl+Shift+C', 'Ctrl+Alt+C', 'E', 'Shift+E', 'Space', 'Ctrl+Alt+Q', 'Alt+F4', 'Ctrl+V', 'bozuk']) for (const [a] of KEY_ACTIONS()) assert.ok(keyProblem(x, a, {}), `${a} ${x}`)
  for (const x of ['F9', 'Shift+F2', 'Alt+E', 'Ctrl+num8', 'Ctrl+Delete', 'Alt+Left', 'Alt+C']) assert.equal(keyProblem(x, 'toggle', {}), null, x)
  assert.match(keyProblem('Ctrl+H', 'stash', { search: 'Ctrl+H' })!, /zaten kullanılıyor: Farenin altındaki itemin fiyatına bak/); assert.equal(keyProblem('Ctrl+H', 'search', { search: 'Ctrl+H' }), null)
})
test('itemle çalışan kısayolda Ctrl ya da Alt şarttır, ötekilerde değil; hazır fiyat tuşu kopyalar ve oyunda skill tuşu değildir', () => {
  assert.equal(canCopy('search', DEFAULT_KEYS), true); assert.equal(keyProblem(DEFAULT_KEYS.search!, 'search', {}), null); assert.ok(!/\+[QWERTASDFVZX]$/.test(DEFAULT_KEYS.search!))
  for (const [a] of KEY_ACTIONS()) {
    for (const k of ['F9', 'Shift+F2']) assert.equal(keyProblem(k, a, {}), needsItem(a) ? 'Bu tuş tek başına item kopyalayamaz. Ctrl veya Alt ile birlikte bas.' : null, `${a} ${k}`)
    for (const k of ['Alt+E', 'Alt+Shift+K', 'Ctrl+G', 'Ctrl+Shift+K', 'Ctrl+Alt+F9']) assert.equal(keyProblem(k, a, {}), null, `${a} ${k}`)
    assert.equal(canCopy(a, { [a]: 'Ctrl+K' }), needsItem(a), a); assert.equal(canCopy(a, {}), false)
  }
  assert.deepEqual(KEY_ACTIONS().map(([a]) => a), ['toggle', 'search', 'affixes', 'prices', 'find', 'runes', 'stash', 'army', 'temple', 'guide', 'home']); assert.deepEqual(KEY_ACTIONS().map(([a]) => a).filter(needsItem), ['search', 'affixes'])
  assert.equal(DEFAULT_KEYS.affixes, undefined, 'yeni tuş boş gelir'); assert.equal(DEFAULT_KEYS.find, undefined)
  assert.deepEqual([{}, DEFAULT_KEYS, { search: 'Ctrl+G', affixes: 'Alt+J' }, { search: 'Alt+E', affixes: 'Ctrl+J' }, { stash: 'Alt+S' }].map(usesAlt), [false, false, true, true, false], 'ikisinden biri Alt\'lıysa uygulama Ctrl\'ye basar, öbürünü değiştirmek bunu kapatmaz')
})
test('tuş değiştirme: Alt Ctrl olur, Ctrl Alt olur, Shift kalır; itemde yalnız F tuşuna Ctrl eklenir', () => {
  assert.deepEqual(['Alt+G', 'Ctrl+G', 'Alt+Shift+G', 'Ctrl+Shift+F2', 'Ctrl+Alt+F9', 'F5', 'Shift+F5', 'G', 'bozuk'].map((k) => swapped(k, 'search')), ['Ctrl+G', 'Alt+G', 'Ctrl+Shift+G', 'Alt+Shift+F2', null, 'Ctrl+F5', 'Ctrl+Shift+F5', null, null])
  assert.deepEqual(['F5', 'Alt+F5'].map((k) => swapped(k, 'toggle')), [null, 'Ctrl+F5'])
})
test('tuş seçimi: uygunsa olduğu gibi; dolu, skill tuşu ya da işe yaramayacaksa Alt\'lısı Ctrl\'lisine, Ctrl\'lisi Alt\'lısına geçer; o da olmuyorsa hiçbir şey kaydedilmez', () => {
  const free = () => true, not = (...k: string[]) => (x: string) => !k.includes(x)
  assert.deepEqual([pickKey('Ctrl+H', 'search', {}, free), pickKey('Alt+H', 'toggle', {}, free), pickKey('F9', 'stash', {}, free)], [{ keys: 'Ctrl+H', note: null }, { keys: 'Alt+H', note: null }, { keys: 'F9', note: null }])
  // Itemle çalışan: Alt'lı tuş kopyalayamaz
  // Alt'lı fiyat tuşu olur; uygulamanın Ctrl'ye basacağı o an söylenir. Öteki tuşlarda söylenmez
  assert.deepEqual([pickKey('Alt+G', 'search', {}, free), pickKey('Alt+E', 'search', {}, free), pickKey('Alt+S', 'stash', {}, free)], [{ keys: 'Alt+G', note: altNote() }, { keys: 'Alt+E', note: altNote() }, { keys: 'Alt+S', note: null }]); assert.match(altNote(), /bir anlığına Ctrl basar/)
  assert.deepEqual(['Alt+E', 'Alt+Shift+K', 'Ctrl+G', 'Ctrl+Alt+F9'].map(holdsOf), ['alt', 'alt', 'ctrl', 'ctrl']); assert.equal(pickKey('F5', 'search', {}, free).keys, 'Ctrl+F5')
  // Ctrl+E oyunda skill tuşu. Alt+E olurdu ama uygulama onda Ctrl'ye basar: kendiliğinden kaydedilmez, önerilir
  assert.deepEqual(pickKey('Ctrl+E', 'search', { prices: 'Ctrl+G' }, free), { keys: null, note: 'Ctrl+E oyunda skill tuşudur. Kaydedilmedi, Ctrl+H ya da Alt+E gibi başka bir tuş seç.', skill: 'Ctrl+E' })
  // Başka programın ya da başka kısayolun tuşu
  assert.deepEqual(pickKey('Ctrl+H', 'search', {}, not('Ctrl+H', 'Alt+H')), { keys: null, note: 'Ctrl+H tuşunu başka bir program kullanıyor. Alt+H tuşunu başka bir program kullanıyor. Kaydedilmedi, Ctrl+G gibi başka bir tuş seç.' })
  assert.deepEqual(pickKey('Alt+H', 'stash', {}, not('Alt+H')), { keys: 'Ctrl+H', note: 'Alt+H tuşunu başka bir program kullanıyor. Alt+H yerine Ctrl+H kaydedildi.' })
  assert.deepEqual(pickKey('Alt+H', 'stash', { toggle: 'Alt+H' }, free), { keys: 'Ctrl+H', note: 'Bu tuş zaten kullanılıyor: Pencereyi göster / gizle. Alt+H yerine Ctrl+H kaydedildi.' })
  assert.deepEqual(pickKey('Ctrl+R', 'runes', {}, free), { keys: 'Alt+R', note: 'Ctrl+R oyunda skill tuşudur. Ctrl+R yerine Alt+R kaydedildi.', skill: 'Ctrl+R' })
  assert.equal(pickKey('Alt+H', 'stash', { toggle: 'Alt+H' }, not('Ctrl+H')).keys, null); assert.match(pickKey('Alt+H', 'stash', {}, () => false).note!, /Kaydedilmedi, başka bir tuş seç\.$/)
  // Ne basılırsa basılsın kaydedilen tuş çalışan bir tuştur; yasak olan hiç kaydedilmez
  const all = [65, 67, 69, 71, 86, 49, 104, 116, 32, 37].flatMap((keyCode) => [0, 1, 2, 3, 4, 5, 6, 7].map((m) => fromPress({ keyCode, ctrlKey: !!(m & 1), altKey: !!(m & 2), shiftKey: !!(m & 4), metaKey: false })!))
  let saved = 0
  for (const [a] of KEY_ACTIONS()) for (const k of all) for (const busy of [[], ['Ctrl+G', 'Alt+1']]) {
    const got = pickKey(k, a, { prices: 'Ctrl+1' }, not(...busy)); if (!got.keys) { assert.match(got.note!, /Kaydedilmedi/, `${a} ${k}`); continue }
    saved++; assert.equal(keyProblem(got.keys, a, { prices: 'Ctrl+1' }), null); assert.ok(!busy.includes(got.keys) && !/^Ctrl\+[QWERTDF]$/.test(got.keys)); const alt = needsItem(a) && holdsOf(got.keys) === 'alt'; assert.equal(!!got.note?.includes(altNote()), alt, 'uygulamanın Ctrl\'ye basacağı her zaman söylenir'); assert.equal(got.note === null, got.keys === k && !alt); if (needsItem(a)) assert.match(got.keys, /^(Ctrl|Alt)\+/)
  }
  assert.ok(saved > 200)
})
test('skill tuşu yalnızca oyuncu "yine de" derse kaydedilir; başka hiçbir engel bununla aşılmaz', () => {
  const free = () => true, all = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].flatMap((c) => ['Ctrl+', 'Alt+', 'Ctrl+Shift+', 'Ctrl+Alt+', 'Shift+', ''].map((m) => m + c)).concat('Alt+F4', 'Alt+Space', 'F9', 'Shift+F2', 'Ctrl+Delete', 'bozuk')
  for (const [a] of KEY_ACTIONS()) {
    assert.deepEqual(all.filter((k) => pickKey(k, a, {}, free).skill).sort(), [...'DEFQRTW'].map((c) => `Ctrl+${c}`), `${a}: yalnız skill tuşlarında önerilir`)
    for (const k of all) { const got = pickKey(k, a, {}, free, true); if (/^Ctrl\+[QWERTDF]$/.test(k)) assert.deepEqual(got, { keys: k, note: skillNote(k) }); else assert.deepEqual(got, pickKey(k, a, {}, free), `${a} ${k}`) }
  }
  // Başka programın ya da başka kısayolun aldığı tuş: önerilmez, istense de alınmaz
  const busy = (k: string) => k !== 'Ctrl+D', used = { stash: 'Ctrl+D' } as const
  for (const anyway of [false, true]) for (const got of [pickKey('Ctrl+D', 'search', {}, busy, anyway), pickKey('Ctrl+D', 'search', used, free, anyway)]) assert.deepEqual([got.keys, got.skill], [null, undefined])
  assert.match(pickKey('Ctrl+D', 'search', {}, busy, true).note!, /başka bir program kullanıyor/); assert.match(pickKey('Ctrl+D', 'search', used, free, true).note!, /zaten kullanılıyor/)
  // Yerine hiçbir zaman başka bir skill tuşu önerilmez; söylenen açık, kayıtlı tuş yeniden açılışta kalır
  assert.equal(pickKey('Alt+D', 'stash', { toggle: 'Alt+D' }, free, true).keys, null)
  assert.match(skillOffer(), /oyun bu tuşu görmez/); assert.match(skillNote('Ctrl+D'), /Ctrl\+D tuşunu görmez, o tuştaki skill çalışmaz/); assert.deepEqual(upgradeKeys({ toggle: 'Alt+H', search: 'Ctrl+D' }), { keys: { toggle: 'Alt+H', search: 'Ctrl+D' }, moved: [] })
})
test('eski sürümün Ctrl\'siz tuşları: Ctrl\'lisine geçer, olmuyorsa hazır olanı alır, o da doluysa boşalır; bildirilir', () => {
  assert.deepEqual(upgradeKeys({ toggle: 'Alt+H', search: 'Alt+1', stash: 'Alt+S' }), { keys: { toggle: 'Alt+H', stash: 'Alt+S', search: 'Ctrl+1' }, moved: [['search', 'Alt+1', 'Ctrl+1']] })
  assert.deepEqual(upgradeKeys({ search: 'Alt+E', how: 'Ctrl+G', mods: 'Alt+1', ways: 'Ctrl+2', market: 'F7', advice: 'F6' }), { keys: { search: 'Ctrl+G' }, moved: [['search', 'Alt+E', 'Ctrl+G']] }, '0.20.1\'e kadarki sekme tuşları kalkar, yerini başka tuşa bırakır')
  assert.deepEqual(upgradeKeys({ search: 'F9' }), { keys: { search: 'Ctrl+F9' }, moved: [['search', 'F9', 'Ctrl+F9']] }); assert.deepEqual(upgradeKeys({ search: 'Alt+E', runes: 'Ctrl+G' }), { keys: { runes: 'Ctrl+G' }, moved: [['search', 'Alt+E', null]] })
  for (const k of [{}, { search: 'Ctrl+E', toggle: 'Alt+H' }, { toggle: 'F9' }]) assert.deepEqual(upgradeKeys(k), { keys: k, moved: [] }, 'çalışan tuşa dokunulmaz'); assert.deepEqual(upgradeKeys(undefined), { keys: DEFAULT_KEYS, moved: [] })
  // 0.22.0'dan sonra seçilen Alt'lı tuşa dokunulmaz; seçilmemişse uygulama kendiliğinden Ctrl'ye basmaya başlamaz
  assert.deepEqual(upgradeKeys({ search: 'Alt+E' }, true), { keys: { search: 'Alt+E' }, moved: [] }); assert.equal(holdsOf(upgradeKeys({ search: 'Alt+E' }).keys.search!), 'ctrl'); assert.deepEqual(upgradeKeys({ search: 'F9' }, true).keys, { search: 'Ctrl+F9' })
  const once = upgradeKeys({ search: 'Alt+E', prices: 'F7' }); assert.deepEqual(upgradeKeys(once.keys), { keys: once.keys, moved: [] }, 'ikinci açılışta yeniden söylemez')
  assert.deepEqual(readMoved([['search', 'Alt+E', 'Ctrl+G'], ['search', 'Alt+Q', null], ['how', 'Alt+Q', null], ['search', 'x', null], 5, ['search']]), [['search', 'Alt+E', 'Ctrl+G'], ['search', 'Alt+Q', null]]); assert.deepEqual(readMoved(true), [])
})
test('kayıtlı tuşlar: ayar yoksa varsayılan, kaldırılan tuş geri gelmez, bozuk ve yinelenen atılır', () => {
  assert.deepEqual([readKeys(undefined), readKeys({}), readKeys('x')], [DEFAULT_KEYS, {}, DEFAULT_KEYS])
  assert.deepEqual(readKeys({ toggle: 'Ctrl+J', search: 'Ctrl+J', prices: 5, runes: 'Ctrl+C', stash: 'Ctrl+F8', hideout: 'F5' }), { toggle: 'Ctrl+J', stash: 'Ctrl+F8' })
  assert.deepEqual(readKeys({ open: 'Ctrl+K', search: 'Ctrl+K' }), { search: 'Ctrl+K' }) // 0.20.1'e kadar "itemi göster" tuşu vardı: kalkar, yerini başka tuşa bırakır
})
test('oyuna tıklayınca pencere gizlenir, takip edilen plan kalır; kendi penceremize tıklamak sayılmaz', () => {
  const at = { visible: true, plan: false, own: false }, plan = { ...at, plan: true }
  assert.deepEqual((['auto', 'always', 'never'] as const).map((h) => [goesWithClick(h, at), goesWithClick(h, plan)]), [[true, false], [true, true], [false, false]])
  for (const [how] of CLICK_AWAY()) { assert.ok(!goesWithClick(how, { ...at, own: true })); assert.ok(!goesWithClick(how, { ...at, visible: false })); assert.ok(isClickAway(how)) }
  for (const x of ['', 'often', null, true, undefined]) assert.ok(!isClickAway(x))
})
test('işaret tuşları: 1\'in solundaki tuş gibi; koddan tanınır, adı oyuncunun klavyesinden gelir, tek başına alınmaz', () => {
  const codes = [186, 187, 188, 189, 190, 191, 192, 219, 220, 221, 222]
  for (const c of codes) {
    const k = press(c, 'c')!; assert.match(k, /^Ctrl\+[^A-Z0-9\s]$/); assert.equal(codeOfKey(k), c); assert.equal(typeof hookCode(split(k)!.key), 'number', k)
    for (const [a] of KEY_ACTIONS()) { assert.equal(keyProblem(k, a, {}), null, k); assert.equal(keyProblem(press(c, 'a')!, a, {}), null); assert.ok(keyProblem(press(c)!, a, {}), 'sohbette yazmayı bozar'); assert.ok(keyProblem(press(c, 'ca')!, a, {}), 'AltGr') }
  }
  assert.equal(new Set(codes.map((c) => hookCode(split(press(c, 'c')!)!.key))).size, codes.length)
  assert.deepEqual(caps('Ctrl+`'), ['Ctrl', '`']); setSigns({ 192: '"', 222: 'İ', 186: 'Ş', 65: 'x', 188: '', 190: 'ab', 191: 5 })
  assert.deepEqual(['Ctrl+`', "Alt+'", 'Ctrl+;', 'Ctrl+A', 'Ctrl+,', 'Ctrl+.', 'Ctrl+/'].map((k) => caps(k)[1]), ['"', 'İ', 'Ş', 'A', ',', '.', '/']); for (const x of [null, 5, 'x', []]) assert.doesNotThrow(() => setSigns(x))
  assert.deepEqual(readKeys({ search: 'Ctrl+`' }), { search: 'Ctrl+`' }, 'kayıtlı tuş yeniden açılışta kalır')
})
