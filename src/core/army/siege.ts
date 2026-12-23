import type { Picture } from '../plates.ts'
import { COLUMNS, PLACES } from './fight.ts'

/**
 * The siege weapon some missions ask for. It takes one of the eight places, so only seven troops can stand on the field. The card of the mission says
 * "Siege Weapon" under what it requires; on the battlefield it has a card of its own above the army, with a check mark once it is placed.
 */
export interface Siege { /** The place it stands on, 0 to 7; null: it's asked for, but nobody knows yet where it goes. */ at: number | null; /** The player said so. */ hand?: true; /** Its card in the picture, in game heights. */ card?: { x: number; y: number; w: number; h: number } }
/** Where it nearly always stood so far: row II, third column. If a troop is there already, one of the others behind. */
const USUAL = [6, 5, 7, 4]
export const siegePlace = (s: Siege | null | undefined, taken: readonly number[] = []): number | null => (!s ? null : s.at ?? USUAL.find((i) => !taken.includes(i)) ?? USUAL[0]!)

const H = 1440
/** Its card, in pixels at a game height of 1440, and how far it may be off. */
const CARD = { x: 2, y: 1076, w: 126, h: 112, dx: 6, dy: 14 }
/** How light it is in 10 by 9 parts, two digits each. -- : the check mark goes there. */
export const LOOK = { across: 10, down: 9, w: 11.4, h: 11, x: 6, y: 4, light: '66707370707174------77909392777372------73848790544446------697977866962527291946775777050612984939860716450345039647784556252473364447071724439484231504066656440414431275345555755' }
const ALIKE = 0.85
const CHECK = { x: 98, y: 4, w: 30, h: 24, least: 8 }
/** Next to every trebuchet lies something that burns: bright orange in front of the place. As shares of the long and the short side of the place, from its middle. */
const FIRE = { along: { x: 125.5, y: 97 }, across: { x: -46.5, y: 35 }, from: 0.7, to: 1.6, least: 40, ahead: 3 }
/** "Siege Weapon" on the card of a mission, from its middle and its first row, in pixels of a card: yellowish letters where nothing else is that color; what the player is short of is red. */
const WORDS = { x: -40, w: 130, y: [327, 345] as const, least: 60 }

function createLook(img: Picture) {
  const { data, width, height } = img
  return (x: number, y: number, c: number): number => { const X = Math.round(x), Y = Math.round(y); return X < 0 || Y < 0 || X >= width || Y >= height ? 0 : data[(Y * width + X) * 4 + c]! }
}
/** Does this mission ask for one? middle, top: of the enemy's cards, in pixels; k: how large they are. */
export function siegeAsked(img: Picture, middle: number, top: number, k: number): boolean {
  const at = createLook(img)
  for (let y = WORDS.y[0]; y <= WORDS.y[1]; y += 3) {
    let n = 0
    for (let v = -3; v < 3; v++) for (let u = 0; u < WORDS.w; u++) { const x = middle + (WORDS.x + u) * k, Y = top + (y + v) * k, r = at(x, Y, 0), g = at(x, Y, 1), b = at(x, Y, 2); if (r > 120 && r - b > 30 && r >= g && g > r * 0.65) n++ }
    if (n >= WORDS.least) return true
  }
  return false
}
/** The card above the army. null: there is none. */
function cardOf(img: Picture): { placed: boolean; card: NonNullable<Siege['card']> } | null {
  const k = img.height / H, at = createLook(img), parts = LOOK.across * LOOK.down, look = Array.from({ length: parts }, (_, i) => LOOK.light.slice(2 * i, 2 * i + 2)), use = look.flatMap((l, i) => (l === '--' ? [] : [i])), light = look.map(Number)
  let best = { alike: 0, x: 0, y: 0 }
  for (let dy = -CARD.dy; dy <= CARD.dy; dy += 2) for (let dx = -CARD.dx; dx <= CARD.dx; dx += 2) {
    let a = 0, b = 0, aa = 0, bb = 0, ab = 0
    for (const i of use) {
      const x = CARD.x + dx + LOOK.x + (i % LOOK.across) * LOOK.w, y = CARD.y + dy + LOOK.y + Math.floor(i / LOOK.across) * LOOK.h
      let s = 0
      for (let v = 1; v < 11; v += 3) for (let u = 1; u < 11; u += 3) s += at((x + u) * k, (y + v) * k, 0) + at((x + u) * k, (y + v) * k, 1) + at((x + u) * k, (y + v) * k, 2)
      const l = light[i]!; s /= 48; a += s; b += l; aa += s * s; bb += l * l; ab += s * l
    }
    const n = use.length, va = aa - a * a / n, vb = bb - b * b / n, alike = va > n * 9 ? (ab - a * b / n) / Math.sqrt(va * vb) : 0
    if (alike > best.alike) best = { alike, x: CARD.x + dx, y: CARD.y + dy }
  }
  if (best.alike < ALIKE) return null
  let gold = 0
  for (let v = 0; v < CHECK.h; v++) for (let u = 0; u < CHECK.w; u++) { const x = (best.x + CHECK.x + u) * k, y = (best.y + CHECK.y + v) * k, r = at(x, y, 0), b = at(x, y, 2); if (r > 150 && at(x, y, 1) > 110 && b < 110 && r - b > 70) gold++ }
  return { placed: gold >= CHECK.least, card: { x: best.x / H, y: best.y / H, w: CARD.w / H, h: CARD.h / H } }
}
/** The siege weapon on the battlefield. places: the middle of the eight places, in game heights; stands: on which of them a troop stands. null: this battle needs none. */
export function siegeOf(img: Picture, places: readonly { x: number; y: number }[] | null, stands: readonly boolean[]): Siege | null {
  const found = cardOf(img)
  if (!found) return null
  const { placed, card } = found
  if (!placed || !places) return { at: null, card }
  const free = Array.from({ length: PLACES - COLUMNS }, (_, i) => i + COLUMNS).filter((i) => !stands[i])
  if (free.length === 1) return { at: free[0]!, card }
  const k = img.height / H, at = createLook(img), fires = free.map((i) => {
    let n = 0
    for (let u = -1; u <= 1; u += 0.008) for (let v = FIRE.from; v <= FIRE.to; v += 0.025) { const x = places[i]!.x * img.height + (u * FIRE.along.x + v * FIRE.across.x) * k, y = places[i]!.y * img.height + (u * FIRE.along.y + v * FIRE.across.y) * k, g = at(x, y, 1); if (at(x, y, 0) > 215 && g > 95 && g < 215 && at(x, y, 2) < 95) n++ }
    return { i, n }
  }).sort((a, b) => b.n - a.n)
  return { at: fires[0] && fires[0].n >= FIRE.least && fires[0].n >= FIRE.ahead * (fires[1]?.n ?? 0) ? fires[0].i : null, card }
}
