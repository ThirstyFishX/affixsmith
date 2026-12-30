import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Go, KeyAction, Keys } from '../src/core/keys.ts'
import { HOME, homePresses } from '../src/core/chat-presses.ts'
import { VK, beforeTap, tap as tapPresses, type CopyPress, type CopyVk } from '../src/core/copy-presses.ts'
import { hookCode } from '../src/main/hook-code.ts'
import { createCopyListener, type Deps } from '../src/main/copy-listener.ts'
import { createShortcuts } from '../src/main/shortcuts.ts'

/** Sahte oyun: Ctrl ile basılınca panoya yazar (sayaç artar). Gerçek tuş veya pano kullanılmaz. */
function rig(over: Partial<Deps> = {}) {
  const s = { time: 0, reads: 0, shots: 0, items: [] as boolean[], then: [] as (Go | null)[], acts: [] as Go[], guide: 0, missed: [] as string[], back: 0, visible: false, labels: false, counter: 1, log: [] as string[] }
  const l = createCopyListener({
    keyC: 46, isGameFront: () => true, isSelfFront: () => false, isVisible: () => s.visible, openOnCopy: () => false,
    counter: () => s.counter, readText: async () => { s.reads++; return 'gizli pano metni' }, wait: async () => { s.counter++ }, now: () => s.time,
    keySearch: () => false, copyThen: () => null, onShoot: () => { s.shots++ }, onGuide: () => { s.guide++ }, looks: () => false, onLook: () => { throw new Error('ayar kapalıyken resim istendi') }, closes: () => s.labels, unlabel: () => { s.labels = false }, release: () => { s.back++ }, onMissed: (w) => { s.missed.push(w) }, onAction: (a) => { s.acts.push(a) },
    copies: () => null, startCopy: () => { throw new Error('ayar kapalıyken oyuna tuş gönderildi') }, tapCopy: () => { throw new Error('ilk yarı olmadan C gönderildi') }, unheard: () => false, holding: () => true, letGo: () => { throw new Error('basılmayan tuş bırakıldı') }, mouseOnSelf: () => false, codeOf: () => null, letGoOf: () => true, goHome: () => { throw new Error('istenmeden sohbete yazıldı') },
    onItemText: (_t, asked, then) => { s.items.push(asked); s.then.push(then) }, open: () => { s.visible = true }, hide: () => { s.visible = false },
    log: (w) => { s.log.push(w) }, ...over,
  })
  const press = async (o: object) => { s.time += 1000; const e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: false, ...o }; await l.keydown(e); l.keyup(e) }
  return { l, s, press }
}
const ALT = { altKey: true }, CTRL = { ctrlKey: true }, BOTH = { ctrlKey: true, altKey: true }

