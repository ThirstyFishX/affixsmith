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
/** A number as people type it: a comma works like a point, and "1,500" and "1.500" are both fifteen hundred. */
export function typed(s: string): number | undefined {
  const t = s.trim(), n = Number(/^[+-]?[1-9]\d{0,2}(?:,\d{3}|\.\d{3})+$/.test(t) ? t.replace(/[.,]/g, '') : t.replace(',', '.'))
  return t && Number.isFinite(n) ? n : undefined
}
