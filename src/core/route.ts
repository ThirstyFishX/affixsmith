import type { Action } from './actions.ts'
import { affixes, canBeRare, extraPlaces, family, maxSlots, normalPool, poolOf, rollable } from './engine.ts'
import { GONE_OMENS } from './outcome.ts'
import { LORDS } from './sources.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'
import { wellOdds, type Bone } from './well.ts'

/**
 * Craft plan with several steps: the order that gets the wanted mods at the lowest average cost.
 *
 * For the target, the item is reduced to a few numbers (rarity, which targets are there, how many useless prefixes/suffixes, and what is
 * desecrated, crafted or fractured). In every state the possible results of every item come from the mod pool, then the item with the
 * lowest "average cost to finish from here" is picked (stochastic shortest path).
 * The result is an average: a single try can end up much cheaper or much more expensive.
 */
export interface Use { action: Action; omens: string[] }
export interface Gain { target: ModDef; p: number }
export interface Stage {
  /** null: drop the item, get a new white base. */
  use: Use | null
  /** Cost of one use. */
  cost: number
  /** Chance to get to the next step with one use; 1: certain. */
  hit: number
  /** Targets that can come from this use. */
  gains: Gain[]
  /** A result that is not a target but still moves things on: any mod on this side. */
  also: Affix | 'any' | null
  /** Expected number of uses (repeated while the state stays the same). */
  tries: number
  /** What to do if it doesn't work. */
  miss: Miss[]
  /** Targets expected to be on the item after this use. */
  have: ModDef[]
}
/** lost: a target on the item was removed (something else may have come instead), junk: a useless mod came, other: another target came, wrong: a mod went that wasn't in the way. */
export interface Miss { p: number; why: 'nothing' | 'junk' | 'lost' | 'dead' | 'other' | 'wrong'; then: Use | null | 'same' | 'done' }
export interface Route { /** Average cost to finish, in Exalted. */ cost: number; /** Average number of uses and bases. */ uses: number; bases: number; stages: Stage[]; states: number }
export type PriceOf = (name: string) => number | null

interface State { r: 0 | 1 | 2; had: number; blk: number; j: [number, number]; /** The desecrated mod: 0 none, 2 a useless prefix, 3 a useless suffix, 4 + i target i. */ des: number; /** The crafted mod: 0 none, 1 a useless prefix, 2 a useless suffix, 3 + i target i. */ crafted: number; /** The locked target + 1. */ f: number; /** Mods of the item that have to go, of the useless ones on each side. */ bad: [number, number]; /** The useless desecrated mod is one of those. */ bd: boolean; /** The Mark of the Abyssal Lord is one of the useless mods: 1 as a prefix, 2 as a suffix. The next bone always takes it away. */ mk: number; /** Useless mods on each side whose level is known, see Model.known. */ hi: [number, number]; /** Omen of Whittling took a target: the useless mods it left are all higher. */ up: boolean }
type Dist = [p: number, s: State][]
interface Info { w: [number, number]; t: number[]; g: number[] }
const SIDES: Affix[] = ['p', 's'], ix = (a: Affix) => (a === 'p' ? 0 : 1)
export const fits = (def: ModDef | null, t: ModDef) => !!def && family(def) === family(t) && def.l >= t.l
const ghost = (def: ModDef): ItemMod => ({ kind: def.t === 'p' ? 'prefix' : 'suffix', affix: def.t, name: null, tier: null, lines: [], fractured: false, desecrated: false, crafted: false, pending: false, def })
const DEAD = -1, MARK = 'EssenceAbyss'
const isMark = (m: ItemMod): boolean => !!m.def?.g.includes(MARK)
/** What each click and each new base is worth as effort, in Exalted: so it doesn't suggest a thousand tries to save a few Exalted. Not part of the cost that is shown. */
const EFFORT = 0.5, FETCH = 1.5

/** The useless mods of the item, those with the highest level first. */
const useless = (item: Item, targets: ModDef[]): ItemMod[] => affixes(item).filter((m) => m.def && !m.fractured && !targets.some((t) => fits(m.def, t))).sort((a, b) => b.def!.l - a.def!.l)

/** All state changes for one kind of item and one set of targets. */
class Model {
  k: number; cap: [number, number]; side: number[]; fixed: ItemMod[]
  desOnly: boolean[]; maxCrafted: number
  /** Targets that change how many mods fit ("+1 Suffix Modifier allowed"): the side and by how many. */
  private readonly extra: ([side: number, by: number] | null)[]
  readonly uses: { use: Use; cost: number; run: (s: State, real: ItemMod[] | null) => Dist | null }[] = []
  private infos = new Map<string, Info>()
  ds: Dataset; item: Item; targets: ModDef[]
  private readonly gone: ReadonlySet<ItemMod>; private readonly exact: boolean
  /** The Mark of the Abyssal Lord on the item, and whether it is one of the mods that have to go. */
  private readonly mark: { goes: boolean; crafted: boolean }
  /**
   * The useless mods of the item, highest level first. Omen of Whittling takes a target before one with a higher level, and one with a lower level
   * before any new mod. If it did take a target, none of the useless ones that are left is lower, so all of them count from then on.
   * null: they aren't counted, because the plan doesn't use the omen; it would make the plan several times as big.
   */
  private readonly known: ItemMod[] | null
  private readonly least: number
  /** Targets that the desecrated mod on the item blocks. */
  private desBlk = 0
  /** Side of the mods that can block a target. The other one for targets with a twin there (the Mark of the Abyssal Lord can be a prefix or a suffix). */
  private readonly from: number[]
  /** Targets whose twin is Crafted: with the twin, the Crafted mod goes too. */
  private readonly craftedTwin: boolean[]
  constructor(ds: Dataset, item: Item, targets: ModDef[], actions: Action[], price: PriceOf, o: Pick<RouteOptions, 'gone' | 'exact'> & { levels?: boolean } = {}) {
    this.ds = ds; this.item = item; this.targets = targets; this.exact = !!o.exact
    // A mod in the way of a target has to go anyway, so only the others are counted.
    this.gone = new Set((o.gone ?? []).map((i) => item.mods[i]!).filter((m) => m && !targets.some((t) => m.def?.g.some((g) => t.g.includes(g)))))
    this.mark = { goes: [...this.gone].some(isMark), crafted: affixes(item).some((m) => isMark(m) && m.crafted) }
    this.known = o.levels ? useless(item, targets) : null
    this.least = Math.min(...targets.map((t) => t.l))
    this.k = targets.length
    this.side = targets.map((t) => ix(t.t!))
    this.fixed = affixes(item).filter((m) => m.fractured && !targets.some((t) => fits(m.def, t)))
    const max = maxSlots(item, canBeRare(item) ? 'Rare' : 'Magic')
    this.cap = [max.p - this.fixed.filter((m) => m.affix === 'p').length, max.s - this.fixed.filter((m) => m.affix === 's').length]
    this.extra = targets.map((t) => { const x = extraPlaces(t); return x && [ix(x[0]), x[1]] })
    for (const [i, x] of this.extra.entries()) if (x && affixes(item).some((m) => fits(m.def, targets[i]!))) this.cap[x[0]]! -= x[1]
    this.maxCrafted = 1 + item.runes.filter((l) => l === 'Can have 1 additional Crafted Modifier').length
    const pool = poolOf(ds, item), easy = new Set([...normalPool(ds, item).map(([i]) => i), ...pool.guaranteed.map(([, i]) => i)].map((i) => ds.mods[i]!))
    this.desOnly = targets.map((t) => ![...easy].some((m) => fits(m, t)))
    const twins = targets.map((t) => pool.guaranteed.filter(([, i]) => ds.mods[i]!.t !== t.t && ds.mods[i]!.g.some((g) => t.g.includes(g))).map(([n]) => n))
    this.from = targets.map((t, i) => (twins[i]!.length ? 1 - ix(t.t!) : ix(t.t!)))
    this.craftedTwin = twins.map((l) => l.some((n) => /\bCrafted\b/.test(ds.currencies[n]?.d ?? '')))
    this.build(actions, price)
  }

