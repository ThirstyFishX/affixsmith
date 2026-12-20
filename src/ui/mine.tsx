import type { ComponentChildren } from 'preact'
import { named, type About, type Extra } from './card.tsx'
import { clean } from './parts.tsx'

/**
 * Your own item on the price screen: its name with the price next to it, small buttons for what it is, and one line per mod. Whatever
 * you pick becomes part of the search. The craft tabs use the fuller card of card.tsx.
 */
export const Head = ({ a, flags, figure, children }: { a: About; flags: string[]; figure: ComponentChildren; /** What it's worth, on the right. */ children?: ComponentChildren }) => <header class={`mine-head k-${a.rarity}`}>
  {figure}<h4 lang="en">{named(a.name || a.base, a.name && a.name !== a.base ? a.rarity : '')}<small>{a.name && a.name !== a.base && a.base}{flags.map((f) => <em class={f}>{f}</em>)}</small></h4>{children}</header>

/** A choice that takes as little room as its words. A picked one can have a field. */
export const Pill = ({ on, press, title, field, open, off, children }: { on: boolean; off?: boolean; press: () => void; title?: string | undefined; field?: ComponentChildren; /** It opens a panel, and whether that's open. */ open?: boolean; children: ComponentChildren }) => <span class={`pill ${on ? 'on' : ''}`}>
  <button title={title} disabled={off} {...(open === undefined ? { role: 'checkbox', 'aria-checked': on } : { 'aria-expanded': open })} onClick={press}>{children}{open !== undefined && <i class="chev" />}</button>{on && field}</span>

/** A line: the box to tick, the tier or range with the picture of what added it, the text, and the fields once it's picked. Without `x` it can't be searched for. */
export const MineRow = ({ kind, side, affix, tip, came, lines, after, x }: { kind?: string; side?: string | undefined; affix?: 'p' | 's' | null | undefined; tip?: string | undefined; came?: ComponentChildren; lines: string[]; /** Right after the text. */ after?: ComponentChildren; x?: Extra | undefined }) => {
  const text = lines.map((l, i) => <span class="ln">{clean(l)}{i === lines.length - 1 && after}</span>)
  return <div class={`mine-row k-${kind ?? 'explicit'} ${x ? `can ${x.on ? 'on' : x.part ? 'part' : ''}` : ''}`} onClick={x?.press}>
    <i class={x ? 'tickbox' : ''} /><small class={affix ?? ''}>{side && <span title={tip || undefined}>{side}</span>}{came}</small>
    {x ? <button role="checkbox" aria-checked={!!x.on} title={x.title}>{text}</button> : <span>{text}</span>}{x?.on && x.range}
  </div>
}
