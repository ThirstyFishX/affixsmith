import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { addable, addableBesides, addableTotals, addableUnique, type Row } from '../core/market.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset, Item } from '../core/types.ts'
import { starsOf } from '../core/value.ts'
import { nameOfTotal } from './market.tsx'

/** How many lines are listed before you type more. */
const MOST = 40
const num = (n: number) => String(Math.round(n * 100) / 100)

/** Adds a mod the item doesn't have to the search. Closed it is a single line under the mods; it never searches by itself. */
export function AddMod({ ds, item, own, wholeClass, taken, pick }: { ds: Dataset; item: Item; /** The item's own rows. */ own: Row[]; /** Any base of the item class counts, not only this one. */ wholeClass: boolean; /** Stat filters that are in the search already. */ taken: ReadonlySet<string>; pick: (r: Row) => void }) {
  const [open, setOpen] = useState(!!item.typed), [q, setQ] = useState(''), box = useRef<HTMLInputElement>(null), frame = useRef<HTMLDivElement>(null)
  useEffect(() => { setOpen(!!item.typed); setQ('') }, [item])
  const pressed = useRef(false)
  useEffect(() => { if (open) { box.current?.focus({ preventScroll: true }); if (pressed.current) frame.current?.scrollIntoView({ block: 'nearest' }) } pressed.current = true }, [open]) // the list would open behind the search button; one that is open from the start leaves the top of the page in sight
  // The ones buyers want most come first
  const all = useMemo(() => { if (!open) return []; const unique = item.rarity === 'Unique', lines = unique ? addableUnique(ds, item) : addable(ds, item, wholeClass); return [...addableTotals(item, own, lines).map((row) => ({ row, stars: 2 })), ...lines.map((row) => ({ row, stars: unique ? 0 : starsOf(item.baseDef!.k, row.label) })), ...(item.typed ? addableBesides(ds, item) : []).map((row) => ({ row, stars: -1 }))].sort((a, b) => b.stars - a.stars) }, [open, ds, item, own, wholeClass])
  const find = useMemo(() => finder(q), [q]), list = all.filter((a) => find.empty || find(a.row.label, `${nameOfTotal(a.row) ?? ''} ${a.row.mark ?? ''}`)), close = () => { setOpen(false); setQ('') }
  return <div ref={frame} class={`add-mod ${open ? 'open' : ''}`} lang={T('en', 'tr')} onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); close() } }}>
    <button class="add-line" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}><i aria-hidden="true">{open ? '−' : '+'}</i>{item.typed ? T('Add a mod', 'Mod ekle') : T('Search for another mod', 'Başka bir mod ara')}</button>
    {open && <>
      <input ref={box} type="search" placeholder={T('life, fire res, attack…', 'life, fire res, attack…')} aria-label={T('Search for another mod', 'Başka bir mod ara')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      <div class="add-list">{list.slice(0, MOST).map(({ row: r }) => { const range = r.reach, has = r.ids.some((id) => taken.has(id)); return <button key={r.id} disabled={has} title={has ? T('Already in your search', 'Aramanda zaten var') : undefined} onClick={() => { pick(r); close() }}>
        <small class={r.side ?? ''}>{r.side ? r.side.toUpperCase() : nameOfTotal(r) ? 'Σ' : ''}</small>{nameOfTotal(r) ? <span>{nameOfTotal(r)}</span> : <span lang="en" class={`k-${r.mark ?? ''}`}>{r.label}</span>}<small>{range && (range[0] === range[1] ? num(range[0]) : `${num(range[0])}–${num(range[1])}`)}{r.mark && r.mark !== 'skill' && <span lang="en">{r.mark[0]!.toUpperCase() + r.mark.slice(1)}</span>}</small></button> })}
        {!list.length && <p class="hint">{T('No mod like that comes on this item.', 'Bu iteme böyle bir mod gelmiyor.')}</p>}
        {list.length > MOST && <p class="hint">{T(`${list.length - MOST} more. Type to narrow it down.`, `${list.length - MOST} mod daha var. Yazarak daralt.`)}</p>}</div></>}
  </div>
}
