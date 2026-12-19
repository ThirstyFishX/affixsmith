import { lineInTurkish } from './turkish.ts'

/**
 * Turkish names for what the app shows: items, currency, skills and the terms of the game. The app itself keeps working with the English
 * ones (the data, the parser and the trade site do); this turns a finished text into Turkish right before it is drawn.
 *
 * A text is either one whole line of the game, or a sentence of the app with names in it: "Chaos Orb'u kullan" -> "Kaos Küresi'ni kullan".
 * If English words are left over, the text isn't one the app wrote in Turkish, and it stays as it is: half and half helps nobody.
 *
 * The app itself can be in English while the game's words are Turkish. Its sentences then stay English and only take the proper names:
 * "Use a Chaos Orb on it" -> "Use a Kaos Küresi on it". A text made of nothing but the game's words still turns into Turkish as a whole.
 */
export interface Names { /** Proper names: English -> Turkish. */ names: Record<string, string>; /** Terms; a key with a capital letter counts only as it is written. See src/turkish/terms.txt for the marks. */ terms: Record<string, string>; /** The way the game writes a name, if ours differs. */ official: Record<string, string>; /** Whole texts of the app that read better written out. */ whole: Record<string, string>; /** The words a Magic item's name is made of: "of the Bear" -> "Ayı". */ affixes: Record<string, string> }

interface Word { t: string; /** The stem before a vowel, if it changes. */ soft: string; /** Takes "n" before an ending: "Küresi" -> "Küresini". */ phrase: boolean; /** A proper name: the ending follows an apostrophe. */ proper: boolean; /** Only if it is the whole text: "Duality", "Spark". */ alone: boolean }
let first = new Map<string, [key: string, word: Word][]>(), exact = new Map<string, Word>(), whole: Record<string, string> = {}, affixes: Record<string, string> = {}, official: Record<string, string> = {}
let on = false, english = false
const cache = new Map<string, string>()

const VOWEL = /[aeıioöuüâî]/gi
const lastVowel = (w: string) => (w.match(VOWEL)?.at(-1) ?? 'e').toLocaleLowerCase('tr').replace('â', 'a').replace('î', 'i')
const back = (w: string) => !/â$|lât$|kâr$/.test(w) && 'aıou'.includes(lastVowel(w))
const four = (w: string) => { const v = lastVowel(w); return 'aı'.includes(v) ? 'ı' : 'ei'.includes(v) ? 'i' : 'ou'.includes(v) ? 'u' : 'ü' }
const isOpen = (w: string) => /[aeıioöuüâî]$/i.test(w)
/** Nouns that end like a phrase but are whole words. */
const WHOLE = /(?:^| )(?:Yankı|Cadı|Parti|Kapı|Yarı|Sıvı|Kıyı|Ordu|Duygu|Kutu|Örtü|Ölü|Büyü|Öncü|Avcı|Obi|İzci|Yoltaşı|Delici)$/

/** Puts a Turkish ending on a word; how: what the ending does, read from the one the sentence had on the English word. */
function ending(w: Word, sfx: string): string | null {
  const s = sfx.toLocaleLowerCase('tr'), { t, phrase } = w, open = isOpen(t), A = back(t) ? 'a' : 'e', I = four(t), D = /[fstkçşhp]$/i.test(t) ? 't' : 'd', n = phrase ? 'n' : ''
  const put = (stem: string, e: string) => (w.proper ? `${t}'${e}` : stem + e)
  if (/^[yn]?[ıiuü]$/.test(s)) return open ? put(t, (phrase ? 'n' : 'y') + I) : put(w.soft, I)
  if (/^[yn]?[ae]$/.test(s)) return open ? put(t, (phrase ? 'n' : 'y') + A) : put(w.soft, A)
  if (/^n?[dt][ae](?:n|ki)?$/.test(s)) return put(t, n + (phrase ? 'd' : D) + A + (/n$/.test(s.slice(-1)) && !/^n?[dt][ae]$/.test(s) ? 'n' : /ki$/.test(s) ? 'ki' : ''))
  if (/^n?[ıiuü]n$/.test(s)) return open ? put(t, `n${I}n`) : put(w.soft, `${I}n`)
  if (/^y?l[ae]$/.test(s)) return put(t, (open ? 'y' : '') + 'l' + A)
  if (/^s[ıiuü]$/.test(s)) return phrase ? t : open ? put(t, `s${I}`) : put(w.soft, I)
  if (/^s[ıiuü]z$/.test(s)) return put(t, `s${I}z`)
  if (/^l[ıiuü]$/.test(s)) return put(t, `l${I}`)
  if (/^[dt][ıiuü]r$/.test(s)) return put(t, `${D}${I}r`)
  // "gem'ini", "gem'inin": the English word had the ending of a compound, which a phrase already carries
  const owned = /^s?[ıiuü]n(.+)$/.exec(s)
  if (owned) { const p = phrase ? t : open ? put(t, `s${I}`) : put(w.soft, I); return ending({ t: p, soft: p, phrase: true, proper: false, alone: false }, owned[1]!) }
  const many = /^l[ae]r(.*)$/.exec(s)
  if (many) { const b = phrase ? bare(t) : t, p = `${b}l${back(b) ? 'a' : 'e'}r${phrase ? four(b + (back(b) ? 'a' : 'e')) : ''}`; return many[1] ? ending({ t: p, soft: p, phrase, proper: w.proper, alone: false }, many[1]) : p }
  return null
}
/** "Kaos Küresi" -> "Kaos Küre", "Ruh Çekirdeği" -> "Ruh Çekirdek": the noun under the ending of a compound. */
const bare = (t: string): string => (/[aeıioöuü]s[ıiuü]$/.test(t) ? t.slice(0, -2) : t.slice(0, -1).replace(/ğ$/, 'k').replace(/c$/, 'ç').replace(/b$/, 'p'))

