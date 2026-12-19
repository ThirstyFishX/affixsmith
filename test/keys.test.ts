import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_KEYS, canCopy, upgradeKeys, caps, fromPress, keyProblem, readKeys, split } from '../src/core/keys.ts'

const press = (keyCode: number, m = '') => fromPress({ keyCode, ctrlKey: m.includes('c'), altKey: m.includes('a'), shiftKey: m.includes('s'), metaKey: m.includes('w') })
test('tuş adı: basılan tuştan okunur, yalnızca Ctrl/Alt beklenir, bilinmeyen tuş reddedilir', () => {
  assert.deepEqual([press(69, 'a'), press(104, 'c'), press(120), press(35, 'cs'), press(37, 'a')], ['Alt+E', 'Ctrl+num8', 'F9', 'Ctrl+Shift+End', 'Alt+Left'])
  assert.deepEqual([press(18, 'a'), press(17, 'c'), press(9, 'c'), press(69, 'w')], [null, null, '', ''])
  assert.deepEqual([caps('Ctrl+num8'), caps('Alt+Left')], [['Ctrl', 'Num 8'], ['Alt', '←']])
  for (const x of ['', 'Alt+', 'Alt+Alt+C', 'Shift+Ctrl+A', 'E+Alt', 'Alt+Enter', 'alt+c']) assert.equal(split(x), null, x)
})
test('tuş seçimi: oyunun kopyalama tuşu, yazmayı bozan, Windows\'un ve kullanılan tuşlar reddedilir', () => {
  for (const x of ['Ctrl+C', 'Ctrl+Shift+C', 'Ctrl+Alt+C', 'E', 'Shift+E', 'Space', 'Ctrl+Alt+Q', 'Alt+F4', 'Ctrl+V', 'bozuk']) assert.ok(keyProblem(x, 'market', {}), x)
  for (const x of ['F9', 'Shift+F2', 'Alt+E', 'Ctrl+num8', 'Ctrl+Delete', 'Alt+Left', 'Alt+C']) assert.equal(keyProblem(x, 'market', {}), null, x)
  assert.match(keyProblem('Alt+C', 'market', { search: 'Alt+C' })!, /zaten kullanılıyor: Farenin altındaki itemin fiyatına bak/); assert.equal(keyProblem('Alt+C', 'search', { search: 'Alt+C' }), null)
})
test('yalnızca içinde Ctrl olan tuş kopyalar; hazır fiyat tuşu kopyalar ve oyunda skill tuşu değildir', () => {
  assert.equal(canCopy('search', DEFAULT_KEYS), true); assert.equal(keyProblem(DEFAULT_KEYS.search!, 'search', {}), null); assert.ok(!/\+[QWERTASDFVZX]$/.test(DEFAULT_KEYS.search!))
  for (const k of ['Alt+E', 'Alt+C', 'F9', 'Alt+Shift+K']) assert.equal(canCopy('search', { search: k }), false, k); for (const k of ['Ctrl+G', 'Ctrl+Shift+K', 'Ctrl+Alt+F9']) assert.equal(canCopy('mods', { mods: k }), true, k)
  for (const a of ['toggle', 'prices', 'guide', 'runes', 'stash'] as const) assert.equal(canCopy(a, { [a]: 'Ctrl+K' }), false, a); assert.equal(canCopy('search', {}), false)
})
test('eski sürümün tuşları: yalnızca eski hazır fiyat tuşu taşınır, seçilenler kalır', () => {
  assert.deepEqual(upgradeKeys({ mods: 'Alt+C', toggle: 'Alt+H', search: 'Alt+E' }), { mods: 'Alt+C', toggle: 'Alt+H', search: 'Ctrl+G' })
  assert.deepEqual(upgradeKeys({ search: 'F9' }), { search: 'F9' }); assert.deepEqual(upgradeKeys({}), {}); assert.deepEqual(upgradeKeys({ search: 'Alt+E', runes: 'Ctrl+G' }), { search: 'Alt+E', runes: 'Ctrl+G' })
})
test('kayıtlı tuşlar: ayar yoksa varsayılan, kaldırılan tuş geri gelmez, bozuk ve yinelenen atılır', () => {
  assert.deepEqual([readKeys(undefined), readKeys({}), readKeys('x')], [DEFAULT_KEYS, {}, DEFAULT_KEYS])
  assert.deepEqual(readKeys({ toggle: 'Alt+E', search: 'Alt+E', market: 5, ways: 'Ctrl+C', how: 'F8', hideout: 'F5' }), { toggle: 'Alt+E', how: 'F8' })
  assert.deepEqual(readKeys({ open: 'Alt+C', search: 'Alt+C' }), { search: 'Alt+C' }) // 0.20.1'e kadar "itemi göster" tuşu vardı: kalkar, yerini başka tuşa bırakır
})
