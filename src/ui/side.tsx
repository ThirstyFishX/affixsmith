import { createContext, render, type ComponentChildren } from 'preact'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'

/** How large the player wants the text. The main window is zoomed as a whole; these windows do it themselves, because the browser would zoom the labels on top of the game with them. */
export const ScaleContext = createContext(1)

/** Draws its children outside the main window, in a small window next to it: 'side' stands right of it, 'drops' left. Calls onFail if that can't be opened. */
export function Side({ name = 'side', title, head, width, onClose, onFail, children }: { name?: 'side' | 'drops'; title: string; head: ComponentChildren; width: number; onClose: () => void; onFail: () => void; children: ComponentChildren }) {
  const root = useRef<HTMLElement | null>(null), close = useRef(onClose), [ready, setReady] = useState(false), scale = useContext(ScaleContext)
  close.current = onClose
  useEffect(() => {
    const gone = () => close.current()
    const size = `width=${Math.round(width * scale)},height=300`, w = name === 'drops' ? open('about:blank', 'drops', size) : open('about:blank', 'side', size)
    if (!w) { onFail(); return }
    const d = w.document, css = d.createElement('link'), box = d.createElement('div')
    d.documentElement.lang = T('en', 'tr'); d.title = title; box.id = 'app'
    css.rel = 'stylesheet'; css.href = new URL('styles.css', location.href).href; css.onload = () => setReady(true)
    d.head.append(css); d.body.append(box)
    root.current = box
    w.addEventListener('pagehide', gone)
    return () => { w.removeEventListener('pagehide', gone); render(null, box); root.current = null; w.close() }
  }, [])
  useLayoutEffect(() => {
    if (!ready || !root.current) return
    root.current.style.setProperty('zoom', String(scale))
    render(<><header class="plate small"><div class="title">{head}</div><button class="icon close" title={T('Close', 'Kapat')} aria-label={T(`Close: ${title}`, `Kapat: ${title}`)} onClick={onClose}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></header><div class="scroll"><div class="fit">{children}</div></div></>, root.current)
    const bar = root.current.querySelector('header')!, body = root.current.querySelector('.fit')!
    window.helper.sideSize(name, bar.getBoundingClientRect().height + body.getBoundingClientRect().height + 2)
  })
  return null
}