const title = (s: string) => s.replace(/(^|[ (/])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('tr')).replace(/ Ve /g, ' ve ')
const capital = (s: string) => s.slice(0, 1).toLocaleUpperCase('tr') + s.slice(1)

/** appInEnglish: the sentences around the names are English ones. */
export function useNames(n: Names | null, appInEnglish = false): void {
  english = appInEnglish; first = new Map(); exact = new Map(); cache.clear(); on = !!n; whole = n?.whole ?? {}; affixes = n?.affixes ?? {}; official = n?.official ?? {}
  if (!n) return
  const add = (key: string, w: Word) => { exact.set(key, w); if (!w.alone) { const k = /^[\p{L}\d]+/u.exec(key)?.[0] ?? key; (first.get(k) ?? first.set(k, []).get(k)!).push([key, w]) } }
  for (const [en, v] of Object.entries(n.terms)) {
    const [a = '', b] = v.replace(/[*!]+$/, '').split('/'), phrase = /\*!?$/.test(v), proper = v.endsWith('!'), make = (f: (s: string) => string): Word => ({ t: f(a), soft: f(b ?? a), phrase, proper, alone: false })
    add(en, make((x) => x))
    if (/[A-Z]/.test(en)) continue
    add(en[0]!.toUpperCase() + en.slice(1), make(/ /.test(en) ? capital : title))
    if (/ /.test(en)) add(en.replace(/(^| )([a-z])/g, (_, s: string, c: string) => s + c.toUpperCase()), make(title))
  }
  // A proper name wins over the term with the same words
  for (const [en, t] of Object.entries(n.names)) add(en, { t, soft: t, phrase: / /.test(t) && /[ıiuü](?: \(.*\))?$/.test(t) && !WHOLE.test(t), proper: true, alone: !/[ '-]/.test(en) && !n.terms[en.toLowerCase()] })
  for (const list of first.values()) list.sort((a, b) => b[0].length - a[0].length)
}

/** Words that only an English sentence has. */
const ENGLISH = /(?:^|[^\p{L}'’])(?:the|of|to|your|with|and|is|are|for|this|that|by|from|has|have|when|while|if|you|per|can|into|increased|reduced|chance|maximum|more|less|all|adds?|gain|increases?|converted|taken|removes?|replaces?)(?![\p{L}'’])/iu

/** Names and terms inside a text. */
function inside(text: string, seen?: Map<string, string>): string {
  let out = '', left = '', i = 0
  while (i < text.length) {
    const word = /^[\p{L}\d]+/u.exec(text.slice(i))?.[0]
    if (!word) { out += text[i]; left += text[i]; i++; continue }
    let hit = false
    for (const [key, w] of first.get(word) ?? []) {
      if (!text.startsWith(key, i) || /^[\p{L}\d]/u.test(text.slice(i + key.length))) continue
      const rest = text.slice(i + key.length), sfx = /^['’](\p{Ll}+)/u.exec(rest), made = sfx ? ending(w, sfx[1]!) : null
      if (sfx && made === null) continue // "Chaos Orb's": English
      if (w.proper && w.t !== key) seen?.set(key, w.t)
      out += made ?? w.t; left += ' '; i += key.length + (sfx ? sfx[0].length : 0); hit = true
      // "de", "da", "mi", "mı" follow the last vowel of the word before them
      const after = /^ (d[ae]|m[ıiuü])(?![\p{L}'’])/u.exec(text.slice(i))
      if (after) { const said = made ?? w.t, word = after[1]![0] === 'd' ? (back(said) ? 'da' : 'de') : `m${four(said)}`; out += ` ${word}`; left += ' '; i += after[0].length }
      break
    }
    if (!hit) { out += word; left += word; i += word.length }
  }
  if (!ENGLISH.test(left)) return out
  seen?.clear()
  return text
}

/** The same inside an English text of the app. Terms count only if nothing else is left of it: "Item Level: 82", but not "Not corrupted". */
function insideEnglish(text: string, seen?: Map<string, string>, onlyNames = false): string {
  const put = (proper: boolean): [out: string, left: string] => {
    let out = '', left = ''
    seen?.clear()
    for (let i = 0; i < text.length; ) {
      const word = /^[\p{L}\d]+/u.exec(text.slice(i))?.[0]
      // A name of one word is too easily something else: "Ring of Statues" is a place
      const name = ([key, w]: [string, Word]) => w.proper && /[ '-]/.test(key)
      const hit = word && first.get(word)?.find((x) => (!proper || name(x)) && text.startsWith(x[0], i) && (name(x) ? /^(?:s|['’]s)?(?![\p{L}\d'’])/u : /^(?![\p{L}\d'’])/u).test(text.slice(i + x[0].length)))
      if (!hit) { const t = word ?? text[i]!; out += t; left += t; i += t.length; continue }
      const [key, w] = hit, s = /^['’]?s(?![\p{L}\d])/u.exec(text.slice(i + key.length))?.[0] ?? ''
      if (w.proper && w.t !== key) seen?.set(key, w.t)
      if (proper) out = out.replace(/(^|\s)([Aa])n? $/, (_, before: string, a: string) => `${before}${a}${/^[aeıioöuüâîIİ]/i.test(w.t) ? 'n' : ''} `) // "A Divine Orb" -> "An İlahi Küre"
      out += w.t + (s.length > 1 ? s : ''); left += ' '; i += key.length + s.length // "two Chaos Orbs" -> "two Kaos Küresi": no plural after a number
    }
    return [out, left]
  }
  const [all, left] = put(false)
  return onlyNames || /\p{L}{2}/u.test(left) ? put(true)[0] : all
}

/** A text of the app the way a Turkish player reads it. Everything that isn't known stays as it is. */
export function localise(text: string): string {
  if (!on || text.length < 2 || !/[A-Za-z]{2}/.test(text)) return text
  const known = cache.get(text)
  if (known !== undefined) return known
  const lead = /^\s*/.exec(text)![0], tail = /\s*$/.exec(text.slice(lead.length))![0], core = text.slice(lead.length, text.length - tail.length)
  const t = lead + one(core) + tail
  if (cache.size > 6000) cache.clear()
  cache.set(text, t)
  return t
}
function one(text: string): string {
  const name = exact.get(text)
  if (name) return name.t
  if (Object.hasOwn(whole, text)) return whole[text]!
  for (const sep of [' / ', '\n']) if (text.includes(sep)) { const parts = text.split(sep).map(lineInTurkish); if (parts.every((x) => x !== null)) return parts.join(sep) }
  if (text.includes('\n')) return byLines(text.split('\n'))
  if (english) return lineInTurkish(text) ?? magic(text) ?? aroundEnglish(text)
  const t = lineInTurkish(text) ?? magic(text) ?? inside(text)
  return t === text && ENGLISH.test(text) ? around(text) ?? text : t
}
/** A Magic item's name the way a Turkish game writes it: "Thickened Colosseum Plate of the Walrus" -> "Mors Kalınlaştırılmış Kolezyum Zırhı". */
function magic(text: string): string | null {
  const w = text.split(' ')
  if (w.length < 2 || w.length > 14 || /\d/.test(text)) return null
  for (let a = 0; a < Math.min(5, w.length); a++) {
    const before = w.slice(0, a).join(' ')
    if (a && !affixes[before]) continue
    for (let b = w.length; b > a; b--) {
      const after = w.slice(b).join(' '), base = exact.get(w.slice(a, b).join(' '))
      if (base?.proper && (a || after) && (!after || affixes[after])) return [affixes[after], affixes[before], base.t].filter(Boolean).join(' ')
    }
  }
  return null
}
/** Is the game shown in Turkish? */
export const inTurkish = (): boolean => on
/** The rune of a Runeshape, without the word "rune": "Death" -> "Ölüm". */
export const runeName = (n: string): string => (on ? localise(`${n} Rune`).replace(/ (?:Rünü|Rün|Rune)$/, '') : n)
/** Several lines, as in a tooltip. Lines of the game that stand together belong to one mod: they change together or not at all. */
function byLines(lines: string[]): string {
  const out: string[] = []
  for (let i = 0; i < lines.length; ) {
    let n = 0
    while (i + n < lines.length && (lineInTurkish(lines[i + n]!) !== null || (one(lines[i + n]!) === lines[i + n] && ENGLISH.test(lines[i + n]!)))) n++
    if (!n) { out.push(one(lines[i++]!)); continue }
    const part = lines.slice(i, i + n), made = part.map(lineInTurkish)
    out.push(...(made.every((x) => x !== null) ? (made as string[]) : part)); i += n
  }
  return out.join('\n')
}
/** Where a line of the game can start or end inside a longer text. In an English one a comma may well go on with the same sentence. */
const JOINT = /((?:: |, | \()[−+] |: |, | · | → | \/ |\. (?=\p{Lu})| \((?=[^\d(][^()]*\)$)|\)$)/u
const JOINT_EN = /((?:: |, | \()[−+] |: | · | → | \/ |\. (?=\p{Lu})| \((?=[^\d(][^()]*\)$)|\)$)/u
/** Lines of the game with English words of the app around them: "20% increased Cast Speed (needs item level 82)". */
function aroundEnglish(text: string): string {
  const parts = text.split(JOINT_EN)
  let out = '', found = false
  for (let i = 0; i < parts.length; ) {
    let n = parts.length - i, t: string | null = null
    if (n % 2 === 0) n--
    for (; n > 0 && t === null; n -= 2) t = lineInTurkish(parts.slice(i, i + n).join(''))
    n = t === null ? 1 : n + 2
    if (t !== null) found = true
    out += (t ?? insideEnglish(parts[i]!, undefined, true)) + (parts[i + n] ?? ''); i += n + 1
  }
  return found ? out : insideEnglish(text)
}
/** Lines of the game with words of the app around them: "T8: +(10-19) to maximum Life", "20% increased Cast Speed (item level 82 ister)". */
function around(text: string): string | null {
  const parts = text.split(JOINT)
  let out = '', found = false
  for (let i = 0; i < parts.length; ) {
    let n = parts.length - i, t: string | null = null
    if (n % 2 === 0) n--
    for (; n > 0 && t === null; n -= 2) t = lineInTurkish(parts.slice(i, i + n).join(''))
    n = t === null ? 1 : n + 2
    if (t !== null) found = true
    else { const p = parts[i]!; t = exact.get(p)?.t ?? inside(p); if (t === p && ENGLISH.test(p) && p !== 'Well of Souls' /* the game's Turkish keeps this name */) return null }
    out += t + (parts[i + n] ?? ''); i += n + 1
  }
  return found ? out : null
}
/** Is this a whole line of the game, so its English belongs into the tooltip? */
export const isGameText = (text: string): boolean => on && (exact.has(text.trim()) || lineInTurkish(text.trim()) !== null || magic(text.trim()) !== null)

/** The proper names inside a sentence with their English, for the tooltip: "Kaos Küresi = Chaos Orb". */
export function namesIn(text: string): string {
  const seen = new Map<string, string>()
  if (on) (english ? insideEnglish : inside)(text, seen)
  return [...seen].map(([en, tr]) => `${tr} = ${en}`).join(', ')
}

/** For searching: no capitals, and the letters a keyboard may not have count as their plain ones, "özü" = "ozu". */
export const fold = (s: string): string => s.toLocaleLowerCase('tr').replace(/[ıçğöşüâîû]/g, (c) => ({ ı: 'i', ç: 'c', ğ: 'g', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]!).replace(/i̇/g, 'i')

/**
 * A search box: every word typed has to be somewhere in the texts, which are the English ones. With the game shown in Turkish the Turkish ones
 * count as well, in our spelling and the game's, with or without Turkish letters: "ates direnc" finds "Ateş Direnci", "kilic" finds "Kılıcı".
 */
export function finder(q: string): ((...texts: string[]) => boolean) & { empty: boolean } {
  const words = fold(q).split(/\s+/).filter(Boolean).map((w) => new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/(?<=..)[kpt]$/, (c) => `[${c}${{ k: 'g', p: 'b', t: 'd' }[c]}]`)))
  const find = (...texts: string[]) => { if (!words.length) return true; const all = fold(texts.flatMap((t) => (on ? [t, localise(t), official[t] ?? ''] : [t])).join(' ')); return words.every((w) => w.test(all)) }
  return Object.assign(find, { empty: !words.length })
}
