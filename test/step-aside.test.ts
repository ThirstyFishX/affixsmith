import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { TRIES, createStepAside } from '../src/core/step-aside.ts'

function setup() {
  const s = { front: false, hidden: 0, now: 0 }, timers: { f: () => void; at: number }[] = [], a = createStepAside({ front: () => s.front, hide: () => { s.hidden++ }, later: (f, ms) => timers.push({ f, at: s.now + ms }) })
  return { s, a, timers, to: (ms: number) => { for (let i; (i = timers.findIndex((t) => t.at <= ms)) >= 0;) { const [t] = timers.splice(i, 1); s.now = t!.at; t!.f() } s.now = ms } }
}
test('oyuna tıklayınca: oyun öndeyse pencere hemen gizlenir, bir kez', () => {
  const x = setup(); x.s.front = true; x.a.clicked(); assert.equal(x.s.hidden, 1); assert.equal(x.timers.length, 0); x.to(5000); assert.equal(x.s.hidden, 1)
})
test('başka bir programdan dönünce: oyunu öne getiren ilk tıklama da pencereyi gizler', () => {
  for (const ms of [20, 200, 700]) { const x = setup(); x.a.clicked(); assert.equal(x.s.hidden, 0); x.to(ms); x.s.front = true; x.to(5000); assert.equal(x.s.hidden, 1, `${ms} ms`) }
})
test('oyun öne gelmediyse gizlenmez ve sorma biter; araya tuş ya da başka tıklama girerse eski tıklama sayılmaz', () => {
  const x = setup(); x.a.clicked(); x.to(5000); assert.deepEqual([x.s.hidden, x.timers.length], [0, 0]); x.s.front = true; x.to(9000); assert.equal(x.s.hidden, 0)
  const y = setup(); y.a.clicked(); y.to(100); y.a.stay(); y.s.front = true; y.to(5000); assert.equal(y.s.hidden, 0, 'tuşa basıp pencereyi istedi')
  const z = setup(); z.a.clicked(); z.to(100); z.a.clicked(); z.s.front = true; z.to(5000); assert.equal(z.s.hidden, 1, 'iki tıklama, bir gizleme'); assert.equal(TRIES[0], 0)
})
test('kural: pencereyi isteyen her yol bekleyen gizlemeyi iptal eder; gizlemeden önce oyunun önde olduğuna bakılır', () => {
  const main = fs.readFileSync('src/main/main.ts', 'utf8')
  assert.match(main, /createStepAside\(\{ front: \(\) => !!gameWindow\(\), hide: \(\) => \{ if \(win\?\.isVisible\(\)\) conceal\(\) \}/); assert.match(main, /const reveal = \(\) => \{ aside\.stay\(\); /); assert.equal(main.match(/aside\.clicked\(\)/g)!.length, 1)
})
