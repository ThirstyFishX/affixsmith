import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { createRecent, span } from '../src/core/recent.ts'

type S = { of: object; league: string; n: number }
const L = 'Lig', thing = (name: string, x: object = {}) => ({ names: [name], stack: 1, level: null, auto: 0, ...x })

test('son bakılanlar: en yenisi önde, en çok altı tane; aynı şeyin yeni sonucu yerinde kalır', () => {
  const r = createRecent<S>(), things = Array.from({ length: 8 }, (_, i) => thing(`Orb ${i}`))
  things.forEach((of, n) => r.keep({ of, league: L, n }))
  assert.deepEqual(r.list(L).map((s) => s.n), [7, 6, 5, 4, 3, 2])
  r.keep({ of: things[4]!, league: L, n: 40 })
  assert.deepEqual(r.list(L).map((s) => s.n), [7, 6, 5, 40, 3, 2])
  assert.equal(r.of(things[4]!)?.n, 40); assert.equal(r.of(things[0]!), null)
})

test('son bakılanlar: yeniden kopyalanan item ve başka adetteki orb eskisinin yerine geçer, başa gelir', () => {
  const r = createRecent<S>(), a = {}, again = {}, b = {}
  r.tell(a, 'yüzük'); r.tell(again, 'yüzük'); r.tell(b, 'asa')
  r.keep({ of: a, league: L, n: 1 }); r.keep({ of: b, league: L, n: 2 }); r.keep({ of: again, league: L, n: 3 })
  assert.deepEqual(r.list(L).map((s) => s.n), [3, 2]); assert.equal(r.of(a), null); assert.equal(r.textOf(again), 'yüzük')
  r.keep({ of: thing('Divine Orb'), league: L, n: 4 }); r.keep({ of: thing('Divine Orb', { stack: 12, auto: 5 }), league: L, n: 5 })
  assert.deepEqual(r.list(L).map((s) => s.n), [5, 3, 2])
  r.keep({ of: thing('Gem', { level: 19 }), league: L, n: 6 }); r.keep({ of: thing('Gem', { level: 20 }), league: L, n: 7 })
  assert.deepEqual(r.list(L).map((s) => s.n), [7, 6, 5, 3, 2])
})

test('son bakılanlar: deneme itemi satıra girmez ama sonucu durur; başka ligin fiyatı görünmez; veri yenilenince hepsi gider', () => {
  const r = createRecent<S>(), trial = {}, a = {}
  r.tell(a, 'yüzük'); r.keep({ of: a, league: L, n: 1 }); r.keep({ of: trial, league: L, n: 2 }); r.keep({ of: thing('Orb'), league: 'Eski lig', n: 3 })
  assert.deepEqual(r.list(L).map((s) => s.n), [1]); assert.equal(r.of(trial)?.n, 2); assert.deepEqual(r.list('Eski lig').map((s) => s.n), [3])
  r.forget(); assert.deepEqual(r.list(L), []); assert.equal(r.of(a), null)
})

test('son bakılanlar: aranan değerler olduğu gibi yazılır', () => {
  assert.equal(span({ min: '45', max: '' }), '≥ 45'); assert.equal(span({ min: '', max: '60' }), '≤ 60'); assert.equal(span({ min: '45', max: '60' }), '45–60'); assert.equal(span({ min: '3', max: '3' }), '3'); assert.equal(span({ min: '', max: '' }), '✓')
})

test('kural: son bakılanlar satırı siteye hiçbir şey sormaz; diske yalnızca satırın kapalı olduğunu yazar', () => {
  for (const f of ['src/ui/recent.tsx', 'src/core/recent.ts']) assert.doesNotMatch(fs.readFileSync(f, 'utf8').replace(/localStorage\.(getItem\(FOLDED\)|removeItem\(FOLDED\)|setItem\(FOLDED, '1'\))/g, ''), /helper|localStorage|sessionStorage|fetch\(/, f)
})
