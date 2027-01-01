import './tr.ts'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { createPlusSetup, plusExe, readPlus } from '../src/main/plus-setup.ts'
import type { UpgradeState } from '../src/main/upgrade.ts'
import { createWire } from '../src/main/wire.ts'

const pair = generateKeyPairSync('ed25519'), SETUP = randomBytes(1_300_000), sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')
const note = (x: object, by = pair) => { const b = Buffer.from(JSON.stringify(x)).toString('base64url'); return `${b}.${sign(null, Buffer.from(`affixsmith-plus update 2\n${b}`), by.privateKey).toString('base64url')}\n` }
const news = (version = '0.40.0') => ({ version, at: 1, off: [], keys: {}, setup: { sha256: sha(SETUP), size: SETUP.length } })
/** Uydurma GitHub, kendi klasörü; internete hiçbir şey gitmez, hiçbir program başlamaz. */
function world(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'plus-kur-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const s = { note: note(news()), file: SETUP as Buffer, online: true, able: true }, asked: string[] = [], ran: string[] = [], opened: string[] = [], states: UpgradeState[] = []; let quits = 0, now = 1e9
  const wire = createWire({ now: () => now, log: () => {}, hop: async (u) => { asked.push(u); return 'https://release-assets.githubusercontent.com/x' }, fetch: async (u) => { if (!s.online) throw new Error('offline'); if (u.endsWith('.txt')) { asked.push(u); return new Response(s.note) } return new Response(new Uint8Array(s.file)) } })
  const dir = path.join(root, 'affixsmith-plus', 'update'), exe = plusExe(root), p = () => createPlusSetup({ wire, dir, exe, able: s.able, now: () => (now += 700_000), log: () => {}, run: async (f) => { ran.push(sha(fs.readFileSync(f))) }, quit: () => { quits++ }, open: (e) => opened.push(e), onState: (x) => states.push(x), key: pair.publicKey })
  return { s, dir, exe, asked, ran, opened, states, p, quits: () => quits }
}
test("Plus+'a geç: imzalı duyurudaki Setup iner, sağlaması tutunca başlar, bu uygulama kapanır; iki basış tek indirme", async (t) => {
  const w = world(t), p = w.p(), both = await Promise.all([p.press(), p.press()]); assert.deepEqual(both, ['ok', 'ok']); assert.deepEqual(w.ran, [sha(SETUP)]); assert.equal(w.quits(), 1)
  assert.deepEqual(w.asked, ['https://raw.githubusercontent.com/ThirstyFishX/app-updates/main/plus.txt', 'https://github.com/ThirstyFishX/affixsmith-plus/releases/download/v0.40.0/Affixsmith-Plus-Setup.exe', 'https://raw.githubusercontent.com/ThirstyFishX/app-updates/main/plus.txt'])
  assert.ok(w.states.some((x) => x.step === 'getting' && x.percent > 0)); assert.equal(w.states.at(-1)!.step, 'starting')
  // Kurulum yarıda kaldıysa oyuncu yeniden isteyebilir
  assert.equal(await w.p().press(), 'ok'); assert.equal(w.ran.length, 2)
})
test("Plus+'a geç: imzasız duyuru, değişmiş dosya ve internetsizlik hiçbir şey başlatmaz; kurulu olmayan kopya sayfaya yollar", async (t) => {
  for (const spoil of [(w: ReturnType<typeof world>) => { w.s.note = note(news(), generateKeyPairSync('ed25519')) }, (w: ReturnType<typeof world>) => { w.s.note = w.s.note.replace(/^./, 'X') }, (w: ReturnType<typeof world>) => { w.s.file = randomBytes(SETUP.length) }, (w: ReturnType<typeof world>) => { w.s.online = false }]) {
    const w = world(t); spoil(w); assert.notEqual(await w.p().press(), 'ok'); assert.deepEqual([w.ran, w.opened, w.quits()], [[], [], 0]) }
  const w = world(t); w.s.able = false; assert.equal(await w.p().press(), 'page'); assert.deepEqual(w.asked, [])
  const o = world(t); o.s.online = false; const p = o.p(); assert.equal(await p.press(), 'failed'); o.s.online = true; assert.equal(await p.press(), 'ok', 'internet gelince yeniden basılabilir')
})
test("Plus+'a geç: zaten kuruluysa bir şey inmez, yalnız açılır; gerçek anahtar deneme imzasını tanımaz", async (t) => {
  const w = world(t); fs.mkdirSync(path.dirname(w.exe), { recursive: true }); fs.writeFileSync(w.exe, ''); assert.equal(await w.p().press(), 'ok'); assert.deepEqual([w.opened, w.asked, w.ran], [[w.exe], [], []])
  assert.throws(() => readPlus(note(news())), /not signed/); assert.equal(readPlus(note(news()), pair.publicKey).version, '0.40.0')
})
