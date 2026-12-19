import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { KeyAction, Keys } from '../src/core/keys.ts'
import { VK, copyPresses, type CopyVk } from '../src/core/copy-presses.ts'
import { hookCode } from '../src/main/hook-code.ts'
import { createCopyListener, type Deps } from '../src/main/copy-listener.ts'
import { createShortcuts } from '../src/main/shortcuts.ts'

/** Sahte oyun: Ctrl ile basılınca panoya yazar (sayaç artar). Gerçek tuş veya pano kullanılmaz. */
function rig(over: Partial<Deps> = {}) {
  const s = { time: 0, reads: 0, shots: 0, items: [] as boolean[], then: [] as (KeyAction | null)[], acts: [] as KeyAction[], guide: 0, missed: [] as string[], back: 0, visible: false, labels: false, counter: 1, log: [] as string[] }
  const l = createCopyListener({
    keyC: 46, isGameFront: () => true, isSelfFront: () => false, isVisible: () => s.visible, openOnCopy: () => false,
    counter: () => s.counter, readText: async () => { s.reads++; return 'gizli pano metni' }, wait: async () => { s.counter++ }, now: () => s.time,
    copyThen: () => null, onShoot: () => { s.shots++ }, onGuide: () => { s.guide++ }, labelled: () => s.labels, unlabel: () => { s.labels = false }, release: () => { s.back++ }, onMissed: (w) => { s.missed.push(w) }, onAction: (a) => { s.acts.push(a) },
    copies: () => false, pressCopy: () => { throw new Error('ayar kapalıyken oyuna tuş gönderildi') }, letGo: () => { throw new Error('basılmayan Alt bırakıldı') }, mouseOnSelf: () => false, codeOf: () => null,
    onItemText: (_t, asked, then) => { s.items.push(asked); s.then.push(then) }, open: () => { s.visible = true }, hide: () => { s.visible = false },
    log: (w) => { s.log.push(w) }, ...over,
  })
  const press = async (o: object) => { s.time += 1000; const e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: false, ...o }; await l.keydown(e); l.keyup(e) }
  return { l, s, press }
}
const ALT = { altKey: true }, CTRL = { ctrlKey: true }, BOTH = { ctrlKey: true, altKey: true }

