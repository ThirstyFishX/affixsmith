import { useMemo, useState } from 'preact/hooks'
import { familyOf } from '../core/family.ts'
import { T, locale, s } from '../core/lang.ts'
import { familyQuery } from '../core/market.ts'
import type { ScoutBook } from '../core/scout.ts'
import type { Dataset } from '../core/types.ts'
import type { League } from './league.tsx'
import { LeagueGone } from './league.tsx'
import { LockCard, Strip, isLocked, useTrade } from './listings.tsx'
import { Art, Back, Money, since } from './parts.tsx'
import { artOf, uniqueOf, usePriceList } from './prices.tsx'
import { Recent } from './recent.tsx'
import { ThingView, type Thing } from './thing.tsx'

/** Every pick is a press with a number of its own. App counts up from zero, so these count down. */
let picks = 0
/** The Unique picked last, and for which item: it's still there after a look at the settings. */
let last: { of: object; auto: number; thing: Thing } | null = null

/**
 * The price of an unidentified Unique. The game doesn't say which one it is, so all Uniques of its base are listed with their picture and
 * the price already known. That costs no search; picking one shows its listings. If the base has only one Unique, it must be that one.
 */
export function Which({ ds, scout, of, base, auto, league }: { /** The copied item. */ of: object; ds: Dataset; scout: ScoutBook | null; base: string; /** Asked for by shortcut; 0 means it doesn't search on its own. */ auto: number; league: League }) {
  const rows = usePriceList(ds, scout), state = useTrade()
  const list = useMemo(() => familyOf(ds, base, rows).map((n) => { const row = uniqueOf(rows, n, base); return { n, row, a: row ? artOf(ds, row) : ds.uniqueArt[n] } }).sort((a, b) => (b.row?.p ?? -1) - (a.row?.p ?? -1) || a.n.localeCompare(b.n)), [ds, base, rows])
  const [, redraw] = useState(0), pick = (n: string, press: number) => { last = { of, auto, thing: { names: [n], stack: 1, level: null, auto: press, base } } }
  const only = list.length === 1 ? list[0]!.n : null, now = () => (last?.of === of && last.auto === auto ? last.thing : null)
  if (only && now()?.names[0] !== only) pick(only, auto)
  const picked = now()
  if (only && picked) return <ThingView ds={ds} scout={scout} league={league} thing={picked} note={T(`Unidentified. ${only} is the only Unique on this base.`, `Açılmamış. Bu tabandaki tek unique ${only}.`)} />
  if (picked) return <><Back to={T('All candidates', 'Bütün adaylar')} on={() => { last = null; redraw((n) => n + 1) }} /><ThingView key={picked.names[0]} ds={ds} scout={scout} league={league} thing={picked} /></>
  const priced = list.filter((x) => x.row).length
  return <div class="pricing which k-Unique">
    <Strip state={state} onSite={() => void window.helper.openTrade(league.name, JSON.stringify(familyQuery(base)))} />
    <Recent ds={ds} now={of} league={league} />
    <h1 class="thing"><span lang="en">{base}<small>Unidentified</small></span></h1>
    <LeagueGone league={league} />
    {isLocked(state) && <LockCard state={state} onSite={null} />}
    {!list.length ? <p class="hint mid">{T("No Unique is known for this base, so there's no price to show.", 'Bu taban için bilinen bir unique yok, o yüzden fiyat gösterilemiyor.')}</p> : <>
      <p class="lead">{T(<>It's one of these <b>{list.length}</b>. Compare the picture with the one in the game.</>, <>Şu <b>{list.length}</b> uniqueden biri. Resmini oyundakiyle karşılaştır.</>)}</p>
      {list.map(({ n, row, a }) => <button class="kin" key={n} title={T('Shows its listings. Uses one search.', 'İlanlarını gösterir, bir arama hakkı harcar.')} onClick={() => { pick(n, --picks); redraw((x) => x + 1) }}>
        <Art class="kin-art" a={a} /><span class="text"><b lang="en">{n}</b><small>{row ? <>{row.q ? T(`${row.q.toLocaleString(locale())} listing${s(row.q)}`, `${row.q.toLocaleString(locale())} ilan`) : ''}{row.q && row.t ? ', ' : ''}{row.t ? T(`checked ${since(row.t)} ago`, `${since(row.t)} önce ölçüldü`) : ''}</> : T('not for sale lately', 'son zamanlarda satılmamış')}</small></span>
        {row ? <Money ex={row.p} /> : <small class="cost">{T('price unknown', 'fiyatı bilinmiyor')}</small>}</button>)}
      {priced > 0 && <p class="hint">{T('Cheapest listing of each one, from poe2scout. Those are identified; a good roll is worth more.', "Her birinin en ucuz ilanı, poe2scout'tan. Onlar açılmış itemler; iyi zar daha pahalıya gider.")}</p>}</>}
  </div>
}
