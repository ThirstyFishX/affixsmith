import { useContext, useState } from 'preact/hooks'
import type { BossDrops } from '../core/boss-drops.ts'
import { T } from '../core/lang.ts'
import type { ScoutBook } from '../core/scout.ts'
import type { Dataset } from '../core/types.ts'
import { Art, Money, PriceContext, pictureOf, shown } from './parts.tsx'
import { artOf, baseArt, usePriceList } from './prices.tsx'
import { Side } from './side.tsx'

/** What the boss behind a key can drop, in a window left of the main one. The prices are from the lists the app already has: opening it asks nobody anything. */
export function Drops({ ds, scout, of, at, open }: { ds: Dataset; scout: ScoutBook | null; of: BossDrops; /** The item whose price is on the page. */ at: string | undefined; open: (name: string) => void }) {
  const [/** The boss whose window was closed; the next one opens again, and a button brings this one back. */ closed, setClosed] = useState(''), [inline, setInline] = useState(false), prices = useContext(PriceContext), rows = usePriceList(ds, scout)
  if (closed === of.keys[0]) return <button class="chip drops-again" onClick={() => setClosed('')}>{T(`What ${of.from} drops`, `${of.from} neler düşürür`)}</button>
  const list = of.drops.map((n) => ({ n, row: rows.find((r) => r.n === n) })).sort((a, b) => (b.row?.p ?? -1) - (a.row?.p ?? -1))
  const body = <PriceContext.Provider value={prices}><div class="drops">
    {list.map(({ n, row }) => <button key={n} class={`pricerow ${at === n ? 'on' : ''}`} {...(at === n ? { 'aria-current': 'true' } : {})} title={T('Open its price page. This alone searches nothing', 'Fiyat sayfasını aç. Bu tek başına arama yapmaz')} onClick={() => open(n)}>
      <Art class="ico" or={baseArt(ds, row?.b)} a={row ? artOf(ds, row) : ds.uniqueArt[n] ?? pictureOf(ds, n, false)} /><span class="text"><span class={ds.uniqueArt[n] || row?.k === 'Unique' ? 'r-Unique' : ''} lang="en">{shown(n)}</span></span>{row ? <Money ex={row.p} /> : <small>{T('no price', 'fiyat yok')}</small>}</button>)}
    <p class="hint">{T('For Uniques it is the cheapest listing; good rolls cost more. No drop is guaranteed, and there may be others.', "Unique'lerde en ucuz ilandır, iyi zar atmışı daha pahalıdır. Hiçbiri garanti değildir, listede olmayan da düşebilir.")}</p>
  </div></PriceContext.Provider>
  const head = <span><b lang="en">{of.from}</b> <small class="dim">{T('drops', 'neler düşürür')}</small></span>
  if (inline) return <section class="drops-in"><h2 class="next">{head}</h2>{body}</section>
  return <Side name="drops" title={T('Boss drops', "Boss'tan düşenler")} width={300} head={head} onClose={() => setClosed(of.keys[0]!)} onFail={() => setInline(true)}>{body}</Side>
}