  done(s: State): boolean { return s.had === (1 << this.k) - 1 && !s.bad[0] && !s.bad[1] && !s.bd && (!this.exact || s.j[0] + s.j[1] === 0) }
  capOf(s: State, a: number): number { return s.r === 2 ? this.extra.reduce((c, x, i) => (x && x[0] === a && s.had >> i & 1 ? c + x[1] : c), this.cap[a]!) : s.r === 1 ? Math.min(1, this.cap[a]!) : 0 }
  hadOn(s: State, a: number): number { let c = 0; for (let i = 0; i < this.k; i++) if (s.had >> i & 1 && this.side[i] === a) c++; return c }
  open(s: State, a: number): boolean { return this.hadOn(s, a) + s.j[a]! < this.capOf(s, a) }

  /** Weights of the pool: totals per side, the targets (t) and the lower tiers that block them (g). */
  info(min: number, had: number): Info {
    const key = `${min}|${had}`, old = this.infos.get(key)
    if (old) return old
    const keep = [...this.fixed, ...this.targets.filter((_, i) => had >> i & 1).map(ghost)]
    const out: Info = { w: [0, 0], t: this.targets.map(() => 0), g: this.targets.map(() => 0) }
    for (const r of rollable(this.ds, this.item, { keep, rarity: 'Rare', ignoreSlots: true, ...(min ? { minLevel: min } : {}) })) {
      out.w[ix(r.mod.t!)]! += r.w
      this.targets.forEach((t, i) => { if (had >> i & 1) return; if (fits(r.mod, t)) out.t[i]! += r.w; else if (r.mod.g.some((g) => t.g.includes(g))) out.g[i]! += r.w })
    }
    this.infos.set(key, out)
    return out
  }

  add(dist: Dist, min: number, only?: Affix): Dist {
    const out: Dist = []
    for (const [p, s] of dist) {
      const info = this.info(min, s.had), w: [number, number] = [0, 0], gain: [number, number][] = []
      for (const a of [0, 1]) {
        if ((only && ix(only) !== a) || !this.open(s, a)) continue
        let side = info.w[a]!, junk = side
        for (let i = 0; i < this.k; i++) if (this.side[i] === a && !(s.had >> i & 1)) { junk -= info.t[i]!; if (s.blk >> i & 1) side -= info.t[i]! + info.g[i]! }
        for (let i = 0; i < this.k; i++) if (this.side[i] === a && !(s.had >> i & 1) && !(s.blk >> i & 1) && info.t[i]) {
          const loose = s.j[a]! - this.blockers(s, a), x = info.t[i]! * (junk > 0 ? (1 - info.g[i]! / junk) ** loose : 1)
          gain.push([i, x])
        }
        w[a] = Math.max(0, side)
      }
      const total = w[0] + w[1]
      if (total <= 0) { out.push([p, s]); continue }
      const hit: [number, number] = [0, 0]
      for (const [i, x] of gain) { hit[this.side[i]! as 0 | 1] += x; out.push([p * x / total, { ...s, had: s.had | 1 << i }]) }
      for (const a of [0, 1] as const) { const x = w[a] - hit[a]; if (x > 1e-9) out.push([p * x / total, this.junk(s, a, 1)]) }
    }
    return out
  }
  blockers(s: State, a: number): number { let c = 0; for (let i = 0; i < this.k; i++) if (s.blk >> i & 1 && this.from[i] === a) c++; return c }
  junk(s: State, a: number, d: number): State { const j: [number, number] = [s.j[0], s.j[1]]; j[a]! += d; return { ...s, j, hi: this.fewer(s, a, Math.max(0, s.hi[a]! - j[a]!)) } }
  private fewer(s: State, a: number, by: number): [number, number] { const hi: [number, number] = [s.hi[0], s.hi[1]]; hi[a]! -= by; return hi }

  private isKnown(m: ItemMod): boolean { return !m.fractured && !!this.known?.some((k) => k.def === m.def) }

