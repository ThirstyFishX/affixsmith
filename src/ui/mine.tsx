import type { ComponentChildren } from 'preact'
import { named, type About, type Extra } from './card.tsx'
import { T } from '../core/lang.ts'
import { clean } from './parts.tsx'

/** Where to read up on an item: its page on the wiki and on PoE2DB, in the user's browser. of: its English name. */
export const Pages = ({ of }: { of: string }) => <span class="lookup">{([['wiki', 'Wiki'], ['db', 'PoE2DB']] as const).map(([site, name]) => <button key={site} title={T(`Opens ${of} on ${name} in your browser`, `${of} için ${name} sayfasını tarayıcında açar`)} onClick={() => window.helper.openPage(site, of)}>{name}</button>)}</span>

/**
 * Your own item on the price screen: its name with the price next to it, small buttons for what it is, and one line per mod. Whatever
 * you pick becomes part of the search. The craft tabs use the fuller card of card.tsx.
 */
export const Head = ({ a, flags, figure, page, children }: { a: About; flags: string[]; figure: ComponentChildren; /** The English name to look it up by. */ page: string; /** What it's worth, on the right. */ children?: ComponentChildren }) => <header class={`mine-head k-${a.rarity}`}>
  {figure}<div><h4 lang="en">{named(a.name || a.base, a.name && a.name !== a.base ? a.rarity : '')}<small>{a.name && a.name !== a.base && a.base}{flags.map((f) => <em class={f}>{f}</em>)}</small></h4><Pages of={page} /></div>{children}</header>

/** A choice that takes as little room as its words. A picked one can have a field. */
export const Pill = ({ on, press, title, field, open, children }: { on: boolean; press: () => void; title?: string | undefined; field?: ComponentChildren; /** It opens a panel, and whether that's open. */ open?: boolean; children: ComponentChildren }) => <span class={`pill ${on ? 'on' : ''}`}>
  <button title={title} {...(open === undefined ? { role: 'checkbox', 'aria-checked': on } : { 'aria-expanded': open })} onClick={press}>{children}{open !== undefined && <i class="chev" />}</button>{on && field}</span>

/** A line: the box to tick, the tier or range with the picture of what added it, the text, and the fields once it's picked. Without `x` it can't be searched for. */
export const MineRow = ({ kind, side, affix, tip, came, lines, after, x }: { kind?: string; side?: string | undefined; affix?: 'p' | 's' | null | undefined; tip?: string | undefined; came?: ComponentChildren; lines: string[]; /** Right after the text. */ after?: ComponentChildren; x?: Extra | undefined }) => {
  const text = lines.map((l, i) => <span class="ln">{clean(l)}{i === lines.length - 1 && after}</span>)
  return <div class={`mine-row k-${kind ?? 'explicit'} ${x ? `can ${x.on ? 'on' : x.part ? 'part' : ''}` : ''}`} onClick={x?.press}>
    <i class={x ? 'tickbox' : ''} /><small class={affix ?? ''}>{side && <span title={tip || undefined}>{side}</span>}{came}</small>
    {x ? <button role="checkbox" aria-checked={!!x.on} title={x.title}>{text}</button> : <span>{text}</span>}{x?.on && x.range}
  </div>
}
