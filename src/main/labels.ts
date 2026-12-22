import { screen, type BrowserWindow, type BrowserWindowConstructorOptions, type Rectangle } from 'electron'
import { T } from '../core/lang.ts'
import { afterClick, spotsOf, type Spot } from '../core/stash/taken.ts'

/** Longest time the labels stay if nothing else takes them away. */
const STAY_MS = 90_000

/**
 * Prices written on top of the game, next to the rows or items they belong to. A see-through window that clicks go through: it can't be
 * touched, never takes the keyboard and changes nothing in the game. It comes with a key press and goes with the next click, turn of
 * the wheel or key, because after that the prices may no longer stand next to the right things. On a stash tab a click on an item only
 * takes the price of that item away.
 */
export function createLabels(d: { quiet: (w: BrowserWindow) => void; /** They are gone; the page stops drawing them. */ onGone: () => void; /** The items at these places of the page's list were taken, or their price may be wrong now. An empty list: something was put down in the inventory. */ onTaken: (at: number[]) => void }) {
  let w: BrowserWindow | null = null, game: Rectangle | null = null, /** The same in screen pixels. */ pixels: Rectangle | null = null, spots: Spot[] = [], timer: ReturnType<typeof setTimeout> | undefined
  function hide(): void {
    clearTimeout(timer)
    const old = w, was = game
    w = game = pixels = null
    spots = []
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
      pixels = physical
      timer = setTimeout(hide, STAY_MS)
      return game.height
    },
    /** The labels are drawn; box: the part of the game they need, empty if none are left; places: where the items are that they belong to. */
    put(box: unknown, places: unknown): void {
      const b = box as Rectangle | null
      if (!w || !game || !b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return
      const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)), right = Math.min(game.width, Math.ceil(b.x + b.width)), bottom = Math.min(game.height, Math.ceil(b.y + b.height))
      if (right <= x || bottom <= y) { if (w.isVisible()) hide(); return }
      spots = spotsOf(places)
      w.setBounds({ x: Math.round(game.x) + x, y: Math.round(game.y) + y, width: right - x, height: bottom - y })
      if (!w.isVisible()) w.showInactive()
    },
    /** The player clicked in the game, at this place of the screen. The click was theirs and is over; nothing is done with it but this. */
    click(x: number, y: number, ctrl: boolean): void {
      if (!pixels) return
      const h = pixels.height, what = afterClick((x - pixels.x) / h, (y - pixels.y) / h, pixels.width / h, spots, ctrl)
      if (what === 'gone') { hide(); return }
      clearTimeout(timer)
      timer = setTimeout(hide, STAY_MS)
      d.onTaken(what)
    },
    hide,
    shown: (): boolean => !!game,
  }
}