  lose(s: State, i: number, p: number): Dist {
    // Which one was desecrated or crafted has to be known: else the plan would hope that it goes with any other one, and throw good mods away for that
    return [[p, { ...s, had: s.had & ~(1 << i), des: s.des === 4 + i ? 0 : s.des, crafted: s.crafted === 3 + i ? 0 : s.crafted }]]
  }
  dropJunk(s: State, a: number, p: number): Dist {
    const out = this.dropAny(s, a, p), n = s.j[a]!, hi = s.hi[a]!
    return hi ? out.flatMap(([q, x]): Dist => [[q * hi / n, { ...x, hi: this.fewer(s, a, 1) }], ...(hi < n ? [[q * (1 - hi / n), { ...x, hi: s.hi }] as [number, State]] : [])]) : out
  }
  private dropAny(s: State, a: number, p: number): Dist {
    const n = s.j[a]!, out: Dist = []
    if (!n) return out
    const base = this.junk(s, a, -1), marked = s.des === 2 + a ? 1 : 0, own = marked ? this.desBlk : 0, blocked: number[] = []
    for (let i = 0; i < this.k; i++) if ((s.blk & ~own) >> i & 1 && this.from[i] === a) blocked.push(i)
    let rest = n
    if (marked) { out.push([p / n, this.unmark(base)]); rest-- }
    const marks = s.mk === 1 + a && rest > 0
    if (marks) { out.push([p / n, this.noMark(s)]); rest-- }
    for (const i of blocked) if (rest > 0) { out.push([p / n, { ...base, blk: s.blk & ~(1 << i), crafted: s.crafted === 1 + a && this.craftedTwin[i] ? 0 : s.crafted }]); rest-- }
    const bad = Math.min(rest, s.bad[a]! - Number(marks && this.mark.goes)), all = rest
    // The crafted one is among these, if it isn't the mark or a twin of a target
    const some = (x: number, to: State) => { if (s.crafted !== 1 + a || (marks && this.mark.crafted) || blocked.some((i) => this.craftedTwin[i])) out.push([x, to]); else { out.push([x / all, { ...to, crafted: 0 }]); if (all > 1) out.push([x * (1 - 1 / all), to]) } }
    if (bad > 0) { some(p * bad / n, this.less(base, a)); rest -= bad }
    if (rest > 0) some(p * rest / n, base)
    return out
  }
  /** The Mark of the Abyssal Lord is gone. */
  noMark(s: State): State { const a = s.mk - 1, next = this.junk(s, a, -1); return { ...(this.mark.goes ? this.less(next, a) : next), mk: 0, crafted: s.crafted === 1 + a && this.mark.crafted ? 0 : s.crafted } }
  /** The useless desecrated mod is gone. */
  unmark(s: State): State { return { ...s, des: 0, bd: false, blk: s.blk & ~this.desBlk } }
  less(s: State, a: number): State { const bad: [number, number] = [s.bad[0], s.bad[1]]; bad[a]! -= 1; return { ...s, bad } }

  /** Results of removing a mod. On the real item, which mods can be removed comes from the rule of the currency itself. */
  drop(s: State, real: ItemMod[] | null, only?: Affix): Dist {
    if (real) return real.flatMap((m): Dist => this.without(s, m, 1 / real.length))
    const out: Dist = []
    let n = 0
    const t: number[] = []
    for (let i = 0; i < this.k; i++) if (s.had >> i & 1 && s.f !== i + 1 && (!only || this.side[i] === ix(only))) { t.push(i); n++ }
    const j = [0, 1].map((a) => (!only || ix(only) === a ? s.j[a]! : 0)); n += j[0]! + j[1]!
    if (!n) return out
    for (const i of t) out.push(...this.lose(s, i, 1 / n))
    for (const a of [0, 1]) out.push(...this.dropJunk(s, a, j[a]! / n))
    return out
  }
  without(s: State, m: ItemMod, p: number): Dist {
    const i = this.targets.findIndex((t) => fits(m.def, t))
    if (i >= 0) return [[p, { ...s, had: s.had & ~(1 << i), des: m.desecrated ? 0 : s.des, crafted: m.crafted ? 0 : s.crafted }]]
    const a = ix(m.affix!), left = this.junk(s, a, -1), next = !this.gone.has(m) ? left : m.desecrated ? { ...left, bd: false } : this.less(left, a)
    let blk = s.blk
    this.targets.forEach((t, n) => { if (m.def?.g.some((g) => t.g.includes(g))) blk &= ~(1 << n) })
    return [[p, { ...next, blk, des: m.desecrated ? 0 : s.des, crafted: m.crafted ? 0 : s.crafted, mk: isMark(m) ? 0 : s.mk, hi: this.isKnown(m) ? this.fewer(s, a, Math.min(1, s.hi[a]!)) : s.hi }]]
  }
  /** Omen of Whittling: the mod with the lowest required level is removed. */
  whittle(s: State, real: ItemMod[] | null): Dist {
    if (real) return this.drop(s, real)
    const t = this.targets.map((m, i) => [i, m.l] as const).filter(([i]) => s.had >> i & 1 && s.f !== i + 1), n = s.j[0] + s.j[1]
    if (!t.length) return this.drop(s, null)
    const low = t.reduce((a, b) => (b[1] < a[1] ? b : a))
    if (!n) return this.lose(s, low[0], 1)
    // Of some the level is known, or at least that it is too high (Infinity). The lowest of these goes only if none of the others is lower
    const least = [0, 1].map((a) => (s.hi[a] ? this.known?.filter((m) => ix(m.affix!) === a && (!s.up || m.def!.l >= this.least))[s.hi[a]! - 1]?.def!.l ?? Infinity : Infinity)), side = least[1]! < least[0]! ? 1 : 0, sure = least[side]! < low[1]
    const rest = [s.j[0] - s.hi[0], s.j[1] - s.hi[1]], others = rest[0]! + rest[1]!, p = 1 - (1 - this.below(Math.min(least[side]!, low[1]))) ** others, out: Dist = []
    if (p > 0) for (const a of [0, 1]) if (rest[a]) out.push(...this.dropAny(s, a, p * rest[a]! / others).map(([q, x]): [number, State] => [q, { ...x, hi: s.hi }]))
    if (p < 1) out.push(...(sure ? this.dropAny(s, side, 1 - p).map(([q, x]): [number, State] => [q, { ...x, hi: this.fewer(s, side, 1) }]) : this.lose(this.known ? { ...s, hi: [s.j[0], s.j[1]], up: true } : s, low[0], 1 - p)))
    return out
  }
  private levels: [number, number][] | null = null
  /** Share of random mods that are below this level (counted as if they came from orbs with a minimum level of 50). */
  below(level: number): number {
    this.levels ??= rollable(this.ds, this.item, { keep: this.fixed, rarity: 'Rare', ignoreSlots: true, minLevel: 50 }).map((r) => [r.mod.l, r.p])
    return this.levels.reduce((sum, [l, p]) => sum + (l < level ? p : 0), 0)
  }

