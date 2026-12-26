import './tr.ts'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { VK } from '../src/core/copy-presses.ts'
import { createCopyListener, type Deps, type Missed } from '../src/main/copy-listener.ts'

/**
 * Sahte Windows ve sahte oyun: game-keys.ts'in kendisi çalışır, tuşlar buraya gelir. Gerçek tuş, pano ve pencere yoktur.
 * Oyun kare kare çizer. Alt basılıyken itemin açıklaması ekranda kalır; fare onun üstündeyse altında item yoktur (26 Aralık 2026, bir oyuncunun bulduğu hata).
 */
interface Fake { state: Set<number>; send: (list: { vk: number; up: boolean }[]) => void; front: boolean }
const fake: Fake = { state: new Set(), send: () => {}, front: true }
;(globalThis as { __keys?: unknown }).__keys = {
  GetAsyncKeyState: (vk: number) => (fake.state.has(vk) ? -32768 : 0), MapVirtualKeyW: () => 1,
  SendInput: (n: number, b: Buffer) => { fake.send(Array.from({ length: n }, (_, i) => ({ vk: b.readUInt16LE(40 * i + 8), up: (b.readUInt32LE(40 * i + 12) & 2) > 0 }))); return n },
  title: () => (fake.front ? 'Path of Exile 2' : 'Başka'),
}
const source = (s: string) => ({ url: `data:text/javascript,${encodeURIComponent(s)}`, shortCircuit: true })
registerHooks({ resolve: (what, from, next) => (what === 'koffi' ? source("export default { load: () => ({ func: (s) => globalThis.__keys[/(\\w+)\\(/.exec(s)[1]] }) }") : what === './foreground.ts' ? source("export const GAME_TITLE = 'Path of Exile 2', foregroundTitle = () => globalThis.__keys.title()") : next(what, from)) })
const keys = await import('../src/main/game-keys.ts')

