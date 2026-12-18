import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { RIGHTS, rightsLeft } from '../src/core/guard.ts'
import { createTrade } from '../src/main/trade.ts'

const IDS = Array.from({ length: 23 }, (_, i) => String(i).padStart(64, 'a'))
function desk(status = () => 200) {
  const clock = { now: 1e12 }, sent: string[] = [], file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rights-')), 'limit.json'); let n = 0
  const make = () => createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async (url) => {
    const kind = url.includes('/search/') ? 'search' : url.includes('/exchange/') ? 'exchange' : 'fetch', code = status(); sent.push(kind)
    return { status: code, headers: { get: (h) => (h === 'content-type' ? 'application/json' : h === 'x-rate-limit-rules' ? 'Ip' : null) }, text: async () => JSON.stringify(kind === 'search' ? { id: 'Abc', total: 23, result: IDS } : kind === 'exchange' ? { id: 'B', total: 0, result: {} } : { result: [] }) }
  } })
  const t = { trade: make(), sent, clock, reopen() { t.trade = make() }, look: () => t.trade.search('Standard', JSON.stringify({ query: { status: { option: 'any' }, n: n++ } })) }
  return t
}

test('hak: on iki item üst üste aranabilir, on saniyede üçten hızlı olmamak şartıyla', async () => {
  const d = desk()
  for (let i = 0; i < RIGHTS.max - 1; i++) { assert.ok((await d.look()).ok, `${i + 1}. arama`); assert.equal(d.trade.state().lock, null); d.clock.now += 3400 }
  assert.ok(d.trade.state().rights.left >= 1)
})
test('hak: harcanan hak 15 saniyede bir, birer birer geri gelir', async () => {
  const d = desk(); for (let i = 0; i < 6; i++) { await d.look(); d.clock.now += 3400 }
  const seen: number[] = []; for (let i = 0; i < 6; i++) { seen.push(d.trade.state().rights.left); d.clock.now += RIGHTS.every }
  assert.deepEqual(seen, [7, 8, 9, 10, 11, 12]); d.clock.now += RIGHTS.every; assert.deepEqual([d.trade.state().rights.left, d.trade.state().rights.back], [12, []])
})
test('hak: hızlı kullanımda beş dakikada 22 aramada durur; ekranda sayılan geri geliş gerçekle aynıdır', async () => {
  const d = desk(), searches = () => d.sent.filter((x) => x === 'search').length
  for (let s = 0; s < 240; s++) { if (!d.trade.state().until && d.trade.state().rights.left > 1) await d.look(); d.clock.now += 1000 }
  assert.equal(searches(), 21); const r = d.trade.state().rights, t0 = d.clock.now; assert.equal(r.left, 1); assert.equal(r.back.length, 11)
  for (let s = 0; s < 400; s++) { d.clock.now = t0 + s * 1000; assert.equal(d.trade.state().rights.left, 1 + r.back.filter((t) => t <= d.clock.now).length, `${s}. saniye`) }
})
test('hak: bitince son aramanın ilanları gelir, sonra fiyat ekranı tam 10 dakika kilitlenir ve haklar dolu açılır', async () => {
  const d = desk(); let last
  for (let i = 0; i < 40 && !d.trade.state().lock; i++) { last = await d.look(); if (!d.trade.state().lock) d.clock.now += 3400 }
  assert.ok(last?.ok); assert.equal(d.sent.at(-1), 'fetch'); assert.deepEqual(d.trade.state().lock, { why: 'spent', until: d.clock.now + 600_000 }); assert.equal(d.trade.state().rights.left, 0)
  const before = d.sent.length
  for (let s = 0; s < 599; s++) { d.clock.now += 1000; if (s % 50 === 0) d.reopen(); assert.equal((await d.look()).ok, false); assert.equal((await d.trade.bulk('Standard', `orb-${s}`)).ok, false) }
  assert.equal(d.sent.length, before, 'kilitliyken istek gitmez, kapatıp açmak kilidi kaldırmaz'); assert.ok(d.trade.state().lock)
  d.clock.now += 1001; assert.equal(d.trade.state().lock, null); assert.equal(d.trade.state().rights.left, 12); assert.ok((await d.look()).ok)
})
test('hak: site reddederse kilit en az 10 dakikadır, bağlantı kopması kilit sayılmaz', async () => {
  let code = 200; const d = desk(() => code); await d.look(); d.clock.now += 4000; code = 429
  assert.equal((await d.look()).ok, false); assert.equal(d.trade.state().lock?.why, 'site'); assert.ok(d.trade.state().lock!.until - d.clock.now >= 600_000)
  code = 200; const f = desk(() => 400); await f.look(); assert.equal(f.trade.state().lock, null, 'filtre hatası kilitlemez'); assert.equal(f.trade.state().until, f.clock.now + 30_000)
  const e = desk(() => code); code = 503; await e.look(); assert.equal(e.trade.state().lock, null); assert.ok(e.trade.state().until > e.clock.now)
})
test('hak: en hızlı kullanımda bile sitenin sınırının dörtte üçü aşılmaz', async () => {
  const d = desk(), at: number[] = []
  for (let s = 0; s < 40_000; s++) { const n = d.sent.filter((x) => x !== 'fetch').length; if (!d.trade.state().until) await d.look(); if (d.sent.filter((x) => x !== 'fetch').length > n) at.push(d.clock.now); d.clock.now += 1000 }
  for (const [sec, site] of [[10, 5], [60, 15], [300, 30], [21_600, 600]] as const) for (const t of at) { const n = at.filter((x) => x <= t && x > t - sec * 1000).length; assert.ok(n <= Math.floor(site * 3 / 4), `${sec} sn: ${n}/${site}`) }
})
test('hak: kayıttaki bozuk zamanlar hesabı bozmaz', () => { assert.equal(rightsLeft([], 5), 12); assert.equal(rightsLeft([1000], 1000), 11); assert.ok(rightsLeft(Array<number>(50).fill(1000), 1000) === 0) })
