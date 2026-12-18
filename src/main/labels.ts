import { screen, type BrowserWindow, type BrowserWindowConstructorOptions, type Rectangle } from 'electron'
import { T } from '../core/lang.ts'

/** Longest time the labels stay if nothing else takes them away. */
const STAY_MS = 90_000

/**
 * Prices written on top of the game, next to the rows or items they belong to. A see-through window that clicks go through: it can't be
 * touched, never takes the keyboard and changes nothing in the game. It comes with a key press and goes with the next click, turn of
 * the wheel or key, because after that the prices may no longer stand next to the right things.
 */
export function createLabels(d: { quiet: (w: BrowserWindow) => void; /** They are gone; the page stops drawing them. */ onGone: () => void }) {
  let w: BrowserWindow | null = null, game: Rectangle | null = null, timer: ReturnType<typeof setTimeout> | undefined
  function hide(): void {
    clearTimeout(timer)
    const old = w, was = game
    w = game = null
    if (old && !old.isDestroyed()) old.destroy()
    if (was) d.onGone()
  }
  return {
    options: (): BrowserWindowConstructorOptions => ({ transparent: true, backgroundColor: '#00000000', frame: false, show: false, focusable: false, skipTaskbar: true, resizable: false, hasShadow: false, thickFrame: false, title: T('Prices', 'Fiyatlar') }),
    adopt(n: BrowserWindow): void {
      if (!game) { n.destroy(); return }
      w = n
      n.setIgnoreMouseEvents(true)
      d.quiet(n)
    },
    /** The key was pressed. physical: where the game window is, in screen pixels. Returns the height of the game in the units of the page. */
    begin(physical: Rectangle): number {
      hide()
      game = screen.screenToDipRect(null, physical)
      timer = setTimeout(hide, STAY_MS)
      return game.height
    },
    /** The labels are drawn; box: the part of the game they need. */
    put(box: unknown): void {
      const b = box as Rectangle | null
      if (!w || !game || !b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return
      const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)), right = Math.min(game.width, Math.ceil(b.x + b.width)), bottom = Math.min(game.height, Math.ceil(b.y + b.height))
      if (right <= x || bottom <= y) return
      w.setBounds({ x: Math.round(game.x) + x, y: Math.round(game.y) + y, width: right - x, height: bottom - y })
      if (!w.isVisible()) w.showInactive()
    },
    hide,
    shown: (): boolean => !!game,
  }
}
