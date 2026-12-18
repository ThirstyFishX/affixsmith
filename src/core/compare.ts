import type { Listing, ListingMod } from './listings.ts'
import type { Row } from './market.ts'
import { rollOf } from './origin.ts'
import { atLeast, isSkill } from './skill.ts'
import type { Item, ItemMod } from './types.ts'

/** Yan yana okunacak item kartı: ilandaki de kendi itemin de aynı kalıpla çizilir. */
export type Paper = Pick<Listing, 'name' | 'base' | 'rarity' | 'ilvl' | 'sockets' | 'runes' | 'props' | 'mods' | 'flags'>

const tidy = (l: string) => l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '')
const kindOf = (m: ItemMod): ListingMod['kind'] => (m.pending ? 'unrevealed' : m.kind === 'implicit' ? 'implicit' : m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : 'explicit')

/** Kopyalanan item, ilan kartı düzeninde. rows: marketRows çıktısı (stat numaraları oradan), runes: takılı rünlerin adları. */
export function paperOf(item: Item, rows: Row[], tierOf: (m: ItemMod) => string | null, runes: string[]): Paper {
  const own = rows.filter((r) => r.kind === 'mod' && !r.id.startsWith('t')), stat = (text: string, m?: ItemMod) => own.find((r) => r.label === text && (!r.mod || r.mod === m))?.ids[0] ?? null
  const plain = (kind: ListingMod['kind'], lines: string[]) => lines.map((l): ListingMod => ({ text: tidy(l), kind, tier: null, stat: stat(tidy(l)) }))
  const mods = item.mods.flatMap((m): ListingMod[] => {
    const kind = kindOf(m), tier = m.affix ? tierOf(m) : null, mine = own.filter((r) => r.mod === m)
    if (m.pending) return [{ text: m.affix === 's' ? 'Unrevealed Suffix' : 'Unrevealed Prefix', kind, tier: null, stat: null }]
    const more = (text: string) => ({ def: m.def, roll: rollOf(m.lines.filter((l) => tidy(l) === text)) })
    return mine.length ? mine.map((r) => ({ text: r.label, kind, tier, stat: r.ids[0] ?? null, ...more(r.label) })) : m.lines.map((l) => ({ text: tidy(l), kind, tier, stat: m.kind === 'implicit' ? null : stat(tidy(l), m), ...more(tidy(l)) }))
  })
  const props = item.props.filter((l) => !l.startsWith('Requires')).map((l) => l.replace(/ \((?:augmented|unmet)\)/g, ''))
  if (item.quality && !props.some((p) => p.startsWith('Quality'))) props.unshift(`Quality: +${item.quality.value}%`)
  return {
    name: item.name || item.base, base: item.base, rarity: item.rarity, ilvl: item.ilvl || null, sockets: item.sockets, runes, props,
    mods: [...item.extras.filter(isSkill).map((l): ListingMod => ({ text: l, kind: 'skill', tier: null, stat: null, sockets: atLeast(l) })), ...plain('enchant', item.extras.filter((l) => !isSkill(l))), ...plain('rune', item.runes.filter((l) => !/^Bonded/i.test(l))), ...mods],
    flags: [item.unidentified && 'Unidentified', item.corrupted && 'Corrupted', item.mirrored && 'Mirrored', item.sanctified && 'Sanctified'].filter((x): x is string => !!x),
  }
}

const mean = (t: string): number | null => { const n = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null }
const FIXED = new Set<ListingMod['kind']>(['skill', 'enchant', 'rune', 'implicit'])
export interface Gap { by: number; /** Büyük olması iyi mi; "reduced", "taken" gibi satırlarda bilinmez. */ clear: boolean }
const gap = (mine: string, theirs: string): Gap | null => {
  const a = mean(mine), b = mean(theirs)
  return a === null || b === null ? null : { by: Math.round((a - b) * 100) / 100, clear: !/\b(reduced|less|taken|Requirements?)\b/i.test(mine) }
}
/** Kendi itemindeki satır, ilandaki aynı satırdan ne kadar fazla ya da az. Karşılığı olmayan satır listede bulunmaz; aynı stat'ın rün ile mod hali birbirine karıştırılmaz. */
export function gaps(own: Paper, other: Paper): { mods: Map<ListingMod, Gap>; props: Map<string, Gap> } {
  const num = (m: ListingMod) => m.stat?.replace(/^\w+\./, ''), mods = new Map<ListingMod, Gap>(), props = new Map<string, Gap>(), used = new Set<ListingMod>()
  for (const m of own.mods) {
    const t = num(m) && other.mods.find((x) => !used.has(x) && num(x) === num(m) && FIXED.has(x.kind) === FIXED.has(m.kind)), g = t ? gap(m.text, t.text) : null
    if (t) used.add(t)
    if (g) mods.set(m, g)
  }
  for (const p of own.props) {
    const name = /^([^:]+): /.exec(p)?.[1], t = name && other.props.find((x) => x.startsWith(`${name}: `)), g = t ? gap(p, t) : null
    if (g) props.set(p, g)
  }
  return { mods, props }
}
