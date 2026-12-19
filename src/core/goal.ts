import type { Action, Outcome } from './actions.ts'
import { affixes, canBeRare, family, maxSlotsWith, poolOf } from './engine.ts'
import { T, either } from './lang.ts'
import { GONE_OMENS } from './outcome.ts'
import { runesFor } from './sources.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'

/** A target: a tier of a mod family, at this level or higher. */
export type Target = ModDef
export interface TargetStatus { target: Target; state: 'done' | 'low' | 'missing' | 'impossible'; why: string | null; /** The mod can only come while a rune is socketed. */ rune?: boolean }
export interface Step {
  action: Action
  omen: string | null
  outcome: Outcome
  /** Chance that one use brings at least one missing target (an upper limit for actions that add several mods). */
  hit: number
  /** Chance that a wanted mod gets removed. */
  risk: number
  /** The target can come but the game doesn't give the odds (Abyss, Bloodmark): out of how many special mods. 0 if the odds are known. */
  maybe: number
}

const satisfies = (def: ModDef | null, t: Target) => !!def && family(def) === family(t) && def.l >= t.l

export function checkTargets(item: Item, targets: Target[], ds?: Dataset): { statuses: TargetStatus[]; problems: string[] } {
  const mods = affixes(item)
  const problems: string[] = []
  const finalRarity = canBeRare(item) ? 'Rare' : 'Magic'
  const max = maxSlotsWith(item, item.rarity === 'Unique' ? 'Unique' : finalRarity, targets)
  const kept = mods.filter((m) => m.fractured && !targets.some((t) => satisfies(m.def, t)))
  for (const a of ['p', 's'] as const) {
    const want = targets.filter((t) => t.t === a).length, stuck = kept.filter((m) => m.affix === a).length
    if (want + stuck > max[a]) problems.push(T(`You want ${want} ${a === 'p' ? 'prefix' : 'suffix'}${want === 1 ? '' : 'es'}, but this item has room for ${max[a] - stuck} at most${stuck ? ' (a Fractured mod takes up a slot)' : ''}.`, `${want} ${a === 'p' ? 'prefix' : 'suffix'} istiyorsun, bu itemde en fazla ${max[a] - stuck} olabilir${stuck ? ' (Fractured mod yer tutuyor)' : ''}.`))
  }
  if (ds) for (const [list, what] of [[poolOf(ds, item).desecrated, 'Abyss (Desecrated)'], [poolOf(ds, item).bloodmark, 'Bloodmark']] as const) {
    const n = targets.filter((t) => list.some((i) => ds.mods[i] === t)).length
    if (n > 1) problems.push(T(`You want ${n} ${what} mods, but an item can only have 1.`, `${n} ${what} modu istiyorsun; bir itemde yalnızca 1 tane olabilir.`))
  }
  for (const [i, t] of targets.entries()) for (const u of targets.slice(i + 1)) {
    if (t.g.some((g) => u.g.includes(g))) problems.push(T(`"${t.x.split('\n')[0]}" and "${u.x.split('\n')[0]}" are in the same group, so an item can't have both.`, `"${t.x.split('\n')[0]}" ile "${u.x.split('\n')[0]}" aynı grupta; ikisi birlikte olamaz.`))
  }
  if (item.corrupted || item.sanctified || item.mirrored) problems.push(T('The item is locked (corrupted / sanctified / mirrored). Normal crafting no longer works on it.', 'Item kilitli (corrupted / sanctified / mirrored); artık normal craft yapılamaz.'))
  if (item.rarity === 'Unique') problems.push(T("You can't add mods to a Unique item.", 'Unique itemlere mod eklenemez.'))

  const statuses = targets.map((target): TargetStatus => {
    if (mods.some((m) => satisfies(m.def, target))) return { target, state: 'done', why: null }
    if (target.l > item.ilvl) return { target, state: 'impossible', why: T(`needs item level ${target.l} (this one is ${item.ilvl})`, `item level ${target.l} gerekli (bu item ${item.ilvl})`) }
    const clash = mods.find((m) => m.def?.g.some((g) => target.g.includes(g)))
    if (clash?.fractured) return { target, state: 'impossible', why: T("there's a Fractured mod from the same group", 'aynı gruptan Fractured mod var') }
    if (clash) return { target, state: 'low', why: satisfiesFamily(clash, target) ? T('the item has a lower tier, remove that first', 'düşük tier var, önce silinmeli') : T(`remove this first: ${clash.lines[0] ?? clash.name}`, `önce silinmeli: ${clash.lines[0] ?? clash.name}`) }
    return ds ? reach(ds, item, target) : { target, state: 'missing', why: null }
  })
  return { statuses, problems }
}

