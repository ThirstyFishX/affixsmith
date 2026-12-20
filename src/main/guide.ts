import { screen, type BrowserWindow, type BrowserWindowConstructorOptions, type Rectangle } from 'electron'
import fs from 'node:fs'
import type { Event } from '../core/guide.ts'
import { T } from '../core/lang.ts'
import { inFront } from './foreground.ts'
import { createGameLog, findGameLog, isGameLog } from './game-log.ts'

export interface Spot { x: number; y: number }
/** off: not turned on. missing: the game's log isn't in any of the usual places. */
export type GuideState = 'off' | 'searching' | 'following' | 'missing'
const WIDTH = 300, EDGE = 14
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)))

/**
 * The campaign guide: a small window of its own that doesn't take the keyboard. It shows while the game is in front and the player is in a campaign area,
 * whether the main window is open or not; outside the campaign it doesn't exist. What it says follows the game's log (game-log.ts). It never causes a key press, a picture or a search.
 */
export function createGuide(d: {
  /** Stay on top, don't take the keyboard. */ quiet: (w: BrowserWindow) => void
  /** Where the player dragged it to. */ spot: () => Spot | undefined; move: (at: Spot) => void
  /** Give the keyboard back to the game. */ release: () => void
  /** Where the game is on the screen. */ game: () => Rectangle | null
  onEvents: (events: Event[]) => void; onState: () => void; log: (s: string) => void
}) {
  let w: BrowserWindow | null = null, height = 0, state: GuideState = 'off'
  const book = createGameLog({ log: d.log, onEvents: d.onEvents })
  /** The place from the settings if it is still on a screen, otherwise the left edge of the game. It grows downwards and never leaves the screen. */
  function put(): void {
    if (!w) return
    const at = d.spot(), onScreen = at && screen.getAllDisplays().some(({ workArea: a }) => at.x > a.x - WIDTH + 60 && at.x < a.x + a.width - 60 && at.y >= a.y - 10 && at.y < a.y + a.height - 40)
    const game = onScreen ? null : d.game(), from = onScreen ? at : game ? { x: game.x + EDGE, y: game.y + Math.round(game.height * 0.16) } : null
    const area = (from ? screen.getDisplayNearestPoint({ x: from.x + WIDTH / 2, y: from.y + 10 }) : screen.getPrimaryDisplay()).workArea, h = Math.min(Math.ceil(height), Math.round(area.height * 0.7))
    const spot = from ?? { x: area.x + EDGE, y: area.y + Math.round(area.height * 0.16) }
    w.setBounds({ x: Math.round(clamp(spot.x, area.x, area.x + area.width - WIDTH)), y: Math.round(clamp(spot.y, area.y, area.y + area.height - h)), width: WIDTH, height: h })
  }
  function follow(file: string | null): void { state = file ? 'following' : 'missing'; book.follow(file); d.onState() }
  return {
    options: (): BrowserWindowConstructorOptions => { w?.destroy(); return { frame: false, show: false, skipTaskbar: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, width: WIDTH, height: 120, backgroundColor: '#11100e', title: T('Campaign guide', 'Campaign rehberi') } },
    adopt(n: BrowserWindow): void {
      w = n; height = 0
      d.quiet(n)
      n.on('moved', () => { const b = n.getBounds(); d.move({ x: b.x, y: b.y }); d.release() }) // dragging takes the keyboard; when dropped it goes back to the game
      n.on('closed', () => { if (w === n) { w = null; height = 0 } })
    },
    /** The card is drawn, this high. */
    fit(h: unknown): void {
      if (typeof h !== 'number' || !(h > 0) || !Number.isFinite(h)) return
      height = h; put()
    },
    /** saved: the file the player picked by hand. */
    async turn(on: boolean, saved?: string): Promise<void> {
      if (!on) { state = 'off'; book.follow(null); w?.hide(); return }
      state = 'searching'
      const file = saved && isGameLog(saved) && fs.existsSync(saved) ? saved : await findGameLog()
      if (state !== 'searching') return // turned off in the meantime
      d.log(`guide: on, the game's log ${file ? 'was found' : "wasn't found"}`)
      follow(file)
    },
    /** The player picked a file. false: it isn't the game's log. */
    pick(file: string): boolean { if (!isGameLog(file) || !fs.existsSync(file)) return false; follow(file); return true },
    /** Twice a second. The log is only looked at while the game or the app is in front, so a new area shows within half a second. */
    tick(game: boolean, self: boolean): void {
      if (state === 'off') return
      if (game || self) void book.read()
      if (!w || w.isDestroyed()) return
      const show = height > 0 && (game || self)
      if (show && !w.isVisible()) { put(); w.showInactive() } else if (!show && w.isVisible()) w.hide()
    },
    state: (): GuideState => state,
    events: book.events,
    handle: (): Buffer | undefined => (w && !w.isDestroyed() ? w.getNativeWindowHandle() : undefined),
    front: (): boolean => !!w && !w.isDestroyed() && w.isVisible() && inFront(w.getNativeWindowHandle()),
  }
}
