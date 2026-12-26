import './tr.ts'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { APP_ID, REPO } from '../src/core/brand.ts'
import { updateGate } from '../src/core/update-gate.ts'
import { readRelease } from '../src/data/release.ts'
import { QUIET, createUpgrade } from '../src/main/upgrade.ts'
import { askAgain, createWire } from '../src/main/wire.ts'

const HOUR = 3_600_000, SETUP = randomBytes(1_300_000), SHA = createHash('sha256').update(SETUP).digest('hex')
const good = (version = '0.19.0') => ({ version, setup: { sha256: SHA, size: SETUP.length } as unknown })

/** A made-up GitHub, a folder of its own and a clock that only moves when told to. Nothing goes to the internet. */
function setup(t: TestContext, o: { version?: string; /** The files' own site takes the question and says nothing. */ silent?: boolean } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'upgrade-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const s = { now: 1e9, game: false, hidden: true, on: true, installed: true, online: true, news: good() as object, file: SETUP as Buffer, cut: 0, hang: false, runFails: false, chunk: 100_000, onChunk: () => {} }
  const asked: string[] = [], runs: string[] = [], log: string[] = []; let quits = 0
  const wire = createWire({
    now: () => s.now, log: (l) => log.push(l),
    hop: async (url, h) => { if (!s.online) throw new Error('offline'); asked.push(`${new URL(url).pathname.slice(1)} ${h.Range ?? ''}`.trim()); return 'https://release-assets.githubusercontent.com/some/file?secret=1' },
    fetch: async (url, init) => {
      if (!s.online) throw new Error('offline')
      if (url.endsWith('/app.json')) return new Response(JSON.stringify(s.news))
      if (o.silent) return new Promise<Response>((_ok, no) => init?.signal?.addEventListener('abort', () => no(init.signal!.reason)))
      const from = Number(/bytes=(\d+)-/.exec(new Headers(init?.headers).get('range') ?? '')?.[1] ?? 0), to = s.cut || s.file.length; let at = from
      const body = new ReadableStream<Uint8Array>({ async pull(c) {
        if (s.hang && at > from) return new Promise(() => {})
        if (at >= to) return c.close()
        c.enqueue(new Uint8Array(s.file.subarray(at, Math.min(to, at + s.chunk)))); at += s.chunk; s.onChunk(); await new Promise((r) => setImmediate(r))
        if (init?.signal?.aborted) c.error(init.signal.reason)
      } })
      return new Response(body, from ? { status: 206, headers: { 'content-range': `bytes ${from}-${s.file.length - 1}/${s.file.length}` } } : {})
    },
  })
  const start = (version = o.version ?? '0.18.0') => createUpgrade({
    wire, dir, version, now: () => s.now, log: (l) => log.push(l), installed: () => s.installed, on: () => s.on, gameOpen: () => s.game, away: () => s.hidden,
    run: async (f) => { if (s.runFails) throw new Error('blocked'); assert.ok(fs.readFileSync(f).equals(SETUP), 'çalışan dosya duyurulan dosya'); assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'update.json'), 'utf8')).tried, true, 'başlamadan önce yazılır'); runs.push(f) },
    quit: () => { quits++ }, onState: () => {}, stall: 400, // long enough for a busy computer
  })
  const until = async (ok: () => boolean) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ok(), `beklenen olmadı: ${log.join(' | ')}`) }
  return { s, dir, asked, runs, log, start, until, quits: () => quits, files: () => fs.readdirSync(dir).sort() }
}

