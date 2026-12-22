import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { AFTER, MOST, habitKey, habitOf, learn, readHabits, type Habits } from '../src/core/habits.ts'
import { marketRows } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import type { Dataset, Item } from '../src/core/types.ts'
import * as S from './samples.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const read = (t: string): Item => { const r = parseItem(ds, t); assert.ok(r.ok); return r.item }
const K = 'Rings|stat_1', on = { key: K, base: false, now: true }, back = { key: K, base: false, now: false }

test('seçimleri hatırlama: aynı değişiklik iki itemde yapılınca öğrenilir, bir kere geri alınınca unutulur', () => {
  const one = learn({}, [on]); assert.equal(habitOf(one, K), null, 'tek itemden öğrenilmez')
  const two = learn(one, [on]); assert.equal(habitOf(two, K), true); assert.equal(two[K]!.n, AFTER)
  assert.equal(habitOf(learn(two, [on]), K), true); assert.deepEqual(learn(two, [back]), {}, 'bir kere kapatınca unutulur')
  // Kapatma da öğrenilir; ters yöne geçince sayım baştan başlar
  const off = learn(learn({}, [{ key: K, base: true, now: false }]), [{ key: K, base: true, now: false }]); assert.equal(habitOf(off, K), false)
  assert.deepEqual(learn(off, [{ key: K, base: false, now: true }]), { [K]: { on: true, n: 1 } })
  // Uygulama o itemde zaten açtıysa alışkanlık bozulmaz, güçlenmez de
  assert.deepEqual(learn(one, [{ key: K, base: true, now: true }]), one)
})
test('seçimleri hatırlama: bir item bir kere sayılır, açıp kapatarak denemek iz bırakmaz', () => {
  let h: Habits = {}; const before = h
  for (const now of [true, false, true, false, true]) h = learn(before, [{ ...on, now }])
  assert.deepEqual(h, { [K]: { on: true, n: 1 } }); assert.deepEqual(learn(before, [back]), {})
  assert.deepEqual(learn(h, [on], true), h, 'aynı item yeniden gelirse sayılmaz'); assert.deepEqual(learn(learn(h, [on]), [back], true), {}, 'ama unutturabilir')
  assert.deepEqual(before, {}, 'eldeki kayıt yerinde değişmez')
})
test('seçimleri hatırlama: anahtar aynı modda aynı, başka türde ve başka satırda başka; içinde item yazısı yok', () => {
  const ring = read(S.RING_RARE), rows = marketRows(ds, ring), keys = rows.map((r) => habitKey(ring.cls, r)), plain = marketRows(ds, read(S.RING_OPEN)).map((r) => habitKey('Rings', r))
  assert.ok(rows.length > 4); assert.equal(new Set(keys).size, new Set(rows.map((r) => `${r.ids.map((i) => i.replace(/^\w+\./, '')).sort()}${r.kind === 'mod' ? '' : r.id}`)).size)
  assert.deepEqual([...new Set(keys)].sort(), [...new Set(plain)].sort(), 'Fractured olan ile düz olan aynı mod')
  for (const k of keys) { assert.match(k, /^Rings\|[\w:+|]+$/); assert.ok(!habitKey('Belts', rows[0]!).startsWith('Rings')) }
  assert.notEqual(habitKey('Rings', { id: 'a', kind: 'mod', ids: ['rune.stat_1'], mark: 'rune' }), habitKey('Rings', { id: 'a', kind: 'mod', ids: ['explicit.stat_1'] }))
})
test('seçimleri hatırlama: kayıt sınırlı büyür, bozuk kayıt çökertmez', () => {
  let h: Habits = {}; for (let i = 0; i < MOST + 50; i++) h = learn(h, [{ key: `Rings|s${i}`, base: false, now: true }])
  assert.equal(Object.keys(h).length, MOST); assert.ok(!('Rings|s0' in h) && `Rings|s${MOST + 49}` in h); assert.ok(JSON.stringify(h).length < 20_000)
  for (const bad of [null, '', '[]', 'x', '3', '{"a":1}', '{"Rings|a":{"on":1,"n":2}}', '{"Rings|a":{"on":true,"n":"2"}}', `{"${'x'.repeat(300)}|":{"on":true,"n":2}}`]) assert.deepEqual(readHabits(bad), {}, String(bad))
  assert.deepEqual(readHabits('{"Rings|a":{"on":true,"n":99,"x":"y"}}'), { 'Rings|a': { on: true, n: AFTER } }); assert.equal(habitOf({}, 'constructor'), null)
  // Hatırlamak ne arama başlatır ne de bir yere bir şey gönderir
  assert.doesNotMatch(fs.readFileSync('src/core/habits.ts', 'utf8'), /helper|fetch|search\(|localStorage/)
})