test('rehber tuşu: yalnızca kendi penceresine haber verir; pano okunmaz, tuş gönderilmez, resim alınmaz, ana pencere açılmaz', async () => {
  const { l, s } = rig({ copies: () => 'ctrl' }); s.time = 5000; await l.press('guide')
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
test('uygulama kopyalamıyorken kısayol: kopyalanmış itemle açar; yeni kopya yokken tekrar basmak gizlemez, okumaz, nedenini söyler', async () => {
  const { l, s } = rig(), tap = async () => { s.time += 1200; await l.press('search') }
  await tap(); assert.deepEqual([s.visible, s.reads, s.missed], [true, 1, []])
  for (let i = 0; i < 4; i++) await tap()
  assert.deepEqual([s.visible, s.reads, s.missed], [true, 1, ['same', 'same', 'same', 'same']])
})
test('sabırsız çift basış pencereyi kapatmaz (18 Aralık 2026 günlüğündeki durum)', async () => {
  for (const gap of [40, 350, 700, 1200]) {
    const { l, s } = rig({ codeOf: () => 35 }), e = { keycode: 35, ctrlKey: false, shiftKey: false, altKey: true }
    for (let i = 0; i < 2; i++) { s.time += gap; await Promise.all([l.keydown(e), l.press('search')]); l.keyup(e) }
    assert.deepEqual([s.visible, s.reads], [true, 1], `${gap} ms`)
  }
})
test('her itemde "Ctrl+C, sonra kısayol" alışkanlığı açık pencereyi kapatmaz', async () => {
  const { l, s, press } = rig(), tap = async () => { s.time += 1200; await l.press('search') }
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
  for (let i = 0; i < 2; i++) { s.time += 1200; await l.press('search') } assert.equal(s.visible, true)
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
  s.time = 1000; await l.press('search'); for (let i = 0; i < 20; i++) { s.time += i ? 33 : 500; await l.press('search') }
  assert.deepEqual([s.visible, s.reads], [true, 1])
})
test('seçilen tuş: bir basış en çok bir okuma; yeni kopya yoksa eldeki itemle çalışır, tekrar basmak gizlemez', async () => {
  const { l, s } = rig(), tap = async (a: KeyAction) => { s.time += 1200; await l.press(a) }
  await tap('search'); assert.deepEqual([s.reads, s.then, s.acts, s.visible], [1, ['market'], [], true], 'itemi açar, aramaz')
  await tap('prices'); assert.deepEqual([s.reads, s.acts, s.visible], [1, ['prices'], true], 'başka tuş gizlemez')
  const t = rig(); t.s.time = 5000; await t.l.press('temple'); assert.deepEqual([t.s.reads, t.s.shots, t.s.acts], [0, 1, []], 'temple tuşu panoyu okumaz, oyun öndeyken tek resim ister')
  const own = rig({ isGameFront: () => false, isSelfFront: () => true }); own.s.time = 5000; await own.l.press('temple'); assert.deepEqual([own.s.reads, own.s.shots, own.s.acts, own.s.visible], [0, 0, ['temple'], true], 'uygulamanın kendi penceresinde yalnızca sayfayı açar')
  s.counter++; await tap('search'); assert.deepEqual([s.reads, s.then.length, s.visible], [2, 2, true])
  for (let i = 0; i < 20; i++) { s.time += 33; await l.press('search') } // basılı tutma
  assert.deepEqual([s.reads, s.acts, s.visible], [2, ['prices'], true], 'basılı tutmak yeni basış sayılmaz')
  await tap('find'); assert.deepEqual([s.reads, s.acts.splice(1), s.visible], [2, ['find'], true], 'pazarda ara panoyu okumaz')
  await tap('search'); await tap('search'); assert.deepEqual([s.reads, s.acts, s.visible], [2, ['prices', 'market', 'market'], true], 'yeniden basmak gizlemez')
  for (let i = 0; i < 20; i++) { s.time += 33; await l.press('search') }
  assert.equal(s.acts.length, 3, 'basılı tutmak yeni basış sayılmaz'); assert.ok(![...s.then, ...s.acts].includes('search'))
})
test('göster/gizle ve fiyat tuşu panoyu okumaz; oyun önde değilken hiçbiri çalışmaz', async () => {
  const { l, s } = rig()
  s.time = 1000; await l.press('toggle'); assert.deepEqual([s.reads, s.visible], [0, true]); s.time += 1200; await l.press('toggle'); assert.equal(s.visible, false)
  s.time += 1200; await l.press('prices'); assert.deepEqual([s.reads, s.acts, s.visible], [0, ['prices'], true])
  const off = rig({ isGameFront: () => false }); off.s.time = 1000; for (const a of ['search', 'prices', 'toggle', 'guide', 'runes', 'stash'] as const) await off.l.press(a)
  assert.deepEqual([off.s.reads, off.s.shots, off.s.acts, off.s.visible], [0, 0, [], false])
})
test('yalnız Alt+C dinlenmez: okumaz, açmaz, tuş göndermez; Ctrl+Alt+C hep çalışır', async () => {
  const { s, press } = rig({ copies: () => 'ctrl' })
  await press(ALT); assert.deepEqual([s.reads, s.visible, s.missed, s.log], [0, false, [], []])
  await press(BOTH); assert.deepEqual([s.reads, s.visible], [1, true])
})
test('kısayollar yalnızca öndeyken kayıtlıdır; kayıtlı olmayan bildirilir, tuş beklerken hepsi susar', () => {
  let front = false, told = 0; const held = new Set<string>(), other = new Set(['Alt+M']), pressed: KeyAction[] = [], press = new Map<string, () => void>()
  const s = createShortcuts({ front: () => front, register: (k, f) => { if (other.has(k)) return false; assert.ok(!held.has(k)); held.add(k); press.set(k, f); return true }, unregister: (k) => { assert.ok(held.delete(k), k) }, press: (a) => { pressed.push(a) }, log: () => {}, onTaken: () => { told++ } }, { prices: 'Alt+C', stash: 'Alt+M' } as Keys)
  s.tick(); assert.equal(held.size, 0)
  front = true; s.tick(); s.tick(); assert.deepEqual([[...held], s.state().taken, told], [['Alt+C'], ['stash'], 1])
  press.get('Alt+C')!(); assert.deepEqual(pressed, ['prices'])
  s.pause(true); assert.equal(held.size, 0); s.pause(false); assert.equal(held.size, 1)
  s.set({ prices: 'F9', stash: 'Alt+K' }); assert.deepEqual([[...held].sort(), s.state().taken], [['Alt+K', 'F9'], []])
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
test('resim tuşları: ekrandakini yalnız kendi tuşu kapatır; mesaj ya da başka tuşun yazısı ek bir basış istemez', async () => {
  let on: string | null = 'stash', game = true; const asked: string[] = [], { l, s } = rig({ isGameFront: () => game, closes: (a, inGame) => { asked.push(`${a} ${inGame}`); return on === a }, unlabel: () => { on = null } })
  const press = async (k: 'stash' | 'army' | 'runes') => { s.time += 1200; await l.press(k) }
  await press('army'); assert.deepEqual([s.shots, on], [1, 'stash'], 'başka tuş doğrudan kendi resmini alır'); await press('stash'); assert.deepEqual([s.shots, on], [1, null]); await press('stash'); assert.equal(s.shots, 2)
  on = 'army'; game = false; await press('army'); assert.deepEqual([s.shots, on], [2, null], 'uygulamanın penceresi öndeyken de kapatır, resim almaz'); await press('runes'); assert.equal(s.shots, 2); assert.deepEqual(asked, ['army true', 'stash true', 'stash true', 'army false', 'runes false']); assert.equal(s.reads, 0)
})
test('Ctrl+Alt+C yeni item getirince seçilen işi yapar; yeni item gelmezse yapmaz', async () => {
  const a = rig({ copyThen: () => 'search' }); await a.press(BOTH); assert.deepEqual(a.s.then, ['search'])
  const b = rig({ copyThen: () => 'search', wait: async () => {} }); await b.press(BOTH); await b.press(BOTH); assert.deepEqual([b.s.then, b.s.acts], [[null], []]); assert.deepEqual(b.s.missed, ['empty', 'empty'])
})
test('"Fiyat tuşu hemen arasın" açıkken: yeni item bir kez aranır; item yoksa, Ctrl bırakılmışsa ve tuş basılı tutulunca aranmaz', async () => {
  let on = false; const { l, s, g, tap } = direct({ over: { keySearch: () => on } }), n = () => [...s.then, ...s.acts].filter((a) => a === 'search').length
  await tap('search'); assert.equal(n(), 0, 'kapalıyken aramaz')
  on = true; g.item = 'item B'; await tap('search'); assert.deepEqual([s.then.at(-1), n()], ['search', 1])
  for (let i = 0; i < 60; i++) { s.time += 33; await l.press('search') } assert.equal(n(), 1, 'basılı tutmak')
  l.keyup({ keycode: 18, ctrlKey: false, shiftKey: false, altKey: true }); g.item = null; await tap('search'); assert.deepEqual([s.acts.at(-1), n()], ['market', 1], 'farenin altında item yok')
  g.item = 'item C'; g.ctrl = false; await tap('search'); assert.deepEqual([s.acts.at(-1), n()], ['market', 1], 'Ctrl bırakılmış')
  for (const a of ['toggle', 'toggle', 'prices', 'runes', 'stash'] as const) await tap(a); assert.equal(n(), 1, 'ayar yalnızca fiyat tuşunundur')
})
test('yeni kopya yokken açılan eski item için uyarır; oyun önde değilken Ctrl+Alt+C de sessiz kalmaz', async () => {
  const a = rig(); a.s.time = 1000; await a.l.press('search'); a.s.visible = false; a.s.time += 1200; await a.l.press('search'); assert.deepEqual([a.s.visible, a.s.reads, a.s.missed], [true, 1, ['same']])
  const b = rig({ isGameFront: () => false }); b.s.visible = true; await b.press(BOTH); assert.deepEqual([b.s.reads, b.s.missed], [0, ['away']])
})

/** Uygulamanın kopyalama tuşunu gönderdiği hal. Sahte oyun: farenin altında item varsa tuş gelince panoya yazar, basılan C dinleyiciye geri gelir. */
function direct(o: { item?: string | null; /** Sohbetteki item: oyun ona ancak Alt basılıyken iki kare çizince geçer, o ana kadar bir öncekini kopyalar. */ chat?: boolean; /** Kısayolun kendi tuşu; 46 = C. */ key?: number; over?: Partial<Deps> } = {}) {
  const key = o.key ?? 18
  const g = { item: 'item A' as string | null, clip: '', sent: [] as KeyAction[], ctrl: true, alt: false, texts: [] as string[], onSelf: false, front: true, writing: false, under: null as string | null }
  if (o.item !== undefined) g.item = o.item
  const r = rig({
    copies: () => 'ctrl', mouseOnSelf: () => g.onSelf, isGameFront: () => g.front, isSelfFront: () => !g.front, codeOf: (a) => (a === 'search' || a === 'affixes' ? key : null),
    letGo: () => { g.alt = false },
    startCopy: (_a, altFirst) => { if (!g.front) return null; if (!g.ctrl) return 'ctrl'; assert.ok(!g.alt, 'önceki Alt bırakılmadan yenisine basıldı'); g.alt = altFirst; if (o.chat) g.under = null; return back(key === 46 ? ['up'] : []) },
    tapCopy: (a) => { if (!g.front) return null; if (!g.ctrl) return 'ctrl'; g.alt = true; g.sent.push(a); if (!o.chat) g.under = g.item; g.writing = g.under !== null; return back(['down', 'up']) },
    wait: async (ms) => { r.s.time += ms; if (g.writing) { g.writing = false; g.clip = g.under!; r.s.counter++ } else if (g.alt && ms >= 2 * 1000 / 60) g.under = g.item }, readText: async () => { r.s.reads++; g.texts.push(g.clip); return g.clip }, ...o.over,
  })
  const back = (c: ('down' | 'up')[]) => { for (const x of c) queueMicrotask(() => { const e = { keycode: 46, ctrlKey: true, shiftKey: false, altKey: true }; void (x === 'down' ? r.l.keydown(e) : r.l.keyup(e)) }); return c }
  const tap = async (a: KeyAction, gap = 400) => { r.s.time += gap; await r.l.press(a); if (a === 'search' || a === 'affixes') r.l.keyup({ keycode: key, ctrlKey: false, shiftKey: false, altKey: true }) }
  return { ...r, g, tap }
}
test('kısayol farenin altındaki itemde doğrudan çalışır: basış başına bir kopyalama tuşu, bir okuma', async () => {
  const { s, g, tap } = direct()
  await tap('search'); assert.deepEqual([g.sent, g.texts, s.then, s.reads, s.visible], [['search'], ['item A'], ['market'], 1, true])
  g.item = 'item B'; await tap('search'); assert.deepEqual([g.texts, s.missed, s.reads], [['item A', 'item B'], [], 2], 'başka item, uyarısız') // 18 Aralık 2026 ekran görüntüsü
  const c = direct({ key: 46 }); for (const item of ['item C', 'item D']) { c.g.item = item; await c.tap('search') } // kısayolun kendi tuşu C
  assert.deepEqual([c.g.sent.length, c.g.texts, c.s.reads, c.s.missed], [2, ['item C', 'item D'], 2, []])
})
test('sohbette gösterilen item Ctrl\'li tuşta ilk basışta okunur: Alt, C\'den iki kare önce basılır (19 Aralık 2026 günlüğündeki durum)', async () => {
  const { s, g, tap } = direct({ chat: true })
  for (const item of ['sohbet A', 'sohbet B', 'sohbet C']) { g.item = item; await tap('search') }
  assert.deepEqual([g.texts, g.sent.length, s.reads, s.missed, s.then], [['sohbet A', 'sohbet B', 'sohbet C'], 3, 3, [], ['market', 'market', 'market']])
  await tap('search'); assert.deepEqual([g.sent.length, s.reads], [4, 4]); assert.deepEqual(s.log.map((l) => /same item/.test(l)), [false, false, false, true], 'günlük aynı itemin yeniden geldiğini söyler'); assert.doesNotMatch(s.log.join(), /sohbet/)
})
test('Alt ile C arasında Ctrl bırakılırsa ya da oyun arkaya geçerse C gönderilmez, pano okunmaz, Alt bırakılır', async () => {
  for (const [why, change] of [['ctrl', { ctrl: false }], ['away', { front: false }]] as const) {
    const t = direct({ over: { wait: async () => { Object.assign(t.g, change) } } }); await t.tap('search')
    assert.deepEqual([t.g.sent, t.s.reads, t.g.alt, t.s.missed, t.s.acts], [[], 0, false, [why], ['market']])
  }
})
test('Ctrl+Alt+C ile bir item, ardından başka itemde fiyat tuşu: ikincisi açılır', async () => {
  const { s, g, tap, press } = direct(); g.writing = true; g.under = g.item
  await press(BOTH); assert.deepEqual([g.texts, g.sent], [['item A'], []], 'elle kopyada uygulama tuş göndermez')
  g.item = 'item B'; await tap('search'); assert.deepEqual([g.texts, s.missed, g.sent], [['item A', 'item B'], [], ['search']])
})
test('farenin altında item yoksa yeniden göndermez, eski itemi yenisi gibi göstermez, söyler', async () => {
  const { s, g, tap } = direct(); await tap('search'); g.item = null
  await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.then, s.acts, s.missed], [2, 1, ['market'], ['market'], ['none']])
  await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.then, s.acts, s.missed, s.visible], [3, 1, ['market'], ['market', 'market'], ['none', 'none'], true])
})
test("support gem: oyun bir şey kopyalamadıysa ve ayar açıksa basış başına tek resim; okunduysa eski item gösterilmez, okunmadıysa söylenir", async () => {
  let on = true, reads = true; const asked: Go[] = [], { l, s, g, tap } = direct({ over: { keySearch: () => true, looks: () => on, onLook: async (then) => { asked.push(then); assert.equal(s.visible, false, 'resimden önce pencere açılmaz'); return reads } } })
  await tap('search'); assert.deepEqual([asked, s.then, s.missed], [[], ['search'], []], 'kopyalanan itemde resim alınmaz'); l.keyup({ keycode: 46 } as never)
  s.visible = false; g.item = null; await tap('search'); assert.deepEqual([asked, s.reads, s.acts, s.missed, s.visible], [['search'], 1, [], [], true], 'okundu: pano bir daha okunmaz, eski iteme dönülmez')
  s.visible = false; g.item = 'A'; await tap('search'); assert.deepEqual([asked.length, s.reads, s.missed], [1, 2, []], "gem'den sonra aynı item yeniden açılır")
  g.item = null; s.visible = false; reads = false; await tap('search'); assert.deepEqual([asked.length, s.acts, s.missed], [2, ['market'], ['unread']])
  s.visible = false; on = false; await tap('search'); assert.deepEqual([asked.length, s.missed], [2, ['unread', 'none']], 'ayar kapalı: resim yok'); assert.equal(s.shots, 0)
})
test('"bu iteme ne gelebilir" tuşu: fiyat tuşu gibi tek kopya, tek okuma; aramaya da, gem resmine de, fiyat sayfasına da gitmez', async () => {
  const { s, g, tap } = direct({ over: { keySearch: () => true, looks: () => true } }) // onLook çağrılsa rig hata verir
  await tap('affixes'); assert.deepEqual([g.sent, g.texts, s.then, s.missed, s.visible], [['affixes'], ['item A'], ['affixes'], [], true])
  g.item = 'item B'; await tap('affixes'); assert.deepEqual([g.texts, s.then], [['item A', 'item B'], ['affixes', 'affixes']])
  g.item = null; await tap('affixes'); assert.deepEqual([g.sent.length, s.reads, s.acts, s.missed, s.shots], [3, 2, ['affixes'], ['none'], 0], 'altında item yok: eldeki itemin listesi, nedeni söylenir')
  g.item = 'item B'; await tap('search'); assert.deepEqual([g.sent.at(-1), s.then.at(-1)], ['search', 'search'], 'iki tuş birbirini engellemez')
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
  const { l, s, g } = direct({ key: 46 }), e = { keycode: 46, ctrlKey: false, shiftKey: false, altKey: true }
  s.time = 5000; await Promise.all([l.keydown(e), l.press('search')]); for (let i = 0; i < 60; i++) { s.time += 33; await l.keydown(e); await l.press('search') }
  assert.deepEqual([g.sent, s.reads], [['search'], 1]); l.keyup(e); s.time += 400; await l.keydown(e); await l.press('search'); assert.deepEqual([g.sent, s.reads], [['search', 'search'], 2])
})
test('kopyalama tuşu gönderilmez: göster/gizle, fiyat listesi, Runeshape, elle kopya; oyun önde değilken; fare bu pencerenin üstündeyken', async () => {
  const { s, g, tap, press } = direct(); await tap('search')
  for (const a of ['toggle', 'toggle', 'prices', 'runes', 'stash'] as const) await tap(a); await press(CTRL); await press(BOTH); assert.equal(g.sent.length, 1)
  g.onSelf = true; const reads = s.reads; await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.acts.at(-1), s.missed.includes('same')], [1, reads, 'market', false], 'eldeki itemi gösterir')
  const away = direct({ over: { isGameFront: () => false, isSelfFront: () => false } }); await away.tap('search'); assert.deepEqual([away.g.sent, away.s.reads], [[], 0])
  const off = direct({ over: { copies: () => null } }); await off.tap('search'); assert.deepEqual(off.g.sent, [])
})
test('klavye yazı kutusunda kalmışken oyundaki itemde kısayol: önce klavye bırakılır, sonra bir kez gönderilir', async () => {
  const r = direct(); r.g.front = false; const back = direct({ over: { release: () => { back.g.front = true } } }); back.g.front = false
  await back.tap('search'); assert.deepEqual([back.g.sent, back.g.texts], [['search'], ['item A']])
  await r.tap('search'); assert.deepEqual([r.g.sent, r.s.back], [[], 1], 'oyun öne gelmediyse gönderilmez')
})
test('Ctrl bırakılmışsa hiçbir şey gönderilmez, nedeni söylenir', async () => {
  const { s, g, tap } = direct(); await tap('search'); g.ctrl = false; g.item = 'item B'
  await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.then, s.acts, s.missed, s.visible], [1, 1, ['market'], ['market'], ['ctrl'], true])
  await tap('search'); assert.deepEqual([g.sent.length, s.reads, s.acts, s.missed], [1, 1, ['market', 'market'], ['ctrl', 'ctrl']])
  g.ctrl = true; await tap('search'); assert.deepEqual([g.sent.length, g.texts.at(-1)], [2, 'item B'])
})
test('eklenen Alt her basıştan sonra bırakılır: item varken, yokken ve beklerken hata çıkınca', async () => {
  const { g, tap } = direct(); await tap('search'); assert.equal(g.alt, false); g.item = null; await tap('search'); assert.deepEqual([g.sent.length, g.alt], [2, false])
  const bad = direct({ over: { wait: async () => { throw new Error('x') } } }); await assert.rejects(bad.tap('search')); assert.deepEqual([bad.g.sent.length, bad.g.alt], [0, false])
  let n = 0; const late = direct({ over: { wait: async () => { if (++n === 2) throw new Error('x') } } }); await assert.rejects(late.tap('search')); assert.deepEqual([late.g.sent.length, late.g.alt], [1, false])
})
test('gönderilen tuşlar, oyuncunun tuttuğuyla tam bir Ctrl+Alt+C eder; Ctrl yalnızca Alt\'lı tuşta, Alt basılıyken ve C ile birlikte eklenir', () => {
  const all = Object.values(VK); assert.deepEqual(all, [0x10, 0x11, 0x12, 0x43], 'fare tuşları listede yok')
  for (const holds of ['ctrl', 'alt'] as const) for (let m = 0; m < 16; m++) {
    const own = holds === 'ctrl' ? VK.ctrl : VK.alt, held = new Set(all.filter((_, i) => m & (1 << i))); if (!held.has(own)) continue // tutmuyorsa hiçbir şey gönderilmez (game-keys.ts)
    for (const altFirst of [false, true]) {
    const first = beforeTap(held, altFirst), down = new Set<CopyVk>(held); let copies = 0
    const go = (list: CopyPress[]) => { for (const p of list) { if (p.up) { assert.ok(down.has(p.vk)); down.delete(p.vk) } else { assert.ok(!down.has(p.vk), 'zaten basılı tuşa yeniden basılmaz'); if (p.vk === VK.ctrl) assert.ok(holds === 'alt' && down.has(VK.alt)); down.add(p.vk); if (p.vk === VK.c) { copies++; assert.deepEqual([down.has(VK.ctrl), down.has(VK.alt), down.has(VK.shift)], [true, true, false]) } } } }
    go(first); assert.ok(!first.some((p) => p.vk === VK.ctrl), 'ilk yarıda Ctrl yok'); const second = tapPresses(new Set(down), holds); go(second)
    assert.equal(copies, 1); assert.ok(first.length + second.length <= 7); assert.deepEqual([...down].sort(), [VK.ctrl, VK.alt], 'eklenen tuş ayrıca bırakılır')
    assert.deepEqual([...first, ...second].filter((p) => p.vk === own).map((p) => p.up), own === VK.alt && !altFirst ? [true, false] : [], "oyuncunun Ctrl'sine dokunulmaz, Alt'ı bir an bırakılıp C ile geri basılır")
  } }
})

