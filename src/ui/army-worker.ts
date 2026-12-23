import looks from '../../data/troop-looks.json'
import type { Army, Stack } from '../core/army/fight.ts'
import { unpackLooks, type Look, type Packed } from '../core/army/look.ts'
import { planArmy, type Plan } from '../core/army/plan.ts'
import { facesOf, readScreen, type Face, type Screen } from '../core/army/screen.ts'
import type { Picture } from '../core/plates.ts'

/** Reads one picture of the game for the army helper, or finds the best places for an army. It runs in its own thread, so nothing freezes, and its memory is free again afterwards. */
export type ArmyAsk = { picture: Picture } | { stacks: Stack[]; enemy: Army; there: number; closed: number | null }
export type ArmySaid = { screen: Screen | null; faces: Face[]; /** What was on the picture if it is none of the screens. */ why: string } | { plan: Plan }
const scope = self as unknown as { onmessage: (e: { data: ArmyAsk }) => void; postMessage: (m: ArmySaid) => void }
scope.onmessage = ({ data }) => {
  if ('stacks' in data) { scope.postMessage({ plan: planArmy(data.stacks, data.enemy, data.there, data.closed) }); return }
  const all: Look[] = unpackLooks(looks as Record<string, Packed>)
  let why = ''
  const screen = readScreen(data.picture, all, (s) => { why = s })
  scope.postMessage({ screen, faces: screen ? facesOf(data.picture, screen) : [], why })
}
