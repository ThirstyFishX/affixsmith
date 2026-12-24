import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { GameTurkish } from '../src/core/from-turkish.ts'
import { EMPTY, LIMIT, atLeast, hash, kindOf, kindsOf, textOf, tongueOf, wishes, type Kind, type Search, type Wish } from '../src/core/stash-search.ts'
import type { Dataset, ModDef } from '../src/core/types.ts'
import * as S from './samples.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset, turkish = JSON.parse(fs.readFileSync('data/game-turkish.json', 'utf8')) as GameTurkish, tr = tongueOf(turkish)
const kinds = kindsOf(ds), kind = (id: string): Kind => kinds.find((k) => k.id === id)!, listOf = (k: Kind, t: typeof tr | null = null) => wishes(ds, k.pools, [...k.names, k.id], t)
/** Oyunun arama kutusu: tırnak içindeki her parça itemde geçmeli, "!" ile başlayan geçmemeli; "|" ya da demek. Büyük küçük harf fark etmez. */
const lights = (box: string, item: string): boolean => [...box.matchAll(/"([^"]*)"/g)].every(([, t]) => (t!.startsWith('!') ? !new RegExp(t!.slice(1), 'i').test(item) : new RegExp(t!, 'i').test(item)))
/** Modun oyunda durduğu hali: Ctrl+Alt+C metnindeki gibi zar değeri ve aralığı yan yana. */
const rolled = (x: string): string => x.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1($1-$2)')
const PAID = /more Waystones found|more Pack size|more Rarity of Items found in this|more Effectiveness|Magic and Rare Monsters|more chance of Monster Modifiers/
const linesOf = (m: ModDef) => m.x.split('\n').filter((l) => !PAID.test(l))
const seeded = (n: number) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff }

/** Rare bir Waystone. props: üst satırlar. */
function waystone(mods: ModDef[], o: { tier?: number; drop?: number; pack?: number; rarity?: number; corrupted?: boolean } = {}): string {
  return ['Item Class: Waystones', 'Rarity: Rare', 'Hex Route', `Waystone (Tier ${o.tier ?? 15})`, '--------', `Waystone Tier: ${o.tier ?? 15}`, 'Revives Available: 2', `Item Rarity: +${o.rarity ?? 36}% (augmented)`, `Pack Size: +${o.pack ?? 9}% (augmented)`, 'Monster Rarity: +25% (augmented)', 'Monster Effectiveness: +13% (augmented)', `Waystone Drop Chance: +${o.drop ?? 85}% (augmented)`, '--------', 'Item Level: 82', '--------',
    ...mods.flatMap((m, i) => [`{ ${m.t === 'p' ? 'Prefix' : 'Suffix'} Modifier "${m.n}" (Tier: ${i % 6 + 1}) — Monsters }`, ...linesOf(m).map(rolled)]), '--------', 'Can be used in a Map Device', ...(o.corrupted ? ['--------', 'Corrupted'] : [])].join('\r\n')
}
const modsOf = (k: Kind): ModDef[] => [...new Set(k.pools.flatMap((p) => [...ds.pools[p]!.normal.map(([m]) => m), ...ds.pools[p]!.desecrated, ...ds.pools[p]!.bloodmark]))].map((i) => ds.mods[i]!)
const wishOf = (list: Wish[], m: ModDef): Wish => list.find((w) => w.side === m.t && w.lines.join('|').replace(/\ban\b|\bs\b/g, '') === linesOf(m).map(hash).join('|').replace(/\ban\b|\bs\b/g, ''))!

