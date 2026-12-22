/**
 * A loot filter made from prices: cheap currency is hidden, and what is worth something stands out. A copy of the player's own filter follows
 * below it, word for word except for the groups they changed in the app. In a filter the first block that fits a drop decides, so the few blocks on top are all it takes.
 *
 * Only names from the game's data and prices from real trades get in. Whatever has no price is left to the player's filter.
 */
import type { Dataset } from './types.ts'

/** First line of a file the app wrote. Only a file that starts with it is ever written over or removed. */
export const MARK = '#affixsmith begin', END = '#affixsmith end', FILE = 'Affixsmith.filter'
/** Maps start at this area level. Nothing is hidden before, where every orb counts. */
export const MAPS = 65

interface Test { key: string; op: string; args: string[] }
/** at: the line it starts on. last: its last line with a rule. on: the lines of its look. tag: the name its author gave it. part: the chapter of the filter it stands in. */
interface Block { show: boolean; tests: Test[]; acts: string[]; goOn: boolean; at: number; last: number; on: number[]; tag: string; part: string }
const LOOKS = /^(?:SetFontSize|SetTextColor|SetBorderColor|SetBackgroundColor|PlayAlertSound|PlayAlertSoundPositional|CustomAlertSound|CustomAlertSoundOptional|PlayEffect|MinimapIcon)$/
/** Reads a filter the way the game does. */
export function blocksOf(text: string): Block[] {
  const out: Block[] = [], all = text.split(/\r?\n/), numbered = all.some((l) => /^#\s*\[\[\d+\]\]/.test(l)), rule = (l?: string) => /^#\s*[-=#_*~]{6,}\s*$/.test(l ?? '')
  let part = ''
  for (const [i, raw] of all.entries()) {
    const line = /^(?:[^"#]|"[^"]*"?)*/.exec(raw)![0].trim(), [key = ''] = line.split(/\s/)
    if (!line) { const t = numbered ? /^#\s*\[\[\d+\]\]\s*(\S.*?)\s*$/.exec(raw)?.[1] : rule(all[i - 1]) && rule(all[i + 1]) && !rule(raw) ? /^#+\s*(\S.*?)\s*#*$/.exec(raw)?.[1] : undefined; if (t) part = t; continue }
    if (/^(?:Show|Hide|Minimal)$/.test(key)) { out.push({ show: key !== 'Hide', tests: [], acts: [], goOn: false, at: i, last: i, on: [], tag: /\$type->\S+\s+\$tier->\S+/.exec(raw)?.[0].replace(/\s+/, ' ') ?? '', part }); continue }
    const b = out.at(-1)
    if (!b || !/^\w+/.test(key)) continue
    if (key === 'Continue') { b.goOn = true; continue }
    b.last = i
    if (LOOKS.test(key)) { b.acts.push(line); b.on.push(i) }
    else if (!/^(?:DisableDropSound|EnableDropSound)/.test(key)) { const [, op = '', rest = ''] = /^\w+\s*([=!<>]*)\s*(.*)$/.exec(line)!; b.tests.push({ key, op, args: [...rest.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]!) }) }
  }
  return out
}
/** What a single piece of currency has for everything a filter can ask. Any other question is about gear, so the block isn't for it. */
const NUMBERS: Record<string, number> = { AreaLevel: 79, ItemLevel: 79, StackSize: 1, Quality: 0, Sockets: 0, WaystoneTier: 0, GemLevel: 0, UnidentifiedItemTier: 0, BaseArmour: 0, BaseEvasion: 0, BaseEnergyShield: 0, Width: 1, Height: 1 }
const NO = new Set(['Corrupted', 'TwiceCorrupted', 'Mirrored', 'AnyEnchantment', 'FracturedItem', 'SynthesisedItem', 'IsVaalUnique', 'Replica']), RARITY = ['normal', 'magic', 'rare', 'unique']
function holds(t: Test, n: string, cls: string | null): boolean {
  const compare = (a: number, b: number): boolean => (t.op.startsWith('<') ? a < b || (t.op === '<=' && a === b) : t.op.startsWith('>') ? a > b || (t.op === '>=' && a === b) : t.op.startsWith('!') ? a !== b : a === b), low = t.args.map((x) => x.toLowerCase())
  if (t.key === 'BaseType' || t.key === 'Class') { const own = (t.key === 'Class' ? cls : n)?.toLowerCase(), any = own !== undefined && low.some((x) => (t.op === '==' || t.op === '!==' ? own === x : own.includes(x))); return t.op.startsWith('!') ? !any : any }
  if (t.key === 'Rarity') return low.some((x) => compare(0, RARITY.indexOf(x)))
  if (t.key in NUMBERS) return t.args.some((x) => compare(NUMBERS[t.key]!, Number(x)))
  return NO.has(t.key) && low[0] === 'false'
}
/** Does it catch the eye? The biggest icon on the map, or a sound with a beam where a filter uses no icons. */
function stands(look: string[]): boolean {
  const icon = look.find((a) => /^MinimapIcon\s+[0-2]\b/.test(a)), has = (key: RegExp) => look.some((a) => key.test(a))
  return icon ? /^MinimapIcon\s+0\b/.test(icon) : has(/^(?:PlayAlertSound|PlayAlertSoundPositional|CustomAlertSound|CustomAlertSoundOptional)\s+(?!None\b)/) && has(/^PlayEffect\s+(?!None\b)/)
}
export interface Fate { show: boolean; /** It catches the eye. */ loud: boolean; look: string[] }
/** What a filter does with one piece of this currency on the ground in a map. */
export function fateOf(blocks: Block[], n: string, cls: string | null): Fate {
  let look: string[] = []
  const add = (acts: string[]) => { const keys = new Set(acts.map((a) => a.split(/\s/)[0])); look = [...look.filter((a) => !keys.has(a.split(/\s/)[0])), ...acts] }
  for (const b of blocks) {
    const named = b.tests.some((t) => t.key === 'BaseType' && t.op === '==' && holds(t, n, cls)) // a block that names it is about its class, whatever we call that
    if (!b.tests.every((t) => (named && t.key === 'Class' && !t.op.startsWith('!')) || holds(t, n, cls))) continue
    add(b.acts)
    if (!b.goOn) return { show: b.show, loud: stands(look), look }
  }
  return { show: true, loud: stands(look), look }
}

/** The colors and shapes the game knows for beams and icons. */
export const COLORS = ['Red', 'Orange', 'Yellow', 'Green', 'Cyan', 'Blue', 'Purple', 'Pink', 'White', 'Grey', 'Brown'] as const, SHAPES = ['Star', 'Circle', 'Diamond', 'Hexagon', 'Square', 'Triangle', 'Cross', 'Moon', 'Raindrop', 'Kite', 'Pentagon', 'UpsideDownHouse'] as const
/** The game's own alert sounds go from 1 to this. */
export const SOUNDS = 16, SIZE = [18, 45] as const, VOLUME = 300
export type Rgba = [r: number, g: number, b: number, a: number]
/** How a drop looks and sounds. sound: '' for none, '1' to '16' for one of the game's, otherwise the name of a sound file. */
export interface Look { size: number; text: Rgba; border: Rgba; back: Rgba; sound: string; volume: number; beam: string; icon: [size: number, color: string, shape: string] | null }
/** Gold plate, for a filter that has no look of its own for a Divine Orb. */
export const GOLD: Look = { size: 45, text: [24, 18, 8, 255], border: [24, 18, 8, 255], back: [224, 188, 116, 255], sound: '6', volume: 300, beam: 'Yellow', icon: [0, 'Yellow', 'Star'] }
/** A sound file by its name in the game's folder for filters, or with its whole path. A semicolon would stand between two files. */
export const safeSound = (s: unknown): s is string => typeof s === 'string' && s.length < 260 && /^[^"\r\n;]+\.(?:mp3|wav|ogg)$/i.test(s)
const inside = (n: unknown, low: number, high: number): boolean => Number.isInteger(n) && (n as number) >= low && (n as number) <= high, isColor = (c: unknown): boolean => Array.isArray(c) && c.length === 4 && c.every((x) => inside(x, 0, 255))
export const isLook = (x: unknown): x is Look => { const l = x as Look; return !!l && typeof l === 'object' && inside(l.size, ...SIZE) && [l.text, l.border, l.back].every(isColor) && (l.sound === '' || (/^\d+$/.test(l.sound) ? inside(Number(l.sound), 1, SOUNDS) : safeSound(l.sound))) && inside(l.volume, 0, VOLUME) && (l.beam === '' || COLORS.includes(l.beam as never)) && (l.icon === null || (Array.isArray(l.icon) && l.icon.length === 3 && inside(l.icon[0], 0, 2) && COLORS.includes(l.icon[1] as never) && SHAPES.includes(l.icon[2] as never))) }
/** Each part of a look with the lines that can stand for it in a filter. */
const PARTS: { keys: RegExp; has: (keyof Look)[]; write: (l: Look) => string[] }[] = [
  { keys: /^SetFontSize\b/, has: ['size'], write: (l) => [`SetFontSize ${l.size}`] }, { keys: /^SetTextColor\b/, has: ['text'], write: (l) => [`SetTextColor ${l.text.join(' ')}`] },
  { keys: /^SetBorderColor\b/, has: ['border'], write: (l) => [`SetBorderColor ${l.border.join(' ')}`] }, { keys: /^SetBackgroundColor\b/, has: ['back'], write: (l) => [`SetBackgroundColor ${l.back.join(' ')}`] },
  { keys: /^(?:PlayAlertSound|CustomAlertSound)/, has: ['sound', 'volume'], write: (l) => (!l.sound ? [] : /^\d+$/.test(l.sound) ? [`PlayAlertSound ${l.sound} ${l.volume}`] : [`CustomAlertSound "${l.sound}" ${l.volume}`]) },
  { keys: /^PlayEffect\b/, has: ['beam'], write: (l) => (l.beam ? [`PlayEffect ${l.beam}`] : []) }, { keys: /^MinimapIcon\b/, has: ['icon'], write: (l) => (l.icon ? [`MinimapIcon ${l.icon.join(' ')}`] : []) },
]
/** The lines of a filter for this look. */
export const linesOf = (l: Look): string[] => PARTS.flatMap((p) => p.write(l))
/** The other way round. Whatever the lines don't say comes from `rest`. */
export function lookFrom(lines: string[], rest: Look = GOLD): Look {
  const args = (key: string) => { const l = lines.find((x) => new RegExp(`^${key}\\s`).test(x)); return l ? [...l.slice(key.length).matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]!) : null }
  const color = (key: string, or: Rgba): Rgba => { const c = args(key)?.map(Number); return c && isColor([...c, 255].slice(0, 4)) ? [...c, 255].slice(0, 4) as Rgba : or }, own = args('CustomAlertSoundOptional') ?? args('CustomAlertSound'), game = args('PlayAlertSound') ?? args('PlayAlertSoundPositional'), beam = args('PlayEffect')?.[0], icon = args('MinimapIcon')
  const file = own?.[0]?.split(';')[0], sound = file && safeSound(file) ? file : game && /^\d+$/.test(game[0]!) ? String(Number(game[0])) : ''
  const l: Look = { size: Math.min(SIZE[1], Math.max(SIZE[0], Number(args('SetFontSize')?.[0]) || rest.size)), text: color('SetTextColor', rest.text), border: color('SetBorderColor', rest.border), back: color('SetBackgroundColor', rest.back), sound, volume: Math.min(VOLUME, Number((sound === file ? own : game)?.[1]) || VOLUME), beam: beam && beam !== 'None' ? beam : '', icon: icon && icon.length > 2 && icon[0] !== '-1' ? [Number(icon[0]), icon[1]!, icon[2]!] : null }
  return isLook(l) ? l : rest
}
/** Valuable drops look and sound the way the player's filter shows a Divine Orb. */
export const lookOf = (blocks: Block[]): Look => { const f = fateOf(blocks, 'Divine Orb', 'Stackable Currency'); return f.show && f.loud ? lookFrom(f.look) : GOLD }

/** What the game shows for a drop no filter has touched, more or less. */
const PLAIN: Look = { size: 32, text: [200, 200, 200, 255], border: [0, 0, 0, 0], back: [0, 0, 0, 240], sound: '', volume: 300, beam: '', icon: null }
/** What the player changed on a group of their own filter: null hides it, anything else shows it with these parts of its look. */
export type Change = Partial<Look> | null
export const isChange = (x: unknown): x is Change => x === null || (!!x && typeof x === 'object' && Object.keys(x).every((k) => k in GOLD) && isLook({ ...GOLD, ...x }))
/** One block of the player's filter. key: finds it again after the filter was updated. */
export interface Group { key: string; part: string; show: boolean; names: string[]; classes: string[]; asks: Test[]; look: Look; /** A quest needs something in it. */ quest: boolean }
const short = (s: string): string => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995) } return (a >>> 0).toString(36) + (b >>> 0).toString(36) }
function keysOf(blocks: Block[]): string[] {
  const seen = new Map<string, number>()
  return blocks.map((b) => { const k = b.tag || `~${short(b.tests.map((t) => `${t.key} ${t.op} ${t.args.join('|')}`).join('\n'))}`, n = (seen.get(k) ?? 0) + 1; seen.set(k, n); return n > 1 ? `${k} #${n}` : k })
}
export function groupsOf(blocks: Block[]): Group[] {
  const keys = keysOf(blocks), args = (b: Block, key: string) => b.tests.filter((t) => t.key === key && !t.op.startsWith('!')).flatMap((t) => t.args)
  return blocks.map((b, i) => { const names = args(b, 'BaseType'), classes = args(b, 'Class'); return { key: keys[i]!, part: b.part, show: b.show, names, classes, asks: b.tests.filter((t) => !((t.key === 'BaseType' || t.key === 'Class') && !t.op.startsWith('!'))), look: lookFrom(b.acts, PLAIN), quest: classes.some((c) => /quest/i.test(c)) || names.some((n) => QUEST.has(n)) } })
}
/** Only what is different from before. A sound and its volume belong together. */
export const changed = (before: Look, now: Look): Partial<Look> => Object.fromEntries(PARTS.filter((p) => p.write(before).join() !== p.write(now).join()).flatMap((p) => p.has.map((k) => [k, now[k]])))
/** What to do with single lines of a filter: another first word, away with it, or more lines below it. */
type Ops = Map<number, { word?: 'Show' | 'Hide'; drop?: true; add?: string[] }>
export function opsOf(blocks: Block[], changes: Readonly<Record<string, Change>>): Ops {
  const ops: Ops = new Map(), op = (i: number) => ops.get(i) ?? ops.set(i, {}).get(i)!
  for (const [i, key] of keysOf(blocks).entries()) {
    if (!Object.hasOwn(changes, key)) continue
    const c = changes[key]!, b = blocks[i]!
    if (b.show !== (c !== null)) op(b.at).word = c === null ? 'Hide' : 'Show'
    if (c === null) continue
    const before = lookFrom(b.acts, PLAIN), now = { ...before, ...c }, add: string[] = []
    for (const p of PARTS) if (p.write(before).join() !== p.write(now).join()) { b.acts.forEach((a, k) => { if (p.keys.test(a)) op(b.on[k]!).drop = true }); add.push(...p.write(now)) }
    if (add.length) op(b.last).add = add
  }
  return ops
}
/** The filter with those changes. Every other line stays as it is, to the last byte. encode: for a text that was read byte by byte. */
export const edited = (text: string, ops: Ops, encode: (s: string) => string = (s) => s): string => (!ops.size ? text : text.split('\n').flatMap((l, i) => { const o = ops.get(i); return !o ? [l] : [...(o.drop ? [] : [o.word ? l.replace(/^(\s*)\w+/, `$1${o.word}`) : l]), ...(o.add ?? []).map((a) => `\t${encode(a)}${l.endsWith('\r') ? '\r' : ''}`)] }).join('\n'))

