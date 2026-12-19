import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_KEYS, KEY_ACTIONS, canCopy, needsItem, pickKey, readMoved, swapped, upgradeKeys, caps, fromPress, keyProblem, readKeys, split } from '../src/core/keys.ts'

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
test('itemle çalışan kısayolda Ctrl şarttır, ötekilerde değil; hazır fiyat tuşu kopyalar ve oyunda skill tuşu değildir', () => {
  assert.equal(canCopy('search', DEFAULT_KEYS), true); assert.equal(keyProblem(DEFAULT_KEYS.search!, 'search', {}), null); assert.ok(!/\+[QWERTASDFVZX]$/.test(DEFAULT_KEYS.search!))
  for (const [a] of KEY_ACTIONS()) {
    for (const k of ['Alt+E', 'Alt+C', 'F9', 'Alt+Shift+K', 'Shift+F2']) assert.equal(keyProblem(k, a, {}), needsItem(a) ? "Oyun itemi yalnızca sen Ctrl'yi tutarken kopyalar." : null, `${a} ${k}`)
    for (const k of ['Ctrl+G', 'Ctrl+Shift+K', 'Ctrl+Alt+F9']) assert.equal(keyProblem(k, a, {}), null, `${a} ${k}`)
    assert.equal(canCopy(a, { [a]: 'Ctrl+K' }), needsItem(a), a); assert.equal(canCopy(a, {}), false)
  }
  assert.deepEqual(KEY_ACTIONS().map(([a]) => a), ['toggle', 'search', 'prices', 'runes', 'stash', 'guide', 'home']); assert.deepEqual(KEY_ACTIONS().map(([a]) => a).filter(needsItem), ['search'])
})
test('tuş değiştirme: Alt Ctrl olur, Ctrl Alt olur, Shift kalır; itemde yalnız F tuşuna Ctrl eklenir', () => {
  assert.deepEqual(['Alt+G', 'Ctrl+G', 'Alt+Shift+G', 'Ctrl+Shift+F2', 'Ctrl+Alt+F9', 'F5', 'Shift+F5', 'G', 'bozuk'].map((k) => swapped(k, 'search')), ['Ctrl+G', 'Alt+G', 'Ctrl+Shift+G', 'Alt+Shift+F2', null, 'Ctrl+F5', 'Ctrl+Shift+F5', null, null])
  assert.deepEqual(['F5', 'Alt+F5'].map((k) => swapped(k, 'toggle')), [null, 'Ctrl+F5'])
})
test('tuş seçimi: uygunsa olduğu gibi; dolu, skill tuşu ya da işe yaramayacaksa Alt\'lısı Ctrl\'lisine, Ctrl\'lisi Alt\'lısına geçer; o da olmuyorsa hiçbir şey kaydedilmez', () => {
  const free = () => true, not = (...k: string[]) => (x: string) => !k.includes(x)
  assert.deepEqual([pickKey('Ctrl+H', 'search', {}, free), pickKey('Alt+H', 'toggle', {}, free), pickKey('F9', 'stash', {}, free)], [{ keys: 'Ctrl+H', note: null }, { keys: 'Alt+H', note: null }, { keys: 'F9', note: null }])
  // Itemle çalışan: Alt'lı tuş kopyalayamaz
  assert.deepEqual(pickKey('Alt+G', 'search', {}, free), { keys: 'Ctrl+G', note: "Oyun itemi yalnızca sen Ctrl'yi tutarken kopyalar. Alt+G yerine Ctrl+G kaydedildi." }); assert.equal(pickKey('F5', 'search', {}, free).keys, 'Ctrl+F5')
  // Alt+E: Ctrl+E oyunda skill tuşu, o da olmaz
  assert.deepEqual(pickKey('Alt+E', 'search', {}, free), { keys: null, note: "Oyun itemi yalnızca sen Ctrl'yi tutarken kopyalar. Ctrl+E oyunda skill tuşudur. Kaydedilmedi, Ctrl+G gibi başka bir tuş seç." })
  assert.deepEqual(pickKey('Ctrl+E', 'search', { prices: 'Ctrl+G' }, free), { keys: null, note: 'Ctrl+E oyunda skill tuşudur. Kaydedilmedi, Ctrl+H gibi başka bir tuş seç.' })
  // Başka programın ya da başka kısayolun tuşu
  assert.deepEqual(pickKey('Ctrl+H', 'search', {}, not('Ctrl+H')), { keys: null, note: 'Ctrl+H tuşunu başka bir program kullanıyor. Kaydedilmedi, Ctrl+G gibi başka bir tuş seç.' })
  assert.deepEqual(pickKey('Alt+H', 'stash', {}, not('Alt+H')), { keys: 'Ctrl+H', note: 'Alt+H tuşunu başka bir program kullanıyor. Alt+H yerine Ctrl+H kaydedildi.' })
  assert.deepEqual(pickKey('Alt+H', 'stash', { toggle: 'Alt+H' }, free), { keys: 'Ctrl+H', note: 'Bu tuş zaten kullanılıyor: Pencereyi göster / gizle. Alt+H yerine Ctrl+H kaydedildi.' })
  assert.deepEqual(pickKey('Ctrl+R', 'runes', {}, free), { keys: 'Alt+R', note: 'Ctrl+R oyunda skill tuşudur. Ctrl+R yerine Alt+R kaydedildi.' })
  assert.equal(pickKey('Alt+H', 'stash', { toggle: 'Alt+H' }, not('Ctrl+H')).keys, null); assert.match(pickKey('Alt+H', 'stash', {}, () => false).note!, /Kaydedilmedi, başka bir tuş seç\.$/)
  // Ne basılırsa basılsın kaydedilen tuş çalışan bir tuştur; yasak olan hiç kaydedilmez
  const all = [65, 67, 69, 71, 86, 49, 104, 116, 32, 37].flatMap((keyCode) => [0, 1, 2, 3, 4, 5, 6, 7].map((m) => fromPress({ keyCode, ctrlKey: !!(m & 1), altKey: !!(m & 2), shiftKey: !!(m & 4), metaKey: false })!))
  let saved = 0
  for (const [a] of KEY_ACTIONS()) for (const k of all) for (const busy of [[], ['Ctrl+G', 'Alt+1']]) {
    const got = pickKey(k, a, { prices: 'Ctrl+1' }, not(...busy)); if (!got.keys) { assert.match(got.note!, /Kaydedilmedi/, `${a} ${k}`); continue }
    saved++; assert.equal(keyProblem(got.keys, a, { prices: 'Ctrl+1' }), null); assert.ok(!busy.includes(got.keys) && !/^Ctrl\+[QWERTDF]$/.test(got.keys)); assert.equal(got.note === null, got.keys === k); if (needsItem(a)) assert.match(got.keys, /^Ctrl\+/)
  }
  assert.ok(saved > 200)
})
test('eski sürümün Ctrl\'siz tuşları: Ctrl\'lisine geçer, olmuyorsa hazır olanı alır, o da doluysa boşalır; bildirilir', () => {
  assert.deepEqual(upgradeKeys({ toggle: 'Alt+H', search: 'Alt+1', stash: 'Alt+S' }), { keys: { toggle: 'Alt+H', stash: 'Alt+S', search: 'Ctrl+1' }, moved: [['search', 'Alt+1', 'Ctrl+1']] })
  assert.deepEqual(upgradeKeys({ search: 'Alt+E', how: 'Ctrl+G', mods: 'Alt+1', ways: 'Ctrl+2', market: 'F7', advice: 'F6' }), { keys: { search: 'Ctrl+G' }, moved: [['search', 'Alt+E', 'Ctrl+G']] }, '0.20.1\'e kadarki sekme tuşları kalkar, yerini başka tuşa bırakır')
  assert.deepEqual(upgradeKeys({ search: 'F9' }), { keys: { search: 'Ctrl+F9' }, moved: [['search', 'F9', 'Ctrl+F9']] }); assert.deepEqual(upgradeKeys({ search: 'Alt+E', runes: 'Ctrl+G' }), { keys: { runes: 'Ctrl+G' }, moved: [['search', 'Alt+E', null]] })
  for (const k of [{}, { search: 'Ctrl+E', toggle: 'Alt+H' }, { toggle: 'F9' }]) assert.deepEqual(upgradeKeys(k), { keys: k, moved: [] }, 'çalışan tuşa dokunulmaz'); assert.deepEqual(upgradeKeys(undefined), { keys: DEFAULT_KEYS, moved: [] })
  const once = upgradeKeys({ search: 'Alt+E', prices: 'F7' }); assert.deepEqual(upgradeKeys(once.keys), { keys: once.keys, moved: [] }, 'ikinci açılışta yeniden söylemez')
  assert.deepEqual(readMoved([['search', 'Alt+E', 'Ctrl+G'], ['search', 'Alt+Q', null], ['how', 'Alt+Q', null], ['search', 'x', null], 5, ['search']]), [['search', 'Alt+E', 'Ctrl+G'], ['search', 'Alt+Q', null]]); assert.deepEqual(readMoved(true), [])
})
test('kayıtlı tuşlar: ayar yoksa varsayılan, kaldırılan tuş geri gelmez, bozuk ve yinelenen atılır', () => {
  assert.deepEqual([readKeys(undefined), readKeys({}), readKeys('x')], [DEFAULT_KEYS, {}, DEFAULT_KEYS])
  assert.deepEqual(readKeys({ toggle: 'Ctrl+J', search: 'Ctrl+J', prices: 5, runes: 'Ctrl+C', stash: 'Ctrl+F8', hideout: 'F5' }), { toggle: 'Ctrl+J', stash: 'Ctrl+F8' })
  assert.deepEqual(readKeys({ open: 'Ctrl+K', search: 'Ctrl+K' }), { search: 'Ctrl+K' }) // 0.20.1'e kadar "itemi göster" tuşu vardı: kalkar, yerini başka tuşa bırakır
})