  /** Chance that a target is one of the three options in the Well of Souls; every kind counts the same (the game doesn't say). */
  private wells = new Map<string, number[]>()
  well(bone: Bone & { echoes: boolean }, had: number, a: number): number[] {
    const key = `${bone.min}|${bone.altered}|${bone.lord}|${had}|${a}`
    let one = this.wells.get(key)
    if (!one) {
      const taken = [...this.fixed.flatMap((m) => m.def?.g ?? []), ...this.targets.filter((_, i) => had >> i & 1).flatMap((t) => t.g)], odds = [...wellOdds(this.ds, this.item, SIDES[a]!, bone, taken)]
      one = this.targets.map((t, i) => (this.side[i] !== a || had >> i & 1 ? 0 : Math.min(1, odds.reduce((sum, [m, p]) => (fits(m, t) ? sum + p : sum), 0))))
      this.wells.set(key, one)
    }
    return bone.echoes ? one.map((p) => 1 - (1 - p) ** 2) : one
  }
  reveal(s: State, p: number, a: number, bone: Bone & { echoes: boolean }): Dist {
    const odds = this.well(bone, s.had, a).map((x, i) => (s.blk >> i & 1 ? 0 : x)), sum = odds.reduce((x, y) => x + y, 0), any = 1 - odds.reduce((x, y) => x * (1 - y), 1)
    const out: Dist = []
    if (sum > 0) odds.forEach((x, i) => { if (x) out.push([p * any * x / sum, { ...s, had: s.had | 1 << i, des: 4 + i }]) })
    if (any < 1) out.push([p * (1 - any), { ...this.junk(s, a, 1), des: 2 + a }])
    return out
  }

