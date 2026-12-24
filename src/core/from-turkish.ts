/**
 * Someone who plays in Turkish copies a Turkish text. This writes it the way an English game would have, so the rest of the app reads one
 * language only, the trade site is always asked in English, and the item is shown in the language of the app, whatever the game runs in.
 * The words come from data/game-turkish.json. A line that isn't known stays as it is; nothing is guessed.
 */
import { asRange, withoutNote } from './note.ts'

export interface GameTurkish {
  /** Labels, flags and rarities. */
  texts: Record<string, string>
  /** Mod lines as patterns: "soğuk direncine %¤" -> "{0}% to Cold Resistance". */
  lines: Record<string, string>
  /** Bases, currency, gems and other things. */
  names: Record<string, string>
  uniques: Record<string, string>
  /** Names of prefixes and suffixes; more than one if the game translated several with the same word. */
  affixes: Record<string, string[]>
  classes: Record<string, string>
  /** English lines of mods whose words in the Turkish game aren't known ("#" for numbers). Any other line that isn't in `lines` stands there in English. */
  unsure?: string[]
}

const NUM = /[+-]?(?:\d+(?:[.,]\d{1,2}(?!\d)|\.\d+)?\(-?\d+(?:[.,]\d+)?-[+-]?\d+(?:[.,]\d+)?\)|\(-?\d+(?:[.,]\d+)?-[+-]?\d+(?:[.,]\d+)?\)|\d+(?:[.,]\d{1,2}(?!\d)|\.\d+)?)/g
/** Lower case the Turkish way, and no difference between the ways to write an apostrophe, a dash or a space. */
export const foldTurkish = (s: string): string => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[—–]/g, '-').replace(/[^\S\n]+/g, ' ').trim()
/** A line with "¤" for its numbers, and the numbers. A comma in a number becomes a point. */
export function patternOf(line: string): { p: string; v: string[] } {
  const v: string[] = []
  return { p: line.replace(/[—–]/g, '-').replace(NUM, (n) => { v.push(n.replace(/,/g, '.')); return '¤' }), v }
}

/** Is this a copy from a Turkish game? Every copy starts with the class and the rarity of the item. */
export const isTurkishCopy = (text: string): boolean => /^\s*(?:Eşya Sınıfı|Nadirlik): \S/.test(text)

const SEP = /^-{4,}$/, TAG = /\s*\((augmented|unmet|implicit|rune|added rune|enchant|fractured|desecrated|crafted|unscalable value)\)\s*$/i, NEVER = /\s+[—–-]\s+Ölçeklenemeyen Değer$/i
const ATTRIBUTES: [RegExp, string][] = [[/(\d+)(\s*\([a-z]+\))? (?:Kuv(?:vet)?)(?![a-zçğıöşü])/gi, '$1$2 Str'], [/(\d+)(\s*\([a-z]+\))? (?:Çvk|Çeviklik)(?![a-zçğıöşü])/gi, '$1$2 Dex'], [/(\d+)(\s*\([a-z]+\))? (?:Zek(?:a|â)?)(?![a-zçğıöşü])/gi, '$1$2 Int']]
/** "%+20" -> "+20%", "1,45" -> "1.45" */
const values = (v: string): string => v.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').replace(/([+-]?)%\s*([+-]?)(\d+(?:\.\d+)?(?:\([^)]*\))?)/g, '$1$2$3%')
const levels = (v: string): string => v.replace(/\(Seviye (\d+)\)/gi, '(Level $1)').replace(/\(Kademe (\d+)\)/gi, '(Tier $1)').replace(/\bSeviye (\d+)\b/gi, 'Level $1')

