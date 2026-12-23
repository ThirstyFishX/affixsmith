import type { BrowserWindow, BrowserWindowConstructorOptions, Rectangle } from 'electron'
import { T } from '../core/lang.ts'
import { afterPlacing } from '../core/army/board.ts'
import { endsOf, isEnd, type Ends } from '../core/army/ends.ts'
import type { PictureKey } from '../core/keys.ts'
import { afterClick, afterTab, afterWheel, spotsOf, type After, type Spot } from '../core/stash/taken.ts'

/** Longest time a message stays if nothing else takes it away. */
const STAY_MS = 90_000
/** The same for a message of the army help: it says what to open next, so a click doesn't take it away. */
const ARMY_MS = 30_000
/** The keys of a fight or a walk come one after the other: this many in this time, and the screen the plan or the prices were for is closed. A single one can be anything. */
const KEYS = 3, KEYS_MS = 10_000
/** passing: a message, it goes with the next click, turn of the wheel or key (one about the army only with Esc, or after a while). busy: something is still being read; keys don't matter to it. stays: prices or a plan. The player takes them away with the key that brought them. */
export type Holds = 'passing' | 'busy' | 'stays'
/** page: an arrow, it opens the next stash tab. own: another key of the app, or the game's copy key: nobody walks with it, and the app completes it itself for the item under the mouse. */
export type Press = 'escape' | 'page' | 'own' | 'other'
/** What a key press means for the labels. k: the numbers of these keys; own: it's one of the app's keys. */
export const pressOf = (e: { keycode: number; ctrlKey: boolean }, k: { Escape: number; ArrowLeft: number; ArrowRight: number; C: number }, own: boolean): Press => (e.keycode === k.Escape ? 'escape' : e.keycode === k.ArrowLeft || e.keycode === k.ArrowRight ? 'page' : own || (e.keycode === k.C && e.ctrlKey) ? 'own' : 'other')

/**
 * Prices and plans written on top of the game, next to the rows or items they belong to. A see-through window that clicks go through: it can't be
 * touched, never takes the keyboard and changes nothing in the game. It comes with a key press and stays until the player presses that key again, so
 * they can look at an item, walk or check a price in between. Only a price that may no longer stand next to the right thing goes by itself: that of an item
 * the player clicks, or those of a stash tab when another one is opened. A plan for the army goes with the screen of the game it was made for: when the player
 * closes that one or starts the battle. The Favours of a Ritual close when the character walks away, so their prices go with the keys of a walk too. While another program is in front nothing is shown.
 */
