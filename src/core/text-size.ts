import { T } from './lang.ts'

/** How large everything in the main window is drawn. The labels and boxes on top of the game keep their size: they are measured to fit the game's own screens. */
export const TEXT_SIZES = () => [['small', T('Small', 'Küçük')], ['normal', T('Normal', 'Normal')], ['large', T('Large', 'Büyük')], ['larger', T('Largest', 'En büyük')]] as const
export type TextSize = ReturnType<typeof TEXT_SIZES>[number][0]
const SCALE: Record<TextSize, number> = { small: 0.9, normal: 1, large: 1.2, larger: 1.4 }, ORDER = Object.keys(SCALE) as TextSize[]
export const isTextSize = (x: unknown): x is TextSize => typeof x === 'string' && Object.hasOwn(SCALE, x)
export const scaleOf = (s: TextSize): number => SCALE[s]
/** One size up or down; 0: back to normal. */
export const stepSize = (s: TextSize, by: -1 | 0 | 1): TextSize => (by ? ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(s) + by))]! : 'normal')
/** The size closest to how the window is drawn now. Before there was a setting, Ctrl with + and − changed it in steps of its own. */
export const nearestSize = (scale: number): TextSize => ORDER.reduce((a, b) => (Math.abs(SCALE[b] - scale) < Math.abs(SCALE[a] - scale) ? b : a), 'normal')

interface Box { x: number; y: number; width: number; height: number }
/** The narrowest and lowest the window can be at normal size. */
export const LEAST = { width: 400, height: 420 }
/** The window at another text size: as much wider or narrower as the text, so a line holds the same words. It grows away from the edge of the screen it is nearer to. */
export function boxFor(b: Box, area: Box, from: number, to: number): Box {
  const width = Math.min(area.width, Math.max(Math.ceil(LEAST.width * to), Math.round((b.width * to) / from))), height = Math.min(area.height, Math.max(Math.ceil(LEAST.height * to), b.height))
  const right = b.x + b.width / 2 > area.x + area.width / 2, inside = (at: number, size: number, start: number, room: number) => Math.max(start, Math.min(start + room - size, at))
  return { x: inside(right ? b.x + b.width - width : b.x, width, area.x, area.width), y: inside(b.y, height, area.y, area.height), width, height }
}
