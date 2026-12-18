import { render, type ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

/** Çocuklarını ana pencerenin dışında, yanında duran küçük pencerede çizer. Açılamazsa onFail çağrılır. */
export function Side({ head, width, onClose, onFail, children }: { head: ComponentChildren; width: number; onClose: () => void; onFail: () => void; children: ComponentChildren }) {
  const root = useRef<HTMLElement | null>(null), [ready, setReady] = useState(false)
  useEffect(() => {
    const w = open('about:blank', 'side', `width=${width},height=300`)
    if (!w) { onFail(); return }
    const d = w.document, css = d.createElement('link'), box = d.createElement('div')
    d.documentElement.lang = 'tr'; d.title = 'Karşılaştırma'; box.id = 'app'
    css.rel = 'stylesheet'; css.href = new URL('styles.css', location.href).href; css.onload = () => setReady(true)
    d.head.append(css); d.body.append(box)
    root.current = box
    w.addEventListener('pagehide', onClose)
    return () => { w.removeEventListener('pagehide', onClose); render(null, box); root.current = null; w.close() }
  }, [])
  useLayoutEffect(() => {
    if (!ready || !root.current) return
    render(<><header class="plate small"><div class="title">{head}</div><button class="icon close" title="Kapat" aria-label="Karşılaştırmayı kapat" onClick={onClose}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></header><div class="scroll"><div class="fit">{children}</div></div></>, root.current)
    const bar = root.current.querySelector('header')!, body = root.current.querySelector('.fit')!
    window.helper.sideSize(bar.getBoundingClientRect().height + body.getBoundingClientRect().height + 2)
  })
  return null
}