test('rehber tuşu: yalnızca kendi penceresine haber verir; pano okunmaz, tuş gönderilmez, resim alınmaz, ana pencere açılmaz', async () => {
  const { l, s } = rig({ copies: () => true }); s.time = 5000; await l.press('guide')
  assert.deepEqual([s.guide, s.reads, s.shots, s.visible, s.acts, s.items], [1, 0, 0, false, [], []])
})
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
test('Ctrl içermeyen kısayol: kopyalanmış itemle açar; yeni kopya yokken tekrar basmak gizlemez, okumaz, nedenini söyler', async () => {
  const { l, s } = rig(), tap = async () => { s.time += 1200; await l.press('market') }
  await tap(); assert.deepEqual([s.visible, s.reads, s.missed], [true, 1, []])
  for (let i = 0; i < 4; i++) await tap()
  assert.deepEqual([s.visible, s.reads, s.missed], [true, 1, ['same', 'same', 'same', 'same']])
})
test('sabırsız çift basış pencereyi kapatmaz (18 Aralık 2026 günlüğündeki durum)', async () => {
  for (const gap of [40, 350, 700, 1200]) {
    const { l, s } = rig({ codeOf: () => 35 }), e = { keycode: 35, ctrlKey: false, shiftKey: false, altKey: true }
    for (let i = 0; i < 2; i++) { s.time += gap; await Promise.all([l.keydown(e), l.press('market')]); l.keyup(e) }
    assert.deepEqual([s.visible, s.reads], [true, 1], `${gap} ms`)
  }
})
test('her itemde "Ctrl+C, sonra kısayol" alışkanlığı açık pencereyi kapatmaz', async () => {
  const { l, s, press } = rig(), tap = async () => { s.time += 1200; await l.press('market') }
  s.counter++; await tap(); assert.equal(s.visible, true)
  await press(CTRL); assert.equal(s.reads, 2, 'açık pencere Ctrl+C ile yenilenir')
  await tap(); assert.equal(s.visible, true)
  await tap(); assert.equal(s.visible, true)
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
test('pencerenin kendisi seçiliyken kısayol gizlemez, göster/gizle tuşu gizler', async () => {
  const { l, s } = rig({ isGameFront: () => false, isSelfFront: () => true })
  for (let i = 0; i < 2; i++) { s.time += 1200; await l.press('market') } assert.equal(s.visible, true)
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
test('kısayol basılı tutulunca tekrarları sayılmaz: bir okuma, pencere açık kalır', async () => {
  const { l, s } = rig()
  s.time = 1000; await l.press('market'); for (let i = 0; i < 20; i++) { s.time += i ? 33 : 500; await l.press('market') }
  assert.deepEqual([s.visible, s.reads], [true, 1])
})
test('seçilen tuş: bir basış en çok bir okuma; yeni kopya yoksa eldeki itemle çalışır, tekrar basmak gizlemez', async () => {
  const { l, s } = rig(), tap = async (a: KeyAction) => { s.time += 1200; await l.press(a) }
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
  s.time = 1000; await l.press('toggle'); assert.deepEqual([s.reads, s.visible], [0, true]); s.time += 1200; await l.press('toggle'); assert.equal(s.visible, false)
  s.time += 1200; await l.press('prices'); assert.deepEqual([s.reads, s.acts, s.visible], [0, ['prices'], true])
  const off = rig({ isGameFront: () => false }); off.s.time = 1000; for (const a of ['search', 'market', 'toggle', 'mods'] as const) await off.l.press(a)
  assert.deepEqual([off.s.reads, off.s.acts, off.s.visible], [0, [], false])
})
test('yalnız Alt+C dinlenmez: okumaz, açmaz, tuş göndermez; Ctrl+Alt+C hep çalışır', async () => {
  const { s, press } = rig({ copies: () => true })
  await press(ALT); assert.deepEqual([s.reads, s.visible, s.missed, s.log], [0, false, [], []])
  await press(BOTH); assert.deepEqual([s.reads, s.visible], [1, true])
})
test('kısayollar yalnızca öndeyken kayıtlıdır; kayıtlı olmayan bildirilir, tuş beklerken hepsi susar', () => {
  let front = false, told = 0; const held = new Set<string>(), other = new Set(['Alt+M']), pressed: KeyAction[] = [], press = new Map<string, () => void>()
  const s = createShortcuts({ front: () => front, register: (k, f) => { if (other.has(k)) return false; assert.ok(!held.has(k)); held.add(k); press.set(k, f); return true }, unregister: (k) => { assert.ok(held.delete(k), k) }, press: (a) => { pressed.push(a) }, log: () => {}, onTaken: () => { told++ } }, { mods: 'Alt+C', market: 'Alt+M' } as Keys)
  s.tick(); assert.equal(held.size, 0)
  front = true; s.tick(); s.tick(); assert.deepEqual([[...held], s.state().taken, told], [['Alt+C'], ['market'], 1])
  press.get('Alt+C')!(); assert.deepEqual(pressed, ['mods'])
  s.pause(true); assert.equal(held.size, 0); s.pause(false); assert.equal(held.size, 1)
  s.set({ mods: 'F9', market: 'Alt+K' }); assert.deepEqual([[...held].sort(), s.state().taken], [['Alt+K', 'F9'], []])
  front = false; s.tick(); assert.equal(held.size, 0)
})
test('Ctrl+Alt+C yeni item getirmezse eski item sessizce kalmaz: nedeni yazılır, klavye bırakılır', async () => {
  const self = rig({ isGameFront: () => false, isSelfFront: () => true }); self.s.visible = true
  await self.press(BOTH); assert.deepEqual([self.s.reads, self.s.missed, self.s.back, self.s.visible], [0, ['self'], 1, true])
  const away = rig({ isGameFront: () => false }); await away.press(BOTH); assert.deepEqual([away.s.missed, away.s.back], [[], 0], 'pencere kapalıyken başka programdaki kısayola karışmaz')
  away.s.visible = true; await away.press(BOTH); assert.deepEqual([away.s.reads, away.s.missed, away.s.back], [0, ['away'], 0])
  const empty = rig({ counter: () => 5 }); await empty.press(BOTH); empty.s.time += 1000; await empty.press(BOTH); assert.deepEqual([empty.s.reads, empty.s.missed], [1, ['empty', 'empty']])
})
test('Runeshape ve stash tuşları: yalnızca oyun öndeyken, basış başına bir resim; pano okunmaz', async () => { for (const k of ['runes', 'stash'] as const) {
  let game = true; const { l, s } = rig({ isGameFront: () => game, isSelfFront: () => !game })
  for (let i = 0; i < 30; i++) { s.time += 40; await l.press(k) } // basılı tutma
  assert.deepEqual([s.shots, s.reads], [1, 0]); s.time += 1200; await l.press(k); assert.equal(s.shots, 2)
  s.labels = true; s.time += 1200; await l.press(k); assert.deepEqual([s.shots, s.labels], [2, false], 'fiyatlar ekrandayken aynı tuş onları kaldırır, yeni resim almaz')
  game = false; s.time += 1200; await l.press(k); assert.equal(s.shots, 2, 'oyun önde değilken resim alınmaz')
} })
test('Ctrl+Alt+C yeni item getirince seçilen işi yapar; yeni item gelmezse yapmaz', async () => {
  const a = rig({ copyThen: () => 'search' }); await a.press(BOTH); assert.deepEqual(a.s.then, ['search'])
  const b = rig({ copyThen: () => 'search', wait: async () => {} }); await b.press(BOTH); await b.press(BOTH); assert.deepEqual([b.s.then, b.s.acts], [[null], []]); assert.deepEqual(b.s.missed, ['empty', 'empty'])
})
test('yeni kopya yokken açılan eski item için uyarır; oyun önde değilken Ctrl+Alt+C de sessiz kalmaz', async () => {
  const a = rig(); a.s.time = 1000; await a.l.press('market'); a.s.visible = false; a.s.time += 1200; await a.l.press('market'); assert.deepEqual([a.s.visible, a.s.reads, a.s.missed], [true, 1, ['same']])
  const b = rig({ isGameFront: () => false }); b.s.visible = true; await b.press(BOTH); assert.deepEqual([b.s.reads, b.s.missed], [0, ['away']])
})

/** Uygulamanın kopyalama tuşunu gönderdiği hal. Sahte oyun: farenin altında item varsa tuş gelince panoya yazar, basılan C dinleyiciye geri gelir. */
function direct(o: { item?: string | null; over?: Partial<Deps> } = {}) {
  const g = { item: 'item A' as string | null, clip: '', sent: [] as KeyAction[], ctrl: true, alt: false, texts: [] as string[], onSelf: false, front: true, writing: false }
  if (o.item !== undefined) g.item = o.item
  const r = rig({
    copies: () => true, mouseOnSelf: () => g.onSelf, isGameFront: () => g.front, isSelfFront: () => !g.front, codeOf: (a) => ({ search: 18, mods: 46, how: 35 } as Record<string, number>)[a] ?? null,
    letGo: () => { assert.ok(g.alt); g.alt = false },
    pressCopy: (a) => { assert.ok(g.front, 'oyun önde değilken tuş gönderildi'); if (!g.ctrl) return 'ctrl'; assert.ok(!g.alt, 'önceki Alt bırakılmadan yenisine basıldı'); g.alt = true; g.sent.push(a); g.writing = g.item !== null; const c = a === 'mods' ? ['up', 'down', 'up'] as const : ['down', 'up'] as const
      for (const x of c) queueMicrotask(() => { const e = { keycode: 46, ctrlKey: true, shiftKey: false, altKey: true }; void (x === 'down' ? r.l.keydown(e) : r.l.keyup(e)) }); return [...c] },
    wait: async (ms) => { r.s.time += ms; if (g.writing) { g.writing = false; g.clip = g.item!; r.s.counter++ } }, readText: async () => { r.s.reads++; g.texts.push(g.clip); return g.clip }, ...o.over,
  })
  const tap = async (a: KeyAction, gap = 400) => { r.s.time += gap; await r.l.press(a); const up = ({ search: 18, how: 35, mods: 46 } as Record<string, number>)[a]; if (up) r.l.keyup({ keycode: up, ctrlKey: false, shiftKey: false, altKey: true }) }
  return { ...r, g, tap }
}
test('kısayol farenin altındaki itemde doğrudan çalışır: basış başına bir kopyalama tuşu, bir okuma', async () => {
  const { s, g, tap } = direct()
  await tap('search'); assert.deepEqual([g.sent, g.texts, s.then, s.reads, s.visible], [['search'], ['item A'], ['search'], 1, true])
  g.item = 'item B'; await tap('search'); assert.deepEqual([g.texts, s.missed, s.reads], [['item A', 'item B'], [], 2], 'başka item, uyarısız') // 18 Aralık 2026 ekran görüntüsü
  g.item = 'item C'; await tap('how'); assert.deepEqual([g.texts.at(-1), s.then.at(-1), g.sent.length, s.reads], ['item C', 'how', 3, 3])
  g.item = 'item D'; await tap('mods'); assert.deepEqual([g.texts.at(-1), s.then.at(-1), g.sent.length, s.reads], ['item D', 'mods', 4, 4])
})
test('Ctrl+Alt+C ile bir item, ardından başka itemde fiyat tuşu: ikincisi aranır', async () => {
  const { s, g, tap, press } = direct(); g.writing = true
  await press(BOTH); assert.deepEqual([g.texts, g.sent], [['item A'], []], 'elle kopyada uygulama tuş göndermez')
  g.item = 'item B'; await tap('search'); assert.deepEqual([g.texts, s.missed, g.sent], [['item A', 'item B'], [], ['search']])
})
test('farenin altında item yoksa yeniden göndermez, eski itemi aramaz, söyler', async () => {
  const { s, g, tap } = direct(); await tap('search'); g.item = null
  await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.then, s.acts, s.missed], [2, 1, ['search'], ['market'], ['none']])
  await tap('mods'); assert.deepEqual([g.sent.length, s.reads, s.acts.at(-1), s.missed, s.visible], [3, 1, 'mods', ['none', 'none'], true])
})
test('tuşu basılı tutmak yeni kopyalama tuşu göndermez; bırakıp yeniden basmak gönderir', async () => {
  for (const first of [250, 500, 1000]) {
    const { l, s, g } = direct(); s.time = 5000; await l.press('search'); s.time += first
    for (let i = 0; i < 200; i++) { await l.press('search'); s.time += 33 }
    assert.deepEqual([g.sent.length, s.reads], [1, 1], `${first} ms`)
    l.keyup({ keycode: 18, ctrlKey: false, shiftKey: false, altKey: true }); s.time += 130; await l.press('search'); assert.equal(g.sent.length, 2)
  }
})
test('uygulamanın kendi C basışı oyuncunun basışı sayılmaz', async () => {
  const { l, s, g } = direct(), e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: true }
  s.time = 5000; await Promise.all([l.keydown(e), l.press('mods')]); for (let i = 0; i < 60; i++) { s.time += 33; await l.keydown(e); await l.press('mods') }
  assert.deepEqual([g.sent, s.reads], [['mods'], 1]); l.keyup(e); s.time += 400; await l.keydown(e); await l.press('mods'); assert.deepEqual([g.sent, s.reads], [['mods', 'mods'], 2])
})
test('kopyalama tuşu gönderilmez: göster/gizle, fiyat listesi, Runeshape, elle kopya; oyun önde değilken; fare bu pencerenin üstündeyken', async () => {
  const { s, g, tap, press } = direct(); await tap('search')
  for (const a of ['toggle', 'toggle', 'prices', 'runes', 'stash'] as const) await tap(a); await press(CTRL); await press(BOTH); assert.equal(g.sent.length, 1)
  g.onSelf = true; const reads = s.reads; await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.acts.at(-1), s.missed.includes('same')], [1, reads, 'search', false], 'eldeki itemi arar')
  const away = direct({ over: { isGameFront: () => false, isSelfFront: () => false } }); for (const a of ['search', 'mods', 'how'] as const) await away.tap(a); assert.deepEqual([away.g.sent, away.s.reads], [[], 0])
  const off = direct({ over: { copies: () => false } }); for (const a of ['search', 'mods', 'how'] as const) await off.tap(a); assert.deepEqual(off.g.sent, [])
})
test('klavye yazı kutusunda kalmışken oyundaki itemde kısayol: önce klavye bırakılır, sonra bir kez gönderilir', async () => {
  const r = direct(); r.g.front = false; const back = direct({ over: { release: () => { back.g.front = true } } }); back.g.front = false
  await back.tap('search'); assert.deepEqual([back.g.sent, back.g.texts], [['search'], ['item A']])
  await r.tap('search'); assert.deepEqual([r.g.sent, r.s.back], [[], 1], 'oyun öne gelmediyse gönderilmez')
})
test('Ctrl bırakılmışsa hiçbir şey gönderilmez, eski item aranmaz, nedeni söylenir', async () => {
  const { s, g, tap } = direct(); await tap('search'); g.ctrl = false; g.item = 'item B'
  await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.then, s.acts, s.missed, s.visible], [1, 1, ['search'], ['market'], ['ctrl'], true])
  await tap('how'); assert.deepEqual([g.sent.length, s.reads, s.acts, s.missed], [1, 1, ['market', 'how'], ['ctrl', 'ctrl']])
  g.ctrl = true; await tap('search'); assert.deepEqual([g.sent.length, g.texts.at(-1)], [2, 'item B'])
})
test('eklenen Alt her basıştan sonra bırakılır: item varken, yokken ve beklerken hata çıkınca', async () => {
  const { g, tap } = direct(); await tap('search'); assert.equal(g.alt, false); g.item = null; await tap('search'); assert.deepEqual([g.sent.length, g.alt], [2, false])
  const bad = direct({ over: { wait: async () => { throw new Error('x') } } }); await assert.rejects(bad.tap('search')); assert.deepEqual([bad.g.sent.length, bad.g.alt], [1, false])
})
test('gönderilen tuşlar, oyuncunun tuttuğu Ctrl ile tam bir Ctrl+Alt+C eder; Ctrl hiçbir zaman gönderilmez, Alt dışında basılı tuş kalmaz', () => {
  const all = Object.values(VK); assert.deepEqual(all, [0x10, 0x12, 0x43], 'Ctrl (0x11, 0xA2, 0xA3) ve fare tuşları listede yok')
  for (let m = 0; m < 8; m++) {
    const held = new Set(all.filter((_, i) => m & (1 << i))), down = new Set<CopyVk>(held), list = copyPresses(held); let copies = 0
    for (const p of list) { if (p.up) { assert.ok(down.has(p.vk)); down.delete(p.vk) } else { assert.ok(!down.has(p.vk), 'zaten basılı tuşa yeniden basılmaz'); down.add(p.vk); if (p.vk === VK.c) { copies++; assert.deepEqual([down.has(VK.alt), down.has(VK.shift)], [true, false]) } } }
    assert.equal(copies, 1); assert.ok(list.length <= 5); assert.deepEqual([...down], [VK.alt], 'eklenen Alt ayrıca bırakılır'); assert.equal(list.some((p) => p.vk === VK.alt), !held.has(VK.alt), 'oyuncunun tuttuğu Alt\'a dokunulmaz')
  }
})
test('tuş boş mu diye bakmak onu bırakır; kendi kısayolumuz dolu sayılmaz, başka programınki sayılır', () => {
  const held = new Set<string>(), other = new Set(['Ctrl+H']); let front = true
  const s = createShortcuts({ front: () => front, register: (k) => { if (other.has(k) || held.has(k)) return false; held.add(k); return true }, unregister: (k) => { assert.ok(held.delete(k), k) }, press: () => {}, log: () => {}, onTaken: () => {} }, { toggle: 'Alt+H', search: 'Ctrl+H' })
  s.tick(); assert.deepEqual([s.free('Alt+H'), s.free('Ctrl+H'), s.free('Ctrl+G'), [...held]], [true, false, true, ['Alt+H']])
  s.pause(true); assert.deepEqual([s.free('Alt+H'), s.free('Ctrl+H'), held.size], [true, false, 0]); front = false; s.pause(false); assert.equal(held.size, 0)
})
test('seçilebilen her tuşun dinleyicide karşılığı var', async () => {
  const { fromPress } = await import('../src/core/keys.ts'), names = new Set<string>()
  for (let k = 1; k < 256; k++) { const n = fromPress({ keyCode: k, ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }); if (n) names.add(n.split('+').at(-1)!) }
  assert.ok(names.size > 80); for (const n of names) assert.equal(typeof hookCode(n), 'number', n); assert.equal(hookCode('C'), 46); assert.equal(hookCode('yok'), null)
})
