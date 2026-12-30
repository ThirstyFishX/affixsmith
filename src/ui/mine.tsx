import type { ComponentChildren } from 'preact'
import { named, type About, type Extra } from './card.tsx'
import { T } from '../core/lang.ts'
import { clean } from './parts.tsx'

/**
 * Where to read up on an item: its page on PoE2DB and on the wiki, in the user's browser. of: its English name. mods: PoE2DB's page with every mod
 * this kind of item can get; something that is crafted has a button for that first, and one for its own page next to it.
 */
const OUT = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5H3V13h9.5V9.5M9.5 3H13v3.5M13 3 7.5 8.5" /></svg>
export const Pages = ({ of, mods = null, big = false }: { of: string; mods?: string | null; big?: boolean }) => <span class={`lookup ${big ? 'big' : ''}`}>
  {mods && <button class="db" title={T(`Opens every mod ${of} can get on PoE2DB, in your browser`, `${of} için gelebilecek bütün modları PoE2DB'de, tarayıcında açar`)} onClick={() => window.helper.openPage('mods', mods)}>{T('PoE2DB mods', 'PoE2DB modlar')}{OUT}</button>}
  <button class={mods ? '' : 'db'} title={T(`Opens ${of} on PoE2DB in your browser`, `${of} için PoE2DB sayfasını tarayıcında açar`)} onClick={() => window.helper.openPage('db', of)}>{mods ? 'PoE2DB item' : 'PoE2DB'}{!mods && OUT}</button>
  <button title={T(`Opens ${of} on Wiki in your browser`, `${of} için Wiki sayfasını tarayıcında açar`)} onClick={() => window.helper.openPage('wiki', of)}>Wiki</button></span>

/**
 * Your own item on the price screen: its name with the price next to it, small buttons for what it is, and one line per mod. Whatever
 * you pick becomes part of the search. The craft tabs use the fuller card of card.tsx.
 */
export const Head = ({ a, flags, figure, page, mods = null, children }: { /** The page of its mods on PoE2DB. */ mods?: string | null; a: About; flags: string[]; figure: ComponentChildren; /** The English name to look it up by. */ page: string | null; /** What it's worth, on the right. */ children?: ComponentChildren }) => <header class={`mine-head k-${a.rarity}`}>
  {figure}<div><h4 lang="en">{named(a.name || a.base, a.name && a.name !== a.base ? a.rarity : '')}<small>{a.name && a.name !== a.base && a.base}{flags.map((f) => <em class={f}>{f}</em>)}</small></h4>{page && <Pages of={page} mods={mods} />}</div>{children}</header>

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