test('yeni sürüm kendiliğinden iner ve pencere gizli, oyun kapalıyken kurulur', async (t) => {
  const x = setup(t), u = x.start()
  assert.deepEqual(await u.atStart(true), { updated: false, show: false })
  u.check(); await x.until(() => u.state().step === 'out'); assert.deepEqual([u.state().version, u.state().self], ['0.19.0', true])
  u.tick(); await x.until(() => u.state().step === 'ready')
  assert.deepEqual(x.asked, [`${REPO}/releases/download/v0.19.0/Affixsmith-Setup.exe`]); assert.deepEqual(x.files(), ['Affixsmith-Setup.exe', 'update.json'])
  x.s.hidden = false; for (let i = 0; i < 30; i++) { x.s.now += 30_000; u.tick() }
  x.s.hidden = true; u.tick(); x.s.now += QUIET - 1; u.tick(); await new Promise((r) => setTimeout(r, 20)); assert.equal(x.runs.length, 0, 'pencere açıkken ve hemen ardından kurulmaz')
  x.s.now += 1; u.tick(); await x.until(() => x.quits() === 1); assert.equal(x.runs.length, 1)
  const next = x.start('0.19.0'); assert.deepEqual(await next.atStart(false), { updated: true, show: false }); assert.deepEqual(x.files(), [], 'inen dosya silinir')
  fs.writeFileSync(path.join(x.dir, 'Affixsmith-Setup.exe'), 'kurulum sürerken silinememişti'); next.tick(); assert.deepEqual(x.files(), [], 'sonradan silinir')
  assert.ok(!x.log.join().includes('secret'), 'indirme adresi günlüğe yazılmaz')
})
test('oyun açıkken ne iner ne kurulur; yarım kalan iniş kaldığı yerden sürer', async (t) => {
  const x = setup(t), u = x.start(); x.s.game = true
  u.check(); await x.until(() => u.state().step === 'out')
  for (let i = 0; i < 200; i++) { x.s.now += 30_000; u.tick() } assert.equal(x.asked.length, 0)
  x.s.game = false; let n = 0; x.s.onChunk = () => { if (++n === 4) { x.s.game = true; u.tick() } }
  u.tick(); await x.until(() => /the game is open/.test(x.log.join())); const half = fs.statSync(path.join(x.dir, 'setup.part')).size; assert.ok(half >= 200_000 && half < SETUP.length)
  x.s.onChunk = () => {}; x.s.now += 30_000; u.tick(); assert.equal(x.asked.length, 1)
  x.s.game = false; u.tick(); await x.until(() => u.state().step === 'ready'); assert.match(x.asked[1]!, new RegExp(`bytes=${half}-$`))
  x.s.game = true; for (let i = 0; i < 30; i++) { x.s.now += 30_000; u.tick() } assert.equal(x.runs.length, 0)
  assert.deepEqual(await x.start().atStart(true), { updated: false, show: false }, 'oyun açıkken başlayınca da kurmaz'); assert.equal(x.runs.length, 0)
})
test('inmiş sürüm uygulama başlarken kurulur; bir sürüm yalnızca bir kez denenir', async (t) => {
  const x = setup(t), u = x.start(); u.check(); await x.until(() => u.state().step === 'out'); u.tick(); await x.until(() => u.state().step === 'ready')
  assert.equal(await x.start().atStart(true), 'leaving'); assert.equal(x.runs.length, 1); assert.equal(x.quits(), 1)
  // The setup did nothing: the old version starts again
  for (let i = 0; i < 4; i++) { const again = x.start(); assert.deepEqual(await again.atStart(true), { updated: false, show: false }); x.s.now += HOUR; again.check(); await x.until(() => again.state().version === '0.19.0'); assert.deepEqual([again.state().self, again.state().step], [false, 'out']); again.tick(); assert.equal(await again.press(), 'page') }
  assert.equal(x.runs.length, 1); assert.equal(x.asked.length, 1, 'yeniden de inmez')
  // The next version gets its own attempt
  x.s.news = good('0.19.1'); x.s.now += HOUR; const later = x.start(); await later.atStart(true); later.check(); await x.until(() => later.state().version === '0.19.1'); assert.equal(later.state().self, true)
})
test('duyurulandan farklı dosya çalışmaz ve sonsuza dek indirilmez', async (t) => {
  const x = setup(t), u = x.start(); x.s.file = Buffer.from(SETUP); x.s.file[900_000]! ^= 1
  u.check(); await x.until(() => u.state().step === 'out')
  for (let i = 1; i <= 8; i++) { u.tick(); await x.until(() => u.state().step !== 'getting'); x.s.now += HOUR }
  assert.equal(x.asked.length, 2); assert.equal(x.runs.length, 0); assert.equal(u.state().self, false); assert.deepEqual(x.files(), ['update.json'])
  // The file on the disk was changed after the check
  const y = setup(t), v = y.start(); v.check(); await y.until(() => v.state().step === 'out'); v.tick(); await y.until(() => v.state().step === 'ready')
  const disk = path.join(y.dir, 'Affixsmith-Setup.exe'), other = Buffer.from(SETUP); other[5]! ^= 1; fs.writeFileSync(disk, other); assert.equal(await v.press(), 'failed'); assert.equal(y.runs.length, 0); assert.equal(await v.press(), 'ok', 'yenisi iner'); assert.equal(y.asked.length, 2); assert.equal(y.runs.length, 1)
  // Larger than announced
  const z = setup(t), w = z.start(); z.s.file = Buffer.concat([SETUP, SETUP]); w.check(); await z.until(() => w.state().step === 'out'); assert.equal(await w.press(), 'failed'); assert.equal(z.runs.length, 0); assert.deepEqual(z.files(), ['update.json'])
})
test('düğme: oyun açıkken de hemen indirip kurar, pencereyi geri açar; başarısızlık söylenir', async (t) => {
  const x = setup(t), u = x.start(); x.s.game = true; u.check(); await x.until(() => u.state().step === 'out')
  assert.equal(await u.press(), 'ok'); assert.equal(x.runs.length, 1); assert.deepEqual(await x.start('0.19.0').atStart(false), { updated: true, show: true })
  const y = setup(t), v = y.start(); v.check(); await y.until(() => v.state().step === 'out'); y.s.online = false; assert.equal(await v.press(), 'failed'); assert.equal(v.state().step, 'out')
  y.s.online = true; y.s.runFails = true; assert.equal(await v.press(), 'failed'); assert.equal(v.state().self, false, 'kurulum engellendiyse bağlantı kalır'); assert.equal(y.quits(), 0)
  // Pressed while it was already downloading by itself
  const z = setup(t), w = z.start(); w.check(); await z.until(() => w.state().step === 'out'); w.tick(); assert.equal(await w.press(), 'ok'); await z.until(() => z.runs.length === 1)
})
test('düğme: kendiliğinden inerken basılınca gerçek sonuç söylenir, "Bir saniye" yazısında takılmaz', async (t) => {
  const x = setup(t), u = x.start(); u.check(); await x.until(() => u.state().step === 'out'); let n = 0; x.s.onChunk = () => { if (++n === 10) x.s.news = {} } // the last question before it installs gets no answer
  u.tick(); assert.equal(u.state().step, 'getting'); const both = [u.press(), u.press()]; assert.deepEqual(await Promise.all(both), ['failed', 'failed']); assert.deepEqual([u.state().step, x.runs.length], ['ready', 0])
  x.s.news = good(); assert.equal(await u.press(), 'ok'); assert.deepEqual([x.runs.length, x.asked.length, x.quits()], [1, 1, 1])
})
test('inmiş dosya kaybolursa (virüs programı silerse) yeniden iner; ikinci kez de kaybolursa indirme sayfası kalır', async (t) => {
  const x = setup(t), u = x.start(), exe = path.join(x.dir, 'Affixsmith-Setup.exe'); x.s.hidden = false; u.check(); await x.until(() => u.state().step === 'out'); u.tick(); await x.until(() => u.state().step === 'ready')
  fs.rmSync(exe); assert.equal(await u.press(), 'ok'); assert.deepEqual([x.asked.length, x.runs.length], [2, 1])
  const y = setup(t), v = y.start(), file = path.join(y.dir, 'Affixsmith-Setup.exe'); y.s.hidden = false; v.check(); await y.until(() => v.state().step === 'out')
  for (let i = 1; i <= 2; i++) { v.tick(); await y.until(() => v.state().step === 'ready'); fs.rmSync(file); y.s.now += HOUR; v.tick(); await y.until(() => v.state().step !== 'ready'); y.s.now += HOUR }
  assert.equal(v.state().self, false); for (let i = 0; i < 5; i++) { y.s.now += HOUR; v.tick(); await new Promise((r) => setTimeout(r, 5)) } assert.equal(y.asked.length, 2, 'her saat yeniden indirilmez'); assert.equal(await v.press(), 'page')
  // Taken back and announced again, with a start of the app in between: the file is gone, and it doesn't count against the version
  const z = setup(t), w = z.start(); z.s.hidden = false; w.check(); await z.until(() => w.state().step === 'out'); w.tick(); await z.until(() => w.state().step === 'ready')
  z.s.news = { version: '0.19.0', setup: null }; z.s.now += HOUR; w.tick(); await z.until(() => !w.state().self); z.s.news = good(); const again = z.start(); await again.atStart(true); again.check(); await z.until(() => again.state().self); assert.equal(await again.press(), 'ok'); assert.equal(z.asked.length, 2)
})
test('dosya sitesi soruyu alıp hiç yanıt vermezse iniş bırakılır, düğme bunu söyler', async (t) => {
  const x = setup(t, { silent: true }), u = x.start(); u.check(); await x.until(() => u.state().step === 'out'); assert.equal(await u.press(), 'failed'); assert.match(x.log.join(), /the download stopped/); assert.equal(u.state().step, 'out')
})
test('yeni sürüm 15 dakikada bir sorulur; yanıt gelmezse daha erken: 2 dakika, sonra her seferinde iki katı', async (t) => {
  const x = setup(t), u = x.start(), said = () => x.log.filter((l) => l.includes("couldn't ask")).length; x.s.online = false; x.s.game = true
  const run = async (min: number) => { for (let i = 0; i < min * 2; i++) { x.s.now += 30_000; u.tick(); await new Promise((r) => setImmediate(r)) } }
  u.check(); await x.until(() => said() === 1)
  await run(1.5); assert.equal(said(), 1); await run(0.5); await x.until(() => said() === 2); await run(3.5); assert.equal(said(), 2); await run(0.5); await x.until(() => said() === 3)
  x.s.online = true; await run(8); await x.until(() => u.state().version === '0.19.0')
  x.s.online = false; await run(14.5); assert.equal(said(), 3, 'yanıt geldikten sonra yine 15 dakikada bir'); await run(0.5); await x.until(() => said() === 4)
  assert.deepEqual([0, 1, 2, 3, 5, 6, 40].map((n) => askAgain(n, HOUR) / 60_000), [60, 2, 4, 8, 32, 60, 60])
})
test('indirme takılırsa ya da yarıda kesilirse bırakılır, saatte birden sık denenmez', async (t) => {
  const x = setup(t), u = x.start(); x.s.hang = true; u.check(); await x.until(() => u.state().step === 'out')
  u.tick(); await x.until(() => /the download stopped/.test(x.log.join())); x.s.hang = false; x.s.cut = 700_000
  for (let i = 0; i < 119; i++) { x.s.now += 30_000; u.tick() } assert.equal(x.asked.length, 1)
  x.s.now += 30_000; u.tick(); await x.until(() => /cut short/.test(x.log.join())); x.s.cut = 0; assert.equal(fs.statSync(path.join(x.dir, 'setup.part')).size, 700_000)
  x.s.now += HOUR; u.tick(); await x.until(() => u.state().step === 'ready'); assert.match(x.asked[2]!, /bytes=700000-$/)
})
test('zip kopyası, kapalı ayar ve geri çekilen sürüm kendiliğinden kurulmaz', async (t) => {
  const x = setup(t), u = x.start(); x.s.installed = false; u.check(); await x.until(() => u.state().step === 'out'); assert.equal(u.state().self, false); u.tick(); assert.equal(await u.press(), 'page'); assert.equal(x.asked.length, 0)
  const y = setup(t), v = y.start(); y.s.on = false; v.check(); await y.until(() => v.state().step === 'out'); for (let i = 0; i < 50; i++) { y.s.now += 30_000; v.tick() } assert.equal(y.asked.length, 0)
  assert.equal(v.state().self, true, 'düğme ayar kapalıyken de çalışır'); y.s.on = true; v.tick(); await y.until(() => v.state().step === 'ready')
  y.s.news = { version: '0.19.0', setup: null }; assert.deepEqual(await y.start().atStart(true), { updated: false, show: false }); assert.equal(y.runs.length, 0); assert.ok(!y.files().includes('Affixsmith-Setup.exe'))
  const z = setup(t), w = z.start(); w.changed(); w.check(); await z.until(() => w.state().step === 'out'); w.tick(); await z.until(() => w.state().step === 'ready'); z.s.online = false; assert.deepEqual(await z.start().atStart(true), { updated: false, show: false }, 'soramıyorsa bekler'); z.start().changed(); assert.ok(z.files().includes('Affixsmith-Setup.exe'))
})
test('geri çekilen sürüm inmiş olsa bile kurulmaz: ne kendiliğinden ne düğmeyle; sorulamıyorsa bekler', async (t) => {
  for (const how of ['tick', 'press'] as const) {
    const x = setup(t), u = x.start(); u.check(); await x.until(() => u.state().step === 'out'); u.tick(); await x.until(() => u.state().step === 'ready')
    x.s.news = { version: '0.19.0', setup: null } // saatlik sormadan önce geri çekildi
    if (how === 'press') assert.equal(await u.press(), 'page'); else { for (let i = 0; i < 12; i++) { x.s.now += 30_000; u.tick(); await new Promise((r) => setTimeout(r, 2)) } }
    assert.equal(x.runs.length, 0, how); assert.equal(x.quits(), 0); assert.ok(!x.files().includes('Affixsmith-Setup.exe'))
  }
  const y = setup(t), v = y.start(); v.check(); await y.until(() => v.state().step === 'out'); v.tick(); await y.until(() => v.state().step === 'ready'); y.s.online = false; assert.equal(await v.press(), 'failed')
  for (let i = 0; i < 12; i++) { y.s.now += 30_000; v.tick(); await new Promise((r) => setTimeout(r, 2)) } assert.equal(y.runs.length, 0); assert.equal(v.state().step, 'ready')
  y.s.online = true; for (let i = 0; i < 12; i++) { y.s.now += 30_000; v.tick(); await new Promise((r) => setTimeout(r, 2)) } await y.until(() => y.runs.length === 1); assert.equal(y.quits(), 1)
})
test('güncelleme ekranı: yeni sürüm varken her şeyin yerine geçer, güncelleyemeyen dışarıda kalmaz', () => {
  const o = { failed: false, skipped: null, auto: true }, s = (step: string, self = true) => ({ version: '0.27.0', step, self })
  assert.equal(updateGate(null, o), null); assert.equal(updateGate({ version: null, step: 'none', self: false }, o), null, 'yeni sürüm yoksa ya da sorulamadıysa kilit yok')
  assert.deepEqual(['out', 'ready', 'getting', 'starting'].map((x) => { const g = updateGate(s(x), o)!; return [g.view, g.skip] }), [['go', false], ['go', false], ['getting', false], ['starting', false]])
  assert.deepEqual(updateGate(s('out', false), o), { version: '0.27.0', view: 'page', skip: true }, 'zip kopyası ya da kurulamayan sürüm'); assert.equal(updateGate(s('out'), { ...o, failed: true })!.skip, true); assert.equal(updateGate(s('out'), { ...o, auto: false })!.skip, true, 'kendiliğinden kurmayı kapatan geçebilir')
  assert.equal(updateGate(s('out', false), { ...o, skipped: '0.27.0' }), null); assert.ok(updateGate(s('out', false), { ...o, skipped: '0.26.0' }), 'geçilen yalnızca o sürümdür')
})
test('sürüm duyurusu: beklenmeyen içerik kullanılmaz, eski sürüme dönülmez', async (t) => {
  assert.deepEqual(readRelease(JSON.stringify(good())), good())
  for (const bad of ['<html>', 'null', '{}', '{"version":"0.19"}', '{"version":"../../x"}', '{"version":"0.19.0-beta.1"}', '{"version":19}']) assert.throws(() => readRelease(bad), bad)
  for (const setup of [null, 1, {}, { sha256: SHA }, { sha256: SHA.toUpperCase(), size: 2e6 }, { sha256: SHA, size: 10 }, { sha256: SHA, size: 5e9 }, { sha256: SHA, size: '2000000' }]) assert.equal(readRelease(JSON.stringify({ version: '0.19.0', setup })).setup, null)
  for (const version of ['0.18.0', '0.17.9']) { const x = setup(t), u = x.start(); x.s.news = good(version); u.check(); await new Promise((r) => setTimeout(r, 20)); u.tick(); assert.equal(u.state().step, 'none'); assert.equal(x.asked.length, 0) }
})
test('istek kapısı GitHub’da yalnızca bu projenin sürüm dosyalarına açılır', async () => {
  const went: string[] = [], wire = createWire({ now: () => 0, log: () => {}, hop: async (u) => { went.push(u); return 'https://evil.example/x' }, fetch: async (u) => { went.push(u); return new Response('') } })
  for (const bad of ['https://github.com/', 'https://github.com/someone/else/releases/download/v1/x.exe', `https://github.com/${REPO}/releases/download/../../../../someone/x.exe`, 'https://evil.example/x', `http://github.com/${REPO}/releases/download/v1/x`, `https://a:b@github.com/${REPO}/releases/download/v1/x`]) await assert.rejects(wire.where(bad), /not allowed/, bad)
  assert.equal(went.length, 0)
  const ok = `https://github.com/${REPO}/releases/download/v1.0.0/Affixsmith-Setup.exe`
  await assert.rejects(wire(await wire.where(ok)), /not allowed/, 'yönlendirildiği yer de aynı kapıdan geçer')
  for (let i = 0; i < 3; i++) await wire.where(ok)
  await assert.rejects(wire.where(ok), /fuse/)
})
test('uygulamanın Windows kimliği paketle aynı', () => { assert.equal(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).build.appId, APP_ID) })
