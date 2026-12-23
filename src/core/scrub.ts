/** Pixels the mouse has to move before a press on a number counts as dragging it. */
export const DEAD = 4
/** The smallest step: whole numbers, and hundredths for small ones that aren't whole, like attacks per second. */
export const unitOf = (own: number): number => (Number.isInteger(own) || Math.abs(own) >= 20 ? 1 : 0.01)
/**
 * A number after it was dragged dx pixels to the right (left: negative). A drag over about half the window goes through all of its
 * usual size, whether that is 5 or 5000. slow: one step at a time.
 */
export function dragged(from: number, dx: number, o: { /** What the number usually goes up to. */ size: number; unit: number; slow?: boolean; min?: number | undefined; max?: number | undefined }): number {
  const way = Math.sign(dx) * Math.max(0, Math.abs(dx) - DEAD), step = Math.max(o.unit / 6, o.slow ? 0 : Math.abs(o.size) / 220)
  const n = Math.round((from + way * step) / o.unit) * o.unit, low = o.min ?? (from < 0 ? -Infinity : 0)
  return Number(Math.max(low, Math.min(o.max ?? Infinity, n)).toFixed(2))
}
/** The handle at the right end of a number, this many pixels wide: held it drags the number, a click on its left half takes one step down, on its right half one up. */
export const GRIP = 16
/** Which way a click there goes; 0: it was on the number itself. x: from the left edge of the box. */
export const gripSide = (x: number, width: number): -1 | 0 | 1 => (x < width - GRIP ? 0 : x < width - GRIP / 2 ? -1 : 1)
export const stepped = (from: number, way: -1 | 1, o: { unit: number; min?: number | undefined; max?: number | undefined }): number =>
  Number(Math.max(o.min ?? (from < 0 ? -Infinity : 0), Math.min(o.max ?? Infinity, from + way * o.unit)).toFixed(2))
/** A number as people type it: a comma works like a point, and "1,500" and "1.500" are both fifteen hundred. */
export function typed(s: string): number | undefined {
  const t = s.trim(), n = Number(/^[+-]?[1-9]\d{0,2}(?:,\d{3}|\.\d{3})+$/.test(t) ? t.replace(/[.,]/g, '') : t.replace(',', '.'))
  return t && Number.isFinite(n) ? n : undefined
}
