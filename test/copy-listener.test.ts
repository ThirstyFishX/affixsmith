import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { KeyAction, Keys } from '../src/core/keys.ts'
import { createCopyListener, type Deps } from '../src/main/copy-listener.ts'
import { createShortcuts } from '../src/main/shortcuts.ts'

/** Sahte oyun: Ctrl ile basılınca panoya yazar (sayaç artar). Gerçek tuş veya pano kullanılmaz. */
function rig(over: Partial<Deps> = {}) {
  const s = { time: 0, reads: 0, shots: 0, items: [] as boolean[], then: [] as (KeyAction | null)[], acts: [] as KeyAction[], missed: [] as string[], back: 0, visible: false, counter: 1, log: [] as string[] }
  const l = createCopyListener({
    keyC: 46, isGameFront: () => true, isSelfFront: () => false, isVisible: () => s.visible, openOnCopy: () => false,
    counter: () => s.counter, readText: async () => { s.reads++; return 'gizli pano metni' }, wait: async () => { s.counter++ }, now: () => s.time,
    altCOpens: () => true, copyThen: () => null, onShoot: () => { s.shots++ }, release: () => { s.back++ }, onMissed: (w) => { s.missed.push(w) }, onAction: (a) => { s.acts.push(a) },
    onItemText: (_t, asked, then) => { s.items.push(asked); s.then.push(then) }, open: () => { s.visible = true }, hide: () => { s.visible = false },
    log: (w) => { s.log.push(w) }, ...over,
  })
  const press = async (o: object) => { s.time += 1000; const e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: false, ...o }; await l.keydown(e); l.keyup(e) }
  return { l, s, press }
}
const ALT = { altKey: true }, CTRL = { ctrlKey: true }, BOTH = { ctrlKey: true, altKey: true }