  private build(actions: Action[], price: PriceOf): void {
    const { ds, item } = this, by = new Map(actions.map((a) => [a.name, a])), pool = poolOf(ds, item)
    const use = (name: string, omens: string[], run: (s: State, real: ItemMod[] | null) => Dist | null) => {
      const action = by.get(name), prices = [name, ...omens].map(price)
      if (!action || prices.some((p) => p === null) || omens.some((o) => GONE_OMENS.has(o)) || (action.min && item.ilvl < action.min)) return
      this.uses.push({ use: { action, omens }, cost: prices.reduce<number>((s, p) => s + p!, 0), run })
    }
    const GRADES = ['', 'Greater ', 'Perfect '], min = (n: string) => by.get(n)?.min ?? 0, rare = canBeRare(item)
    for (const g of GRADES) {
      const tr = `${g}Orb of Transmutation`, au = `${g}Orb of Augmentation`, re = `${g}Regal Orb`, ex = `${g}Exalted Orb`, ch = `${g}Chaos Orb`
      use(tr, [], (s) => (s.r === 0 ? this.add([[1, { ...s, r: 1 }]], min(tr)) : null))
      use(au, [], (s) => (s.r === 1 && (this.open(s, 0) || this.open(s, 1)) ? this.add([[1, s]], min(au)) : null))
      if (!rare) continue
      for (const side of [undefined, 'p', 's'] as (Affix | undefined)[]) {
        const o = side === 'p' ? 'Sinistral' : 'Dextral'
        use(re, side ? [`Omen of ${o} Coronation`] : [], (s) => (s.r === 1 ? this.add([[1, { ...s, r: 2 }]], min(re), side) : null))
        const can = (s: State) => s.r === 2 && (side ? this.open(s, ix(side)) : this.open(s, 0) || this.open(s, 1))
        use(ex, side ? [`Omen of ${o} Exaltation`] : [], (s) => (can(s) ? this.add([[1, s]], min(ex), side) : null))
        use(ex, ['Omen of Greater Exaltation', ...(side ? [`Omen of ${o} Exaltation`] : [])], (s) => (can(s) ? this.add(this.add([[1, s]], min(ex), side), min(ex), side) : null))
        use(ch, side ? [`Omen of ${o} Erasure`] : [], (s, real) => { const d = s.r === 2 ? this.drop(s, real, side) : []; return d.length ? this.add(d, min(ch)) : null })
      }
      use(ch, ['Omen of Whittling'], (s, real) => { const d = s.r === 2 ? this.whittle(s, real) : []; return d.length ? this.add(d, min(ch)) : null })
    }
    if (rare) use('Orb of Alchemy', [], (s) => { if (s.r === 2) return null; let d: Dist = [[1, { ...s, r: 2, had: 0, blk: 0, j: [0, 0], des: 0, crafted: 0, bad: [0, 0], bd: false, mk: 0, hi: [0, 0], up: false }]]; for (let i = 0; i < 4; i++) d = merge(this.add(d, 0)); return d })
    for (const side of [undefined, 'p', 's'] as (Affix | undefined)[]) use('Orb of Annulment', side ? [`Omen of ${side === 'p' ? 'Sinistral' : 'Dextral'} Annulment`] : [], (s, real) => { const d = s.r ? this.drop(s, real, side) : []; return d.length ? d : null })
    use('Orb of Annulment', ['Omen of Light'], (s) => (s.des === 2 || s.des === 3 ? [[1, this.unmark(this.junk(s, s.des - 2, -1))]] : null))
    use('Fracturing Orb', [], (s) => {
      if (s.r !== 2 || s.f || this.fixed.length) return null
      const t = this.targets.map((_, i) => i).filter((i) => s.had >> i & 1 && s.des !== 4 + i), junk = s.j[0] + s.j[1] - (s.des === 2 || s.des === 3 ? 1 : 0), n = t.length + junk
      if (n < 4) return null
      return [...t.map((i): [number, State] => [1 / (t.length + junk), { ...s, f: i + 1 }]), ...(junk ? [[junk / (t.length + junk), null as unknown as State] as [number, State]] : [])]
    })
    // Items that are certain to bring one of the targets
    for (const name of new Set(pool.guaranteed.filter(([, i]) => this.targets.some((t) => fits(ds.mods[i]!, t))).map(([n]) => n))) {
      const sure = pool.guaranteed.filter(([n]) => n === name).map(([, i]) => ds.mods[i]!), text = ds.currencies[name]?.d ?? ''
      const hits = sure.map((m) => this.targets.findIndex((t) => fits(m, t)))
      if (sure.some((m, n) => hits[n]! >= 0 && m.l > item.ilvl)) continue // a guaranteed mod above the item's level is not verified; the plan doesn't rely on it
      const crafted = /\bCrafted\b/.test(text), locks = /\bFractured\b/.test(text)
      const give = (s: State, p: number): Dist => sure.map((m, n): [number, State] => {
        const i = hits[n]!
        return [p / sure.length, i >= 0 ? { ...s, had: s.had | 1 << i, crafted: crafted ? 3 + i : s.crafted, f: locks && !s.f ? i + 1 : s.f } : this.junk(s, ix(m.t!), 1)]
      })
      const clash = (s: State) => hits.some((i) => i >= 0 && ((s.had | s.blk) >> i & 1)) || sure.some((m) => this.targets.some((t, i) => s.had >> i & 1 && t.g.some((g) => m.g.includes(g))))
      if (text.startsWith('Upgrades a Magic')) { if (rare) use(name, [], (s) => (s.r === 1 && !clash(s) ? give({ ...s, r: 2 }, 1) : null)); continue }
      const sides = new Set(sure.map((m) => m.t!)), group = by.get(name)?.group, choice = group === 'Delirium (Emotion)' ? [undefined] : [undefined, 'p', 's'] as (Affix | undefined)[]
      if (sides.size !== 1) {
        // Prefix or suffix, whatever has room after the removal. On the wrong side it blocks the target until it is gone.
        const land = (s: State, p: number): Dist => {
          const free = sure.flatMap((m, n) => (this.open(s, ix(m.t!)) ? [[m, hits[n]!] as const] : []))
          return free.length ? free.map(([m, i]): [number, State] => [p / free.length, i >= 0 ? { ...s, had: s.had | 1 << i, crafted: crafted ? 3 + i : s.crafted, f: locks ? i + 1 : s.f } : locks ? (null as unknown as State) /* locked on the wrong side: it blocks the target for good */ : { ...this.junk(s, ix(m.t!), 1), crafted: crafted ? 1 + ix(m.t!) : s.crafted, blk: this.targets.reduce((b, t, n) => (m.g.some((g) => t.g.includes(g)) ? b | 1 << n : b), s.blk) }]) : [[p, s]]
        }
        for (const side of choice) use(name, side ? [`Omen of ${side === 'p' ? 'Sinistral' : 'Dextral'} Crystallisation`] : [], (s, real) => {
          if (s.r !== 2 || clash(s) || (crafted && s.crafted && this.maxCrafted < 2) || (locks && (s.f || this.fixed.length))) return null
          const d = this.drop(s, real, side)
          return d.length ? d.flatMap(([p, x]) => land(x, p)) : null
        })
        continue
      }
      const a = [...sides][0]!
      for (const side of choice) use(name, side ? [`Omen of ${side === 'p' ? 'Sinistral' : 'Dextral'} Crystallisation`] : [], (s, real) => {
        if (s.r !== 2 || clash(s) || (crafted && s.crafted && this.maxCrafted < 2) || (locks && (s.f || this.fixed.length))) return null
        const full = !this.open(s, ix(a))
        if (full && side && side !== a) return null
        const d = this.drop(s, real, full ? a : side)
        return d.length ? d.flatMap(([p, x]) => give(x, p)) : null
      })
    }
    const bones = actions.filter((x) => x.group === 'Abyss (Desecration)' && !x.run({ ...item, rarity: 'Rare', corrupted: false }).irrelevant)
    const lords = new Set(this.targets.map((t) => LORDS.find(([l]) => t.n.includes(l))).filter(Boolean) as [string, string][])
    // A bone always takes the Mark of the Abyssal Lord away, so one that is wanted has to come after it.
    const mark = this.targets.findIndex((t) => t.g.includes(MARK))
    for (const b of bones) {
      const ancient = b.name.startsWith('Ancient')
      if ((ancient && item.ilvl < 40) || (b.name.startsWith('Gnawed') && item.ilvl > 64)) continue
      for (const side of [undefined, 'p', 's'] as (Affix | undefined)[]) for (const lord of [null, ...(b.omens.includes('Omen of the Liege') ? lords : [])]) for (const echoes of [false, true]) {
        const bone = { min: ancient ? 40 : 0, altered: b.name.startsWith('Altered'), lord: lord?.[0] ?? null, echoes }
        use(b.name, [...(side ? [`Omen of ${side === 'p' ? 'Sinistral' : 'Dextral'} Necromancy`] : []), ...(lord ? [lord[1]] : []), ...(echoes ? ['Omen of Abyssal Echoes'] : [])], (s, real) => {
          if (s.r !== 2 || s.des || (mark >= 0 && (s.had | s.blk) >> mark & 1)) return null
          const open = SIDES.filter((a) => (!side || a === side) && this.open(s, ix(a)))
          if (s.mk) { // the mark goes, and the new mod takes its place
            const on = side ? ix(side) : s.mk - 1
            return on !== s.mk - 1 && !open.length ? null : this.reveal(this.noMark(s), 1, on, bone)
          }
          if (open.length) return open.flatMap((a) => this.reveal(s, 1 / open.length, ix(a), bone))
          if (real) return real.flatMap((m) => this.without(s, m, 1 / real.length).flatMap(([p, x]) => this.reveal(x, p, ix(side ?? m.affix!), bone)))
          return SIDES.filter((a) => !side || a === side).flatMap((a) => {
            const d = this.drop(s, null, a), share = side ? 1 : this.removables(s, ix(a)) / (this.removables(s, 0) + this.removables(s, 1) || 1)
            return d.flatMap(([p, x]) => this.reveal(x, p * share, ix(a), bone))
          })
        })
      }
    }
  }
  removables(s: State, a: number): number { return this.hadOn(s, a) + s.j[a]! - (s.f && this.side[s.f - 1] === a ? 1 : 0) }

