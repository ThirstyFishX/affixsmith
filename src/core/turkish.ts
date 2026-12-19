/**
 * Turkish for the lines of the game.
 *
 * The app thinks in English: the craft data, the parser and the trade site all do. This file only turns a finished English
 * line into Turkish for the eye. The game has an official Turkish, but about a third of its modifiers are still in English
 * and the rest say the same thing in four different ways, so the lines are put together here from their parts:
 *
 *   "10% increased Attack Speed if you've Blocked Recently"
 *    -> what it is about   Saldırı Hızı              src/turkish/stats.txt
 *    -> when it counts     Yakın zamanda engellediysen   src/turkish/conditions.txt
 *    -> "Yakın zamanda engellediysen %10 Saldırı Hızı artışı"
 *
 * Sentences that don't follow a pattern are written out in src/turkish/lines.txt. The terms are the game's own.
 * A new line after a patch is usually made of known parts and comes out right; if it isn't, it stays English as a whole.
 */
export interface Words {
  stats: Record<string, string>
  conditions: Record<string, string>
  lines: Record<string, string>
  subjects: Record<string, string>
  skills: Record<string, string>
}

/** 12, 12(10-15), (10-15), 10-15, and "#" for any number. */
const NUM = /[+-]?(?:\d+(?:\.\d+)?\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)|\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)|\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?)?|#)/g

let words: Words = { stats: {}, conditions: {}, lines: {}, subjects: {}, skills: {} }
const cache = new Map<string, Made | null>()
export const useWords = (w: Words): void => { words = w; skills = w.skills; cache.clear() }
let skills: Record<string, string> = {}

/** noun: the line names a thing ("%10 Hasar artışı") and fits into "… verir"; otherwise it is a sentence. */
interface Made { t: string; noun: boolean }

const upper = (s: string) => s.slice(0, 1).toLocaleUpperCase('tr') + s.slice(1)
/** Words that aren't terms of the game; only these lose their capital inside a sentence: "Öldürünce Maksimum Canının …". */
const PLAIN = /^(?:Üzerinde(?:ki)?|Uyguladığın|Oluşturduğun|Kullandığın|Sahip|Son|Yakın zamanda|Her|Hareket ederken|Hareketsiz(?:ken)?|Bir|Bu|Soldaki|Sağdaki|Deldikleri|Hedefteki|Harita(?:da|daki|ya)|Bölgede(?:ki)?|Fazladan|Rastgele|Kendi|Alınan|Bulunan|Kazanılan|Harcanan|Uygulanan|Sömürülen|Öldürülen|Geri Kazanılan|Takılı|Tüm|Toplam|Etkin|Şekil|Saniyede|Eksik|Mevcut|Kuşanılan|Kırdığın|Saldırıyla|Savaş Narası atınca|Çarpılamazsın|Sana|Karşı|Sol|Sağ|Verdiğin|Boş|Dolu|Nadir veya|Öldürdüğün|Vurduğun|Vurulan|Gidilen|Tüketilen|Tükettiğin|Deldiği|En az|En fazla|Dondurduğun|İnfaz et|Bulunduğu|\S+(?:[ıiuü]nca|[ıiuü]nce|ken|[ydt][ıiuü]ysan|[ydt][ıiuü]ysen|[ıiuü]?rs[ıiuü]n|s[ıiuü]n|kalkar))(?![\p{L}])/u
const lower = (s: string) => (PLAIN.test(s) ? s.slice(0, 1).toLocaleLowerCase('tr') + s.slice(1) : s)
const join = (...s: string[]) => s.filter(Boolean).join(' ')

