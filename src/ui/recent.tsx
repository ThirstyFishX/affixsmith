import { createContext, type ComponentChildren } from 'preact'
import { useContext, useRef, useState } from 'preact/hooks'
import type { Paper } from '../core/compare.ts'
import { estimate, type Asked } from '../core/estimate.ts'
import { T, locale, s as plural } from '../core/lang.ts'
import type { ListingMod } from '../core/listings.ts'
import type { Dataset } from '../core/types.ts'
import { named } from './card.tsx'
import type { League } from './league.tsx'
import { Peek, recentFor, useRate, type Shown } from './listings.tsx'
import { Art, Money } from './parts.tsx'

/** How something in the row of the last items is drawn, and what it was searched for. The page that shows it says so once its listings are in. */
export interface Look {
  name: string; /** Under the name: the base, the level of a gem, how many there are. */ sub?: string | undefined; rarity: string; a: string | null | undefined; or?: string | null | undefined
  /** Its price, if that isn't worked out from the listings. */ ex?: number | null
  /** The listings its price is worked out from, if the page shows fewer than were found. */ list?: readonly Asked[]
  /** The item, line by line, and next to each line that was searched for the values it could have. */ paper?: Paper; asked?: (m: ListingMod) => string | null
  /** What else was searched for. */ also: string[]
}
const looks = new WeakMap<object, Look>()
export const look = (of: object, l: Look): void => { looks.set(of, l) }

/** Whether the player closed the row. Only that is on disk, never what was in it. */
const FOLDED = 'recent-folded'
/** Brings one of the last items back to the screen. */
export const RecentContext = createContext<(s: Shown) => void>(() => {})

/** The last items whose price was looked up in this league. A click brings one back with its listings and its filters, so nothing is searched again. They are in memory only and gone when the app closes. */
export function Recent({ ds, now, league }: { ds: Dataset; /** What is on the page. */ now: object; league: League }) {
  const open = useContext(RecentContext), rate = useRate(), [over, setOver] = useState<{ s: Shown; top: number } | null>(null), row = useRef<HTMLDivElement>(null), [folded, setFolded] = useState(() => !!localStorage.getItem(FOLDED))
  const fold = () => { if (folded) localStorage.removeItem(FOLDED); else localStorage.setItem(FOLDED, '1'); setOver(null); setFolded(!folded) }
  const list = recentFor(league.name).flatMap((s) => { const l = looks.get(s.of); return l ? [{ s, l }] : [] })
  if (!list.some(({ s }) => s.of !== now)) return null
  const price = ({ s, l }: { s: Shown; l: Look }): number | null => l.ex ?? ('left' in s.found ? estimate(l.list ?? s.found.list, rate)?.value ?? null : null)
  const cost = (x: { s: Shown; l: Look }): ComponentChildren => { const ex = price(x); return ex === null ? <span class="cost">–</span> : <Money ex={ex} title="" /> }
  const at = over && list.find(({ s }) => s.of === over.s.of && s.of !== now)
  return <section class="recent" aria-label={T('Last items', 'Son baktıkların')}>
    <button class="fold" aria-expanded={!folded} title={folded ? T('Show the last items', 'Son baktıklarını göster') : T('Hide the last items', 'Son baktıklarını gizle')} onClick={fold}><span>{T('Last items', 'Son baktıkların')}</span><small>{folded ? list.length : T('uses no search', 'arama hakkı harcamaz')}</small><i class="chev" /></button>
    {!folded && <div class="lately" ref={row} onMouseLeave={() => setOver(null)}>{list.map((x) => <button key={x.s.found.no} class={x.s.of === now ? 'on' : ''} {...(x.s.of === now ? { 'aria-current': 'true' } : {})} aria-label={T(`Back to ${x.l.name}`, `${x.l.name}: geri dön`)}
      onMouseEnter={() => setOver({ s: x.s, top: row.current!.getBoundingClientRect().bottom + 5 })} onClick={() => { if (x.s.of !== now) open(x.s) }}><Art class="art" or={x.l.or} a={x.l.a} />{cost(x)}</button>)}</div>}
    {at && <Pop ds={ds} top={over.top} l={at.l} price={cost(at)} at={at.s.found.at} total={at.s.found.total} />}
  </section>
}

/** What the mouse is on, in full: the lines of the item, and what was asked for. It lies over the page and lets every click through. */
function Pop({ ds, top, l, price, at, total }: { ds: Dataset; top: number; l: Look; price: ComponentChildren; at: number; total: number }) {
  const head = <><span class="sum">{price}</span><small>{T(`${total.toLocaleString(locale())} listing${plural(total)}`, `${total.toLocaleString(locale())} ilan`)} · {new Date(at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}</small></>
  const pic = !!(l.a ?? l.or), says = ds.currencies[l.name]?.d
  const foot = l.also.length > 0 && <div class="wanted"><span>{T('Searched for', 'Aranan')}</span>{l.also.map((x) => <i key={x}>{x}</i>)}</div>
  return <div class="recent-pop" style={{ top: `${top}px`, maxHeight: `calc(100vh - ${top + 10}px)` }}>
    {l.paper ? <Peek ds={ds} p={l.paper} pic wanted={new Set()} asked={l.asked} head={head} foot={foot} />
      : <section class={`peek k-${l.rarity}`} lang="en"><header lang={T('en', 'tr')}>{head}</header><div class={`peek-name ${pic ? 'pic' : ''}`}>{pic && <div class="frame h1"><Art class="art" or={l.or} a={l.a} /></div>}<h4>{named(l.name, l.rarity)}{l.sub && <small>{l.sub}</small>}</h4>{says && <p class="says">{says.replace(/\n/g, ' ')}</p>}</div>{foot && <div class="peek-foot" lang={T('en', 'tr')}>{foot}</div>}</section>}
  </div>
}