/** How the target can get onto this item; if there is no way it is "impossible", not "missing". */
function reach(ds: Dataset, item: Item, target: Target): TargetStatus {
  const pool = poolOf(ds, item), any = (l: number[]) => l.some((i) => satisfies(ds.mods[i]!, target))
  if ([pool.normal.map(([i]) => i), pool.guaranteed.map(([, i]) => i), pool.desecrated, pool.breach, pool.bloodmark].some(any)) return { target, state: 'missing', why: null }
  const theme = Object.keys(pool.unlock).find((t) => any(pool.unlock[t]!))
  if (theme) return { target, state: 'missing', rune: true, why: item.runes.some((l) => l.toLowerCase() === `can roll ${theme} modifiers`) ? T('can roll from normal orbs thanks to the socketed rune', 'takılı rune sayesinde normal orb\'larla gelebilir') : `${T('needs a rune first', 'önce rune gerekli')}: ${either(runesFor(ds, theme))}` }
  return { target, state: 'impossible', why: any(pool.genesis) ? T('only comes on items grown on the Genesis Tree', 'yalnızca Genesis Tree\'de yetişen itemde çıkar') : T("doesn't roll on this item type", 'bu item türüne gelmez') }
}
const satisfiesFamily = (m: ItemMod, t: Target) => !!m.def && family(m.def) === family(t)

/** Groups where only the list of options is known, not the odds. */
const UNKNOWN_ODDS: ReadonlySet<string> = new Set<Action['group']>(['Abyss (Desecration)', 'Forgemark'])

/** Single uses that get closer to the target: best chance first, then lowest risk. Also tries each one with a single omen. */
export function nextSteps(item: Item, targets: Target[], actions: Action[]): Step[] {
  const wanted = affixes(item).filter((m) => targets.some((t) => satisfies(m.def, t)))
  const missing = targets.filter((t) => !affixes(item).some((m) => satisfies(m.def, t)))
  const steps: Step[] = []
  if (!missing.length) return steps
  for (const action of actions) {
    let plain: Step | null = null
    for (const omen of [null, ...action.omens]) {
      if (omen && (omen === 'Omen of Putrefaction' || omen === 'Omen of Sanctification' || GONE_OMENS.has(omen))) continue
      const outcome = action.run(item, new Set(omen ? [omen] : []))
      if (outcome.blocked) continue
      const sure = outcome.sure.filter((m) => missing.some((t) => satisfies(m, t))).length
      const random = outcome.adds.reduce((s, r) => s + (missing.some((t) => satisfies(r.mod, t)) ? r.p : 0), 0)
      const hit = Math.min(1, sure ? sure / outcome.sure.length : random)
      const maybe = hit <= 0 && UNKNOWN_ODDS.has(action.group) && outcome.options.some((m) => missing.some((t) => satisfies(m, t))) ? outcome.options.length : 0
      if (hit <= 0 && !maybe) continue
      const risk = Math.min(1, outcome.removes.reduce((s, r) => s + (wanted.includes(r.mod) ? r.p : 0), 0))
      const step = { action, omen, outcome, hit, risk, maybe }
      if (!omen) plain = step
      // An omen only gets its own row if it really makes a difference.
      else if (plain && hit <= plain.hit * 1.02 && risk >= plain.risk - 0.01 && maybe >= plain.maybe) continue
      steps.push(step)
    }
  }
  return steps.sort((a, b) => b.hit * (1 - b.risk) - a.hit * (1 - a.risk) || a.maybe - b.maybe || a.risk - b.risk)
}
