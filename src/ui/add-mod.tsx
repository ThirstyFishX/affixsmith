import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { addable, type Row } from '../core/market.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset, Item } from '../core/types.ts'
import { starsOf } from '../core/value.ts'

/** How many lines are listed before you type more. */
const MOST = 40
const num = (n: number) => String(Math.round(n * 100) / 100)

/** Adds a mod the item doesn't have to the search. Closed it is a single line under the mods; it never searches by itself. */
export function AddMod({ ds, item, wholeClass, taken, pick }: { ds: Dataset; item: Item; /** Any base of the item class counts, not only this one. */ wholeClass: boolean; /** Stat filters that are in the search already. */ taken: ReadonlySet<string>; pick: (r: Row) => void }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), box = useRef<HTMLInputElement>(null), frame = useRef<HTMLDivElement>(null)
  useEffect(() => { setOpen(false); setQ('') }, [item])
  useEffect(() => { if (open) { box.current?.focus({ preventScroll: true }); frame.current?.scrollIntoView({ block: 'nearest' }) } }, [open]) // the list would open behind the search button
  // The ones buyers want most come first
  const all = useMemo(() => (open ? addable(ds, item, wholeClass).map((row) => ({ row, stars: starsOf(item.baseDef!.k, row.label) })).sort((a, b) => b.stars - a.stars) : []), [open, ds, item, wholeClass])
  const find = useMemo(() => finder(q), [q]), list = all.filter((a) => find.empty || find(a.row.label)), close = () => { setOpen(false); setQ('') }
  return <div ref={frame} class={`add-mod ${open ? 'open' : ''}`} lang={T('en', 'tr')} onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); close() } }}>
    <button class="add-line" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}><i aria-hidden="true">{open ? '−' : '+'}</i>{T('Search for another mod', 'Başka bir mod ara')}</button>
    {open && <>
      <input ref={box} type="search" placeholder={T('life, fire res, attack…', 'life, fire res, attack…')} aria-label={T('Search for another mod', 'Başka bir mod ara')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      <div class="add-list">{list.slice(0, MOST).map(({ row: r }) => { const range = r.reach, has = r.ids.some((id) => taken.has(id)); return <button key={r.id} disabled={has} title={has ? T('Already in your search', 'Aramanda zaten var') : undefined} onClick={() => { pick(r); close() }}>
        <small class={r.side ?? ''}>{r.side === 'p' ? 'P' : 'S'}</small><span lang="en">{r.label}</span><small>{range && (range[0] === range[1] ? num(range[0]) : `${num(range[0])}–${num(range[1])}`)}</small></button> })}
        {!list.length && <p class="hint">{T('No mod like that comes on this item.', 'Bu iteme böyle bir mod gelmiyor.')}</p>}
        {list.length > MOST && <p class="hint">{T(`${list.length - MOST} more. Type to narrow it down.`, `${list.length - MOST} mod daha var. Yazarak daralt.`)}</p>}</div></>}
  </div>
}
