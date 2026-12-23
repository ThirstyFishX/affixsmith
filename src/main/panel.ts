import { screen, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'
import { boxAt, placeOf, savedPlace, wishOf, type Place, type PlanKind, type Rect, type Wish } from '../core/army/panel.ts'
import { T } from '../core/lang.ts'
import { inFront } from './foreground.ts'

/**
 * The box with the plan for the army: the only thing over the game that can be touched, because it can lie on top of something the player needs. They drag it
 * away by its head, and it opens there the next time. It belongs to the labels (labels.ts): it comes and goes with them, and it never takes the keyboard for longer than a drag.
 */
export function createPanel(d: {
  /** Stay on top, don't take the keyboard. */ quiet: (w: BrowserWindow) => void
  /** Where the game is, null if there is no plan on the screen. */ game: () => Rect | null
  /** The game is in front. */ awake: () => boolean
  /** Where the player dragged it to on each screen; null: back to its usual place. */ saved: () => unknown; save: (kind: PlanKind, at: Place | null) => void
  /** Give the keyboard back to the game. */ release: () => void
  /** Is it where the player put it, or in its usual place? */ onMoved: (moved: boolean) => void
}) {
  let w: BrowserWindow | null = null, wish: Wish | null = null, /** The player put it here since it opened. */ dragged = false
  const alive = (): boolean => !!w && !w.isDestroyed()
  function put(): void {
    const game = d.game()
    if (!alive() || !wish || !game) return
    const { moved, ...at } = boxAt(dragged ? { ...wish, keep: null } : wish, savedPlace(d.saved(), wish.kind), game, (p) => screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) }).bounds)
    w!.setBounds(at); d.onMoved(moved)
    if (d.awake() && !w!.isVisible()) w!.showInactive()
  }
  function hide(): void { const was = w; w = wish = null; dragged = false; if (was && !was.isDestroyed()) was.destroy() }
  return {
    options: (): BrowserWindowConstructorOptions => { hide(); return { frame: false, show: false, skipTaskbar: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, backgroundColor: '#14110c', title: T('Army plan', 'Ordu planı') } },
    adopt(n: BrowserWindow): void {
      if (!d.game()) { n.destroy(); return }
      w = n
      d.quiet(n)
      n.on('moved', () => { const game = d.game(); if (game && wish) { dragged = true; d.save(wish.kind, placeOf(n.getBounds(), game)); d.onMoved(true) } d.release() }) // dragging takes the keyboard; when dropped it goes back to the game
      n.on('closed', () => { if (w === n) { w = wish = null; dragged = false } })
    },
    /** The box is drawn: which one it is, and where it goes if the player has no other place for it. */
    put(kind: unknown, box: unknown, keep: unknown): void { const x = wishOf(kind, box, keep); if (!x) return; if (x.kind !== wish?.kind) dragged = false; wish = x; put() },
    /** Back to its usual place. */
    home(): void { if (!wish) return; dragged = false; d.save(wish.kind, null); put() },
    /** Twice a second: it is only seen while the labels are. */
    look(): void { if (!alive() || !wish) return; if (!d.awake()) { if (w!.isVisible()) w!.hide() } else if (!w!.isVisible()) w!.showInactive() },
    hide,
    handle: (): Buffer | undefined => (alive() ? w!.getNativeWindowHandle() : undefined),
    front: (): boolean => alive() && w!.isVisible() && inFront(w!.getNativeWindowHandle()),
  }
}
