import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { SLOW, createOpening } from '../src/core/opening.ts'

function setup() {
  const seen: string[] = [], timers: { f: () => void; ms: number }[] = []
  const o = createOpening({ show: () => seen.push('pencere'), slow: () => seen.push('hâlâ açılıyor'), later: (f, ms) => timers.push({ f, ms }) })
  return { o, seen, timers, late: () => { for (const t of timers.splice(0)) { assert.equal(t.ms, SLOW); t.f() } } }
}

test('pencere, sayfası hazır olmadan gösterilmez; ikinci kez başlatmak ya da tuşa basmak da boş pencereyi getirmez', () => {
  const x = setup()
  x.o.want(); x.o.want(); x.o.want(); assert.deepEqual(x.seen, []); assert.equal(x.timers.length, 1)
  x.o.drawn(); assert.deepEqual(x.seen, ['pencere']); x.late(); x.o.drawn(); assert.deepEqual(x.seen, ['pencere'], 'zamanında açıldıysa mesaj yok, ikinci kez açılmaz')
  x.o.want(); assert.deepEqual(x.seen, ['pencere', 'pencere'], 'hazırsa hemen')
})
test('açılış uzarsa bir kez söylenir; gizlenen ya da istenmeyen pencere kendiliğinden gelmez', () => {
  const x = setup()
  x.o.want(); x.late(); assert.deepEqual(x.seen, ['hâlâ açılıyor']); x.o.drop(); x.o.drawn(); assert.deepEqual(x.seen, ['hâlâ açılıyor'])
  x.o.gone(); x.o.want(); x.late(); assert.deepEqual(x.seen, ['hâlâ açılıyor'], 'ikinci kez söylenmez'); x.o.drawn(); assert.deepEqual(x.seen, ['hâlâ açılıyor', 'pencere'])
  const y = setup(); y.o.drawn(); assert.deepEqual(y.seen, [], 'gizli başlangıç')
})
test('sayfa, pencere daha görünmeden çökerse bekleyen istek kaybolmaz', () => {
  const x = setup(); x.o.want(); assert.equal(x.o.gone(), true); x.o.drop(); x.o.want(); x.o.drawn(); assert.deepEqual(x.seen, ['pencere']); assert.equal(x.o.gone(), false, 'görünen pencereyi kimse beklemiyor')
  const y = setup(); assert.equal(y.o.gone(), false); y.o.drop(); y.o.drawn(); assert.deepEqual(y.seen, [], 'gizliyken çökerse gizli kalır')
})
test('kural: pencereyi gösteren tek yer açılış kuralı', () => {
  const main = fs.readFileSync('src/main/main.ts', 'utf8'); assert.match(main, /const open = opening\.gone\(\) \|\| win\?\.isVisible\(\)/)
  assert.equal(main.match(/win[!?]?\.(show|showInactive|restore|maximize)\(/g)!.length, 1); assert.match(main, /show: \(\) => \{ if \(win && !win\.isVisible\(\)\) \{ win\.showInactive\(\)/)
})
