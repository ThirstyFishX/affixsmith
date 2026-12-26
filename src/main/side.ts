import { screen, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'
import { beside, type Offset } from '../core/place.ts'
import { inFront } from './foreground.ts'

/**
 * A small window next to the main one, for your own item (right) or what a boss drops (left): it moves, hides and shows with it. It only exists while it is open; it runs in the same
 * process, so it doesn't need as much memory as a separate program. Like the main window it doesn't take the keyboard.
 */
export function createSide(win: BrowserWindow, d: { where: 'left' | 'right'; title: () => string; /** Stay on top, don't take the keyboard. */ quiet: (w: BrowserWindow) => void; saved: () => Offset | undefined; save: (o: Offset) => void; /** Give the keyboard back to the game. */ release: () => void }) {
  let side: BrowserWindow | null = null
  const put = (width: number, height: number) => side?.setBounds(beside(win.getBounds(), screen.getDisplayMatching(win.getBounds()).workArea, width, height, d.saved(), d.where))
  const follow = () => { if (side) { const b = side.getBounds(); put(b.width, b.height) } }
  const options = (): BrowserWindowConstructorOptions => ({ frame: false, show: false, skipTaskbar: true, minWidth: 260, minHeight: 160, backgroundColor: '#100d0a', title: d.title() })
  const adopt = (w: BrowserWindow) => {
    side = w
    d.quiet(w)
    const dropped = () => { const a = w.getBounds(), b = win.getBounds(); d.save({ dx: a.x - b.x, dy: a.y - b.y }); d.release() } // dragging takes the keyboard; when dropped it goes back to the game
    w.on('moved', dropped)
    w.on('resized', dropped)
    w.on('closed', () => { if (side === w) side = null })
  }
  win.on('move', follow)
  win.on('hide', () => side?.hide())
  win.on('show', () => { follow(); side?.showInactive() })
  return {
    options: (): BrowserWindowConstructorOptions => { side?.destroy(); return options() },
    adopt,
    /** The content is drawn: the height is set to fit it, and the first time the window is shown. */
    fit(height: unknown): void {
      if (!side || typeof height !== 'number' || !(height > 0)) return
      put(side.getBounds().width, height)
      if (win.isVisible() && !side.isVisible()) side.showInactive()
    },
    /** The text of the app got larger or smaller: so does the window. The page says the new height once it is drawn. */
    scale(by: number): void { if (side) { const b = side.getBounds(); put(Math.round(b.width * by), Math.round(b.height * by)) } },
    handle: (): Buffer | undefined => side?.getNativeWindowHandle(),
    front: (): boolean => !!side && inFront(side.getNativeWindowHandle()),
  }
}