  key(s: State): number { return (((((((((((((s.r * 64 + s.had) * 64 + s.blk) * 5 + s.j[0]) * 5 + s.j[1]) * 10 + s.des) * 9 + s.crafted) * 8 + s.f) * 4 + s.bad[0]) * 4 + s.bad[1]) * 2 + Number(s.bd)) * 3 + s.mk) * 5 + s.hi[0]) * 5 + s.hi[1]) * 2 + Number(s.up) }
  /** State of the real item. */
  start(item = this.item): State {
    const s: State = { r: item.rarity === 'Rare' ? 2 : item.rarity === 'Magic' ? 1 : 0, had: 0, blk: 0, j: [0, 0], des: 0, crafted: 0, f: 0, bad: [0, 0], bd: false, mk: 0, hi: SIDES.map((a) => affixes(item).filter((m) => m.affix === a && this.isKnown(m)).length) as [number, number], up: false }
    for (const m of affixes(item)) {
      if (this.fixed.includes(m)) continue
      const i = this.targets.findIndex((t) => fits(m.def, t))
      if (i >= 0) { s.had |= 1 << i; if (m.fractured) s.f = i + 1; if (m.desecrated) s.des = 4 + i; if (m.crafted) s.crafted = 3 + i }
      else { s.j[ix(m.affix!)]!++; if (isMark(m) && !this.targets.some((t) => t.g.includes(MARK))) s.mk = 1 + ix(m.affix!); if (m.desecrated) s.des = 2 + ix(m.affix!); if (this.gone.has(m)) { if (m.desecrated) s.bd = true; else s.bad[ix(m.affix!)]!++ } this.targets.forEach((t, n) => { if (m.def?.g.some((g) => t.g.includes(g))) { s.blk |= 1 << n; if (m.desecrated && item === this.item) this.desBlk |= 1 << n } }) }
      if (m.crafted && i < 0) s.crafted = 1 + ix(m.affix!)
    }
    s.blk &= ~s.had
    return s
  }
}
const merge = (d: Dist): Dist => { const by = new Map<string, [number, State]>(); for (const [p, s] of d) { const k = `${s.r}|${s.had}|${s.blk}|${s.j}|${s.des}|${s.crafted}|${s.f}|${s.bad}|${s.bd}|${s.mk}|${s.hi}|${s.up}`, o = by.get(k); o ? (o[0] += p) : by.set(k, [p, s]) } return [...by.values()] }

/** Packed table of state changes, and its solution. */
interface Edge { u: number; /** With the effort. */ cost: number; stay: number; to: Int32Array; p: Float64Array }
interface Graph { model: Model; states: State[]; edges: Edge[][]; goal: Uint8Array }

function explore(model: Model, first: State, real: boolean): Graph {
  const states: State[] = [], index = new Map<number, number>(), edges: Edge[][] = []
  const at = (s: State): number => { const k = model.key(s); let i = index.get(k); if (i === undefined) { i = states.length; index.set(k, i); states.push(s) } return i }
  // The real item gets its own row: for the first step, the removal rule (Whittling for example) looks at the real mods of the item.
  if (real) states.push(first)
  else at(first)
  const mods = real ? affixes(model.item) : null
  for (let n = 0; n < states.length; n++) {
    const s = states[n]!, out: Edge[] = []
    if (!model.done(s)) model.uses.forEach((x, u) => {
      let gone: ItemMod[] | null = null
      if (n === 0 && mods?.length) { const o = x.use.action.run(model.item, new Set(x.use.omens)); if (o.blocked) return; gone = o.removes.length ? o.removes.map((r) => r.mod) : null }
      const d = x.run(s, gone)
      if (!d) return
      const sum = new Map<number, number>()
      for (const [p, t] of d) if (p > 0) { const i = t ? at(t) : DEAD; sum.set(i, (sum.get(i) ?? 0) + p) }
      const stay = sum.get(n) ?? 0
      if (stay > 1 - 1e-9) return
      sum.delete(n)
      out.push({ u, cost: (x.cost + EFFORT) / (1 - stay), stay, to: Int32Array.from(sum.keys()), p: Float64Array.from([...sum.values()].map((p) => p / (1 - stay))) })
    })
    edges.push(out)
  }
  return { model, states, edges, goal: Uint8Array.from(states, (s) => Number(model.done(s))) }
}

interface Solution { v: Float64Array; b: Float64Array; best: Int32Array; lambda: number; /** Cost without the effort, and the number of uses. */ money: number; uses: number; bases: number }
const RESTART = -2, NONE = -1

/** Expected value with the chosen moves: (I - P) x = c. GMRES; the preconditioner is one Gauss-Seidel pass in the order of progress. */
function evaluate(g: Graph, best: Int32Array, c: Float64Array, x: Float64Array): void {
  const n = c.length, M = 40, start = new Int32Array(n + 1), to: number[] = [], pr: number[] = []
  for (let s = 0; s < n; s++) { if (best[s]! >= 0) { const e = g.edges[s]![best[s]!]!; e.to.forEach((t, i) => { if (t >= 0) { to.push(t); pr.push(e.p[i]!) } }) } start[s + 1] = to.length }
  const T = Int32Array.from(to), P = Float64Array.from(pr)
  const apply = (v: Float64Array, out: Float64Array) => { for (let s = 0; s < n; s++) { let y = v[s]!; for (let i = start[s]!, z = start[s + 1]!; i < z; i++) y -= P[i]! * v[T[i]!]!; out[s] = y } }
  const pre = (v: Float64Array, out: Float64Array) => { for (let s = n - 1; s >= 0; s--) { let y = v[s]!; for (let i = start[s]!, z = start[s + 1]!; i < z; i++) if (T[i]! > s) y += P[i]! * out[T[i]!]!; out[s] = y } }
  const norm = (a: Float64Array) => { let t = 0; for (let i = 0; i < n; i++) t += a[i]! * a[i]!; return Math.sqrt(t) }
  const stop = 1e-9 * norm(c), V = Array.from({ length: M + 1 }, () => new Float64Array(n)), z = new Float64Array(n), w = new Float64Array(n)
  for (let cycle = 0; cycle < 25; cycle++) {
    apply(x, w); const r = V[0]!; for (let i = 0; i < n; i++) r[i] = c[i]! - w[i]!
    const size = norm(r); if (!(size > stop)) return
    for (let i = 0; i < n; i++) r[i] = r[i]! / size
    const H: number[][] = [], cs: number[] = [], sn: number[] = [], e = [size]
    let k = 0
    for (; k < M && Math.abs(e[k]!) > stop; k++) {
      pre(V[k]!, z); apply(z, w)
      const h: number[] = []
      for (let i = 0; i <= k; i++) { const q = V[i]!; let d = 0; for (let m = 0; m < n; m++) d += w[m]! * q[m]!; h.push(d); for (let m = 0; m < n; m++) w[m] = w[m]! - d * q[m]! }
      const tail = norm(w), next = V[k + 1]!
      for (let m = 0; m < n; m++) next[m] = tail ? w[m]! / tail : 0
      for (let i = 0; i < k; i++) { const a = h[i]!, b = h[i + 1]!; h[i] = cs[i]! * a + sn[i]! * b; h[i + 1] = -sn[i]! * a + cs[i]! * b }
      const d = Math.hypot(h[k]!, tail) || 1e-300
      cs.push(h[k]! / d); sn.push(tail / d); h[k] = d
      e.push(-sn[k]! * e[k]!); e[k] = cs[k]! * e[k]!
      H.push(h)
    }
    const y = new Array<number>(k).fill(0)
    for (let i = k - 1; i >= 0; i--) { let t = e[i]!; for (let m = i + 1; m < k; m++) t -= H[m]![i]! * y[m]!; y[i] = t / H[i]![i]! }
    w.fill(0); for (let i = 0; i < k; i++) { const q = V[i]!; for (let m = 0; m < n; m++) w[m] = w[m]! + y[i]! * q[m]! }
    pre(w, z); for (let m = 0; m < n; m++) x[m] = x[m]! + z[m]!
  }
}

