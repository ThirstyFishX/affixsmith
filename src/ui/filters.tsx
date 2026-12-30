import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { DEEPER, MORE, SECTIONS, marksOf, type Edit, type Form, type Mark, type More, type Row } from '../core/market.ts'
import type { Item } from '../core/types.ts'
import { YesNo } from './mine.tsx'
import { Menu } from './parts.tsx'

type Local = Omit<Form, 'league'>
/** The choices of the site for the filters that take a word, in its order. The first one is where a search starts. */
const RARITY = [['', 'Any Non-Unique'], ['any', 'Any'], ['normal', 'Normal'], ['magic', 'Magic'], ['rare', 'Rare'], ['unique', 'Unique'], ['uniquefoil', 'Unique (Foil)']] as const
const FOIL = [['', 'Any'], ['uniquefoil', 'Unique (Foil)']] as const
const HINT = [['', 'Any'], ['Victorious', 'Victorious'], ['Cowardly', 'Cowardly'], ['Deadly', 'Deadly']] as const
const CURRENCY = [['', 'Exalted Orb Equivalent'], ['exalted_divine', 'Exalted or Divine Orbs'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb'], ['divine', 'Divine Orb'], ['annul', 'Orb of Annulment'], ['regal', 'Regal Orb'], ['vaal', 'Vaal Orb'], ['alch', 'Orb of Alchemy'], ['aug', 'Orb of Augmentation'], ['transmute', 'Orb of Transmutation'], ['mirror', 'Mirror of Kalandra']] as const
const LISTED = [['', 'Any Time'], ['1hour', 'Up to an Hour Ago'], ['3hours', 'Up to 3 Hours Ago'], ['12hours', 'Up to 12 Hours Ago'], ['1day', 'Up to a Day Ago'], ['3days', 'Up to 3 Days Ago'], ['1week', 'Up to a Week Ago'], ['2weeks', 'Up to 2 Weeks Ago'], ['1month', 'Up to 1 Month Ago'], ['2months', 'Up to 2 Months Ago']] as const
/** The questions the site answers with yes or no, in the order of the game. */
const ASKS: [name: string, of: Mark | 'corrupted' | 'identified' | 'desecrated' | 'crafted'][] = [
  ['Identified', 'identified'], ['Fractured', 'fractured'], ['Corrupted', 'corrupted'], ['Sanctified', 'sanctified'], ['Twice Corrupted', 'twice'], ['Cultivated Vaal Unique', 'cultivated'],
  ['Unrevealed', 'unrevealed'], ['Desecrated', 'desecrated'], ['Crafted', 'crafted'], ['Foreseeing', 'foreseeing'], ['Mirrored', 'mirrored'],
]
/** Which sections are open, as long as the app runs: whoever uses one uses it for the next item too. */
let opened: ReadonlySet<string> = new Set(['Type Filters'])

/** How many of these filters were changed by the player, in one section or in all of them. */
export function changed(item: Item, rows: Row[], edits: Record<string, Edit>, f: Local, group?: string): number {
  const start = marksOf(item, false), here = (g: string) => !group || g === group
  return rows.filter((r) => r.kind !== 'mod' && !r.id.startsWith('t') && edits[r.id]?.on && here(r.path?.[0] ?? 'misc_filters')).length + (Object.keys(f.more ?? {}) as (keyof More)[]).filter((k) => f.more![k] && here(MORE[k].split('/')[0]!)).length
    + (here('misc_filters') ? Number(f.corrupted !== false) + (Object.keys(start) as Mark[]).filter((m) => (f[m] ?? null) !== start[m]).length : 0)
}

/** Market search: the sections of the game's own Market window, with everything they have in them. The mods have a list of their own below. */
export function Filters({ item, rows, edits, local, set, field }: { item: Item; rows: Row[]; edits: Record<string, Edit>; local: Local; set: (f: Local) => void; /** A box for the lowest or the highest value. */ field: (r: Row, end: 'min' | 'max') => ComponentChildren }) {
  const [open, setOpen] = useState(opened), unique = item.rarity === 'Unique', more = local.more ?? {}
  const turn = (name: string) => { const n = new Set(open); if (!n.delete(name)) n.add(name); opened = n; setOpen(n) }
  const say = (x: More) => set({ ...local, more: { ...more, ...x } })
  const number = (r: Row, extra?: ComponentChildren) => <div key={r.id} class={`fl ${edits[r.id]?.on ? 'on' : ''}`}><span lang="en">{r.label}</span>{extra}<span class="range">{field(r, 'min')}{field(r, 'max')}</span></div>
  const words = (name: string, key: keyof More, list: readonly (readonly [string, string])[]) => <div class={`fl ${more[key] ? 'on' : ''}`}><span lang="en">{name}</span><Menu name={name} value={more[key] ?? ''} list={list} on={(v) => say({ [key]: v })} /></div>
  /** A click goes on to the next answer: only such items, none of them, doesn't matter. */
  const ask = ([name, of]: typeof ASKS[number]) => {
    const kept = of === 'identified' || of === 'desecrated' || of === 'crafted', v = kept ? (more[of] ? more[of] === 'true' : null) : local[of] ?? null, next = v === null ? true : v ? false : null
    const press = () => {
      if (kept) say({ [of]: next === null ? '' : String(next) })
      else if (of === 'corrupted') set({ ...local, corrupted: next, ...(next === false ? Object.fromEntries(DEEPER.map((m) => [m, null])) : {}) })
      else set({ ...local, [of]: next, ...(next && DEEPER.includes(of) ? { corrupted: true } : {}) }) // nothing else can be that
    }
    return <YesNo key={of} name={name} v={v} press={press} title={v === null ? T(`Doesn't matter. Click to search only for ${name} items`, `Fark etmez. Yalnızca ${name} olanları aramak için tıkla`) : v ? T(`Only ${name} items. Click to leave them out`, `Yalnızca ${name} olanlar. Onları çıkarmak için tıkla`) : T(`No ${name} items. Click if it doesn't matter`, `${name} olanlar çıkmaz. Fark etmiyorsa tıkla`)} />
  }
  /** What a section has besides its numbers. */
  const first: Record<string, ComponentChildren> = {
    'Type Filters': <>{!unique && item.typed!.what === 'base' && <div class={`fl ${local.scope === 'class' ? 'on' : ''}`}><span lang="en">Item Category</span><Menu name="Item Category" value={local.scope} list={[['type', item.base], ['class', item.cls]]} on={(scope) => set({ ...local, scope })} /></div>}{words('Item Rarity', 'rarity', unique ? FOIL : RARITY)}</>,
  }
  const last: Record<string, ComponentChildren> = {
    'Endgame Filters': words('Ultimatum Trial Hint', 'hint', HINT),
    Miscellaneous: <div class="pills">{ASKS.map(ask)}</div>,
    'Trade Filters': <>{words('Listed', 'listed', LISTED)}<div class="pills"><YesNo name="Collapse Listings by Account" v={more.collapse ? true : null} press={() => say({ collapse: more.collapse ? '' : 'true' })} title={T('Only one listing of each seller', 'Her satıcının yalnızca bir ilanı')} /></div></>,
  }
  /** Counted things have a row but no section of their own on the site: they belong to what doesn't fit elsewhere. */
  const loose = rows.filter((r) => r.kind === 'base' && !r.path && !r.id.startsWith('t'))
  return <div class="filters">{SECTIONS.map((s) => {
    const own = [...rows.filter((r) => r.path?.[0] === s.group), ...(s.name === 'Miscellaneous' ? loose : [])], shut = !open.has(s.name), n = shut ? changed(item, rows, edits, local, s.group) : 0
    return <section key={s.name}><button aria-expanded={!shut} onClick={() => turn(s.name)}><span lang="en">{s.name}</span>{n > 0 && <b>{n}</b>}<i class="chev" /></button>
      {!shut && <div>{first[s.name]}{own.map((r) => number(r, r.id === 'price' && <Menu name={T('Currency', 'Para birimi')} value={more.currency ?? ''} list={CURRENCY} on={(currency) => say({ currency })} />))}{last[s.name]}</div>}</section>
  })}</div>
}
