import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error: plain JavaScript
import { words } from '../scripts/turkish.mjs'
import { finder, fold, namesIn, localise, useNames, type Names } from '../src/core/turkish-names.ts'
import { lineInTurkish, useWords, type Words } from '../src/core/turkish.ts'
import type { Dataset } from '../src/core/types.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const w = words() as { lines: Words; names: Names }
useWords(w.lines); useNames(w.names)

/** Every line an item, a rune or a Notable can have; each number becomes one of its own, so a lost or swapped one shows. */
const all = [...new Set([...ds.mods.flatMap((m) => m.x.split('\n')), ...ds.augments.flatMap((a) => a.fx.flatMap((f) => f.x.flatMap((x) => x.split('\n')))), ...ds.notables.flatMap((n) => n.x.flatMap((x) => x.split('\n')))])].filter((l) => l && !/\[\d+\]$/.test(l)) // "… [1]": a stat the game has no words for
const numbered = (l: string) => { let i = 10; return l.replace(/\(-?[\d.]+--?[\d.]+\)|\d+(?:\.\d+)?/g, () => String(++i)) }
const numbers = (l: string) => (l.match(/\d+(?:\.\d+)?/g) ?? []).sort().join()

test('Türkçe: oyunun her satırının Türkçesi var, sayıları eksiksiz ve birer kez geçiyor', () => {
  assert.ok(all.length > 2500, String(all.length))
  const none: string[] = [], lost: string[] = []
  for (const l of new Set(all.map(numbered))) {
    const t = lineInTurkish(l)
    if (t === null) none.push(l); else if (numbers(t.replace("(%100'ü aşabilir)", '')) !== numbers(l)) lost.push(`${l} -> ${t}`)
  }
  assert.deepEqual(none, []); assert.deepEqual(lost, [])
})

/** Words of the game that are the same in Turkish, names the game itself left in English, and words players use as they are. */
test('Türkçe: satırın içinde İngilizce sözcük kalmıyor', () => {
  const left = new Map<string, string>()
  for (const l of all) for (const x of lineInTurkish(l)?.match(/(?<![\p{L}'’])(?:the|of|to|your|with|and|is|are|for|this|that|by|from|has|have|when|while|if|you|increased|reduced|chance|maximum|more|less|adds?|gain|damage|life|attack|spell|skills?|minions?|enem(?:y|ies)|resistance|critical|hit|speed|recently|seconds?)(?![\p{L}'’])/giu) ?? []) left.set(x, l)
  assert.deepEqual([...left], [])
})

test('Türkçe: currency, omen, öz, rün ve tabanların adı oyundaki gibi', () => {
  const name = (n: string) => localise(n), missing = [...Object.keys(ds.bases).filter((b) => /^Rune(?:forged|mastered) /.test(b) === false), ...ds.augments.map((a) => a.n), ...Object.keys(ds.currencies).filter((n) => /^(?:Omen of|(?:Lesser |Greater |Perfect )?Essence of|Orb of|Liquid )/.test(n))].filter((n) => name(n) === n)
  assert.ok(missing.length < 160, `${missing.length}: ${missing.slice(0, 12).join(', ')}`)
  for (const [en, tr] of [['Chaos Orb', 'Kaos Küresi'], ['Orb of Annulment', 'Hükümsüzlük Küresi'], ['Exalted Orb', 'Yüce Küre'], ['Ruby', 'Yakut'], ['Simulacrum', 'Benzetim']]) assert.equal(name(en!), tr)
})

test('Türkçe: uygulamanın cümlesindeki adlar doğru eki alır, yarım çeviri olmaz', () => {
  const says: [string, string][] = [
    ["Chaos Orb'u kullan", "Kaos Küresi'ni kullan"], ["Vaal Orb'dan sonra", "Vaal Küresi'nden sonra"],
    ['T8: +(10-19) to maximum Life', 'T8: +(10-19) Maksimum Can'], ['önce silinmeli: 20% increased Cast Speed', 'önce silinmeli: %20 Büyü Kullanma Hızı artışı'],
    ['+13-17% to Lightning and Chaos Resistances', '+%13-17 Yıldırım ve Kaos Dirençleri'], ['Adds 7-19 to 14-32 Physical Damage to Attacks', 'Saldırılara 7-19 ila 14-32 Fiziksel Hasar ekler'],
    ['T3: (55-64)% increased Physical Damage / +(124-149) to Accuracy Rating (item level 65 ister)', 'T3: %(55-64) Fiziksel Hasar artışı / +(124-149) İsabet Oranı (eşya seviyesi 65 ister)'],
    ['Prefix, 8 kademeden 5. (1 en iyisi)\n+(40-59) to maximum Life\nZar: %63', 'Ön Ek, 8 kademeden 5. (1 en iyisi)\n+(40-59) Maksimum Can\nZar: %63'],
    ["Squire's Heavy Bow of Nimbleness", `${localise('Heavy Bow')}`],
  ]
  for (const [en, tr] of says.slice(0, -1)) assert.equal(localise(en), tr)
  assert.match(localise(says.at(-1)![0]), new RegExp(`^\\S.* ${says.at(-1)![1]}$`))
  for (const t of ['12 to maximum Life, blah the foo', 'An English sentence: with the words', 'Settings']) assert.equal(localise(t), t)
  assert.equal(namesIn("Chaos Orb'u kullan"), 'Kaos Küresi = Chaos Orb')
  assert.equal(fold('Işık ÖZÜ İçin'), fold('isik ozu icin'))
})