/** Dropped for a quest too, so it's never hidden. */
const QUEST = new Set(['Shattered Triskelion', 'Sanguar Resin', 'Silver Coin'])
export const canHide = (n: string): boolean => !QUEST.has(n)
/** Orbs, essences, omens, runes and the like, with the class a filter knows them by. Gems, gear and maps are no business of this filter. */
export function currencyOf(ds: Pick<Dataset, 'currencies' | 'augments'>): Map<string, string> {
  const out = new Map<string, string>()
  for (const n of Object.keys(ds.currencies)) if (safeName(n) && !n.startsWith('Uncut ')) out.set(n, n.startsWith('Omen ') ? 'Omen' : / Incubator$/.test(n) ? 'Incubators' : 'Stackable Currency')
  for (const { n } of ds.augments) if (safeName(n)) out.set(n, 'Augment')
  return out
}
/** Could end a line or a pair of quotes in the file otherwise. */
export const safeName = (n: unknown): n is string => typeof n === 'string' && n.length > 1 && n.length < 90 && !/["#\r\n\t]/.test(n) && n.trim() === n

export interface Priced { n: string; /** In Exalted, for one. */ p: number; /** Good enough to hide something: from real trades, and not old. */ sure: boolean }
export interface Hidden { n: string; p: number; /** Smaller stacks are hidden, from here on they show. */ below: number }
export interface Raised { n: string; p: number; /** What the player's filter does with it. */ was: 'hidden' | 'quiet' }
/**
 * hide: stacks worth less than this. raise: anything worth this much for one, if the player's filter hides it or shows it like something cheaper.
 * skip: what the player decided on their own.
 */
export function planOf(names: Map<string, string>, prices: Priced[], filter: string, hide: number, raise: number, skip: ReadonlySet<string> = new Set()): { hide: Hidden[]; raise: Raised[] } {
  const blocks = blocksOf(filter), known = prices.filter((x) => names.has(x.n) && x.p > 0 && !skip.has(x.n))
  return {
    hide: known.filter((x) => x.sure && x.p < hide && canHide(x.n)).map((x) => ({ n: x.n, p: x.p, below: Math.max(2, Math.ceil(hide / x.p - 1e-9)) })).sort((a, b) => a.p - b.p),
    raise: raise > 0 && raise > hide ? known.filter((x) => x.p >= raise).flatMap((x) => { const f = fateOf(blocks, x.n, names.get(x.n)!); return f.show && f.loud ? [] : [{ n: x.n, p: x.p, was: f.show ? 'quiet' as const : 'hidden' as const }] }).sort((a, b) => b.p - a.p) : [],
  }
}

/** The sound files in an order. */
export const soundsOf = (o: Order): string[] => [...new Set([...(o.raise.length ? [o.look] : []), ...o.own.map((e) => e.look), ...Object.values(o.groups)].map((l) => l?.sound ?? '').filter((x) => x && !/^\d+$/.test(x)))]
/** What the window asks the main process to write. own: single items the player decided on, a look for the ones that show. look: for everything in `raise`. */
export interface Order { league: string; own: { n: string; look: Look | null }[]; hide: [name: string, below: number][]; raise: string[]; look: Look; /** Changes to groups of the player's own filter. */ groups: Record<string, Change> }
export const isOrder = (x: unknown): x is Order => { const o = x as Order; return !!o && typeof o === 'object' && typeof o.league === 'string' && [o.own, o.hide, o.raise].every(Array.isArray) && o.own.length + o.hide.length + o.raise.length <= 2000 && !!o.groups && typeof o.groups === 'object' && Object.keys(o.groups).length <= 2000 && Object.values(o.groups).every(isChange) && isLook(o.look) && o.raise.every(safeName) && o.own.every((e) => safeName(e?.n) && (e.look === null ? canHide(e.n) : isLook(e.look))) && o.hide.every((h) => Array.isArray(h) && safeName(h[0]) && canHide(h[0]) && inside(h[1], 2, 1e7)) }
/** The blocks that go on top of the player's filter. day: "2026-12-22". */
export function topOf(o: Order, day: string, base: string | null): string {
  const plain = (s: string) => s.replace(/[^\p{L}\p{N} .,'()_-]/gu, '').slice(0, 80), stacks = new Map<number, string[]>(), looks = new Map<string, string[]>()
  const block = (show: boolean, names: string[], more: string[]) => (names.length ? [show ? 'Show' : 'Hide', `\tBaseType == ${names.map((n) => `"${n}"`).join(' ')}`, ...more.map((l) => `\t${l}`), ''] : []), inMaps = `AreaLevel >= ${MAPS}`
  for (const [n, below] of o.hide) (stacks.get(below) ?? stacks.set(below, []).get(below)!).push(n)
  for (const { n, look } of o.own) if (look) { const key = linesOf(look).join('\n'); (looks.get(key) ?? looks.set(key, []).get(key)!).push(n) }
  return [MARK, `# Made by Affixsmith on ${day} with the prices of ${plain(o.league)}. For new prices, save it again in the app.`, base ? `# Below the line "${END}" is a copy of your own filter: ${plain(base)}${Object.keys(o.groups).length ? ', with your changes to its groups' : ''}` : '# There is no other filter in it. Everything else looks the way the game shows it.', '',
    ...[...looks].flatMap(([key, names]) => block(true, names, key.split('\n'))), ...block(false, o.own.filter((e) => !e.look).map((e) => e.n), [inMaps]),
    ...block(true, o.raise, linesOf(o.look)), ...[...stacks].sort((a, b) => a[0] - b[0]).flatMap(([below, names]) => block(false, names, [`StackSize < ${below}`, inMaps])),
    END, ''].join('\r\n')
}