/**
 * Policy iteration. If base is given, the cost of dropping the item (lambda) comes out of the solution itself: a new white base + the
 * average cost from the start. If it isn't, it is a fixed penalty.
 */
function solve(g: Graph, lambda: number, base: number | null): Solution {
  const n = g.states.length, best = new Int32Array(n).fill(RESTART), v = new Float64Array(n), b = new Float64Array(n), a = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n)
  for (let s = 0; s < n; s++) if (g.goal[s]) best[s] = NONE
  for (let round = 0; round < 80; round++) {
    for (let s = 0; s < n; s++) { const e = best[s]! >= 0 ? g.edges[s]![best[s]!]! : null; c[s] = e ? e.cost : 0; let x = best[s] === RESTART ? 1 : 0; if (e) for (let i = 0; i < e.to.length; i++) if (e.to[i]! < 0) x += e.p[i]!; d[s] = x }
    evaluate(g, best, c, a); evaluate(g, best, d, b)
    if (base !== null && b[0]! < 1 - 1e-9) lambda = (base + a[0]!) / (1 - b[0]!)
    for (let s = 0; s < n; s++) v[s] = a[s]! + b[s]! * lambda
    let moved = false
    for (let s = n - 1; s >= 0; s--) {
      if (g.goal[s]) continue
      let low = v[s]! * (1 - 1e-6) - 1e-9, pick = best[s]!
      if (lambda < low) { low = lambda; pick = RESTART }
      const l = g.edges[s]!
      for (let i = 0; i < l.length; i++) if (i !== best[s]) { const e = l[i]!; let x = e.cost; for (let k = 0; k < e.to.length && x < low; k++) x += e.p[k]! * (e.to[k]! < 0 ? lambda : v[e.to[k]!]!); if (x < low) { low = x; pick = i } }
      if (pick !== best[s]) { best[s] = pick; moved = true }
    }
    if (!moved) break
  }
  // With the same moves, only the money and only the count
  const only = (f: (e: Edge) => number) => { const x = new Float64Array(n); for (let s = 0; s < n; s++) c[s] = best[s]! >= 0 ? f(g.edges[s]![best[s]!]!) : 0; evaluate(g, best, c, x); return x[0]! }
  const bases = base === null ? 0 : 1 / Math.max(1e-12, 1 - b[0]!), runs = base === null ? 1 : bases
  const uses = only((e) => 1 / (1 - e.stay)) * runs
  return { v, b, best, lambda, uses, bases, money: only((e) => e.cost - EFFORT / (1 - e.stay)) * runs + bases * ((base ?? FETCH) - FETCH) }
}

/** A white item on the same base, the one you'd buy: without the runes in this one, which can change what fits on it. */
export const white = (item: Item): Item => ({ ...item, rarity: 'Normal', runes: item.rarity === 'Normal' ? item.runes : [], mods: item.mods.filter((m) => !m.affix), corrupted: false, sanctified: false, mirrored: false })
/** Average cost from a white base (with the price of the base); null if it can't be found. */
function fromWhite(g: Graph, base: number): Solution | null {
  for (let cap = 1e5; cap < 1e9; cap *= 100) { const sol = solve(g, cap, base + FETCH); if (sol.b[0]! < 1 - 1e-9) return sol }
  return null
}
/** Without ever dropping the item at hand. Dropping gets a big penalty; if it is still dropped, the target can't be reached. */
function onlyThis(g: Graph): Solution | null {
  for (let cap = 1e6; cap < 1e10; cap *= 100) { const sol = solve(g, cap, null); if (sol.b[0]! < 1e-7) return sol }
  return null
}

/** The best this item can do when a try can also spoil it for good. */
function byLuck(g: Graph, worth: number | null): Solution | null {
  for (const cap of [worth ?? 0, (worth ?? 0) * 10, 1e5, 1e7]) { if (!cap) continue; const sol = solve(g, cap, null); if (sol.best[0] !== RESTART && sol.b[0]! < 1 - 1e-9) return sol }
  return null
}

/** Does a plan come to use Omen of Whittling? */
function whittles(g: Graph, sol: Solution): boolean {
  const seen = new Set([0])
  for (const s of seen) {
    const e = sol.best[s]! >= 0 ? g.edges[s]![sol.best[s]!]! : null
    if (e && g.model.uses[e.u]!.use.omens.includes('Omen of Whittling')) return true
    e?.to.forEach((t) => { if (t >= 0) seen.add(t) })
  }
  return false
}
/** With more states than this (six targets), working a plan out again with the levels would take up to twenty seconds instead of three. */
const SMALL = 2500
/** The plan with the item at hand. If it uses Omen of Whittling, it is worked out again with the levels of the useless mods. */
function withThis(ds: Dataset, item: Item, targets: ModDef[], actions: Action[], price: PriceOf, o: RouteOptions): { g: Graph; sol: Solution | null } {
  const make = (levels: boolean) => { const m = new Model(ds, item, targets, actions, price, { ...o, levels }), g = explore(m, m.start(), true); return { g, sol: onlyThis(g) } }, quick = make(false)
  return quick.sol && targets.length && quick.g.states.length <= SMALL && whittles(quick.g, quick.sol) ? make(true) : quick
}

