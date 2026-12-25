export interface Rect { x: number; y: number; width: number; height: number }
/** Where the side window sits relative to the top left corner of the main window; saved when the user drags it. */
export interface Offset { dx: number; dy: number }
const GAP = 8
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)))
/** The side window doesn't cover the main one: on the wanted side first, on the other if it doesn't fit there, and on the one with more room if neither fits. Always stays on the screen. */
export function beside(main: Rect, area: Rect, width: number, height: number, off?: Offset, want: 'left' | 'right' = 'right'): Rect {
  const w = Math.min(width, area.width), h = Math.min(height, area.height), left = main.x - area.x, right = area.x + area.width - main.x - main.width
  const free = (v: number) => v === clamp(v, area.x, area.x + area.width - w)
  const fits = (room: number) => room >= w + GAP, toRight = want === 'right' ? fits(right) || (!fits(left) && right >= left) : !fits(left) && (fits(right) || right > left)
  const x = off && free(main.x + off.dx) ? main.x + off.dx : toRight ? main.x + main.width + GAP : main.x - w - GAP
  return { x: Math.round(clamp(x, area.x, area.x + area.width - w)), y: Math.round(clamp(main.y + (off?.dy ?? 0), area.y, area.y + area.height - h)), width: Math.round(w), height: Math.round(h) }
}
