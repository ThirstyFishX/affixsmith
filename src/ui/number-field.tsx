import { useEffect, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { DEAD, dragged, typed, unitOf } from '../core/scrub.ts'

/** A number you type, or change by holding it and dragging left or right. */
export function NumberField({ label, empty, value, own, size, min, max, first = false, late = false, set, enter }: { label: string; /** Shown while it's empty. */ empty: string; value: string; /** Where dragging starts while it's empty. */ own: number; /** What it usually goes up to. */ size: number; /** The other end of the range, which it can't be dragged past. */ min?: string | undefined; max?: string | undefined; /** Takes the keyboard as soon as it appears. */ first?: boolean; /** What is typed counts when it's complete, on Enter or when the field is left: the 1 of 15 is not a 1. */ late?: boolean; set: (v: string) => void; enter: () => void }) {
  const box = useRef<HTMLInputElement>(null), drag = useRef<{ x: number; from: number; on: boolean } | null>(null), [draft, setDraft] = useState<string | null>(null)
  const done = () => { if (draft === null) return; setDraft(null); if (draft !== value) set(draft) }
  useEffect(() => { if (first) box.current?.focus() }, [])
  const writing = () => document.activeElement === box.current
  const over = (e: PointerEvent, click: boolean) => {
    const d = drag.current; drag.current = null
    if (!d) return
    box.current!.classList.remove('drag')
    if (box.current!.hasPointerCapture(e.pointerId)) box.current!.releasePointerCapture(e.pointerId)
    if (d.on || !click) window.helper.typing(false) // nothing is being typed, so the keyboard goes back to the game
    else { box.current!.focus(); box.current!.select() }
  }
  return <input ref={box} class="num-field" inputMode="decimal" aria-label={label} placeholder={empty} value={draft ?? value} title={T('Type a number, or hold and drag left or right. Shift makes it slower.', 'Sayıyı yaz ya da basılı tutup sağa sola kaydır. Shift basılıyken yavaş değişir.')}
    onInput={(e) => (late ? setDraft : set)(e.currentTarget.value)} onBlur={done} onKeyDown={(e) => { if (e.key !== 'Enter') return; if (draft === null) enter(); else { done(); setTimeout(enter, 60) } }} // after the screen shows it
    onMouseDown={(e) => { if (!writing()) e.preventDefault() }}
    onPointerDown={(e) => { if (e.button || writing()) return; drag.current = { x: e.clientX, from: typed(value) ?? own, on: false }; e.currentTarget.setPointerCapture(e.pointerId) }}
    onPointerMove={(e) => {
      const d = drag.current, dx = d ? e.clientX - d.x : 0
      if (!d || (!d.on && Math.abs(dx) <= DEAD)) return
      if (!d.on) { d.on = true; e.currentTarget.classList.add('drag') }
      const n = String(dragged(d.from, dx, { size, unit: unitOf(d.from), slow: e.shiftKey, min: typed(min ?? ''), max: typed(max ?? '') }))
      if (n !== value) set(n)
    }}
    onPointerUp={(e) => over(e, true)} onPointerCancel={(e) => over(e, false)} />
}
