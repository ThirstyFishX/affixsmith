import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { reportOf } from '../src/main/report.ts'
import { createReader, foldTurkish, isTurkishCopy, patternOf, type GameTurkish } from '../src/core/from-turkish.ts'
import { buildQuery, marketRows, presetEdits, type Form } from '../src/core/market.ts'
import { namesInGame } from '../src/core/game-names.ts'
import { parseItem, template } from '../src/core/parse.ts'
import { createMatcher, unsure, wordy } from '../src/core/rewards.ts'
import type { Dataset } from '../src/core/types.ts'
import * as S from './samples.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset, t = JSON.parse(fs.readFileSync('data/game-turkish.json', 'utf8')) as GameTurkish, reader = createReader(t)
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }
const back = (o: Record<string, string>) => { const m = new Map<string, string>(); for (const [k, v] of Object.entries(o)) if (!m.has(v)) m.set(v, k); return m }
const labels = back(t.texts), names = new Map([...back(t.names), ...back(t.uniques)]), classes = back(t.classes), affixes = new Map(Object.entries(t.affixes).flatMap(([k, v]) => v.map((x) => [x, k] as const)))
const lines = new Map<string, [tr: string, en: string]>()
for (const [k, v] of Object.entries(t.lines)) { const key = template(v.replace(/\{\d+\}/g, '1')); if (!lines.has(key)) lines.set(key, [k, v]) }

/** What a Turkish game would have written for this English copy, as far as the game has a Turkish text for it. */
function turkish(copy: string): string {
  const line = (l: string): string => {
    const [, body = '', tag = ''] = /^(.*?)((?:\s+[—–-]\s+Unscalable Value|\s*\((?:implicit|rune|added rune|enchant|fractured|desecrated|crafted)\))*)$/i.exec(l)!, hit = lines.get(template(body))
    if (!hit) return l
    const { v } = patternOf(body), order = [...hit[1].matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]))
    if (order.length !== v.length) return l
    let i = 0
    return hit[0].replace(/¤/g, () => v[order.indexOf(i++)]!) + tag.replace(/Unscalable Value/, 'Ölçeklenemeyen Değer')
  }
  const all = copy.replace(/\r/g, '').split('\n'), rarity = /^Rarity: (.+)$/m.exec(copy)![1]!, first = all.findIndex((l) => /^-{4,}$/.test(l))
  return all.map((l, i) => {
    const m = /^([A-Z][^:{]*): (.*)$/.exec(l), h = /^\{ (.*?)(?: "([^"]+)")?(?: \((Tier|Rank): (\d+)\))?( — .*)? \}$/.exec(l)
    if (l.startsWith('Item Class: ')) return `Eşya Sınıfı: ${classes.get(m![2]!) ?? m![2]}`
    if (l.startsWith('Rarity: ')) return `Nadirlik: ${labels.get(rarity) ?? rarity}`
    if (i < first) return rarity === 'Magic' ? l : names.get(l) ?? l
    if (h) return `{ ${h[1]!.split(' ').length > 3 ? h[1] : h[1]!.replace('Fractured', 'Kırılmış').replace('Desecrated', 'Kirletilmiş').replace('Crafted', 'Üretilmiş').replace('Corruption Enhancement', 'Bozulma Efsunu').replace('Enhancement', 'Efsun').replace(/(Prefix|Suffix|Implicit|Unique) Modifier/, (_, k: string) => ({ Prefix: 'Ön Ek Değiştirici', Suffix: 'Son Ek Değiştirici', Implicit: 'Yerleşik Değiştirici', Unique: 'Eşsiz Değiştirici' })[k]!)}${h[2] ? ` "${affixes.get(h[2]) ?? h[2]}"` : ''}${h[3] ? ` (${h[3] === 'Tier' ? 'Kademe' : 'Derece'}: ${h[4]})` : ''}${h[5] ? ' — Elemental, Direnç' : ''} }`
    if (l.startsWith('Requires: ')) return `Gerektirdiği: ${m![2]!.replace('Level ', 'Seviye ').replace(/ Str\b/, ' Kuv').replace(/ Dex\b/, ' Çvk').replace(/ Int\b/, ' Zek')}`
    if (m?.[1] === 'Grants Skill') return `Yetenek Kazandırır: ${m[2]!.replace(/^Level /, 'Seviye ')}`
    if (m && labels.has(m[1]!)) return `${labels.get(m[1]!)}: ${m[2]!.replace(/^\+(\d+)%/, '+%$1')}`
    return labels.get(l) ?? line(l)
  }).join('\n')
}
const seen = (text: string) => { const r = parseItem(ds, text); assert.ok(r.ok, text.slice(0, 80)); return r.item }