test('bir tuş basışı = tam bir pano okuması (basılı tutma tekrarları dahil)', async () => {
  const { l, s, press } = rig()
  const e = { keycode: 46, shiftKey: false, ...BOTH }
  for (let i = 0; i < 20; i++) await l.keydown(e)
  assert.equal(s.reads, 1)
  l.keyup(e); await press(BOTH)
  assert.equal(s.reads, 2)
})
test('Ctrl+Alt+C tek basışta okur ve açar', async () => {
  const { s, press } = rig()
  await press(BOTH)
  assert.deepEqual([s.reads, s.visible, s.items], [1, true, [true]])
})
test('Alt+C: kopyalanmış itemle açar; yeni kopya yokken tekrar basmak gizlemez, okumaz, nedenini söyler', async () => {
  const { s, press } = rig()
  await press(ALT); assert.deepEqual([s.visible, s.reads, s.missed], [true, 1, []])
  for (let i = 0; i < 4; i++) await press(ALT)
  assert.deepEqual([s.visible, s.reads, s.missed], [true, 1, ['same', 'same', 'same', 'same']])
})
test('sabırsız çift basış pencereyi kapatmaz (18 Aralık 2026 günlüğündeki durum)', async () => {
  for (const gap of [40, 350, 700, 1200]) {
    const { l, s } = rig(), e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: true }
    for (let i = 0; i < 2; i++) { s.time += gap; await Promise.all([l.keydown(e), l.press('open')]); l.keyup(e) }
    assert.deepEqual([s.visible, s.reads], [true, 1], `${gap} ms`)
  }
})
test('her itemde "Ctrl+C, sonra Alt+C" alışkanlığı açık pencereyi kapatmaz', async () => {
  const { s, press } = rig()
  s.counter++; await press(ALT); assert.equal(s.visible, true)
  await press(CTRL); assert.equal(s.reads, 2, 'açık pencere Ctrl+C ile yenilenir')
  await press(ALT); assert.equal(s.visible, true)
  await press(ALT); assert.equal(s.visible, true)
})
test('pencere kapalıyken Ctrl+C panoyu okumaz ve pencere açmaz (başka programlarla çakışmaz)', async () => {
  const { s, press } = rig()
  await press(CTRL); assert.deepEqual([s.reads, s.visible], [0, false])
  const on = rig({ openOnCopy: () => true })
  await on.press(CTRL); assert.deepEqual([on.s.reads, on.s.items], [1, [false]])
})
test('oyun önde değilken pano okunmaz', async () => {
  const { s, press } = rig({ isGameFront: () => false })
  for (const k of [ALT, CTRL, BOTH]) await press(k)
  assert.deepEqual([s.reads, s.visible], [0, false])
})
test('pencerenin kendisi seçiliyken Alt+C gizlemez, göster/gizle tuşu gizler', async () => {
  const { l, s, press } = rig({ isGameFront: () => false, isSelfFront: () => true })
  await press(ALT); await press(ALT); assert.equal(s.visible, true)
  s.time += 1000; await l.press('toggle'); assert.equal(s.visible, false)
})
test('tek başına C, Shift\'li basış ve başka tuşlar yok sayılır', async () => {
  const { s, press } = rig()
  await press({}); await press({ ...ALT, keycode: 30 }); await press({ ...ALT, shiftKey: true }); await press({ ...CTRL, shiftKey: true })
  assert.deepEqual([s.reads, s.visible, s.log], [0, false, []])
})
test('oyun panoya yazmazsa sonsuza dek beklemez, eski metni yeniden okumaz', async () => {
  const { s, press } = rig({ wait: async () => {} })
  await press(BOTH); await press(BOTH)
  assert.deepEqual([s.reads, s.visible], [1, true])
})
test('günlüğe pano içeriği yazılmaz', async () => {
  const { s, press } = rig()
  await press(BOTH); await press(CTRL)
  assert.ok(s.log.length >= 2 && !s.log.join().includes('gizli'))
})
test('Alt+C iki yoldan gelse de tek basış sayılır; yalnızca Windows kısayolundan gelse de çalışır', async () => {
  for (const first of ['dinleyici', 'kısayol']) {
    const { l, s } = rig(), e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: true }
    const hook = () => l.keydown(e), hot = () => l.press('open')
    s.time = 1000; await (first === 'kısayol' ? hot() : hook()); s.time += 5; await (first === 'kısayol' ? hook() : hot())
    assert.deepEqual([s.visible, s.reads], [true, 1], first)
    s.time += 500; await hot(); assert.equal(s.visible, true, `${first}: basılı tutma tekrarı`)
    l.keyup(e); s.time += 1000; await hot(); assert.equal(s.visible, true, `${first}: ikinci basış gizlemez`)
  }
  const { l, s } = rig()
  s.time = 1000; await l.press('open'); for (let i = 0; i < 20; i++) { s.time += i ? 33 : 500; await l.press('open') }
  assert.deepEqual([s.visible, s.reads], [true, 1])
})
test('seçilen tuş: bir basış en çok bir okuma; yeni kopya yoksa eldeki itemle çalışır, tekrar basmak gizlemez', async () => {
  const { l, s } = rig(), tap = async (a: KeyAction) => { s.time += 1000; await l.press(a) }
  await tap('market'); assert.deepEqual([s.reads, s.then, s.acts, s.visible], [1, ['market'], [], true])
  await tap('ways'); assert.deepEqual([s.reads, s.acts, s.visible], [1, ['ways'], true], 'başka sekme gizlemez')
  await tap('ways'); assert.deepEqual([s.reads, s.visible], [1, true])
  s.counter++; await tap('ways'); assert.deepEqual([s.reads, s.then.at(-1), s.visible], [2, 'ways', true])
  for (let i = 0; i < 20; i++) { s.time += 33; await l.press('ways') } // basılı tutma
  assert.deepEqual([s.reads, s.visible], [2, true])
  await tap('search'); await tap('search'); assert.deepEqual([s.acts.slice(-2), s.visible], [['search', 'search'], true], 'arama gizlemez')
  for (let i = 0; i < 20; i++) { s.time += 33; await l.press('search') }
  assert.equal(s.acts.filter((a) => a === 'search').length, 2, 'basılı tutmak yeni arama açmaz')
})
test('göster/gizle ve fiyat tuşu panoyu okumaz; oyun önde değilken hiçbiri çalışmaz', async () => {
  const { l, s } = rig()
  s.time = 1000; await l.press('toggle'); assert.deepEqual([s.reads, s.visible], [0, true]); s.time += 1000; await l.press('toggle'); assert.equal(s.visible, false)
  s.time += 1000; await l.press('prices'); assert.deepEqual([s.reads, s.acts, s.visible], [0, ['prices'], true])
  const off = rig({ isGameFront: () => false }); off.s.time = 1000; for (const a of ['search', 'market', 'toggle', 'open'] as const) await off.l.press(a)
  assert.deepEqual([off.s.reads, off.s.acts, off.s.visible], [0, [], false])
})
test('Alt+C başka tuşa taşınınca eski hali açmaz, Ctrl+Alt+C hep çalışır', async () => {
  const { l, s, press } = rig({ altCOpens: () => false })
  await press(ALT); assert.deepEqual([s.reads, s.visible], [0, false])
  s.time += 1000; await l.press('open'); assert.deepEqual([s.reads, s.visible], [1, true])
  s.visible = false; await press(BOTH); assert.deepEqual([s.reads, s.visible], [2, true])
})
test('kısayollar yalnızca öndeyken kayıtlıdır; kayıtlı olmayan bildirilir, tuş beklerken hepsi susar', () => {
  let front = false, told = 0; const held = new Set<string>(), other = new Set(['Alt+M']), pressed: KeyAction[] = [], press = new Map<string, () => void>()
  const s = createShortcuts({ front: () => front, register: (k, f) => { if (other.has(k)) return false; assert.ok(!held.has(k)); held.add(k); press.set(k, f); return true }, unregister: (k) => { assert.ok(held.delete(k), k) }, press: (a) => { pressed.push(a) }, log: () => {}, onTaken: () => { told++ } }, { open: 'Alt+C', market: 'Alt+M' } as Keys)
  s.tick(); assert.equal(held.size, 0)
  front = true; s.tick(); s.tick(); assert.deepEqual([[...held], s.state().taken, told], [['Alt+C'], ['market'], 1])
  press.get('Alt+C')!(); assert.deepEqual(pressed, ['open'])
  s.pause(true); assert.equal(held.size, 0); s.pause(false); assert.equal(held.size, 1)
  s.set({ open: 'F9', market: 'Alt+K' }); assert.deepEqual([[...held].sort(), s.state().taken], [['Alt+K', 'F9'], []])
  front = false; s.tick(); assert.equal(held.size, 0)
})
test('satıcı mesajı panoya yazılınca sıradaki Alt+C onu item sanmaz', async () => {
  const { l, s, press } = rig(); await press(ALT); s.counter++; l.skip()
  await press(ALT); assert.deepEqual([s.reads, s.visible, s.missed], [1, true, ['same']])
})
test('Ctrl+Alt+C yeni item getirmezse eski item sessizce kalmaz: nedeni yazılır, klavye bırakılır', async () => {
  const self = rig({ isGameFront: () => false, isSelfFront: () => true }); self.s.visible = true
  await self.press(BOTH); assert.deepEqual([self.s.reads, self.s.missed, self.s.back, self.s.visible], [0, ['self'], 1, true])
  const away = rig({ isGameFront: () => false }); await away.press(BOTH); assert.deepEqual([away.s.missed, away.s.back], [[], 0], 'pencere kapalıyken başka programdaki kısayola karışmaz')
  away.s.visible = true; await away.press(BOTH); assert.deepEqual([away.s.reads, away.s.missed, away.s.back], [0, ['away'], 0])
  const empty = rig({ counter: () => 5 }); await empty.press(BOTH); empty.s.time += 1000; await empty.press(BOTH); assert.deepEqual([empty.s.reads, empty.s.missed], [1, ['empty', 'empty']])
})
test('Runeshape tuşu: yalnızca oyun öndeyken, basış başına bir resim; pano okunmaz', async () => {
  let game = true; const { l, s } = rig({ isGameFront: () => game, isSelfFront: () => !game })
  for (let i = 0; i < 30; i++) { s.time += 40; await l.press('runes') } // basılı tutma
  assert.deepEqual([s.shots, s.reads], [1, 0]); s.time += 1000; await l.press('runes'); assert.equal(s.shots, 2)
  game = false; s.time += 1000; await l.press('runes'); assert.equal(s.shots, 2, 'oyun önde değilken resim alınmaz')
})
test('Ctrl+Alt+C yeni item getirince seçilen işi yapar; yeni item gelmezse yapmaz', async () => {
  const a = rig({ copyThen: () => 'search' }); await a.press(BOTH); assert.deepEqual(a.s.then, ['search'])
  const b = rig({ copyThen: () => 'search', wait: async () => {} }); await b.press(BOTH); await b.press(BOTH); assert.deepEqual([b.s.then, b.s.acts], [[null], []]); assert.deepEqual(b.s.missed, ['empty', 'empty'])
})
test('yeni kopya yokken açılan eski item için uyarır; oyun önde değilken Alt+C de sessiz kalmaz', async () => {
  const a = rig(); await a.press(ALT); a.s.visible = false; await a.press(ALT); assert.deepEqual([a.s.visible, a.s.reads, a.s.missed], [true, 1, ['same']])
  const b = rig({ isGameFront: () => false }); b.s.visible = true; await b.press(ALT); assert.deepEqual([b.s.reads, b.s.missed], [0, ['away']])
})
