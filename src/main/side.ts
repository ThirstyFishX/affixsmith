import { screen, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'
import { T } from '../core/lang.ts'
import { beside, type Offset } from '../core/place.ts'
import { inFront } from './foreground.ts'

/**
 * The window with your own item: sits to the right of the main window and moves, hides and shows with it. It only exists while it is open; it runs in the same
 * process, so it doesn't need as much memory as a separate program. Like the main window it doesn't take the keyboard.
 */
export function createSide(win: BrowserWindow, d: { /** Stay on top, don't take the keyboard. */ quiet: (w: BrowserWindow) => void; saved: () => Offset | undefined; save: (o: Offset) => void; /** Give the keyboard back to the game. */ release: () => void }) {
  let side: BrowserWindow | null = null
  const put = (width: number, height: number) => side?.setBounds(beside(win.getBounds(), screen.getDisplayMatching(win.getBounds()).workArea, width, height, d.saved()))
  const follow = () => { if (side) { const b = side.getBounds(); put(b.width, b.height) } }
  const options = (): BrowserWindowConstructorOptions => ({ frame: false, show: false, skipTaskbar: true, minWidth: 260, minHeight: 160, backgroundColor: '#100d0a', title: T('Comparison', 'Karşılaştırma') })
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url !== 'about:blank' || frameName !== 'side') return { action: 'deny' }
    side?.destroy()
    return { action: 'allow', overrideBrowserWindowOptions: options() }
  })
  win.webContents.on('did-create-window', (w) => {
    side = w
    d.quiet(w)
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    const dropped = () => { const a = w.getBounds(), b = win.getBounds(); d.save({ dx: a.x - b.x, dy: a.y - b.y }); d.release() } // dragging takes the keyboard; when dropped it goes back to the game
    w.on('moved', dropped)
    w.on('resized', dropped)
    w.on('closed', () => { if (side === w) side = null })
  })
  win.on('move', follow)
  win.on('hide', () => side?.hide())
  win.on('show', () => { follow(); side?.showInactive() })
  return {
    /** The content is drawn: the height is set to fit it, and the first time the window is shown. */
    fit(height: unknown): void {
      if (!side || typeof height !== 'number' || !(height > 0)) return
      put(side.getBounds().width, height)
      if (win.isVisible() && !side.isVisible()) side.showInactive()
    },
    handle: (): Buffer | undefined => side?.getNativeWindowHandle(),
    front: (): boolean => !!side && inFront(side.getNativeWindowHandle()),
  }
}