test('Türkçe kopya: başlıklar, ekler, değerler ve taban İngilizce karşılığına döner', () => {
  const copy = ['Eşya Sınıfı: Gövde Zırhı', 'Nadirlik: Büyülü', 'Mors Kalınlaştırılmış Kolezyum Zırhı', '--------', 'Kalite: +%20 (augmented)', 'Zırh: 727 (augmented)', '--------', 'Gerektirdiği: Seviye 54, 86 Kuv', '--------', 'Yuva: S S', '--------', 'Eşya Seviyesi: 57', '--------', '{ Yerleşik Değiştirici }', 'Cannot be Light Stunned', '--------',
    '{ Ön Ek Değiştirici "Kalınlaştırılmış" (Kademe: 4) — Zırh }', '%70(68-79) zırh artışı', '{ Kırılmış Son Ek Değiştirici "Mors" (Kademe: 4) — Elemental, Soğuk, Direnç }', 'Soğuk Direncine %+28(26-30)', '--------', 'Bozulmuş'].join('\r\n')
  assert.ok(isTurkishCopy(copy)); assert.ok(!isTurkishCopy(S.RING_RARE))
  const { text, unknown } = reader.english(copy), item = seen(text)
  assert.equal(unknown, 0)
  assert.deepEqual([item.name, item.base, item.rarity, item.ilvl, item.corrupted, item.sockets, item.quality], ['Thickened Colosseum Plate of the Walrus', 'Colosseum Plate', 'Magic', 57, true, 2, { value: 20, type: null }])
  assert.deepEqual(item.mods.map((m) => [m.kind, m.def?.n ?? null, m.tier, m.fractured, m.lines[0]]), [['implicit', null, null, false, 'Cannot be Light Stunned'], ['prefix', 'Thickened', 4, false, '70(68-79)% increased Armour'], ['suffix', 'of the Walrus', 4, true, '+28(26-30)% to Cold Resistance']])
  assert.ok(item.props.includes('Requires: Level 54, 86 Str') && item.props.includes('Armour: 727'))
})
test('Türkçe kopya: her örnek item, İngilizce kopyasıyla aynı okunur ve sitede aynı aranır', () => {
  let n = 0, changed = 0
  for (const [name, en] of Object.entries(S)) {
    if (typeof en !== 'string' || !/^\s*Item Class: /.test(en)) continue
    const tr = turkish(en.trim()), a = parseItem(ds, en), b = parseItem(ds, reader.english(tr).text)
    assert.equal(b.ok, a.ok, name)
    if (!a.ok || !b.ok) { assert.deepEqual(b, a, name); continue }
    n++; changed += Number(tr !== en.trim())
    assert.deepEqual(b.item.mods.map((m) => [m.kind, m.tier, m.lines, m.def?.id ?? null, m.fractured, m.desecrated, m.pending]), a.item.mods.map((m) => [m.kind, m.tier, m.lines, m.def?.id ?? null, m.fractured, m.desecrated, m.pending]), name)
    assert.deepEqual([b.item.base, b.item.name, b.item.runes, b.item.props, b.item.quality, b.item.extras], [a.item.base, a.item.name, a.item.runes, a.item.props, a.item.quality, a.item.extras], name)
    const q = (i: typeof a.item) => { const rows = marketRows(ds, i); return buildQuery(i, rows, presetEdits(rows, 'wide', 10, () => 2), FORM) }
    assert.deepEqual(q(b.item), q(a.item), name)
  }
  assert.ok(n >= 8 && changed === n, `${n} örnek`)
})
test('Türkçe kopya: kullanılamayan itemin adından önceki not, Türkçesi bilinmese de atlanır', () => {
  let n = 0
  for (const [name, en] of Object.entries(S)) {
    if (typeof en !== 'string' || !/^\s*Item Class: /.test(en)) continue
    const l = turkish(en.trim()).split('\n'), noted = [...l.slice(0, 2), 'Bu eşyayı kullanamazsın. Özellikleri yok sayılacak', '--------', ...l.slice(2)].join('\r\n')
    assert.deepEqual(reader.english(noted), reader.english(l.join('\r\n')), name); n++
  }
  assert.ok(n >= 8, `${n} örnek`)
})
test('Türkçe kopya: bilinen her satırda her sayı bir kez ve kendi yerinde çıkar', () => {
  const bad: string[] = []
  for (const [k, v] of Object.entries(t.lines)) {
    let i = 0
    const line = k.replace(/¤/g, () => String(11 * ++i)), out = reader.lineOf(line)
    if (!out || [...v.matchAll(/\{(\d+)\}/g)].length !== i || [...Array(i).keys()].some((x) => !out.includes(String(11 * (x + 1))))) bad.push(k)
  }
  assert.deepEqual(bad, [])
})
test('Türkçe kopya: gem, currency, waystone ve eşsiz item adları', () => {
  const head = (s: string) => reader.english(s + '\n--------\nEşya Seviyesi: 80').text.split('\n').slice(0, 4)
  assert.deepEqual(head('Eşya Sınıfı: Biriktirilebilir Para\nNadirlik: Para Birimi\nİşlenmemiş Yetenek Taşı (Seviye 19)').slice(1, 3), ['Rarity: Currency', 'Uncut Skill Gem (Level 19)'])
  assert.equal(head('Eşya Sınıfı: Yoltaşı\nNadirlik: Normal\nÜstün Yoltaşı (Kademe 15)')[2], 'Superior Waystone (Tier 15)')
  assert.equal(reader.english('Nadirlik: Taş\nAteş Topu\n--------\nSeviye: 20 (Maks)\nKalite: +%20 (augmented)').text, 'Rarity: Gem\nFireball\n--------\nLevel: 20 (Max)\nQuality: +20% (augmented)')
  assert.equal(foldTurkish('IŞIK İzi’nin —'), "ışık izi'nin -")
})
test('Türkçe oyunda Runeshape listesi: her ödül kendi adıyla tanınır, küçük okuma hatası affedilir', () => {
  const known = ds.runeshapes, called = namesInGame(t), match = createMatcher([...known.map((k) => k.n), ...known.flatMap((k) => k.r), ...Object.keys(ds.currencies)], known, called), bad: string[] = []
  for (const k of known) {
    const level = / \(Level (\d+)\)$/.exec(k.n)?.[1], bare = k.n.replace(/ \(Level \d+\)$/, '')
    for (const c of called(bare)) { const r = match(`${k.q}x ${c}${level ? ` (Seviye ${level})` : ''}`); if (r?.name !== k.n) bad.push(`${k.n} <- ${c} => ${r?.name}`) }
  }
  assert.deepEqual(bad, [])
  assert.deepEqual(match('3x Hükümsüzlük Küresi'), { stack: 3, name: 'Orb of Annulment' })
  assert.deepEqual(match('3x Hukümsuzluk Küresı'), { stack: 3, name: 'Orb of Annulment' })
  assert.equal(match('1x İşlenmemiş Ruh Taşı (Seviye 19)')?.name, 'Uncut Spirit Gem (Level 19)')
  assert.equal(match('3x Bambaşka Bir Yazı'), null)
  assert.ok(wordy(['1x Yüce Küre'])); assert.ok(unsure('1x İşlenmemiş Ruh Taşı (Seviye', 95)); assert.ok(!unsure('1x İşlenmemiş Ruh Taşı (Seviye 19)', 95))
})
test('Türkçe kopya: sorun bildiriminde çeviri değil, oyunun yazdığı metin durur', () => {
  const about = { version: '1.2.3', setup: true, data: '1.0.0.5.3', lang: 'tr', terms: 'tr', game: 'tr' } as const
  for (const c of [S.RING_RARE, S.WAND_REAL, S.ROBE, S.SCREAM]) { const own = turkish(c), r = reportOf(about, own); assert.ok(!r.cut, String(r.url.length)); assert.ok(r.item && r.text.endsWith(own.trim())) }
  assert.match(fs.readFileSync('src/main/main.ts', 'utf8'), /turkishCopy && turkishCopy\.english === item \? turkishCopy\.own : item\)/)
})
test('tanımlanmamış item Türkçe oyunda da öyle okunur, gizli modların kademesi de', () => {
  const item = (cls: string, rarity: string, base: string, last: string) => { const p = parseItem(ds, reader.english(['Eşya Sınıfı: ' + cls, 'Nadirlik: ' + rarity, base, '--------', 'Eşya Seviyesi: 80', '--------', last].join('\r\n')).text); assert.ok(p.ok, base); return [p.item.unidentified, p.item.hiddenTier] }
  assert.deepEqual([item('Yüzük', 'Nadir', names.get('Gold Ring')!, 'Tanımlanmamış'), item(classes.get('Bows')!, 'Büyülü', names.get('Heavy Bow')!, 'Tanımlanmamış (Kademe 3)'), item('Yüzük', 'Nadir', names.get('Gold Ring')!, 'Bozulmuş')], [[true, 0], [true, 3], [false, 0]])
})
test('Türkçe kopya: değeri değişmiş satır, "%30(25)", İngilizcesi gibi okunur', () => {
  const list = Object.entries(t.lines).filter(([k]) => k.split('¤').length === 2); assert.ok(list.length > 1000, `${list.length} satır`)
  const text = reader.english(['Eşya Sınıfı: Yüzük', 'Nadirlik: Eşsiz', 'Deneme', names.get('Gold Ring')!, '--------', 'Eşya Seviyesi: 80', '--------', ...list.flatMap(([k]) => ['{ Eşsiz Değiştirici }', k.replace('¤', '30(25)')]), '--------', 'Bozulmuş'].join('\r\n')).text, p = parseItem(ds, text); assert.ok(p.ok)
  const got = p.item.mods.map((m) => m.lines.join(' ')); assert.equal(got.length, list.length)
  list.forEach(([k, en], i) => assert.ok(template(got[i]!) === template(en.replace(/\{\d+\}/g, '30')) && got[i]!.includes('30(25-25)'), `${k}: ${got[i]}`))
})
