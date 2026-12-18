import type { ComponentChildren } from 'preact'
import { T, s as plural } from '../core/lang.ts'
import type { About, Extra } from './card.tsx'
import { clean } from './parts.tsx'

/**
 * Your own item on the price screen. It looks like an opened listing, plus what the search needs: a click on a line picks it,
 * and a picked line gets its min and max fields. The craft tabs use the fuller card of card.tsx.
 */
export function Mine({ a, flags, figure, more, children }: { a: About; flags: string[]; figure: ComponentChildren; /** What to add to a fact, by 'ilvl', 'sockets', 'quality' or the property's name. */ more: (id: string) => Extra | undefined; children: ComponentChildren }) {
  const props = a.props.filter((l) => !l.startsWith('Requires') && !(a.quality && l.startsWith('Quality'))).map((l) => l.replace(/ \((?:augmented|unmet)\)/g, ''))
  return <section class={`peek mine k-${a.rarity}`} lang="en">
    <div class="peek-name">{figure}
      <h4>{a.name || a.base}{a.name && a.name !== a.base && <small>{a.base}</small>}</h4>
      <div class="peek-facts">
        {!!a.ilvl && <Fact x={more('ilvl')}>Item Level <b>{a.ilvl}</b></Fact>}
        {a.sockets > 0 && <Fact x={more('sockets')}><b>{a.sockets}</b> {T(`socket${plural(a.sockets)}`, 'soket')}</Fact>}
        {a.quality && <Fact x={more('quality')}>Quality{a.quality.type ? ` (${a.quality.type})` : ''}: <b>+{a.quality.value}%</b></Fact>}
        {props.map((l) => { const at = l.indexOf(':'); return <Fact x={more(at < 0 ? l : l.slice(0, at))}>{at < 0 ? l : <>{l.slice(0, at)}: <b>{l.slice(at + 1).trim()}</b></>}</Fact> })}
        {flags.map((f) => <span class={f === 'Corrupted' ? f : undefined}>{f}</span>)}
      </div></div>
    {children}
  </section>
}

const look = (x: Extra | undefined) => (x ? `can ${x.on ? 'on' : ''}` : '')
const Say = ({ x, children }: { x: Extra | undefined; children: ComponentChildren }) => (x ? <button role="checkbox" aria-checked={!!x.on} title={x.title}>{children}</button> : <span>{children}</span>)
const Fact = ({ x, children }: { x: Extra | undefined; children: ComponentChildren }) => <div class={`fact ${look(x)}`} onClick={x?.press}><Say x={x}>{children}</Say>{x?.on && x.range}</div>

/** A line of the card: tier or range on the left with the picture of what added it, the text, then the fields or the box to tick. */
export const MineRow = ({ kind, side, affix, tip, came, lines, after, x }: { kind?: string; side?: string | undefined; affix?: 'p' | 's' | null | undefined; tip?: string | undefined; came?: ComponentChildren; lines: string[]; /** Right after the text. */ after?: ComponentChildren; x?: Extra | undefined }) =>
  <div class={`peek-row k-${kind ?? 'explicit'} ${look(x)}`} onClick={x?.press}>
    <small class={affix ?? ''} title={tip || undefined}>{side && <span>{side}</span>}{came}</small>
    <Say x={x}>{lines.map((l, i) => <span class="ln">{clean(l)}{i === lines.length - 1 && after}</span>)}</Say>
    {x && (x.on && x.range ? x.range : <i class="pickbox" />)}
  </div>
