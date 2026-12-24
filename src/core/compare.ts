import { affixes, slots, tiersOf, type Slots } from './engine.ts'
import type { Listing, ListingMod } from './listings.ts'
import { dpsLines, numberIn, type Row } from './market.ts'
import { rangeOf, rollOf } from './origin.ts'
import { blank, candidatesOf, resolve } from './parse.ts'
import { atLeast, isSkill } from './skill.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'

/** An item card to read side by side: the listed item and your own are drawn the same way. */
export type Paper = Pick<Listing, 'name' | 'base' | 'rarity' | 'ilvl' | 'sockets' | 'gem' | 'runes' | 'props' | 'needs' | 'mods' | 'flags'> & { slots?: Record<Affix, Slots>; tiers?: Map<ModDef, { tier: number; of: number }> }

/** What a character needs to use the item: "Level 65, 121 Int". */
export const needsOf = (item: Item): string | undefined => item.props.map((l) => /^Requires: (.+)/.exec(l)?.[1]).find(Boolean)
const tidy = (l: string) => l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '')
const kindOf = (m: ItemMod): ListingMod['kind'] => (m.pending ? 'unrevealed' : m.kind === 'implicit' ? 'implicit' : m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : 'explicit')

/** The copied item, laid out like a listing. rows: output of marketRows (the stat ids come from there), runes: names of the socketed runes. */
export function paperOf(item: Item, rows: Row[], tierOf: (m: ItemMod) => string | null, runes: string[]): Paper {
  const own = rows.filter((r) => r.kind === 'mod' && !r.id.startsWith('t')), stat = (text: string, of: ItemMod | ListingMod['kind']) => own.find((r) => r.label === text && ((r.mod ?? r.mark) === of || r.copies?.some((m) => m === of)))?.ids[0] ?? null
  const plain = (kind: ListingMod['kind'], lines: string[]) => lines.map((l): ListingMod => ({ text: tidy(l), kind, tier: null, stat: stat(tidy(l), kind) }))
  const mods = item.mods.flatMap((m): ListingMod[] => {
    const kind = kindOf(m), tier = m.affix ? tierOf(m) : null, mine = own.filter((r) => r.mod === m)
    if (m.pending) return [{ text: m.affix === 's' ? 'Unrevealed Suffix' : m.affix === 'p' ? 'Unrevealed Prefix' : m.lines[0] ?? '', kind, tier: null, stat: null }]
    const more = (text: string) => { const l = m.lines.filter((x) => tidy(x) === text); return { def: m.def, roll: rollOf(l), range: rangeOf(l) } }
    return mine.length ? mine.map((r) => ({ text: r.label, kind, tier, stat: r.ids[0] ?? null, ...more(r.label) })) : m.lines.map((l) => ({ text: tidy(l), kind, tier, stat: stat(tidy(l), m.kind === 'implicit' ? 'implicit' : m), ...more(tidy(l)) }))
  })
  const props = item.props.filter((l) => !l.startsWith('Requires')).map((l) => l.replace(/ \((?:augmented|unmet)\)/g, ''))
  if (item.quality && !props.some((p) => p.startsWith('Quality'))) props.unshift(`Quality: +${item.quality.value}%`)
  props.push(...dpsLines(props))
  return {
    name: item.name || item.base, base: item.base, rarity: item.rarity, ilvl: item.ilvl || null, sockets: item.sockets, runes, props, needs: needsOf(item),
    mods: [...item.extras.filter(isSkill).map((l): ListingMod => ({ text: l, kind: 'skill', tier: null, stat: null, sockets: atLeast(l) })), ...plain('enchant', item.extras.filter((l) => !isSkill(l))), ...plain('rune', item.runes.filter((l) => !/^Bonded/i.test(l))), ...mods],
    slots: slots(item), flags: [item.unidentified && 'Unidentified', item.corrupted && 'Corrupted', item.mirrored && 'Mirrored', item.sanctified && 'Sanctified'].filter((x): x is string => !!x),
  }
}

/**
 * Recognizes the mods of a listed item, so its card can say as much as the card of a copied one. The site sends the name and the tier
 * of every mod; a hybrid mod fills several lines, and a line can add up two mods.
 */
