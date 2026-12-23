import { render, type ComponentChildren } from 'preact'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import type { Ends } from '../core/army/ends.ts'
import type { Spot } from '../core/stash/taken.ts'
import { PriceContext } from './parts.tsx'

/** Height of the text, in game heights: as large as the game's own text. */
const TEXT = 0.0148
/** A label on top of the game. x, y: its place in game heights from the top left corner of the game, so it fits every resolution. */
export interface Tag { x: number; y: number; /** The label starts here and is centered on y; otherwise x, y is its top left corner. */ beside?: boolean; /** The label ends here and is centered on x. */ under?: boolean; cls?: string; /** At most this wide, in game heights. */ wide?: number; /** Exactly this large, in game heights. */ size?: { w: number; h?: number }; /** The item was taken: nothing is shown, but the place is kept so that the window doesn't jump. */ taken?: boolean; /** Only a message: it goes with the next click or key, or, while something is being read, with the next click. */ passing?: 'passing' | 'busy'; body: ComponentChildren }
/** For labels that don't belong to items. */
const NOWHERE: Spot[] = []

/** Draws the labels in a see-through window above the game (main/labels.ts). h: the height of the game in page units; spots: the items they belong to (a click there doesn't take the others away); ends: what closes the screen a plan was made for. */
export function Labels({ h, tags, spots = NOWHERE, ends }: { h: number; tags: Tag[]; spots?: Spot[]; ends?: Ends }) {
  const root = useRef<HTMLElement | null>(null), [ready, setReady] = useState(false), prices = useContext(PriceContext)
  useEffect(() => {
    const w = open('about:blank', 'labels', 'width=10,height=10')
    if (!w) return
    const d = w.document, css = d.createElement('link'), box = d.createElement('div')
    d.documentElement.lang = T('en', 'tr'); d.documentElement.className = 'above'; box.className = 'tags'
    css.rel = 'stylesheet'; css.href = new URL('styles.css', location.href).href; css.onload = () => setReady(true)
    d.head.append(css); d.body.append(box)
    root.current = box
    return () => { render(null, box); root.current = null; w.close() }
  }, [])
  useLayoutEffect(() => {
    const box = root.current
    if (!ready || !box) return
    box.style.left = box.style.top = '0px'; box.style.fontSize = `${Math.max(12, h * TEXT)}px`
    // Another window is another tree: the exchange rate and the currency pictures have to be handed over
    render(<PriceContext.Provider value={prices}>{tags.map((t) => <div class={`pricetag ${t.beside ? 'beside' : t.under ? 'under' : ''} ${t.cls ?? ''}`} style={{ left: `${t.x * h}px`, top: `${t.y * h}px`, visibility: t.taken ? 'hidden' : undefined, maxWidth: t.wide ? `${t.wide * h}px` : undefined, width: t.size ? `${t.size.w * h}px` : undefined, height: t.size?.h ? `${t.size.h * h}px` : undefined }}>{t.body}</div>)}</PriceContext.Provider>, box)
    for (const i of box.querySelectorAll('img')) i.loading = 'eager' // the window is tiny until they are measured
    const all = [...box.children].map((e) => e.getBoundingClientRect())
    if (!all.length) { window.helper.labelsAt({ x: 0, y: 0, width: 0, height: 0 }, [], 'passing'); return } // the last item was taken
    // The window is only as large as the labels, and never reaches past the corner of the game
    const x = Math.max(0, Math.floor(Math.min(...all.map((r) => r.left)))), y = Math.max(0, Math.floor(Math.min(...all.map((r) => r.top))))
    box.style.left = `${-x}px`; box.style.top = `${-y}px`
    window.helper.labelsAt({ x, y, width: Math.max(...all.map((r) => r.right)) - x, height: Math.max(...all.map((r) => r.bottom)) - y }, spots, tags.find((t) => t.passing)?.passing ?? 'stays', ends)
  }, [ready, h, tags, spots, ends, prices])
  return null
}
/** A single message instead of prices: in the corner of the game, where the lists are. */
export const notice = (text: string, cls = ''): Tag[] => [{ x: 0.03, y: 0.03, cls: `note ${cls === 'busy' ? '' : cls}`, passing: cls === 'busy' ? 'busy' : 'passing', body: text }]