export function createLabels(d: { /** From screen pixels to the units of windows. */ toDip: (r: Rectangle) => Rectangle; quiet: (w: BrowserWindow) => void; /** They came to the front: the app's own windows belong above them. */ onTop: () => void; /** They are gone; the page stops drawing them. */ onGone: () => void; /** The items at these places of the page's list were taken, or their price may be wrong now. An empty list: something was put down in the inventory. */ onTaken: (at: number[]) => void }) {
  let w: BrowserWindow | null = null, game: Rectangle | null = null, /** The same in screen pixels. */ pixels: Rectangle | null = null, spots: Spot[] = [], what: PictureKey = 'stash', timer: ReturnType<typeof setTimeout> | undefined
  let holds: Holds = 'busy', /** A part of them is gone because the game shows something else there now. */ old = false, /** Another program is in front. */ asleep = false, /** Nothing is drawn here: the plan is only in its box (panel.ts). */ bare = false, ends: Ends = endsOf(null), /** When the last keys were pressed. */ pressed: number[] = []
  function hide(): void {
    clearTimeout(timer)
    const was = w, had = game
    w = game = pixels = null
    spots = []; holds = 'busy'; old = asleep = bare = false; ends = endsOf(null); pressed = []
    if (was && !was.isDestroyed()) was.destroy()
    if (had) d.onGone()
  }
  const show = () => { if (w && !asleep && !bare && !w.isVisible()) { w.showInactive(); d.onTop() } }
  const drop = (a: After) => { if (a === 'gone') hide(); else if (a) { old ||= a.old; d.onTaken(a.gone) } }
  return {
    options: (): BrowserWindowConstructorOptions => ({ transparent: true, backgroundColor: '#00000000', frame: false, show: false, focusable: false, skipTaskbar: true, resizable: false, hasShadow: false, thickFrame: false, title: T('Prices', 'Fiyatlar') }),
    adopt(n: BrowserWindow): void {
      if (!game) { n.destroy(); return }
      w = n
      n.setIgnoreMouseEvents(true)
      d.quiet(n)
    },
    /** The key was pressed. physical: where the game window is, in screen pixels. Returns the height of the game in the units of the page. */
    begin(physical: Rectangle, key: PictureKey): number {
      hide()
      what = key
      game = d.toDip(physical)
      pixels = physical
      timer = setTimeout(hide, STAY_MS)
      return game.height
    },
    /** The labels are drawn; box: the part of the game they need, empty if none are left, or if the plan is only in its box and stays; places: where the items are that they belong to; closing: what closes the screen of a plan. */
    put(box: unknown, places: unknown, how: unknown, closing?: unknown): void {
      const b = box as Rectangle | null
      if (!game || !b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return
      const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)), right = Math.min(game.width, Math.ceil(b.x + b.width)), bottom = Math.min(game.height, Math.ceil(b.y + b.height))
      const none = right <= x || bottom <= y
      if (none && how !== 'stays') { hide(); return }
      if (!w) return
      spots = spotsOf(places); ends = endsOf(closing)
      holds = how === 'stays' || how === 'busy' ? how : 'passing'
      clearTimeout(timer)
      if (holds !== 'stays') timer = setTimeout(hide, holds === 'passing' && what === 'army' ? ARMY_MS : STAY_MS)
      bare = none
      if (none) { w.hide(); return }
      w.setBounds({ x: Math.round(game.x) + x, y: Math.round(game.y) + y, width: right - x, height: bottom - y })
      show()
    },
    /** The player clicked in the game, at this place of the screen. The click was theirs and is over; nothing is done with it but this. */
    click(x: number, y: number, ctrl: boolean): void {
      if (!pixels || asleep) return
      const h = pixels.height, X = (x - pixels.x) / h, Y = (y - pixels.y) / h
      // A plan is followed click by click: it only goes with one that closes what it was made for
      if (what === 'army') { if (holds !== 'stays') return; if (isEnd(X, Y, ends)) { hide(); return } const on = afterPlacing(X, Y, spots); if (on !== null) d.onTaken([on]); return }
      if (holds !== 'stays') hide(); else drop(afterClick(X, Y, pixels.width / h, spots, ctrl))
    },
    wheel(x: number, ctrl: boolean): void {
      if (!pixels || asleep || what === 'army') return
      if (holds !== 'stays') { hide(); return }
      drop(afterWheel((x - pixels.x) / pixels.height, pixels.width / pixels.height, spots, ctrl))
    },
    /** A key that isn't one of the app's picture keys. */
    key(k: Press): void {
      if (!pixels || asleep || holds === 'busy') return
      const now = performance.now()
      if (holds === 'stays' && k !== 'own' && (what === 'army' || ends.walks)) pressed = [...pressed.filter((t) => now - t < KEYS_MS), now]
      if (what === 'army') { if (k === 'escape' || pressed.length >= KEYS) hide(); return }
      if (holds === 'passing') { hide(); return }
      if (k === 'escape') hide() // it closes the window the prices stand on
      else if ((k === 'page' || pressed.length >= KEYS) && spots.length) { pressed = []; drop(afterTab(pixels.width / pixels.height, spots)) } // the inventory can stay open
    },
    /** Which program is in front, asked twice a second; open: the game still runs. */
    look(front: 'game' | 'self' | 'other', open: boolean): void {
      if (!game) return
      if (!open || (holds !== 'stays' && front !== 'game')) { hide(); return }
      if (front === 'other') { asleep = true; if (w?.isVisible()) w.hide() } else if (front === 'game') { asleep = false; show() }
    },
    hide,
    shown: (): boolean => !!game,
    /** Where the game is, in the units of windows, while there is something on it. */
    game: (): Rectangle | null => game,
    /** They are there and can be seen. */
    awake: (): boolean => !!game && !asleep,
    /** Does another press of this key only take them away? Not if something changed since, and the army key looks whether another screen is open now. */
    closes: (key: PictureKey, inGame: boolean): boolean => !!game && what === key && holds === 'stays' && (!inGame || (key !== 'army' && !old)),
    /** A plan for the army is on the screen. */
    plan: (): boolean => !!game && what === 'army' && holds === 'stays',
    owns: (n: BrowserWindow): boolean => n === w,
    stays: (): boolean => !!game && holds === 'stays',
  }
}
