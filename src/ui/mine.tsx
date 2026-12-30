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
export const Head = ({ a, flags, figure, page, children }: { a: About; flags: string[]; figure: ComponentChildren; /** The English name to look it up by. */ page: string | null; /** What it's worth, on the right. */ children?: ComponentChildren }) => <header class={`mine-head k-${a.rarity}`}>
  {figure}<div><h4 lang="en">{named(a.name || a.base, a.name && a.name !== a.base ? a.rarity : '')}<small>{a.name && a.name !== a.base && a.base}{flags.map((f) => <em class={f}>{f}</em>)}</small></h4>{page && <Pages of={page} />}</div>{children}</header>

/** The same in a single line, for the simple view. */
export const HeadLine = ({ a, flags }: { a: About; flags: string[] }) => <header class={`mine-head line k-${a.rarity}`}>
  <h4 lang="en">{named(a.name || a.base, a.name && a.name !== a.base ? a.rarity : '')}{a.name && a.name !== a.base && <small>{a.base}</small>}</h4>{flags.map((f) => <em lang="en" class={f}>{f}</em>)}</header>

/** The range of a mod as a bar: a mark where the item's own value is, filled from the lowest value that is searched for. */
export const RollBar = ({ span: [low, high], own, min, label, set }: { span: readonly [number, number]; /** null: the item doesn't have the mod. */ own: number | null; min: string; label: string; set: (min: string) => void }) => {
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - low) / (high - low)) * 100))}%`, least = min === '' ? low : Number(min)
  return <label class="rollbar" style={{ '--least': at(least) }} onClick={(e) => e.stopPropagation()}><small>{low}</small><small>{high}</small>{own !== null && <i style={{ left: at(own) }} />}<input type="range" aria-label={label} min={low} max={high} step={[low, high, own ?? low].every(Number.isInteger) ? 1 : 0.01} value={least} onInput={(e) => set(e.currentTarget.value)} /></label>
}

/** A choice that takes as little room as its words. A picked one can have a field. */
export const Pill = ({ on, press, title, field, open, children }: { on: boolean; press: () => void; title?: string | undefined; field?: ComponentChildren; /** It opens a panel, and whether that's open. */ open?: boolean; children: ComponentChildren }) => <span class={`pill ${on ? 'on' : ''}`}>
  <button title={title} {...(open === undefined ? { role: 'checkbox', 'aria-checked': on } : { 'aria-expanded': open })} onClick={press}>{children}{open !== undefined && <i class="chev" />}</button>{on && field}</span>

/** Something an item is or isn't: Yes, only such items; No, none of them; without either it doesn't matter. */
export const YesNo = ({ name, v, title, press }: { name: string; v: boolean | null; title: string; press: () => void }) => <Pill on={v !== null} title={title} press={press}><span lang="en" class={v ? name : ''}>{name}</span>{v !== null && <b class={v ? 'yes' : 'no'}>{v ? T('Yes', 'Evet') : T('No', 'Hayır')}</b>}</Pill>

/** Lines of one kind under their name. The name is left out where an item has a single kind of line. */
export const Group = ({ name, bare = false, children }: { name: string; bare?: boolean; children: ComponentChildren }) => <section>{!bare && <h5 lang={T('en', 'tr')}>{name}</h5>}{children}</section>

/** A line: the box to tick, the tier or range with the picture of what added it, the text, and the fields once it's picked. Without `x` it can't be searched for. */
export const MineRow = ({ kind, side, affix, tip, came, lines, after, tell, below, wide = false, x }: { /** The fields are there before the line is picked, too. */ wide?: boolean; /** On a line of its own under the text. */ below?: ComponentChildren; kind?: string; side?: string | undefined; affix?: 'p' | 's' | null | undefined; tip?: string | undefined; came?: ComponentChildren; lines: string[]; /** Right after the text. */ after?: ComponentChildren; /** Before the fields: something else to pick on this line. */ tell?: ComponentChildren; x?: Extra | undefined }) => {
  const text = lines.map((l, i) => <span class="ln">{clean(l)}{i === lines.length - 1 && after}</span>)
  return <div class={`mine-row k-${kind ?? 'explicit'} ${x ? `can ${x.on ? 'on' : x.part ? 'part' : ''}` : ''}`} onClick={x?.press}>
    <i class={x ? 'tickbox' : ''} /><small class={affix ?? ''}>{side && <span title={tip || undefined}>{side}</span>}{came}</small>
    {x ? <button role="checkbox" aria-checked={!!x.on} title={x.title}>{text}</button> : <span>{text}</span>}{tell}{(x?.on || (wide && !x?.part)) && x?.range}{below}
  </div>
}