/**
 * Alt'lı fiyat tuşu için kare kare çalışan sahte oyun. Basıldığı karede bırakılan tuşu kaçırır ve basılı sanmayı sürdürür: 0.14.1'e kadarki
 * Alt+E'de Ctrl böyle takılıyor, sonraki tık dükkândan satın alıyordu.
 */
function framed(frame: number, o: { item?: boolean; late?: number; over?: Partial<Deps> } = {}) {
  const g = { at: 0, next: frame * (o.late ?? 0.7), alt: true, button: false, front: true, queue: [] as CopyPress[], sees: new Set<CopyVk>([VK.alt]), ctrlFrom: -1, longest: 0, real: false, copies: 0, presses: [] as string[] }
  const push = (list: CopyPress[]) => { for (const p of list) { g.queue.push(p); g.presses.push(`${p.vk === VK.ctrl ? 'Ctrl' : 'C'}${p.up ? '↑' : '↓'}`); if (p.vk === VK.ctrl) { g.real = !p.up; if (!p.up) g.ctrlFrom = g.at; else if (g.ctrlFrom >= 0) { g.longest = Math.max(g.longest, g.at - g.ctrlFrom); g.ctrlFrom = -1 } } } }
  const draw = () => { const fresh = new Set<CopyVk>(); for (const p of g.queue) { if (!p.up) { g.sees.add(p.vk); fresh.add(p.vk); if (p.vk === VK.c && g.sees.has(VK.ctrl) && o.item !== false) { g.copies++; r.s.counter++ } } else if (!fresh.has(p.vk) || p.vk === VK.c) g.sees.delete(p.vk) } g.queue = [] }
  const pass = (ms: number) => { const end = g.at + ms; while (g.next <= end) { g.at = g.next; draw(); g.next += frame } g.at = end; r.s.time += ms }
  const r = rig({ copies: () => 'alt', codeOf: () => 18, wait: async (ms) => pass(ms), holding: () => g.alt, isGameFront: () => g.front,
    startCopy: () => (!g.front ? null : !g.alt ? 'alt' : g.button ? 'click' : []), tapCopy: () => { if (!g.front) return null; if (!g.alt) return 'alt'; if (g.button) return 'click'; push(tapPresses(new Set([VK.alt]), 'alt')); return ['down', 'up'] },
    letGo: () => push([{ vk: VK.ctrl, up: true }]), ...o.over }); r.s.time = 5000
  return { ...r, g, pass, push }
}
test('Alt\'lı fiyat tuşu: oyun Ctrl\'nin bırakıldığını her kare hızında görür, takılı Ctrl kalmaz; eski sürümün gönderişi aynı oyunda takılır', async () => {
  for (const frame of [4, 7, 11, 16.7, 25, 33.4, 50, 100, 250, 500]) for (const late of [0.1, 0.4, 0.7, 0.95]) for (const item of [true, false]) {
    const { l, s, g, pass } = framed(frame, { item, late }); await l.press('search'); pass(2 * frame + 200)
    assert.deepEqual([g.sees.has(VK.ctrl), g.real, g.copies, s.reads, s.missed], [false, false, item ? 1 : 0, item ? 1 : 0, item ? [] : ['none']], `${frame} ms, ${late}, item ${item}`)
    assert.deepEqual(g.presses, ['Ctrl↓', 'C↓', 'C↑', 'Ctrl↑', 'Ctrl↑', 'Ctrl↑']); assert.ok(g.longest <= 75, `Ctrl ${g.longest} ms basılı kaldı`)
    const old = framed(frame, { item, late }); old.push([{ vk: VK.ctrl, up: false }, { vk: VK.c, up: false }, { vk: VK.c, up: true }, { vk: VK.ctrl, up: true }]); old.pass(2 * frame + 200); assert.ok(old.g.sees.has(VK.ctrl), 'sahte oyun dükkândaki olayı tekrarlıyor')
  }
})
test('Alt\'lı fiyat tuşu: Alt bırakılırsa Ctrl hemen bırakılır; Alt yoksa, fare tuşu basılıysa ya da oyun önde değilse Ctrl\'ye hiç basılmaz', async () => {
  const early = framed(16.7, { item: false }); early.g.alt = true; const t = framed(16.7, { item: false, over: { wait: async (ms) => { t.pass(ms); t.g.alt = false } } }); await t.l.press('search'); assert.ok(t.g.longest <= 15, `${t.g.longest} ms`); t.pass(100); assert.equal(t.g.sees.has(VK.ctrl), false)
  for (const [state, why] of [[{ alt: false }, 'alt'], [{ button: true }, 'click']] as const) { const x = framed(16.7); Object.assign(x.g, state); await x.l.press('search'); assert.deepEqual([x.g.presses, x.s.reads, x.s.missed, x.s.acts], [[], 0, [why], ['market']]) }
  const away = framed(16.7); away.g.front = false; await away.l.press('search'); assert.deepEqual(away.g.presses, [])
  const bad = framed(16.7, { over: { wait: async () => { throw new Error('x') } } }); await assert.rejects(bad.l.press('search')); assert.deepEqual([bad.g.presses.at(-1), bad.g.real], ['Ctrl↑', false], 'hata çıksa da bırakılır')
  for (let i = 0; i < 40; i++) { early.s.time += 25; await early.l.press('search') } assert.equal(early.g.presses.filter((p) => p === 'C↓').length, 1, 'basılı tutmak yeniden göndermez')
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

/** Hideout tuşu için sahte oyun: kaç komut gittiğini sayar. until: tuşların bırakıldığı an. */
function trip(over: Partial<Deps> = {}, until = 0) {
  const n = { sent: 0, waited: 0 }, r = rig({ letGoOf: () => n.waited >= until, goHome: () => { n.sent++; return true }, wait: async (ms) => { n.waited += ms }, ...over }); r.s.time = 10_000
  return { ...r, n }
}
test('hideout tuşu: bir basış bir komut; pano, resim, arama ve pencereyle işi yok', async () => {
  const { l, s, n } = trip(); await l.press('home')
  assert.deepEqual([n.sent, s.reads, s.shots, s.guide, s.visible, s.acts, s.items, s.missed, s.back], [1, 0, 0, 0, false, [], [], [], 0])
  // Başka hiçbir tuş sohbete yazmaz (rig varsayılanı hata verir)
  for (const a of ['toggle', 'search', 'prices', 'runes', 'stash', 'guide'] as const) { const r = rig(); r.s.time = 10_000; await r.l.press(a) }
  const r = rig(); await r.press(BOTH); await r.press(CTRL)
})
test('hideout tuşu: basılı tutmak, üst üste basmak ve uçuştaki bir iş ikinci komut göndermez', async () => {
  const { l, s, n } = trip({ codeOf: () => 5 }), up = () => l.keyup({ keycode: 5, ctrlKey: false, shiftKey: false, altKey: false })
  for (let i = 0; i < 60; i++) { await l.press('home'); s.time += 33 } // Windows'un tekrarı
  assert.equal(n.sent, 1); up(); await l.press('home'); assert.equal(n.sent, 1, 'ilk iki saniye'); up(); s.time += 2100; await l.press('home'); assert.equal(n.sent, 2)
  let go = (): void => {}; const slow = trip({ letGoOf: () => true, isGameFront: () => false, wait: () => new Promise<void>((r) => { go = r }) }), first = slow.l.press('home'); slow.s.time += 5000; await slow.l.press('home')
  assert.ok(slow.s.log.some((x) => /still running/.test(x))); for (let i = 0; i < 40; i++) { go(); await Promise.resolve(); await Promise.resolve() } await first; assert.equal(slow.n.sent, 0)
})
test('hideout tuşu: Ctrl, Alt, Shift ya da tuşun kendisi basılıyken gönderilmez; bırakılınca gider, bırakılmazsa vazgeçilir', async () => {
  const soon = trip({}, 120); await soon.l.press('home'); assert.equal(soon.n.sent, 1); assert.ok(soon.n.waited >= 120 && soon.n.waited < 160)
  const never = trip({}, Infinity); await never.l.press('home'); assert.equal(never.n.sent, 0); assert.ok(never.n.waited <= 1020); assert.match(never.s.log.at(-1)!, /still held/)
  never.s.time += 5000; await never.l.press('home'); assert.equal(never.n.sent, 0)
})
test('hideout tuşu: oyun önde değilse gönderilmez; klavye bizim pencerede kaldıysa önce oyuna geri verilir', async () => {
  const away = trip({ isGameFront: () => false }); await away.l.press('home'); assert.deepEqual([away.n.sent, away.s.back], [0, 1])
  let front = false; const self = trip({ isGameFront: () => front, isSelfFront: () => !front, release: () => { front = true } }); await self.l.press('home'); assert.equal(self.n.sent, 1)
  const failed = trip({ goHome: () => false }); await failed.l.press('home'); assert.match(failed.s.log.at(-1)!, /could not be sent/)
})
test('sohbete giden tek şey: Enter, "/hideout", Enter; harfler tuş değil yazı olarak, hepsi bırakılır', () => {
  const list = homePresses(); assert.equal(HOME, '/hideout')
  assert.equal(list.filter((p) => !p.up).map((p) => (p.vk ? '<' + p.vk + '>' : String.fromCharCode(p.char))).join(''), '<13>/hideout<13>')
  for (let i = 0; i < list.length; i += 2) assert.deepEqual([list[i]!.up, list[i + 1]], [false, { ...list[i]!, up: true }])
  assert.ok(list.every((p) => (p.vk === 13 && p.char === 0) || (p.vk === 0 && p.char > 32)))
})