const RIGHT = 0xa5
type Place = 'item' | 'under' | 'chat' | 'nothing'
/** holds: oyuncunun tuşu. place: farenin altında ne var; under: itemin üstünü kendi açıklaması kaplıyor. */
function play(holds: 'ctrl' | 'alt', place: Place, o: { frame?: number; late?: number; right?: boolean; hearing?: boolean; /** Dinleyici hiçbir şey bildirmiyor. */ deaf?: boolean; /** Bu kadar gecikmeyle bildiriyor, ms. */ slow?: number } = {}) {
  const frame = o.frame ?? 16.7, g = { at: 0, next: frame * (o.late ?? 0.7), place, counter: 0, queue: [] as { vk: number; up: boolean }[], sees: new Set<number>(), altShown: false, copied: [] as string[], sent: [] as string[], missed: [] as Missed[], reads: 0, physical: new Set<number>(), ctrlAlone: false, ctrlFrom: -1, longest: 0, events: [] as { at: number; run: () => void }[] }
  const name = (vk: number) => ({ [VK.ctrl]: 'Ctrl', [VK.alt]: 'Alt', [VK.shift]: 'Shift', [VK.c]: 'C' })[vk] ?? String(vk)
  fake.state = new Set(); fake.front = true
  const input = (vk: number, up: boolean) => {
    if (vk === VK.alt && up && o.hearing !== false && !o.deaf) g.events.push({ at: g.at + (o.slow ?? 0), run: () => keys.altWentUp() })
    if (up) fake.state.delete(vk); else fake.state.add(vk)
    if (vk === RIGHT) { if (up) fake.state.delete(VK.alt); else fake.state.add(VK.alt) } else if (vk === VK.alt && up && g.physical.has(RIGHT)) fake.state.add(VK.alt) // sağ Alt basılıyken soldakini bırakmak onu bırakmaz
    g.queue.push({ vk: vk === RIGHT ? VK.alt : vk, up: up && !(vk === VK.alt && g.physical.has(RIGHT)) })
    if (vk === VK.ctrl) { if (!up) g.ctrlFrom = g.at; else if (g.ctrlFrom >= 0) { g.longest = Math.max(g.longest, g.at - g.ctrlFrom); g.ctrlFrom = -1 } }
    if (holds === 'alt' && fake.state.has(VK.ctrl) && !fake.state.has(VK.alt)) g.ctrlAlone = true
  }
  const player = (vk: number, up: boolean) => { if (up) g.physical.delete(vk); else g.physical.add(vk); input(vk, up) }
  fake.send = (list) => { for (const p of list) { g.sent.push(`${name(p.vk)}${p.up ? '↑' : '↓'}`); input(p.vk, p.up) } }
  const draw = () => {
    const hover = g.place === 'item' || (g.place === 'under' && !g.altShown) || (g.place === 'chat' && g.altShown), fresh = new Set<number>()
    for (const p of g.queue) if (!p.up) { g.sees.add(p.vk); fresh.add(p.vk); if (p.vk === VK.c && g.sees.has(VK.ctrl) && hover) { assert.ok(g.sees.has(VK.alt), 'modların kademeleri yalnız Alt ile kopyalanır'); g.copied.push(g.place); g.counter++ } } else if (!fresh.has(p.vk) || p.vk === VK.c) g.sees.delete(p.vk)
    g.queue = []; g.altShown = g.sees.has(VK.alt)
  }
  const pass = async (ms: number) => { const end = g.at + ms; while (g.next <= end) { g.at = g.next; draw(); g.next += frame } g.at = end; const due = g.events.filter((e) => e.at <= g.at); g.events = g.events.filter((e) => e.at > g.at); for (const e of due) e.run() }
  const own = holds === 'alt' && o.right ? RIGHT : VK[holds]
  let during: ((n: number) => void) | null = null, waits = 0
  const deps: Deps = {
    keyC: 46, isGameFront: () => fake.front, isSelfFront: () => false, isVisible: () => false, openOnCopy: () => false, counter: () => g.counter, readText: async () => { g.reads++; return 'item' }, now: () => g.at,
    wait: async (ms) => { during?.(++waits); await pass(ms) }, keySearch: () => true, copyThen: () => null, onItemText: () => {}, onAction: () => {}, copies: () => holds,
    startCopy: (_a, altFirst) => keys.startCopy(holds, false, altFirst || o.hearing === false), tapCopy: () => keys.tapCopy(holds), unheard: keys.unheard, holding: () => keys.holding(holds), letGo: keys.letGo,
    mouseOnSelf: () => false, codeOf: () => 18, onShoot: () => {}, looks: () => false, onLook: async () => false, onGuide: () => {}, letGoOf: () => true, goHome: () => false, closes: () => false, unlabel: () => {}, release: () => {},
    onMissed: (w) => { g.missed.push(w) }, open: () => {}, hide: () => {}, log: () => {},
  }
  const l = createCopyListener(deps)
  /** Oyuncu tuşu tutar, sonra basar; bırakmadan yeniden basabilir. */
  const press = async (hook?: (n: number) => void) => { waits = 0; during = hook ?? null; if (!g.physical.has(own)) player(own, false); await pass(300); g.sent = []; await l.press('search'); during = null; l.keyup({ keycode: 18, ctrlKey: false, shiftKey: false, altKey: false }); await pass(200) }
  return { g, press, player, pass, own }
}
const FRAMES = [4, 7, 11, 16.7, 25, 33.4], LATE = [0.05, 0.35, 0.7, 0.95]