export function recognize(ds: Dataset, l: Listing): Paper {
  const base = ds.bases[l.base]
  if (!base || (l.rarity !== 'Rare' && l.rarity !== 'Magic')) return l
  const all = candidatesOf(ds, base), found = new Map<string, ItemMod>(), key = (m: ListingMod, f: { name: string; tier: string }) => `${m.kind}|${f.tier}|${f.name}`
  for (const m of l.mods) {
    if (m.kind === 'unrevealed') found.set(`?${found.size}`, { ...blank(), kind: /Suffix/.test(m.text) ? 'suffix' : 'prefix', affix: /Suffix/.test(m.text) ? 's' : 'p', pending: true })
    for (const f of m.from ?? []) {
      const id = key(m, f), affix: Affix = f.tier[0] === 'P' ? 'p' : 's', mod = found.get(id) ?? { ...blank(), kind: affix === 'p' ? 'prefix' as const : 'suffix' as const, affix, name: f.name || null, fractured: m.kind === 'fractured', desecrated: m.kind === 'desecrated', crafted: m.kind === 'crafted' }
      mod.lines.push(m.text); found.set(id, mod)
    }
  }
  const stats = (id: string) => l.mods.filter((m) => m.from?.some((f) => key(m, f) === id)).map((m) => Number(m.stat?.split('_')[1]))
  for (const [id, mod] of found) if (!mod.pending) mod.def = all.find((d) => d.t === mod.affix && d.n === mod.name && stats(id).every((h) => d.h?.some((x) => Math.abs(x) === h))) ?? resolve(ds, all, mod)
  const item: Item = { cls: base.c, rarity: l.rarity, name: l.name, base: l.base, baseDef: base, ilvl: l.ilvl ?? 0, corrupted: l.flags.includes('Corrupted'), sanctified: false, mirrored: false, unidentified: false, detailed: true, mods: [...found.values(), ...l.mods.filter((m) => m.kind === 'implicit').map((m): ItemMod => ({ ...blank(), kind: 'implicit', lines: [m.text] }))], sockets: l.sockets, runes: l.mods.filter((m) => m.kind === 'rune').map((m) => m.text), quality: null, props: [], extras: [] }
  return { ...l, mods: l.mods.map((m) => { const own = (m.from ?? []).map((f) => found.get(key(m, f))!); return own.length === 1 ? { ...m, def: own[0]!.def } : m }), ...(affixes(item).length ? { slots: slots(item) } : {}), tiers: tiersOf(ds, item) }
}

/**
 * Lines that say nothing about the price of a Unique: all listings have them word for word, and so does your own item, where the line
 * isn't known to roll. Needs three listings; with fewer it could be chance. A listing that isn't identified has no lines and doesn't count.
 */
export function commonLines(list: Pick<Listing, 'name' | 'rarity' | 'mods'>[], mine?: Pick<Paper, 'mods'>): Set<string> {
  const own = (l: { mods: ListingMod[] }) => l.mods.filter((m) => m.kind === 'explicit'), known = list.filter((l) => own(l).length), first = known[0]
  if (!first || known.length < 3 || known.some((l) => l.rarity !== 'Unique' || l.name !== first.name)) return new Set()
  const others = known.slice(1).map((l) => new Set(own(l).map((m) => m.text)))
  return new Set(own(first).filter(({ text }) => others.every((t) => t.has(text)) && (!mine || own(mine).some((m) => m.text === text && !m.range?.length))).map((m) => m.text))
}

const mean = (t: string): number | null => { const n = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null }
const FIXED = new Set<ListingMod['kind']>(['skill', 'enchant', 'rune', 'implicit'])
export interface Gap { by: number; /** Whether higher is better; not known for lines with "reduced", "taken" and so on. */ clear: boolean }
const gap = (line: string, a: number | null, b: number | null): Gap | null => (a === null || b === null ? null : { by: Math.round((a - b) * 100) / 100, clear: a >= 0 && b >= 0 && !/\b(reduced|less|taken|Requirements?)\b/i.test(line) })
/**
 * How much higher or lower a line on your item is than the same line on the listing. Lines without a match are left out; a stat from a rune is
 * never matched with the same stat from a mod. A listing has two mods with the same line as one, your item has both: then their sums are compared.
 */
export function gaps(own: Paper, other: Paper): { mods: Map<ListingMod, Gap>; props: Map<string, Gap> } {
  const id = (m: ListingMod) => m.stat && `${m.stat.replace(/^\w+\./, '')} ${FIXED.has(m.kind)}`, mods = new Map<ListingMod, Gap>(), props = new Map<string, Gap>(), less = (m: ListingMod) => /\b(?:reduced|less)\b/.test(m.text)
  for (const key of new Set(own.mods.map(id))) {
    const mine = own.mods.filter((m) => key && id(m) === key), theirs = other.mods.filter((m) => key && id(m) === key), first = mine[0]
    const sum = (l: ListingMod[]) => l.reduce<number | null>((s, m) => { const n = numberIn(m.text); return s === null || n === null ? null : s + (less(m) === less(first!) ? n : -n) }, 0)
    if (!first || !theirs.length) continue
    for (const [m, g] of mine.length === theirs.length ? mine.map((m, i) => [m, gap(m.text, numberIn(m.text), numberIn(theirs[i]!.text))] as const) : [[first, gap(first.text, sum(mine), sum(theirs))] as const]) if (g) mods.set(m, g)
  }
  for (const p of own.props) {
    const name = /^([^:]+): /.exec(p)?.[1], t = name && other.props.find((x) => x.startsWith(`${name}: `)), g = t ? gap(p, mean(p), mean(t)) : null
    if (g) props.set(p, g)
  }
  return { mods, props }
}
