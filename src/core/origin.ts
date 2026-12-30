import { ARMOURS, WEAPONS } from './engine.ts'
import { template } from './parse.ts'
import { effectOn } from './sockets.ts'
import type { Dataset, ModDef } from './types.ts'

/** The thing that put this line on the item. names: its names in the game; several mean "or" for a craft, while for runes and anoints all of them are on the item. */
export interface Origin { by: 'rune' | 'corrupt' | 'anoint' | 'bone' | 'fracture' | 'forgemark' | 'bloodmark' | 'craft'; names: string[]; art: (string | null)[] }
/** kind: kind of the line. league: a mod that says CoW instead of a tier. def: the mod, if it is known. */
export interface Line { kind: string; text: string; league?: boolean; def?: ModDef | null }
/** base: base of the item. runes: names of the runes in it. */
export interface On { base: string; runes: string[]; corrupted: boolean }

const pick = (k: string, of: { weapon: string; armour: string; jewellery: string; jewel: string; map?: string }): string | undefined =>
  WEAPONS.has(k) || k === 'Quiver' ? of.weapon : ARMOURS.has(k) || k === 'Belt' ? of.armour : k === 'Ring' || k === 'Amulet' ? of.jewellery : k === 'Jewel' ? of.jewel : of.map
/** The game text doesn't say which bone or which grade of Forgemark it was; the picture is the type used on that kind of item. */
const BONE = { weapon: 'Preserved Jawbone', armour: 'Preserved Rib', jewellery: 'Preserved Collarbone', jewel: 'Preserved Cranium', map: 'Preserved Vertebrae' }
const FORGE = { weapon: 'Crimson Iron', armour: 'Scarlet Hide', jewellery: 'Vermilion Gold', jewel: 'Raw Bloodstone' }
const VIAL = { weapon: 'Bloodvial of Komaki', armour: 'Bloodvial of Eldra', jewellery: 'Bloodvial of Rithva', jewel: 'Bloodstone of Sevira' }
const flat = (t: string) => template(t.replace(/\n/g, ' / '))

export function originOf(ds: Dataset, on: On, line: Line): Origin | null {
  const base = ds.bases[on.base], pool = base && ds.pools[base.p]
  if (!base || !pool) return null
  const from = (by: Origin['by'], names: (string | undefined)[]): Origin | null => { const n = names.filter((x): x is string => !!x); return n.length ? { by, names: n, art: n.map((x) => ds.currencies[x]?.a ?? ds.augments.find((a) => a.n === x)?.a ?? null) } : null }
  const t = flat(line.text), is = (i: number) => (line.def ? ds.mods[i] === line.def : flat(ds.mods[i]!.x) === t || ds.mods[i]!.x.split('\n').some((x) => template(x) === t))
  switch (line.kind) {
    case 'rune': { // what a rune gives while bonded is marked in the text; without the mark it is never from there
      const bonded = /^Bonded:?\s*/i.exec(line.text)?.[0] ?? '', own = flat(line.text.slice(bonded.length))
      const says = (x: string[]) => x.some((_, i) => [1, 2, 3].some((n) => template(x.slice(i, i + n).map((l) => l.trim()).join(' ')) === own)), of = (n: string) => ds.augments.find((x) => x.n === n)
      const here = on.runes.filter((n) => { const a = of(n), fx = a && effectOn(a, base.k); return !!fx && says(bonded ? fx.b : fx.x) })
      return from('rune', here.length ? here : on.runes.filter((n) => of(n)?.fx.some((f) => says(bonded ? f.b : f.x)))) // some Uniques treat what is socketed as if they were another type of item
    }
    case 'enchant': {
      // Two Notables can share a name, and the item doesn't say which one it is: then no recipe is shown rather than a wrong one
      const notable = /^Allocates (.+?)\.?$/.exec(line.text)?.[1], known = ds.notables.filter((n) => n.n === notable), oils = known.length === 1 && known[0]!.e
      return oils ? from('anoint', oils) : on.corrupted && [...pool.corrupted, ...pool.corruptedUp].some((i) => i >= 0 && is(i)) ? from('corrupt', ['Vaal Orb']) : null
    }
    case 'implicit': case 'unique': case 'unrevealed': return null
  }
  if (line.def?.id.startsWith('Conquerors') || (line.league && pool.bloodmark.some(is) && line.kind !== 'fractured')) return from('bloodmark', [base.k === 'Belt' ? 'Bloodvial of Sevira' : pick(base.k, VIAL)])
  if (line.league) return from('forgemark', [pick(base.k, FORGE)])
  if (line.kind === 'fractured') return from('fracture', ['Fracturing Orb'])
  if (line.kind === 'desecrated') return from('bone', [line.def && pool.breach.some(is) ? 'Altered Collarbone' : pick(base.k, BONE)])
  return line.kind === 'crafted' ? from('craft', [...new Set(pool.guaranteed.filter(([, i]) => is(i)).map(([n]) => n))].slice(0, 3)) : null
}

const RANGED = /(-?\d+(?:\.\d+)?)\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g
/** The same ranges, written out: "33–38". */
export const rangeOf = (lines: string[]): string[] => lines.flatMap((l) => [...l.matchAll(RANGED)].flatMap((m) => span(m[2]!, m[3]!)))
/** The value every other copy has, for each number that was changed on this one: 50 for "39(50-50)%". */
export const usualOf = (lines: string[]): string[] => lines.flatMap((l) => [...l.matchAll(RANGED)].flatMap((m) => (m[2] === m[3] && m[1] !== m[2] ? [m[2]!] : [])))
export const span = (a: string, b: string): string[] => (a === b || !a || !b ? [] : [a.startsWith('-') || b.startsWith('-') ? `${a}…${b}` : `${a}–${b}`])
/** For every number written like "37(33-38)%": where the roll sits in its range, 0 is the lowest and 1 the highest. A number without a range is skipped. */
export function rollOf(lines: string[]): number[] {
  return lines.flatMap((l) => [...l.matchAll(RANGED)].map((m) => place(Number(m[1]), Number(m[2]), Number(m[3])))).filter((x): x is number => x !== null)
}
/** The range of a line with a single number in it, like "37(33-38)%"; null if it has none, or more than one. */
export function spanIn(line: string): [low: number, high: number] | null {
  const all = [...line.matchAll(RANGED)]
  if (all.length !== 1 || (line.replace(RANGED, '').match(/\d/) ?? null)) return null
  const a = Number(all[0]![2]), b = Number(all[0]![3])
  return Number.isFinite(a) && Number.isFinite(b) && a !== b ? [Math.min(a, b), Math.max(a, b)] : null
}
export const place = (v: number, a: number, b: number): number | null => (![v, a, b].every(Number.isFinite) || a === b ? null : Math.min(1, Math.max(0, (v - a) / (b - a))))