test("Alt'lı tuş açıklama kutusu farenin altındayken de ilk basışta okur, Ctrl'li tuş eskisi gibidir; Alt da Ctrl de oyuncunun tuttuğu gibi kalır", async () => {
  for (const [holds, place] of [['alt', 'under'], ['alt', 'item'], ['ctrl', 'item'], ['ctrl', 'chat']] as const) for (const frame of FRAMES) for (const late of LATE) {
    const { g, press, player, own, pass } = play(holds, place, { frame, late }), why = `${holds} ${place} ${frame} ${late}`
    for (let i = 1; i <= 3; i++) { // Alt'ı bırakmadan itemden iteme
      await press(); assert.deepEqual([g.copied.length, g.reads, g.missed], [i, i, []], why)
      assert.deepEqual(g.sent.slice(0, 5), holds === 'alt' ? ['Alt↑', 'Alt↓', 'Ctrl↓', 'C↓', 'C↑'] : ['Alt↓', 'C↓', 'C↑', 'Alt↑'].concat(g.sent.slice(4, 5)), why); assert.equal(g.sent.filter((s) => s === 'C↓').length, 1)
      assert.deepEqual([[...fake.state], g.sees.has(VK.ctrl), g.sees.has(VK.alt)], [[own], holds === 'ctrl', holds === 'alt'], `${why}: oyuncunun tuttuğu tuş basılı kalır, başkası kalmaz`)
    }
    player(own, true); await pass(100); assert.deepEqual([[...fake.state], [...g.sees]], [[], []], why)
    if (holds === 'alt') assert.ok(!g.ctrlAlone && g.longest <= 75, `${why}: Ctrl hiç Alt'sız kalmaz, ${g.longest} ms`)
  }
})
test("eski yol aynı oyunda okumuyordu: Alt önceden basılıyken fare açıklamanın üstündeyse", async () => {
  const { g, press } = play('alt', 'under', { hearing: false }); await press(); assert.deepEqual([g.copied, g.missed, g.sent.slice(0, 3)], [[], ['none'], ['Ctrl↓', 'C↓', 'C↑']])
})
test('ilk yolun okuyamadığını ikinci basış okur (Alt: sohbetteki item, Ctrl: kutunun altındaki); sonraki basış yine baştaki gibidir. Bir basış hep bir kopyalama tuşudur', async () => {
  for (const [holds, hard, easy] of [['alt', 'chat', 'under'], ['ctrl', 'under', 'chat']] as const) for (const frame of [7, 16.7]) {
    const { g, press } = play(holds, hard, { frame }); await press(); assert.deepEqual([g.copied.length, g.missed], [0, ['none']])
    await press(); assert.deepEqual([g.copied.length, g.missed.length], [1, 1], 'ikincisinde okur'); assert.equal(g.sent.filter((s) => s === 'C↓').length, 1)
    g.place = easy; await press(); assert.deepEqual([g.copied.length, g.missed.length], [2, 1])
    g.place = 'nothing'; await press(); await press(); g.place = easy; await press(); assert.equal(g.copied.length, 3, 'iki kez boş basmak yolu değiştirmez')
  }
})
test('oyuncu Alt\'ı tam o arada bırakırsa Ctrl\'ye basılmaz, Alt takılı kalmaz; C\'den hemen önce bırakırsa da kalmaz', async () => {
  const early = play('alt', 'item'); await early.press((n) => { if (n === 1) early.player(VK.alt, true) })
  assert.deepEqual([early.g.sent, early.g.missed, [...fake.state], early.g.sees.has(VK.alt)], [['Alt↑'], ['alt'], [], false])
  // Bıraktığı, uygulamaya C'den sonra ulaşır: Alt geri basılmıştır ve yeniden bırakılmalıdır
  const late = play('alt', 'item'), real = fake.send; let once = true
  fake.send = (list) => { if (once && list.some((p) => p.vk === VK.ctrl && !p.up)) { once = false; late.player(VK.alt, true) } real(list) }
  await late.press(); assert.deepEqual([[...fake.state], late.g.sees.has(VK.alt), late.g.sees.has(VK.ctrl), late.g.reads], [[], false, false, 1])
})
test('arada fare tuşuna basılırsa C ve Ctrl gönderilmez, Alt yerine döner; oyun arkaya geçerse hiçbir şey gönderilmez', async () => {
  const click = play('alt', 'item'); await click.press((n) => { if (n === 1) fake.state.add(1) }); assert.deepEqual([click.g.sent, click.g.missed, fake.state.has(VK.alt), fake.state.has(VK.ctrl)], [['Alt↑', 'Alt↓'], ['click'], true, false])
  const away = play('alt', 'item'); await away.press((n) => { if (n === 1) fake.front = false }); assert.deepEqual([away.g.sent, away.g.reads], [['Alt↑'], 0])
})
test("sağdaki Alt'a ve dinleyici çalışmazken Alt'a dokunulmaz: eskisi gibi kopyalar", async () => {
  for (const o of [{ right: true }, { hearing: false }]) { const { g, press, player, own, pass } = play('alt', 'item', o); await press(); assert.deepEqual([g.sent.slice(0, 3), g.reads], [['Ctrl↓', 'C↓', 'C↑'], 1]); player(own, true); await pass(100); assert.deepEqual([[...fake.state], [...g.sees]], [[], []]) }
})
test('bilgisayar takılırsa dinleyici beklenir; hiç duymazsa Ctrl ve C gönderilmez, söylenir, sonraki basışlar Alt\'a dokunmaz', async () => {
  const slow = play('alt', 'under', { slow: 70 }); await slow.press(); assert.deepEqual([slow.g.copied.length, slow.g.missed, [...fake.state]], [1, [], [VK.alt]])
  const { g, press, player, pass } = play('alt', 'item', { deaf: true }); await press(); assert.deepEqual([g.sent, g.missed, g.reads], [['Alt↑'], ['late'], 0]); player(VK.alt, true); await pass(50)
  for (let i = 1; i <= 2; i++) { await press(); assert.deepEqual([g.sent.slice(0, 3), g.reads, [...fake.state]], [['Ctrl↓', 'C↓', 'C↑'], i, [VK.alt]]) }
})
