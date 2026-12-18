export interface Rect { x: number; y: number; width: number; height: number }
/** Yan pencerenin, ana pencerenin sol üst köşesine göre yeri; kullanıcı sürükleyince saklanır. */
export interface Offset { dx: number; dy: number }
const GAP = 8
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)))
/** Yan pencere ana pencerenin üstüne binmez: önce soluna, sığmazsa sağına; ikisi de dar ise boşluğu çok olan tarafa. Her zaman ekranın içinde kalır. */
export function beside(main: Rect, area: Rect, width: number, height: number, off?: Offset): Rect {
  const w = Math.min(width, area.width), h = Math.min(height, area.height), left = main.x - area.x, right = area.x + area.width - main.x - main.width
  const free = (v: number) => v === clamp(v, area.x, area.x + area.width - w)
  const x = off && free(main.x + off.dx) ? main.x + off.dx : left >= w + GAP || left >= right ? main.x - w - GAP : main.x + main.width + GAP
  return { x: Math.round(clamp(x, area.x, area.x + area.width - w)), y: Math.round(clamp(main.y + (off?.dy ?? 0), area.y, area.y + area.height - h)), width: Math.round(w), height: Math.round(h) }
}
