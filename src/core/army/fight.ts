import type { Element, Kind, Trait, Troop } from './troops.ts'

/**
 * Plays a battle of Conquerors of Wraeclast without the player: two armies in two rows of four, row I towards the enemy. The game shows what a
 * troop has and does, but not how fast it strikes, whom it goes for first or how long a daze lasts. Those are guesses, so a battle is never played
 * once: every guess is a set of Rules, and what counts is how many of the sets an army wins with (plan.ts).
 */
export interface Stack { t: Troop; n: number }
/** Eight places: row I from left to right, then row II, as the battlefield shows them. Place 1 of an army stands across from place 1 of the other. */
export type Army = readonly (Stack | null)[]
export const PLACES = 8, COLUMNS = 4

/** One guess at what the game doesn't tell. */
export interface Rules {
  /** How fast a troop strikes, next to the others. */
  pace: (id: string) => number
  /** Turns until the front rows meet. Ranged troops shoot from the start. */
  approach: number
  /** How many of a melee stack can reach the enemy at once, as long as it isn't larger than a crowd. */
  wide: number
  /** From this size on a stack fights like a crowd: twice as many soldiers also have twice as many of them in front. Otherwise an army of thousands would never get to strike. */
  crowd: number
  /** What a melee stack in row II does while someone stands in front of it (1: as much as in front). */
  behind: number
  /** How much a troop prefers the nearest enemy (0: it goes for all of them alike). */
  near: number
  /** The same for ranged troops, which can shoot over the front row. */
  far: number
  /** Share of its turns a dazed troop loses at most. */
  daze: number
  /** Extra damage of a melee troop that is empowered with an element. */
  given: number
  /** What a healer gives back for each point of its damage. */
  heal: number
  /** 1: a stack loses its soldiers one by one; less: the damage is spread and they fall late. */
  fall: number
}
export interface Outcome {
  win: boolean
  /** Share of every stack that fell. */
  lost: number[]; enemyLost: number[]
  /** Share of the life that is left, of all stacks together. */
  left: number; enemyLeft: number
}

const row = (i: number) => (i < COLUMNS ? 0 : 1), col = (i: number) => i % COLUMNS
const beside = (i: number, j: number) => Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1
const inLine = (i: number, j: number) => i !== j && (row(i) === row(j) || col(i) === col(j))
/** Heal by what the game says about them; it isn't in the list of what they do. */
const HEALERS = new Set(['Ezomyte/PictShaman', 'Ezomyte/PictShamanUpgrade'])
const AGAINST: [Trait, Kind][] = [['vsHuman', 'Human'], ['vsBeast', 'Beast'], ['vsUndead', 'Undead'], ['vsGargantuan', 'Gargantuan'], ['vsLightweight', 'Lightweight']]
const ELEMENTS: Element[] = ['fire', 'cold', 'lightning']

interface Side {
  on: boolean[]; /** Life of one, damage of one in a turn. */ life: Float64Array; hit: Float64Array
  /** Elements a melee troop is given by the one next to it. */ given: (Element | null)[]
  /** Where it takes less physical damage because of the troop behind it. */ thin: boolean[]
}
function ready(a: Army, other: Army, rules: Rules, enemy: boolean): Side {
  const on = Array.from({ length: PLACES }, (_, i) => !!a[i] && a[i]!.n > 0), life = new Float64Array(PLACES), hit = new Float64Array(PLACES), given: (Element | null)[] = Array(PLACES).fill(null), thin: boolean[] = Array(PLACES).fill(false)
  const has = (i: number, x: Trait) => on[i]! && a[i]!.t.has.includes(x), places = on.flatMap((o, i) => (o ? [i] : []))
  const vampires = places.filter((i) => has(i, 'vampiric')).length
  for (const i of places) {
    const t = a[i]!.t, next = places.filter((j) => beside(i, j)), line = places.filter((j) => inLine(i, j))
    let l = t.l, d = t.d * rules.pace(t.id)
    if (has(i, 'twice')) d *= 2
    if (next.some((j) => has(j, 'endurance'))) l *= 1.5
    if (line.some((j) => has(j, 'inspires'))) d *= 1.5
    const back = i < COLUMNS ? i + COLUMNS : -1
    if (back >= 0 && has(back, 'invigorates')) d *= 2
    if (back >= 0 && has(back, 'frontIntangible')) thin[i] = true
    if (has(i, 'vampiric') && !enemy) { l *= 1 + 0.2 * (vampires - 1); d *= 1 + 0.2 * (vampires - 1) }
    if (has(i, 'alone') && !next.length) { l *= 2; d *= 2 }
    if ([col(i), col(i) + COLUMNS].some((j) => other[j] && other[j]!.n > 0 && other[j]!.t.has.includes('siphons'))) l *= 0.5
    if (!t.ranged) given[i] = next.some((j) => has(j, 'givesFire')) ? 'fire' : next.some((j) => has(j, 'givesLightning')) ? 'lightning' : null
    life[i] = l; hit[i] = d
  }
  return { on, life, hit, given, thin }
}

