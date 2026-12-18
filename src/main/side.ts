import { screen, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'
import { beside, type Offset } from '../core/place.ts'
import { inFront } from './foreground.ts'

/**
 * Karşılaştırma penceresi: ana pencerenin yanında durur, onunla birlikte taşınır, gizlenir ve görünür. Yalnızca açıkken vardır; aynı
 * süreçte çalıştığı için ayrı bir program kadar bellek istemez. Ana pencere gibi klavyeyi almaz.
 */
export function createSide(win: BrowserWindow, d: { /** Üstte kalsın, klavyeyi almasın. */ quiet: (w: BrowserWindow) => void; saved: () => Offset | undefined; save: (o: Offset) => void; /** Klavyeyi oyuna geri ver. */ release: () => void }) {
  let side: BrowserWindow | null = null
  const put = (width: number, height: number) => side?.setBounds(beside(win.getBounds(), screen.getDisplayMatching(win.getBounds()).workArea, width, height, d.saved()))
  const follow = () => { if (side) { const b = side.getBounds(); put(b.width, b.height) } }
  const options: BrowserWindowConstructorOptions = { frame: false, show: false, skipTaskbar: true, minWidth: 260, minHeight: 160, backgroundColor: '#100d0a', title: 'Karşılaştırma' }
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url !== 'about:blank' || frameName !== 'side') return { action: 'deny' }
    side?.destroy()
    return { action: 'allow', overrideBrowserWindowOptions: options }
  })
  win.webContents.on('did-create-window', (w) => {
    side = w
    d.quiet(w)
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    const dropped = () => { const a = w.getBounds(), b = win.getBounds(); d.save({ dx: a.x - b.x, dy: a.y - b.y }); d.release() } // sürüklemek klavyeyi alır; bırakılınca oyuna döner
    w.on('moved', dropped)
    w.on('resized', dropped)
    w.on('closed', () => { if (side === w) side = null })
  })
  win.on('move', follow)
  win.on('hide', () => side?.hide())
  win.on('show', () => { follow(); side?.showInactive() })
  return {
    /** İçerik çizildi: yüksekliği içeriğe göre ayarlanır, ilk seferde gösterilir. */
    fit(height: unknown): void {
      if (!side || typeof height !== 'number' || !(height > 0)) return
      put(side.getBounds().width, height)
      if (win.isVisible() && !side.isVisible()) side.showInactive()
    },
    handle: (): Buffer | undefined => side?.getNativeWindowHandle(),
    front: (): boolean => !!side && inFront(side.getNativeWindowHandle()),
  }
}