test('Türkçe: sözlükte bir adın iki ayrı İngilizcesi karışmaz', () => {
  const by = new Map<string, string[]>()
  for (const [en, tr] of Object.entries(w.names.names)) if (ds.currencies[en] || ds.augments.some((a) => a.n === en)) by.set(tr, [...(by.get(tr) ?? []), en])
  assert.deepEqual([...by].filter(([, l]) => l.length > 1), [])
})

test('arama: Türkçe, harfsiz Türkçe, oyunun kendi yazımı ve İngilizce aynı şeyi bulur', () => {
  const mods = ds.mods.filter((m) => m.x.includes('to Fire Resistance')), count = (q: string) => { const find = finder(q); return mods.filter((m) => find(m.x)).length }
  assert.ok(mods.length > 3)
  for (const q of ['fire res', 'ateş direnci', 'ates direnc', 'ATEŞ DİRENÇ', 'direnç ateş', '']) assert.equal(count(q), mods.length, q)
  assert.equal(count('soğuk'), 0)
  assert.ok(finder('yıldırım hasar')('Adds (1-4) to (40-60) Lightning Damage')); assert.ok(finder('kaos küre')('Chaos Orb')); assert.ok(finder('kılıç')('Golden Blade', 'One Hand Swords') || finder('kilic')('One Hand Sword'))
  for (const [en, , game] of Object.entries(w.names.official).slice(0, 200).map(([e, g]) => [e, '', g] as const)) assert.ok(finder(game)(en), `${game} -> ${en}`)
  useNames(null); assert.ok(finder('fire res')('+(5-8)% to Fire Resistance')); assert.ok(!finder('ateş')('+(5-8)% to Fire Resistance')); useNames(w.names)
})

test('İngilizce arayüz, Türkçe oyun terimleri: cümle İngilizce kalır, içindeki adlar ve oyunun satırları Türkçe olur', () => {
  useNames(w.names, true)
  for (const [en, tr] of [
    ['Use a Chaos Orb on it', 'Use a Kaos Küresi on it'], ['two Chaos Orbs', 'two Kaos Küresi'], ['A Divine Orb rerolls it', 'An İlahi Küre rerolls it'], ["The Chaos Orb's result", "The Kaos Küresi's result"],
    ['Not corrupted', 'Not corrupted'], ['Add a prefix', 'Add a prefix'], ['Rare · 3 mods', 'Rare · 3 mods'], ['The mod level is too high, and the quality too low', 'The mod level is too high, and the quality too low'],
    ['Corrupted', 'Bozulmuş'], ['Prefix', 'Ön Ek'], ['Item Level: 82', 'Eşya Seviyesi: 82'], ['Chaos Orb', 'Kaos Küresi'], ['Guaranteed mod: +20 to maximum Life', 'Guaranteed mod: +20 Maksimum Can'],
    ['Exalted Orbs, Regal Orbs', 'Yüce Küre, Asil Küre'], ['Ring of Statues', 'Ring of Statues'], ['Prices', 'Prices'], ['Settings', 'Settings'],
  ] as const) assert.equal(localise(en), tr)
  assert.equal(namesIn('Use a Chaos Orb on it'), 'Kaos Küresi = Chaos Orb'); assert.equal(namesIn('Not corrupted'), '')
  for (const l of all.slice(0, 400)) assert.equal(localise(l), lineInTurkish(l), l)
  useNames(w.names); assert.equal(localise("Chaos Orb'u kullan"), "Kaos Küresi'ni kullan")
})

test('Türkçe arayüz, İngilizce terimler: uygulamanın cümlelerine Türkçe oyun terimi yazılmaz', () => {
  // The hook turns the English ones into Turkish for those who want them; written in Turkish, they'd stay that way for everybody
  const term = /(?<!\p{L})(?:[Ss]oket|[Rr]ün(?!\p{L}*(?:ür|üyor|müyor|mez))|[Kk]alite|[Yy]etene[kğ]|[Nn]adirli[kğ]|[Öö]n [Ee]k|[Ss]on [Ee]k(?!sik)|[Kk]üre|[Mm]ücevher|[Tt]ılsım|[Aa]lamet|[Ee]fsun)/u, bad: string[] = []
  for (const f of fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x) && !/changelog|guide-text|core.(?:from-turkish|turkish|turkish-names|game-names|rewards|stash)/.test(x)))
    fs.readFileSync(`src/${f}`, 'utf8').split('\n').forEach((l, i) => { const code = l.replace(/\/\*.*?\*\/|(?<![:'"`])\/\/ .*/g, ''); if (term.test(code)) bad.push(`${f}:${i + 1} ${term.exec(code)![0]} ${code.trim().slice(0, 120)}`) })
  assert.deepEqual(bad, [])
})