/** Finds a text with its numbers left open; "#" in the Turkish is the next number, "#2" the second one. */
function look(dict: Record<string, string>, text: string): string | null {
  const at: string[] = [], key = text.replace(/\{(\d+)\}/g, (_, n: string) => { at.push(n); return '#' }).toLowerCase()
  const v = Object.hasOwn(dict, key) ? dict[key]! : null
  let i = 0
  return v === null ? null : v.replace(/#(\d)?/g, (_, n?: string) => `{${at[n ? Number(n) - 1 : i++]}}`)
}

interface When { when: string; own: string }
function whenOf(text: string): When | null {
  if (!text) return { when: '', own: '' }
  const one = look(words.conditions, text)
  if (one !== null) return one.startsWith('~') ? { when: '', own: one.slice(1) } : { when: one, own: '' }
  const w = text.split(' ')
  for (let i = w.length - 1; i > 0; i--) {
    const a = look(words.conditions, w.slice(0, i).join(' ')), b = a === null ? null : whenOf(w.slice(i).join(' '))
    if (a === null || !b) continue
    if (!a.startsWith('~')) return { when: b.when ? `${b.when} ${lower(a)}` : a, own: b.own }
    if (!b.own) return { when: b.when, own: a.slice(1) }
  }
  return null
}

/** Splits "Attack Speed if you've Blocked Recently" into the stat and when it counts; the longest known stat wins. */
function statOf(text: string): (When & { stat: string; alone: string }) | null {
  const w = text.split(' ')
  for (let i = w.length; i > 0; i--) {
    const s = look(words.stats, w.slice(0, i).join(' ')), c = s === null ? null : whenOf(w.slice(i).join(' '))
    if (s !== null && c) { const [alone, owned] = s.split(' | '); return { ...c, alone: alone!, stat: owned ?? alone! } }
  }
  return null
}

const OWNED: Record<string, string> = { Hasar: 'Hasarı', Can: 'Canı', Mana: 'Manası', Zırh: 'Zırhı', Ruh: 'Ruhu', Kaçınma: 'Kaçınması', Koruma: 'Koruması', Kazanım: 'Kazanımı', Süre: 'Süresi', Etki: 'Etkisi', Yük: 'Yükü', Ceza: 'Cezası', Enerji: 'Enerjisi', Etkililik: 'Etkililiği', Bedel: 'Bedeli', Hiddet: 'Hiddeti', Kuvvet: 'Kuvveti', Çeviklik: 'Çevikliği', Zekâ: 'Zekâsı', Dirençler: 'Dirençleri', Miktar: 'Miktarı', Canavar: 'Canavarı' }
/** "Minyonların" + "Hasar" -> "Minyonların Hasarı", but "Zırhından gelen" + "Zırh" stays; most stats already end that way. */
const whose = (own: string, stat: string) => {
  const s = stat.replace(/^Uygulanan /, '')
  return join(own, /[ıiuü]n$/.test(own) && !/[dt][ıiuü]ğ[ıiuü]n$/.test(own) ? s.replace(/\S+$/, (last) => OWNED[last] ?? last) : s)
}
/** "Bulunan Eşyaların Nadirliği": a stat that is a phrase of its own reads better in front of the number. */
const phrase = (s: string) => /^(Bulunan|Kazanılan|Harcanan|Uygulanan|Sömürülen|Geri Kazanılan|Alınan|Uğranan|Öldürülen|Yenilenen|Takılı|Canavarlardan|Harita Boss|Rünik Canavar|Düşman)/.test(s) || /\S{2,}(?<!Yak|Alt)[ıiuü]n /.test(s)

const KIND: Record<string, string> = { Physical: 'Fiziksel', Fire: 'Ateş', Cold: 'Soğuk', Lightning: 'Yıldırım', Chaos: 'Kaos', Elemental: 'Elemental', Spell: 'Büyü', Attack: 'Saldırı', 'Physical Attack': 'Fiziksel Saldırı', Thorns: 'Diken', 'Melee Physical': 'Yakın Dövüş Fiziksel', 'Parry Physical': 'Savuşturmanın Fiziksel', 'Non-Fire': 'Ateş Dışındaki' }
const kinds = Object.keys(KIND).sort((a, b) => b.length - a.length).join('|')
/** "Fire " -> "Ateş Hasarı", "" -> "Hasar". */
const damage = (k: string | undefined) => { const n = KIND[(k ?? '').trim()]; return !n ? 'Hasar' : /(?:Fiziksel|Elemental|Dışındaki)$/.test(n) ? `${n} Hasar` : `${n} Hasarı` }
const kind = (k: string | undefined) => join(KIND[(k ?? '').trim()] ?? '', 'Hasar')
/** "Fiziksel Hasarın", "Ateş Hasarının" */
const damageOf = (k: string | undefined) => { const d = damage(k); return d.endsWith('ı') ? `${d}nın` : `${d}ın` }
const POOL: Record<string, string> = { Life: 'Can', Mana: 'Mana', 'Energy Shield': 'Enerji Kalkanı', 'Life and Mana': 'Can ve Mana', 'Life, Mana and Energy Shield': 'Can, Mana ve Enerji Kalkanı' }

const SKILL: Record<string, string> = {
  '': 'Yeteneklere', Spell: 'Büyü Yeteneklerine', Attack: 'Saldırı Yeteneklerine', Melee: 'Yakın Dövüş Yeteneklerine', Projectile: 'Atış Yeteneklerine', Minion: 'Minyon Yeteneklerine', Fire: 'Ateş Yeteneklerine', Cold: 'Soğuk Yeteneklerine', Lightning: 'Yıldırım Yeteneklerine', Chaos: 'Kaos Yeteneklerine', Physical: 'Fiziksel Yeteneklere', Elemental: 'Elemental Yeteneklere',
  'Fire Spell': 'Ateş Büyüsü Yeteneklerine', 'Cold Spell': 'Soğuk Büyüsü Yeteneklerine', 'Lightning Spell': 'Yıldırım Büyüsü Yeteneklerine', 'Chaos Spell': 'Kaos Büyüsü Yeteneklerine', 'Physical Spell': 'Fiziksel Büyü Yeteneklerine', Curse: 'Lanet Yeteneklerine', Mark: 'İşaret Yeteneklerine', Trap: 'Tuzak Yeteneklerine', Totem: 'Totem Yeteneklerine', Warcry: 'Savaş Narası Yeteneklerine', Wind: 'Rüzgâr Yeteneklerine', Plant: 'Bitki Yeteneklerine', Storm: 'Fırtına Yeteneklerine', Slam: 'Çarpma Yeteneklerine', Strike: 'Darbe Yeteneklerine', Nova: 'Nova Yeteneklerine', Herald: 'Elçi Yeteneklerine', Hazard: 'Tehlike Yeteneklerine', Grenade: 'Bomba Yeteneklerine',
  Corrupted: 'Bozulmuş Yeteneklere', 'Corrupted Spell': 'Bozulmuş Büyü Yeteneklerine',
}

const WAY: Record<string, [noun: string, verb: string]> = { increased: ['artışı', 'artar'], reduced: ['azalması', 'azalır'] }
/** "10% increased X" in all its forms. who: the one it happens to, in the genitive ("Minyonların"). */
function change(n: string, way: string, rest: string, who = ''): Made | null {
  const s = statOf(rest)
  if (!s) return null
  const own = join(who, s.own), stat = own ? s.stat : s.alone, w = WAY[way]
  if (!w && (own || phrase(stat))) return { t: join(s.when, lower2(own ? whose(own, stat) : stat, s.when), `%{${n}} daha ${way === 'more' ? 'fazladır' : 'azdır'}`), noun: false }
  if (!w) return { t: join(s.when, `%{${n}} daha ${way === 'more' ? 'fazla' : 'az'} ${stat}`), noun: true }
  if (own) return { t: join(s.when, lower2(whose(own, stat), s.when), `%{${n}} ${w[1]}`), noun: false }
  return phrase(stat) ? { t: join(s.when, s.when ? lower(stat) : stat, `%{${n}} ${w[1]}`), noun: false } : { t: join(s.when, `%{${n}} ${stat} ${w[0]}`), noun: true }
}
const lower2 = (s: string, before: string) => (before ? lower(s) : s)
/** "+5 to X" and "+5% to X". */
function plus(n: string, rest: string, who = ''): Made | null {
  const s = statOf(rest)
  return s && { t: s.own ? join(s.when, lower2(whose(s.own, s.stat), s.when), n) : join(s.when, lower2(who, s.when), n, s.alone), noun: !s.own }
}
const sentence = (when: When | null, t: string): Made | null => (when && !when.own ? { t: when.when ? join(when.when, lower(t)) : t, noun: false } : null)

type Rule = [RegExp, (m: (string | undefined)[]) => Made | null]
const RULES: Rule[] = [
  [/^(Small|Notable) Passive Skills in Radius also grant (.+)$/, (m) => { const t = make(m[2]!), who = `Yarıçaptaki ${m[1] === 'Small' ? 'Küçük' : 'Önemli'} Pasifler`; return t && { t: t.noun ? `${who} ayrıca ${lower(t.t)} verir` : `${who} şunu da verir: ${t.t}`, noun: false } }],
  [/^Every (?:\{(\d+)\} )?(five )?Rage also grants (?:you )?(.+)$/i, (m) => { const t = make(m[3]!), who = `Her ${m[1] ? `{${m[1]}} ` : m[2] ? 'beş ' : ''}Hiddet`; return t && { t: t.noun ? `${who} ayrıca ${lower(t.t)} verir` : `${who} şunu da verir: ${t.t}`, noun: false } }],
  [/^Grants Skill: (?:Level (\{\d+\}) )?(.+)$/, (m) => ({ t: `Yetenek Kazandırır: ${m[1] ? `Seviye ${m[1]} ` : ''}${skills[m[2]!] ?? m[2]}`, noun: false })],
  [/^\{(\d+)\}% (increased|reduced|more|less) (.+)$/, (m) => change(m[1]!, m[2]!, m[3]!)],
  [/^\{(\d+)\} to Level of all (?:(.+?) )?\s*Skill(?:s| Gems)$/, (m) => { const s = SKILL[m[2] ?? '']; return s ? { t: `Tüm ${s} {${m[1]}} Seviye`, noun: true } : null }],
  [/^\{(\d+)\}% to (.+)$/, (m) => plus(`%{${m[1]}}`, m[2]!)],
  [/^\{(\d+)\} to \{(\d+)\} (?:added )?(.+)$/i, (m) => { const s = statOf(m[3]!); return s && !s.own ? { t: join(s.when, `{${m[1]}} ila {${m[2]}} ${s.alone}`), noun: true } : null }],
  [/^\{(\d+)\} to (.+)$/, (m) => plus(`{${m[1]}}`, m[2]!)],
  [/^\{(\d+)\} ((?:Strength|Dexterity|Intelligence) Requirement)$/, (m) => plus(`{${m[1]}}`, m[2]!)],
  [new RegExp(`^Adds \\{(\\d+)\\} to \\{(\\d+)\\} (${kinds}) damage( to Attacks)?(?: (.+))?$`, 'i'), (m) => sentence(whenOf(m[5] ?? ''), `${m[4] ? 'Saldırılara ' : ''}{${m[1]}} ila {${m[2]}} ${damage(cap(m[3]))} ekler`)],
  [new RegExp(`^(?:(Attacks|Spells|Empowered Attacks|Spell Hits|Attacks with this Weapon) )?Gain \\{(\\d+)\\}% of (?:their )?(?:(${kinds}) )?Damage as (extra )?(?:(${kinds}) Damage|Damage of (a random Element|all Elements|each Element))(?: (.+))?$`, 'i'), (m) => {
    const who = { attacks: 'Saldırılar', spells: 'Büyüler', 'empowered attacks': 'Kuvvetlendirilmiş Saldırılar', 'spell hits': 'Büyü Vuruşları', 'attacks with this weapon': 'Bu silahla yapılan Saldırılar' }[m[1]?.toLowerCase() ?? '']
    const w = whenOf(m[7] ?? ''), more = m[4] ? 'ek ' : '', what = m[5] ? more + damage(cap(m[5])) : `${/random/i.test(m[6]!) ? 'rastgele bir' : 'her'} elementten ${more}Hasar`
    if (!w) return null
    const t = join(who ?? '', `${kind(cap(m[3]))}ının %{${m[2]}} kadarını`, what, 'olarak', who ? 'kazanır' : 'kazanırsın')
    return w.own === 'Büyülerle' ? { t: join(w.when, t), noun: false } : sentence(w, t)
  }],
  [new RegExp(`^\\{(\\d+)\\}% of (?:(${kinds}) )?Damage Converted to (${kinds}) Damage$`, 'i'), (m) => ({ t: `${kind(cap(m[2]))}ının %{${m[1]}} kadarı ${damage(cap(m[3]))}na dönüşür`.replace('Hasarna', 'Hasara'), noun: false })],
  [new RegExp(`^\\{(\\d+)\\}% of (?:(${kinds}) )?Damage (taken|prevented) Recouped as (Life|Mana|Energy Shield|Life, Mana and Energy Shield)$`, 'i'), (m) => ({ t: `${/taken/i.test(m[3]!) ? 'Alınan' : 'Önlenen'} ${damageOf(cap(m[2]))} %{${m[1]}} kadarı ${POOL[m[4]!]} olarak telafi edilir`, noun: false })],
  [new RegExp(`^\\{(\\d+)\\}% of (?:(${kinds}) )?Damage (from Hits )?(?:is )?taken as (${kinds}) Damage(?: (.+))?$`, 'i'), (m) => sentence(whenOf(m[5] ?? ''), `${m[3] ? 'Vuruşlardan alınan' : 'Alınan'} ${damageOf(cap(m[2]))} %{${m[1]}} kadarı ${damage(cap(m[4]))} olarak alınır`)],
  [new RegExp(`^\\{(\\d+)\\}% of Armour also applies to (${kinds}) Damage(?: (.+))?$`), (m) => sentence(whenOf(m[3] ?? ''), `Zırhın %{${m[1]}} kadarı ${damage(m[2])}na da uygulanır`.replace(/Hasarna/, 'Hasara'))],
  [/^Defend with \{(\d+)\}% of Armour(?: (.+))?$/, (m) => sentence(whenOf(m[2] ?? ''), `Zırhının %{${m[1]}} kadarıyla savunursun`)],
  [/^(Hits with this weapon|Damage|Attack Damage|Spell damage|Monster Damage) Penetrates? \{(\d+)\}% (?:of (?:enemy )?)?(Fire|Cold|Lightning|Elemental) Resistances?(?: (.+))?$/i, (m) => sentence(whenOf(m[4] ?? ''), `${{ 'hits with this weapon': 'Bu silahla yapılan Vuruşlar', damage: 'Hasarın', 'attack damage': 'Saldırı Hasarın', 'spell damage': 'Büyü Hasarın', 'monster damage': 'Canavarların Hasarı' }[m[1]!.toLowerCase()]}, ${{ Fire: 'Ateş Direncinin', Cold: 'Soğuk Direncinin', Lightning: 'Yıldırım Direncinin', Elemental: 'Elemental Dirençlerin' }[m[3]!]} %{${m[2]}} kadarını deler`)],
]
RULES.push([/^\{(\d+)\}% (Surpassing )?chance to (.+)$/i, (m) => { const a = act(m[3]!); return a && { t: join(a.when, `%{${m[1]}} şansla`, lower(a.t), m[2] ? "(%100'ü aşabilir)" : ''), noun: false } }])
const cap = (s: string | undefined) => s?.split(' ').map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ')

/** "Minions have 10% increased Movement Speed": the same patterns for somebody else. */
function forOthers(p: string): Made | null {
  const w = p.split(' ')
  for (let i = Math.min(w.length - 1, 9); i > 0; i--) {
    const s = look(words.subjects, w.slice(0, i).join(' '))
    if (s === null) continue
    const [they, their, them] = s.split(' | ') as [string, string, string], rest = w.slice(i).join(' ')
    let m = /^(?:have|has|deal|deals|gain|generate) (?:an? )?\{(\d+)\}% (increased|reduced|more|less) (.+)$/i.exec(rest)
    if (m) return change(m[1]!, m[2]!, m[3]!, their)
    m = /^takes? \{(\d+)\}% (increased|reduced|more|less) ((?:\w+ )?Damage.*)$/i.exec(rest)
    if (m) return change(m[1]!, m[2]!, m[3]!, `${their} aldığı`)
    m = /^(?:have|has|gain) \{(\d+)\}% to (.+)$/i.exec(rest)
    if (m) return plus(`%{${m[1]}}`, m[2]!, them)
    m = /^(?:have|has) \{(\d+)\} to Limit$/.exec(rest)
    if (m) return { t: `${them} {${m[1]}} Limit`, noun: true }
    m = /^(?:have|has|gain) \{(\d+)\} to (.+)$/i.exec(rest)
    if (m) return plus(`{${m[1]}}`, m[2]!, them)
    m = new RegExp(`^(?:gain|deal) \\{(\\d+)\\}% (?:of )?(?:their )?(?:(${kinds}) )?Damage as (extra )?(?:(${kinds})(?: Damage)?|Damage of (a random Element))$`, 'i').exec(rest)
    if (m) return { t: join(they, `${kind(cap(m[2]))}ının %{${m[1]}} kadarını`, m[4] ? (m[3] ? 'ek ' : '') + damage(cap(m[4])) : `rastgele bir elementten ${m[3] ? 'ek ' : ''}Hasar`, 'olarak kazanır'), noun: false }
    m = new RegExp(`^deal \\{(\\d+)\\} to \\{(\\d+)\\} added Attack (${kinds}) Damage$`, 'i').exec(rest)
    if (m) return { t: `${their} Saldırılarına {${m[1]}} ila {${m[2]}} ${damage(cap(m[3]))} eklenir`, noun: false }
  }
  return null
}

/** The pattern of a line in Turkish; its numbers stay open as {0}, {1}, … */
function make(p: string): Made | null {
  const known = look(words.lines, p)
  if (known !== null) return { t: known, noun: / (artışı|azalması|Azaltımı|Şansı)$/.test(known) }
  for (const [re, f] of RULES) { const m = re.exec(p), t = m && f([...m]); if (t) return t }
  const other = forOthers(p)
  if (other) return other
  const s = known === null ? act(p) : null
  return s && { t: s.when ? join(s.when, lower(s.t)) : s.t, noun: / (artışı|azalması|Azaltımı|Şansı)$/.test(s.t) }
}

/** A known sentence, with or without a condition behind it: "Gain {0} Rage when Hit by an Enemy". */
function act(p: string): { when: string; t: string } | null {
  const w = p.split(' ')
  for (let i = w.length; i > 0; i--) {
    const t = look(words.lines, w.slice(0, i).join(' ')), c = t === null ? null : whenOf(w.slice(i).join(' '))
    if (t !== null && c && !c.own) return { when: c.when, t }
  }
  return null
}

/** Leaves the numbers of a line open: "+12(10-15)% to Fire Resistance" -> "{0}% to Fire Resistance". */
export function open(line: string): { p: string; v: string[] } {
  const v: string[] = []
  return { p: line.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[—–]/g, '-').replace(/’/g, "'").replace(/\s+/g, ' ').trim().replace(NUM, (n) => `{${v.push(n) - 1}}`), v }
}
/** Puts them back; Turkish writes the percent sign first, and the plus before it: "+%12". */
const close = (t: string, v: string[]) => t.replace(/(%)?\{(\d+)\}( kadar| şansla)?/g, (_, pc: string | undefined, i: string, part: string | undefined) => { const n = v[Number(i)] ?? ''; return (pc ? (part ? n.replace(/^\+/, '') : n).replace(/^([+-]?)/, '$1%') : n) + (part ?? '') })

/** A line of the game in Turkish; null if it isn't known. */
export function lineInTurkish(line: string): string | null {
  const { p, v } = open(line)
  let m = cache.get(p)
  if (m === undefined) cache.set(p, (m = make(p)))
  return m ? upper(close(m.t, v)) : null
}
