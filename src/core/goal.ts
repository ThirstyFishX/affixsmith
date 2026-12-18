import type { Action, Outcome } from './actions.ts'
import { affixes, canBeRare, family, maxSlots, poolOf } from './engine.ts'
import { GONE_OMENS } from './outcome.ts'
import { runesFor } from './sources.ts'
import type { Dataset, Item, ItemMod, ModDef } from './types.ts'

/** Hedef: bir mod ailesinden en az bu seviyedeki tier. */
export type Target = ModDef
export interface TargetStatus { target: Target; state: 'done' | 'low' | 'missing' | 'impossible'; why: string | null; /** Mod yalnızca bir rün takılıyken gelebilir. */ rune?: boolean }
export interface Step {
  action: Action
  omen: string | null
  outcome: Outcome
  /** Eksik hedeflerden en az birinin tek kullanımda gelme olasılığı (birden çok mod ekleyenlerde üst sınır). */
  hit: number
  /** Istenen bir modun silinme olasılığı. */
  risk: number
  /** Hedef çıkabilir ama oyun olasılığı vermiyor (Abyss, Bloodmark): kaç özel mod arasından. Yüzdesi bilinenlerde 0. */
  maybe: number
}

const satisfies = (def: ModDef | null, t: Target) => !!def && family(def) === family(t) && def.l >= t.l

export function checkTargets(item: Item, targets: Target[], ds?: Dataset): { statuses: TargetStatus[]; problems: string[] } {
  const mods = affixes(item)
  const problems: string[] = []
  const finalRarity = canBeRare(item) ? 'Rare' : 'Magic'
  const max = maxSlots(item, item.rarity === 'Unique' ? 'Unique' : finalRarity)
  const kept = mods.filter((m) => m.fractured && !targets.some((t) => satisfies(m.def, t)))
  for (const a of ['p', 's'] as const) {
    const want = targets.filter((t) => t.t === a).length, stuck = kept.filter((m) => m.affix === a).length
    if (want + stuck > max[a]) problems.push(`${want} ${a === 'p' ? 'prefix' : 'suffix'} istiyorsun, bu itemde en fazla ${max[a] - stuck} olabilir${stuck ? ' (Fractured mod yer tutuyor)' : ''}.`)
  }
  if (ds) for (const [list, what] of [[poolOf(ds, item).desecrated, 'Abyss (Desecrated)'], [poolOf(ds, item).bloodmark, 'Bloodmark']] as const) {
    const n = targets.filter((t) => list.some((i) => ds.mods[i] === t)).length
    if (n > 1) problems.push(`${n} ${what} modu istiyorsun; bir itemde yalnızca 1 tane olabilir.`)
  }
  for (const [i, t] of targets.entries()) for (const u of targets.slice(i + 1)) {
    if (t.g.some((g) => u.g.includes(g))) problems.push(`"${t.x.split('\n')[0]}" ile "${u.x.split('\n')[0]}" aynı grupta; ikisi birlikte olamaz.`)
  }
  if (item.corrupted || item.sanctified || item.mirrored) problems.push('Item kilitli (corrupted / sanctified / mirrored); artık normal craft yapılamaz.')
  if (item.rarity === 'Unique') problems.push('Unique itemlere mod eklenemez.')

  const statuses = targets.map((target): TargetStatus => {
    if (mods.some((m) => satisfies(m.def, target))) return { target, state: 'done', why: null }
    if (target.l > item.ilvl) return { target, state: 'impossible', why: `item level ${target.l} gerekli (bu item ${item.ilvl})` }
    const clash = mods.find((m) => m.def?.g.some((g) => target.g.includes(g)))
    if (clash?.fractured) return { target, state: 'impossible', why: 'aynı gruptan Fractured mod var' }
    if (clash) return { target, state: 'low', why: satisfiesFamily(clash, target) ? 'düşük tier var, önce silinmeli' : `önce silinmeli: ${clash.lines[0] ?? clash.name}` }
    return ds ? reach(ds, item, target) : { target, state: 'missing', why: null }
  })
  return { statuses, problems }
}

/** Hedef bu iteme hangi yolla gelebilir; hiçbiri yoksa "eksik" değil "olmaz" denir. */
function reach(ds: Dataset, item: Item, target: Target): TargetStatus {
  const pool = poolOf(ds, item), any = (l: number[]) => l.some((i) => satisfies(ds.mods[i]!, target))
  if ([pool.normal.map(([i]) => i), pool.guaranteed.map(([, i]) => i), pool.desecrated, pool.breach, pool.bloodmark].some(any)) return { target, state: 'missing', why: null }
  const theme = Object.keys(pool.unlock).find((t) => any(pool.unlock[t]!))
  if (theme) return { target, state: 'missing', rune: true, why: item.runes.some((l) => l.toLowerCase() === `can roll ${theme} modifiers`) ? 'takılı rün sayesinde normal orb\'larla gelebilir' : `önce rün gerekli: ${runesFor(ds, theme).join(' veya ')}` }
  return { target, state: 'impossible', why: any(pool.genesis) ? 'yalnızca Genesis Tree\'de yetişen itemde çıkar' : 'bu item türüne gelmez' }
}
const satisfiesFamily = (m: ItemMod, t: Target) => !!m.def && family(m.def) === family(t)

/** Oyunun olasılık vermediği, yalnızca seçenek listesi bilinen gruplar. */
const UNKNOWN_ODDS: ReadonlySet<string> = new Set<Action['group']>(['Abyss (Desecration)', 'Forgemark'])

/** Hedefe tek adımda yaklaştıran kullanımlar; önce isabet, eşitlikte düşük risk. Tek omenli halleri de dener. */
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
      // Omen yalnızca gerçekten fark yaratıyorsa ayrı satır olur.
      else if (plain && hit <= plain.hit * 1.02 && risk >= plain.risk - 0.01 && maybe >= plain.maybe) continue
      steps.push(step)
    }
  }
  return steps.sort((a, b) => b.hit * (1 - b.risk) - a.hit * (1 - a.risk) || a.maybe - b.maybe || a.risk - b.risk)
}
