import assert from 'node:assert/strict'
import test from 'node:test'
import { createLabels } from '../src/main/labels.ts'
import type { PictureKey } from '../src/core/keys.ts'

/** Sahte pencereyle: ne zaman görünür, ne zaman gider. */
function rig(key: PictureKey, holds: string, places: unknown[] = [], ends?: unknown) {
  const s = { visible: false, dead: false, gone: 0, taken: [] as number[][], raised: 0 }
  const w = { destroy: () => { s.dead = true; s.visible = false }, isDestroyed: () => s.dead, isVisible: () => s.visible, showInactive: () => { s.visible = true }, hide: () => { s.visible = false }, setBounds: () => {}, setIgnoreMouseEvents: () => {} }
  const l = createLabels({ toDip: (r) => r, quiet: () => {}, onTop: () => { s.raised++ }, onGone: () => { s.gone++ }, onTaken: (at) => { s.taken.push(at) } })
  l.begin({ x: 0, y: 0, width: 2560, height: 1440 }, key); l.adopt(w as never); const put = (how: string) => l.put({ x: 40, y: 40, width: 500, height: 300 }, places, how, ends); put(holds)
  return { l, s, put }
}
const H = 1440, BAG_X = 2560 / 1440 - 0.5, tab = { x: 0.1, y: 0.2, w: 0.05, h: 0.05 }, bag = { x: BAG_X, y: 0.6, w: 0.05, h: 0.05 }
test('etiketler: fiyatlar ve plan, tuşuna yeniden basılana kadar kalır; mesajlar sonraki tuşla gider', () => {
  for (const key of ['stash', 'runes', 'army'] as const) {
    const { l, s } = rig(key, 'stays', key === 'runes' ? [] : [tab, bag]); assert.ok(s.visible); assert.ok(s.raised, 'uygulamanın kendi penceresi üstte kalır')
    for (let i = 0; i < 5; i++) l.key(key === 'army' ? 'own' : 'other'); l.look('self', true); assert.ok(s.visible, `${key}: başka tuş ve uygulamanın penceresi götürmez`)
    l.look('other', true); assert.ok(!s.visible && !s.gone, 'başka program öndeyken gizlenir'); l.click(100, 100, false); l.key('escape'); l.look('game', true); assert.ok(s.visible, 'oyuna dönünce geri gelir')
    assert.equal(l.closes(key, true), key !== 'army'); assert.ok(l.closes(key, false)); assert.ok(!l.closes(key === 'army' ? 'stash' : 'army', true)); assert.equal(l.plan(), key === 'army')
    l.look('other', false); assert.ok(s.dead && s.gone === 1 && !l.shown(), 'oyun kapanınca gider')
  }
  for (const go of ['key', 'click', 'wheel', 'look'] as const) { const { l, s } = rig('stash', 'passing'); if (go === 'key') l.key('other'); else if (go === 'click') l.click(9, 9, false); else if (go === 'wheel') l.wheel(9, false); else l.look('self', true); assert.ok(s.dead, go) }
  const { l, s, put } = rig('stash', 'busy', [tab]); l.key('other'); assert.ok(s.visible, 'okurken basılan tuş okumayı bitirmez'); put('stays'); assert.ok(l.stays()); const c = rig('stash', 'busy'); c.l.click(9, 9, false); assert.ok(c.s.dead)
})
test('etiketler: sekme değişince yalnız sekmenin fiyatları gider ve tuş yeniden okur; Esc hepsini kapatır', () => {
  const a = rig('stash', 'stays', [tab, bag]); a.l.key('page'); assert.deepEqual(a.s.taken, [[0]]); assert.ok(a.s.visible); assert.equal(a.l.closes('stash', true), false, 'bir kısmı eskidi: tuş kapatmaz, yeniden okur')
  const b = rig('stash', 'stays', [tab, bag]); b.l.click(0.12 * H, 0.22 * H, false); assert.deepEqual(b.s.taken, [[0]]); assert.ok(b.l.closes('stash', true)); b.l.wheel((BAG_X + 0.1) * H, false); assert.equal(b.s.taken.length, 1); b.l.wheel(0.2 * H, false); assert.equal(b.s.taken.length, 2)
  const c = rig('stash', 'stays', [tab, bag]); c.l.key('escape'); assert.ok(c.s.dead); const d = rig('stash', 'stays', [tab]); d.l.key('page'); assert.ok(d.s.dead)
})
test('etiketler: ordu planını tık ve tekerlek götürmez; boş çizim bitirir', () => {
  const { l, s } = rig('army', 'stays', [tab]); l.click(2000, 1300, false); l.wheel(500, true); l.key('own'); l.key('page'); assert.ok(s.visible); assert.deepEqual(s.taken, []); l.click(0.12 * H, 0.22 * H, false); assert.deepEqual(s.taken, [[0]], 'hangi karta tıklandığı bilinir')
  for (let i = 0; i < 40; i++) l.click(50 * i, 30 * i, i % 2 > 0); assert.ok(s.visible && l.plan(), 'kaç kez tıklanırsa tıklansın plan kalır')
  const m = rig('army', 'passing'); m.l.click(9, 9, false); m.l.wheel(9, false); m.l.key('other'); assert.ok(m.s.visible, 'sıradaki adımı söyleyen mesaj da tıkla gitmez'); m.l.key('escape'); assert.ok(m.s.dead)
  l.put({ x: 0, y: 0, width: 0, height: 0 }, [], 'passing'); assert.ok(s.dead && !l.shown()); const e = createLabels({ toDip: (r) => r, quiet: () => {}, onTop: () => {}, onGone: () => {}, onTaken: () => {} }); e.begin({ x: 0, y: 0, width: 100, height: 100 }, 'army'); e.put({ x: 0, y: 0, width: 0, height: 0 }, [], 'passing'); assert.ok(!e.shown(), 'pencere hiç açılmadan da')
})
test('etiketler: ordu planı ait olduğu ekranla birlikte gider: kapatan tıklama, Esc ya da art arda üç tuş; uygulamanın tuşları saymaz', () => {
  // Kartın çarpısı ve kartın kendisi: dışına tıklamak da görevi kapatır
  const ends = { at: [{ x: 0.7, y: 0.2, w: 0.04, h: 0.04 }], within: { x: 0.3, y: 0.15, w: 0.5, h: 0.85 } }, start = () => rig('army', 'stays', [tab], ends)
  for (const [x, y, gone] of [[0.72, 0.22, true], [0.5, 0.5, false], [0.1, 0.5, true], [0.5, 0.05, true]] as const) { const { l, s } = start(); l.click(x * H, y * H, false); assert.equal(s.dead, gone, `${x} ${y}`); assert.equal(s.gone, gone ? 1 : 0) }
  const a = start(); a.l.key('escape'); assert.ok(a.s.dead)
  const b = start(); for (let i = 0; i < 9; i++) b.l.key('own'); b.l.key('other'); b.l.key('other'); assert.ok(b.s.visible, 'iki tuş bir şey söylemez'); b.l.key('other'); assert.ok(b.s.dead, 'savaşta yetenekler art arda basılır')
  const c = start(); c.l.look('other', true); c.l.click(0.1 * H, 0.5 * H, false); for (let i = 0; i < 5; i++) c.l.key('other'); c.l.look('game', true); assert.ok(c.s.visible, 'başka programda yapılanlar saymaz')
  const d = start(); d.put('busy'); d.l.click(0.1 * H, 0.5 * H, false); assert.ok(!d.s.dead, 'okurken yapılan tıklama yeni planı bitirmez')
  for (const [x, y] of [[0.72, 0.22], [0.1, 0.5], [0.5, 0.5], [1.5, 0.7]] as const) { const with_ = rig('stash', 'stays', [tab, bag], ends), without = rig('stash', 'stays', [tab, bag]); for (const r of [with_, without]) r.l.click(x * H, y * H, false); assert.equal(with_.s.dead, without.s.dead, 'fiyatların kuralı değişmez') }
})
test('etiketler: planın kendi kutusu varsa oyunun üstünde etiket kalmasa da plan sürer, birlikte biter', () => {
  const nothing = { x: 0, y: 0, width: 0, height: 0 }, ends = { at: [{ x: 0.7, y: 0.2, w: 0.04, h: 0.04 }], within: null }, { l, s } = rig('army', 'busy'); assert.ok(s.visible); l.put(nothing, [], 'stays', ends); assert.ok(!s.visible && !s.dead && l.plan() && l.awake()); assert.equal(l.game()!.height, 1440)
  l.look('game', true); assert.ok(!s.visible, 'boş pencere gösterilmez'); l.look('other', true); assert.ok(!l.awake(), 'başka program öndeyken kutu da gizlenir'); l.look('game', true); assert.ok(l.awake()); l.click(0.72 * H, 0.22 * H, false); assert.ok(s.dead && s.gone === 1 && !l.game() && !l.awake())
})