export interface RouteOptions {
  /** Price of a white item on the same base, in Exalted. */
  base: number
  /** Places in item.mods of the mods that have to go. Any other useless mod may stay. */
  gone?: number[]
  /** Nothing but the targets may be on it in the end. */
  exact?: boolean
}
export interface Plan { targets: ModDef[]; /** With the item at hand, without ever dropping it. */ keep: Route | null; /** From a white base. */ fresh: Route | null; /** The cheaper of the two. */ better: 'keep' | 'fresh' | null; /** When nothing is certain to work with this item: the best try, and the chance that it works. */ luck?: { route: Route; p: number } }

export function planRoute(ds: Dataset, item: Item, targets: ModDef[], actions: Action[], price: PriceOf, o: RouteOptions): Plan {
  const closed = item.corrupted || item.sanctified || item.mirrored || item.unidentified || item.rarity === 'Unique'
  const out: Plan = { targets, keep: null, fresh: null, better: null }
  const edit = !!o.gone?.length || !!o.exact
  if ((!targets.length && !edit) || targets.length > 6) return out
  let own: Graph | null = null
  if (!closed) {
    const { g, sol } = withThis(ds, item, targets, actions, price, o)
    own = g
    if (sol) out.keep = read(g, sol)
  }
  if (targets.length) { const m = new Model(ds, white(item), targets, actions, price), g = explore(m, m.start(), false), w = fromWhite(g, o.base); if (w) out.fresh = read(g, w) }
  if (own && !out.keep) { const sol = byLuck(own, out.fresh?.cost ?? null); if (sol) out.luck = { route: read(own, sol), p: 1 - sol.b[0]! } }
  out.better = out.keep && (!out.fresh || out.keep.cost <= out.fresh.cost) ? 'keep' : out.fresh ? 'fresh' : null
  return out
}

/** Turns the policy into readable steps along the most likely progress. */
function read(g: Graph, sol: Solution): Route {
  const { model, states, edges } = g, stages: Stage[] = [], seen = new Set<number>()
  const useAt = (s: number): Use | null | 'done' => g.goal[s] ? 'done' : sol.best[s]! >= 0 ? model.uses[edges[s]![sol.best[s]!]!.u]!.use : null
  const list = (had: number) => model.targets.filter((_, i) => had >> i & 1)
  for (let s = 0; !g.goal[s] && stages.length < 16 && !seen.has(s);) {
    seen.add(s)
    if (sol.best[s]! < 0) { stages.push({ use: null, cost: 0, hit: 1, gains: [], also: null, tries: 1, miss: [], have: list(states[s]!.had) }); break }
    const e = edges[s]![sol.best[s]!]!, x = model.uses[e.u]!, from = states[s]!, all = [...e.to].map((t, i) => ({ t, p: e.p[i]! * (1 - e.stay) }))
    const ahead = all.filter((r) => r.t >= 0 && sol.v[r.t]! < sol.v[s]! - 1e-9 && sol.best[r.t] !== RESTART)
    const next = (ahead.length ? ahead : all.filter((r) => r.t >= 0)).reduce((a, r) => (r.p > a.p ? r : a), { t: DEAD, p: 0 })
    const gains = model.targets.flatMap((target, i): Gain[] => { const p = from.had >> i & 1 ? 0 : all.reduce((c, r) => c + (r.t >= 0 && states[r.t]!.had >> i & 1 ? r.p : 0), 0); return p > 0 ? [{ target, p }] : [] })
    const good = ahead.length ? ahead : [next], hit = good.reduce((c, r) => c + r.p, 0)
    const miss: Miss[] = all.filter((r) => !good.includes(r)).map((r): Miss => {
      const to = r.t >= 0 ? states[r.t]! : null
      return { p: r.p, why: !to ? 'dead' : from.had & ~to.had ? 'lost' : to.had !== from.had ? 'other' : to.j[0] + to.j[1] < from.j[0] + from.j[1] ? 'wrong' : 'junk', then: to ? useAt(r.t) : null }
    })
    if (e.stay > 1e-9) miss.push({ p: e.stay, why: 'nothing', then: 'same' })
    const by = new Map<string, Miss>()
    for (const m of miss) { const k = `${m.why}|${m.then === null || typeof m.then === 'string' ? m.then : m.then.action.id + m.then.omens}`, old = by.get(k); old ? (old.p += m.p) : by.set(k, m) }
    const grew = [0, 1].map((a) => good.some((r) => { const to = states[r.t]; return !!to && to.had === from.had && to.j[a]! > from.j[a]! }))
    stages.push({ use: x.use, cost: x.cost, hit, gains, also: grew[0] && grew[1] ? 'any' : grew[0] ? 'p' : grew[1] ? 's' : null, tries: 1 / (1 - e.stay), miss: [...by.values()].sort((a, b) => b.p - a.p), have: next.t >= 0 ? list(states[next.t]!.had) : [] })
    if (next.t < 0) break
    s = next.t
  }
  return { cost: sol.money, uses: sol.uses, bases: sol.bases, stages, states: states.length }
}

/** Asks the plan what to do in any state; used to play it in a real simulation and see if it is right. */
export function followRoute(ds: Dataset, item: Item, targets: ModDef[], actions: Action[], price: PriceOf, o: RouteOptions, fresh: boolean): { cost: number; uses: number; next: (now: Item) => Use | null | 'done' | undefined } | null {
  const from = fresh ? white(item) : item, plan = () => { const m = new Model(ds, from, targets, actions, price), g = explore(m, m.start(), false); return { g, sol: fromWhite(g, o.base) } }, { g, sol } = fresh ? plan() : withThis(ds, item, targets, actions, price, o), m = g.model
  if (!sol) return null
  const at = new Map(g.states.map((s, i) => [m.key(s), i]))
  return { cost: sol.money, uses: sol.uses, next: (now) => {
    const real = m.start(now), find = (x: ReturnType<typeof m.start>) => at.get(m.key(x)) ?? at.get(m.key({ ...x, blk: 0 })) // the plan only has the block by a lower tier as an average
    let s = now === from ? 0 : find(real)
    for (let a = real.hi[0]; s === undefined && a >= 0; a--) for (let b = real.hi[1]; s === undefined && b >= 0; b--) s = find({ ...real, hi: [a, b] }) // and the levels of new mods, too
    return s === undefined ? undefined : g.goal[s] ? 'done' : sol.best[s]! >= 0 ? m.uses[g.edges[s]![sol.best[s]!]!.u]!.use : null
  } }
}
