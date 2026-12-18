import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { caps, fromPress, keyProblem, readKeys, split } from '../src/core/keys.ts'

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
  assert.match(keyProblem('Alt+C', 'market', { open: 'Alt+C' })!, /zaten kullanılıyor: Kopyaladığın itemi göster/); assert.equal(keyProblem('Alt+C', 'open', { open: 'Alt+C' }), null)
})
test('kayıtlı tuşlar: ayar yoksa varsayılan, kaldırılan tuş geri gelmez, bozuk ve yinelenen atılır', () => {
  assert.deepEqual([readKeys(undefined), readKeys({}), readKeys('x')], [{ open: 'Alt+C', toggle: 'Alt+H' }, {}, { open: 'Alt+C', toggle: 'Alt+H' }])
  assert.deepEqual(readKeys({ open: 'Alt+E', toggle: 'Alt+E', market: 5, ways: 'Ctrl+C', how: 'F8', hideout: 'F5' }), { open: 'Alt+E', how: 'F8' })
})