export function createReader(t: GameTurkish) {
  const own = <V>(o: Record<string, V>, k: string): V | undefined => (Object.hasOwn(o, k) ? o[k] : undefined), text = (s: string) => own(t.texts, foldTurkish(s))
  /** The base names, longest first, to find one at the end of a Magic item's name. */
  let bases: string[] | null = null

  /** A name with what the game writes around it: "Üstün …", "(Seviye 5)". null: not known. */
  function nameOf(raw: string): string | null {
    const s = raw.trim(), ahead = /^(Üstün|Olağanüstü) (.+)$/i.exec(s), full = own(t.names, foldTurkish(s)) ?? own(t.uniques, foldTurkish(s))
    if (full) return full
    if (ahead) { const n = nameOf(ahead[2]!); return n && `${/^ü/i.test(ahead[1]!) ? 'Superior' : 'Exceptional'} ${n}` }
    const after = /^(.+?) (\((?:Seviye|Kademe) \d+\))$/i.exec(s)
    if (after) { const n = nameOf(after[1]!); return n && `${n} ${levels(after[2]!)}` }
    return null
  }
  /** A mod line in English; null if it isn't known. */
  function lineOf(line: string): string | null {
    const { p, v } = patternOf(line), en = own(t.lines, foldTurkish(p)) ?? own(t.lines, foldTurkish(p.replace(/\.$/, '')))
    return en === undefined ? null : en.replace(/\{(\d+)\}/g, (_, i: string) => v[Number(i)] ?? '')
  }
  function headerOf(inside: string): string {
    const kind = inside.split('"')[0]!, has = (w: string) => foldTurkish(kind).includes(w), quoted = /"([^"]*)"/.exec(inside)?.[1]
    if (has('bozulma efsunu')) return '{ Corruption Enhancement }'
    if (has('efsun')) return '{ Enhancement }'
    const names = quoted ? own(t.affixes, foldTurkish(quoted)) : undefined, name = names?.length === 1 ? names[0] : null, tier = /\((?:Kademe|Derece): (\d+)\)/i.exec(inside)?.[1]
    const words = [has('kırılmış') && 'Fractured', has('kirletilmiş') && 'Desecrated', has('üretilmiş') && 'Crafted', has('vaal') && 'Vaal', has('ön ek') ? 'Prefix' : has('son ek') ? 'Suffix' : has('yerleşik') ? 'Implicit' : has('eşsiz') ? 'Unique' : '', 'Modifier'].filter(Boolean)
    const league = has('kan işareti') ? ' Bloodmark' : /forgemark/i.test(inside) ? ' Forgemark' : /\bCoW\b|Conquerors/i.test(inside) ? ' CoW' : ''
    return `{ ${words.join(' ')}${league}${name ? ` "${name}"` : ''}${tier ? ` (${/Derece/i.test(inside) ? 'Rank' : 'Tier'}: ${tier})` : ''} }`
  }
  /** "Label: value" lines. */
  function labelled(line: string): string | null {
    const m = /^([^:{}]{2,60}): ?(.*)$/.exec(line)
    if (!m) return null
    const label = m[1]!.trim(), value = m[2]!, in2 = /^(.+?) (\(.+\))$/.exec(label), en = text(label) ?? (in2 && text(in2[1]!) ? `${text(in2[1]!)} ${in2[2]}` : undefined)
    if (!en) return null
    if (en === 'Requires') return `Requires: ${ATTRIBUTES.reduce((s, [from, to]) => s.replace(from, to), levels(value))}`
    if (en === 'Grants Skill') { const s = /^(?:Seviye (\d+) )?(.+?)(?: \([^()]*\d+\))?$/i.exec(value)!; return `Grants Skill: ${s[1] ? `Level ${s[1]} ` : ''}${nameOf(s[2]!) ?? s[2]}` }
    if (en === 'Level') return `Level: ${value.replace(/\((?:Maks|Maksimum)\)/i, '(Max)')}`
    if (/^(?:Armour|Evasion Rating|Energy Shield|Runic Ward|Stack Size)$/.test(en)) return `${en}: ${value.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')}`
    return `${en}: ${values(value)}`
  }
  /** Splits "(implicit)" and the like from the end of a line. */
  function tagged(line: string): [body: string, tags: string] {
    let body = line, tags = ''
    const never = NEVER.exec(body)
    if (never) { body = body.slice(0, never.index); tags = ' — Unscalable Value' }
    for (let m = TAG.exec(body); m; m = TAG.exec(body)) { tags = ` (${m[1]})${tags}`; body = body.slice(0, m.index) }
    return [body, tags]
  }

  /** The copy as an English game writes it. unknown: Turkish lines that stayed as they were. */
  function english(copy: string): { text: string; unknown: number } {
    const all = asRange(withoutNote(copy)).replace(/\r/g, '').split('\n').map((l) => l.trim()), out: string[] = [], foreign = (l: string) => /[çğıöşüÇĞİÖŞÜ]/.test(l)
    while (all.length && !all[0]) all.shift()
    const end = all.findIndex((l) => SEP.test(l)), head = all.slice(0, end < 0 ? all.length : end).filter(Boolean), rest = end < 0 ? [] : all.slice(end)
    let unknown = 0, rarity = ''
    const names: string[] = []
    for (const l of head) {
      const c = /^Eşya Sınıfı: (.+)$/i.exec(l)?.[1], r = /^Nadirlik: (.+)$/i.exec(l)?.[1]
      if (c) out.push(`Item Class: ${own(t.classes, foldTurkish(c)) ?? c}`)
      else if (r) out.push(`Rarity: ${(rarity = text(r) ?? r)}`)
      else names.push(l)
    }
    if (rarity === 'Magic' && names.length === 1 && !nameOf(names[0]!)) names[0] = magic(names[0]!, rest)
    else names.forEach((n, i) => { const en = rarity === 'Unique' && i === 0 && names.length > 1 ? own(t.uniques, foldTurkish(n)) ?? nameOf(n) : nameOf(n); if (en) names[i] = en; else if (foreign(n) && !(rarity === 'Rare' && i === 0 && names.length > 1)) unknown++ })
    out.push(...names)

    for (let i = 0; i < rest.length; i++) {
      const l = rest[i]!, h = /^\{\s*(.*?)\s*\}$/.exec(l)
      if (!l || SEP.test(l) || /^\(.*\)$/.test(l)) { out.push(l); continue }
      // The lines of one mod; some are one sentence over two lines, so all of them are looked up together first
      const block: string[] = [h ? '' : l]
      if (h) { out.push(headerOf(h[1]!)); block.length = 0 }
      for (let j = i + 1; h && j < rest.length && rest[j] && !SEP.test(rest[j]!) && !/^[{(]/.test(rest[j]!); j++) block.push(rest[j]!)
      if (!block.length) continue
      const parts = block.map(tagged), together = parts.length > 1 ? lineOf(parts.map((x) => x[0]).join('\n')) : null
      if (together) out.push(...together.split('\n').map((x) => x + parts[0]![1]))
      else if (h && !/"/.test(h[1]!) && parts.length === 1 && /^kirletilmiş (?:ön|son) ek$/.test(foldTurkish(parts[0]![0]))) out.push('Unrevealed Desecrated Modifier')
      else for (const [body, tags] of parts) {
        const tier = /^(.+) \(Kademe (\d+)\)$/i.exec(body), en = (h ? null : text(body) ?? (tier && text(tier[1]!) ? `${text(tier[1]!)} (Tier ${tier[2]})` : null)) ?? lineOf(body) ?? (h ? null : labelled(body)) ?? labelled(body) ?? (foreign(body) ? null : body.replace(/([a-z%])\.$/, '$1'))
        if (en === null) unknown++
        out.push((en ?? body) + tags)
      }
      i += h ? block.length : 0
    }
    return { text: out.join('\n'), unknown }
  }
  /** "Mors Kalınlaştırılmış Kolezyum Zırhı": suffix, prefix, base. English writes the prefix first and the suffix last. */
  function magic(name: string, rest: string[]): string {
    bases ??= Object.keys(t.names).sort((a, b) => b.length - a.length)
    const f = ` ${foldTurkish(name)}`, base = bases.find((b) => f.startsWith(` ${b} - `) /* a coin: "Prospero's Coin - Called Shots" */) ?? bases.find((b) => f.endsWith(` ${b}`)), of = (side: RegExp) => { const q = rest.map((l) => (side.test(l) ? /^\{[^"]*"([^"]+)"/.exec(l)?.[1] : undefined)).find(Boolean), n = q ? own(t.affixes, foldTurkish(q)) : undefined; return n?.length === 1 ? n[0] : undefined }
    return base ? [of(/^\{[^"]*Ön Ek/i), t.names[base], of(/^\{[^"]*Son Ek/i)].filter(Boolean).join(' ') : name
  }
  return { english, lineOf, nameOf }
}
