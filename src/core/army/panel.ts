/** The screens of the game a plan is made for. The box with the plan has a place of its own on each of them. */
export type PlanKind = 'mission' | 'army' | 'field'
export const isPlanKind = (k: unknown): k is PlanKind => k === 'mission' || k === 'army' || k === 'field'
export interface Rect { x: number; y: number; width: number; height: number }
/** Where the player dragged the box to: from the top left corner of the game, in game heights, so it fits after a change of the resolution too. */
export interface Place { x: number; y: number }
export type Places = Partial<Record<PlanKind, Place>>

const finite = (...n: unknown[]): boolean => n.every((v) => typeof v === 'number' && Number.isFinite(v))
const rectOf = (raw: unknown): Rect | null => { const r = raw as Partial<Rect> | null | undefined; return r && finite(r.x, r.y, r.width, r.height) && r.width! > 0 && r.height! > 0 ? { x: r.x!, y: r.y!, width: r.width!, height: r.height! } : null }
/** What the page asks for, from the corner of the game: which box, where it usually goes, how large it is, and what it must not cover there. */
export interface Wish { kind: PlanKind; box: Rect; keep: Rect | null }
export function wishOf(kind: unknown, box: unknown, keep: unknown): Wish | null { const b = rectOf(box); return b && isPlanKind(kind) ? { kind, box: b, keep: rectOf(keep) } : null }
/** The place from the settings, null if there is none or it isn't one. */
export function savedPlace(all: unknown, kind: PlanKind): Place | null { const p = (all as Places | null | undefined)?.[kind]; return p && finite(p.x, p.y) && Math.abs(p.x) < 20 && Math.abs(p.y) < 20 ? { x: p.x, y: p.y } : null }
export const placeOf = (at: { x: number; y: number }, game: Rect): Place => { const r = (n: number) => Math.round(n * 10_000) / 10_000; return { x: r((at.x - game.x) / game.height), y: r((at.y - game.y) / game.height) } }

const meet = (a: Rect, b: Rect): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
/**
 * Where the box goes. It stays where the player put it, unless it would hide the card of the mission it belongs to; then it goes next to that card.
 * It never leaves the screen. screen: the screen closest to a point.
 */
export function boxAt(w: Wish, saved: Place | null, game: Rect, screen: (at: { x: number; y: number }) => Rect): Rect & { moved: boolean } {
  const onto = (r: Rect): Rect => { const s = screen({ x: r.x + r.width / 2, y: r.y + 10 }), width = Math.min(Math.ceil(r.width), s.width), height = Math.min(Math.ceil(r.height), s.height); return { x: Math.round(Math.max(s.x, Math.min(r.x, s.x + s.width - width))), y: Math.round(Math.max(s.y, Math.min(r.y, s.y + s.height - height))), width, height } }
  const inGame = (r: Rect): Rect => ({ ...r, x: game.x + r.x, y: game.y + r.y })
  if (saved) { const r = onto({ ...w.box, x: game.x + saved.x * game.height, y: game.y + saved.y * game.height }); if (!w.keep || !meet(r, inGame(w.keep))) return { ...r, moved: true } }
  return { ...onto(inGame(w.box)), moved: false }
}