test('stash araması: Waystone metni 400 rastgele itemde tam istenenleri bulur', () => {
  const k = kind('Waystones'), list = listOf(k), pool = modsOf(k), r = seeded(7), some = <V>(l: V[], n: number): V[] => [...l].sort(() => r() - 0.5).slice(0, n); let lit = 0
  assert.ok(list.every((w) => w.find && !w.also.length), 'her modun yalnız kendine ait bir parçası var')
  for (let i = 0; i < 400; i++) {
    const on = some(pool, 1 + Math.floor(r() * 7)), here = new Set(on.map((m) => wishOf(list, m).id)), drop = Math.floor(r() * 160), tier = 1 + Math.floor(r() * 16), corrupted = r() < 0.3, item = waystone(on, { drop, tier, corrupted, pack: Math.floor(r() * 60) })
    const s: Search = { ...EMPTY, want: some(list, Math.floor(r() * 9)).map((w) => w.id), not: some(list, Math.floor(r() * 5)).map((w) => w.id), all: r() < 0.3, least: r() < 0.5 ? { 'Waystone Drop Chance': 1 + Math.floor(r() * 120) } : {}, tier: r() < 0.4 ? [6, 15] : null, corrupted: r() < 0.6 ? null : r() < 0.5 }
    if (s.all) s.want = s.want.slice(0, 1)
    const want = s.want.filter((x) => !s.not.includes(x)), text = textOf(s, list, null)
    const fits = !s.not.some((x) => here.has(x)) && (!want.length || (s.all ? want.every((x) => here.has(x)) : want.some((x) => here.has(x)))) && drop >= (s.least['Waystone Drop Chance'] ?? 0) && (!s.tier || (tier >= 6 && tier <= 15)) && (s.corrupted === null || s.corrupted === corrupted)
    assert.equal(lights(text, item), fits, `${text}\n${item}`); lit += Number(fits && !!text)
  }
  assert.ok(lit > 20, `yalnızca ${lit} item parladı, deneme bir şey göstermiyor`)
})
test('stash araması: her türde her mod kendi satırında bulunur, başka satırda ancak yazıldığı kadar', () => {
  assert.deepEqual(kinds.slice(0, 3).map((k) => k.id), ['Waystones', 'Tablet', 'Relics']); assert.ok(kinds.length > 25)
  for (const k of kinds) {
    const list = listOf(k), none = list.filter((w) => !w.find)
    assert.ok(list.length > 5, k.id); assert.ok(none.every((w) => w.lines.join() === 'Adds # to # Physical Damage' || /Charm Slot/.test(w.lines[0]!)), `${k.id}: ${none.map((w) => w.lines.join(' / '))}`)
    for (const m of modsOf(k)) {
      if (!linesOf(m).length) continue
      const text = linesOf(m).map(rolled).join('\n').toLowerCase(), own = wishOf(list, m); if (!own) continue // "an additional" ile "# additional" aynı satır sayılır
      for (const w of list) if (w.find && text.includes(w.find)) assert.ok(w === own || w.also.includes(own.lines.join('\n')) || w.lines.some((l) => own.lines.includes(l)), `${k.id}: "${w.find}" (${w.lines}) şunu da buluyor: ${text}`)
      if (own.find) assert.ok(text.includes(own.find), `${k.id}: "${own.find}" yok: ${text}`)
    }
    // Kısa parça uydurma item adlarına takılmasın, kutunun özel işaretlerine de girmesin
    for (const w of list) if (w.find) assert.match(w.find, /^\p{Ll}[\p{Ll} ]{4,}\p{Ll}$/u)
  }
})
test('stash araması: itemin öteki satırları (başlık, özellik, gerekenler, adlar) hiçbir modu yanlışlıkla bulmaz', () => {
  for (const [name, text, id] of [['RING_RARE', S.RING_RARE, 'Rings'], ['BOW_MAGIC', S.BOW_MAGIC, 'Bows'], ['ROBE', S.ROBE, 'Body Armours'], ['SCREAM', S.SCREAM, ''], ['WAND_REAL', S.WAND_REAL, 'Wands'], ['JEWEL', S.JEWEL, 'Jewels'], ['TIME_LOST', S.TIME_LOST, 'Time-Lost Jewels']] as const) {
    const cls = id || /Item Class: (.+)/.exec(text)![1]!.trim(), item = text.replace(/\r/g, ''), here = item.split('\n').map((l) => hash(l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '').replace(/ \((?:fractured|implicit|rune|desecrated|crafted)\)$/, '').replace(/ — Unscalable Value$/, '')))
    for (const w of listOf(kind(cls))) if (w.find && item.toLowerCase().includes(w.find)) assert.ok([...w.lines, ...w.also.flatMap((l) => l.split('\n'))].some((l) => here.includes(l)), `${name}: "${w.find}" (${w.lines})`)
  }
  assert.equal(kindOf('Time-Lost Ruby', 'Jewels'), 'Time-Lost Jewels'); assert.equal(kindOf('Ruby', 'Jewels'), 'Jewels')
})
test('stash araması: "en az" sayısı 0 ile 999 arasında hep doğru, aralıktaki sayılara takılmaz', () => {
  for (let n = 0; n < 1000; n++) { const r = new RegExp(`^${atLeast(n)}`); for (let v = 0; v < 1000; v++) if (r.test(`${v}% (augmented)`) !== v >= n) assert.fail(`en az ${n}, itemde ${v}: ${atLeast(n)}`) }
  const list = listOf(kind('Waystones')), text = textOf({ ...EMPTY, least: { 'Pack Size': 30, 'Item Rarity': 50 } }, list, null), item = waystone(modsOf(kind('Waystones')).slice(0, 4), { pack: 29, rarity: 60 })
  assert.equal(lights(text, item), false); assert.equal(lights(text, item.replace('+29%', '+30%')), true); assert.equal(lights(text, item.replace('+29%', '+30%').replace('+60%', '+49%')), false)
  // Monster Rarity ile Item Rarity karışmaz
  assert.equal(lights(textOf({ ...EMPTY, least: { 'Monster Rarity': 30 } }, list, null), waystone([], { rarity: 99 })), false)
})
test('stash araması: Türkçe oyunda metin itemdeki sözcüklerle yazılır; oyunun nasıl yazdığı bilinmeyen mod seçilemez', () => {
  const k = kind('Waystones'), list = listOf(k, tr), of = (l: string) => list.find((w) => w.lines[0] === l)!
  assert.ok('%20(20-25) daha fazla canavar canı'.includes(of('#% more Monster Life').find!)); assert.ok('monsters are armoured'.includes(of('Monsters are Armoured').find!), 'oyunun İngilizce bıraktığı satır')
  assert.equal(of('Players gain #% reduced Flask Charges').find, null); assert.ok(turkish.unsure!.includes('Players gain #% reduced Flask Charges'))
  // Sikkelerin 1.0.1'de gelen satırlarının bir bölümünün Türkçesi hiçbir kaynakta yok
  for (const x of kinds) { const l = listOf(x, tr); assert.ok(l.filter((w) => !w.find).length <= Math.max(3, l.length * (x.id === 'Coin' ? 0.27 : 0.17)), `${x.id}: ${l.filter((w) => !w.find).length}/${l.length}`) }
  assert.equal(textOf({ ...EMPTY, want: [of('#% more Monster Life').id], tier: [15, 16], corrupted: false, least: { 'Waystone Drop Chance': 85 } }, list, tr), `"!bozulmuş" "${of('#% more Monster Life').find}" "kademe 1[5-6][)]" "şansı: ..(8[5-9]|9[0-9]|[1-9][0-9][0-9])"`)
  // Türkçede ikisi de "nadirliği" ile biter: önündeki harf ayırır
  const box = textOf({ ...EMPTY, least: { 'Monster Rarity': 30 } }, list, tr), line = (en: string, n: number) => `${tr.text(en)!}: +%${n} (augmented)`
  assert.equal(lights(box, line('Item Rarity', 90)), false); assert.equal(lights(box, line('Monster Rarity', 31)), true); assert.equal(lights(box, line('Monster Rarity', 29)), false)
})
test('stash araması: boş seçim boş metindir, kalkan mod yok sayılır, sınır oyunun sınırıdır', () => {
  const list = listOf(kind('Relics')); assert.equal(textOf(EMPTY, list, null), ''); assert.equal(textOf({ ...EMPTY, want: ['p|eski bir mod'] }, list, null), ''); assert.equal(LIMIT, 250)
  assert.equal(textOf({ ...EMPTY, want: [list[0]!.id], not: [list[0]!.id] }, list, null), `"!${list[0]!.find}"`, 'ikisi birden seçiliyse istenmeyen kazanır')
  // Ekran metni yalnızca gösterir: panoya yazmaz, oyuna bir şey göndermez, siteye sormaz
  assert.doesNotMatch(fs.readFileSync('src/ui/stash-search.tsx', 'utf8') + fs.readFileSync('src/core/stash-search.ts', 'utf8'), /writeText|clipboard\.|fetch\(|tradeSearch|openTrade/)
})