/** How much of a hit of a arrives at d. */
function through(a: Troop, given: Element | null, d: Troop, thin: boolean, noShield: boolean, rules: Rules): number {
  const against = (e: Element) => (d.weak?.includes(e) ? 2 : d.strong?.includes(e) ? 0.5 : 1), own = ELEMENTS.find((e) => a.has.includes(e))
  let m = 1
  for (const [x, k] of AGAINST) if (a.has.includes(x) && d.kinds.includes(k)) m *= 2
  if (a.ranged && d.has.includes('shield') && !noShield) m *= 0.25
  const extra = given ? rules.given * against(given) : 0
  if (own) return m * (against(own) + extra)
  if (a.has.includes('unholy')) return d.has.includes('noUnholy') ? 0 : m
  return m * ((d.has.includes('intangible') || thin ? 0.1 : d.has.includes('sturdy') ? 0.5 : 1) + extra)
}

const TURNS = 150
export function fight(own: Army, enemy: Army, rules: Rules): Outcome {
  const armies = [own, enemy], sides = [ready(own, enemy, rules, false), ready(enemy, own, rules, true)]
  /** Life of every stack now and at the start. */
  const now = [new Float64Array(PLACES), new Float64Array(PLACES)], full = [new Float64Array(PLACES), new Float64Array(PLACES)]
  for (let s = 0; s < 2; s++) for (let i = 0; i < PLACES; i++) if (sides[s]!.on[i]) full[s]![i] = now[s]![i] = sides[s]!.life[i]! * armies[s]![i]!.n
  // What a hit does only changes when a troop that breaks shields falls; it is counted once
  const pass = [0, 1].map((s) => { const a = armies[s]!, d = armies[1 - s]!, A = sides[s]!, D = sides[1 - s]!, m = new Float64Array(PLACES * PLACES)
    const breaks = [0, 1, 2, 3].map((c) => A.on[c]! && a[c]!.t.has.includes('noShields'))
    for (let i = 0; i < PLACES; i++) if (A.on[i]) for (let j = 0; j < PLACES; j++) if (D.on[j]) m[i * PLACES + j] = through(a[i]!.t, A.given[i]!, d[j]!.t, D.thin[j]!, j < COLUMNS && breaks[j]!, rules)
    return m })
  const aim = [new Float64Array(PLACES * PLACES), new Float64Array(PLACES * PLACES)], power = [new Float64Array(PLACES), new Float64Array(PLACES)]
  /** Whom every stack goes for, until the next one falls. */
  const target = () => {
    for (let s = 0; s < 2; s++) {
      const a = armies[s]!, there = now[1 - s]!, w = aim[s]!
      w.fill(0)
      for (let i = 0; i < PLACES; i++) {
        if (now[s]![i]! <= 0) continue
        const t = a[i]!.t, far = t.has.includes('farFirst'), ranged = !!t.ranged || far
        let sum = 0
        for (let j = 0; j < PLACES; j++) {
          if (there[j]! <= 0) continue
          const back = j >= COLUMNS, covered = back && there[j - COLUMNS]! > 0
          if (covered && !ranged) continue // the front row is in the way
          const away = Math.abs(col(i) - col(j)) + (far ? (back ? 0 : 3) : back ? 1 : 0)
          sum += w[i * PLACES + j] = Math.exp(-(ranged ? rules.far : rules.near) * away)
        }
        if (!sum) for (let j = 0; j < PLACES; j++) if (there[j]! > 0) sum += w[i * PLACES + j] = 1
        for (let j = 0; j < PLACES; j++) w[i * PLACES + j]! /= sum
      }
    }
  }
  const alive = (s: number) => { let n = 0; for (const x of now[s]!) n += x; return n }, start = [alive(0), alive(1)]
  target()
  const hurt = [new Float64Array(PLACES), new Float64Array(PLACES)], slow = [new Float64Array(PLACES), new Float64Array(PLACES)]
  let ends = -1
  for (let turn = 0; turn < TURNS && ends < 0; turn++) {
    for (let s = 0; s < 2; s++) { slow[s]!.fill(0); hurt[s]!.fill(0) }
    for (let s = 0; s < 2; s++) for (let i = 0; i < PLACES; i++) {
      if (now[s]![i]! <= 0) { power[s]![i] = 0; continue }
      const x = armies[s]![i]!, share = now[s]![i]! / full[s]![i]!, n = x.n * share ** rules.fall
      power[s]![i] = n
      const close = x.t.has.includes('dazesClose'), far = x.t.has.includes('dazesFar')
      if (close || far) for (let j = 0; j < PLACES; j++) {
        const y = armies[1 - s]![j]
        if (!y || now[1 - s]![j]! <= 0 || y.t.has.includes('noDaze') || (far ? j < COLUMNS && now[1 - s]!.some((l, k) => k >= COLUMNS && l > 0) : j >= COLUMNS && now[1 - s]![j - COLUMNS]! > 0)) continue
        slow[1 - s]![j]! += rules.daze * Math.min(1, 4 * n / Math.max(1, y.n)) / (1 + Math.abs(col(i) - col(j)))
      }
    }
    for (let s = 0; s < 2; s++) for (let i = 0; i < PLACES; i++) {
      let n = power[s]![i]!
      if (!n) continue
      const x = armies[s]![i]!, t = x.t, melee = !t.ranged && !t.has.includes('farFirst')
      if (melee) {
        if (turn < rules.approach) continue
        n = Math.min(n, rules.wide * Math.max(1, x.n / rules.crowd) / (t.kinds.includes('Gargantuan') ? 2.5 : 1))
        if (i >= COLUMNS && now[s]![i - COLUMNS]! > 0 && !t.has.includes('shortThrow')) n *= rules.behind
      }
      const out = n * sides[s]!.hit[i]! * (1 - Math.min(0.85, slow[s]![i]!))
      for (let j = 0, k = i * PLACES; j < PLACES; j++, k++) { const w = aim[s]![k]!; if (w) hurt[1 - s]![j]! += out * w * pass[s]![k]! }
      if (HEALERS.has(t.id)) for (let j = 0; j < PLACES; j++) if (beside(i, j) && now[s]![j]! > 0) hurt[s]![j]! -= Math.min(out * rules.heal, full[s]![j]! - now[s]![j]!)
    }
    let fell = false
    for (let s = 0; s < 2; s++) for (let i = 0; i < PLACES; i++) if (now[s]![i]! > 0) { now[s]![i]! -= hurt[s]![i]!; if (now[s]![i]! <= full[s]![i]! * 0.004) { now[s]![i] = 0; fell = true } }
    if (fell) { if (!alive(0) || !alive(1)) ends = turn; else target() }
  }
  const left = start[0] ? alive(0) / start[0]! : 0, enemyLeft = start[1] ? alive(1) / start[1]! : 0, lost = (s: number) => Array.from(full[s]!, (f, i) => (f ? 1 - now[s]![i]! / f : 0))
  return { win: enemyLeft === 0 && left > 0, lost: lost(0), enemyLost: lost(1), left, enemyLeft }
}

/** The same numbers every time: a plan may not change because the key was pressed twice. */
function random(seed: number): () => number {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/** Different guesses, spread over everything that is plausible. */
export function guesses(count: number, seed: number): Rules[] {
  return Array.from({ length: count }, (_, k): Rules => {
    const r = random(seed * 7919 + k * 104729), from = (a: number, b: number) => a + r() * (b - a), own = Math.floor(r() * 1e9), known = new Map<string, number>()
    const pace = (id: string) => { let p = known.get(id); if (p === undefined) { let h = own; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const q = random(h); p = Math.exp(0.28 * Math.sqrt(-2 * Math.log(1 - q() * 0.98)) * Math.cos(2 * Math.PI * q())); known.set(id, p) } return p }
    return { pace, approach: from(1, 5), wide: from(20, 110), behind: from(0, 0.7), near: from(0.6, 2.4), far: from(0.2, 1.4), daze: from(0.12, 0.6), given: from(0.15, 0.6), heal: from(0.2, 1.5), fall: from(0.55, 1), crowd: from(60, 160) }
  })
}
