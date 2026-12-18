import { useContext, useEffect, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { PAY } from '../core/bulk.ts'
import type { Bulk, Problem } from '../core/listings.ts'
import { plainQuery } from '../core/market.ts'
import type { ScoutBook } from '../core/scout.ts'
import type { Dataset } from '../core/types.ts'
import { Week, useDays } from './chart.tsx'
import { LeagueBar, type League } from './league.tsx'
import { LockCard, Notice, Offers, Searching, Source, isLocked, TradeNote, clockLeft, keep, keptFor, useLeft, useTrade, type Shown } from './listings.tsx'
import { Results, readSaved, useSearch, writeSaved, type Saved } from './market.tsx'
import { Art, Menu, Money, PriceContext, since } from './parts.tsx'
import { artOf, usePriceList } from './prices.tsx'

/** Craftlanmayan ama fiyatı sorulan eşya: orb, gem, rün, harita parçası ya da listeden seçilen unique. */
export interface Thing { /** Olası adları; ilki en kesin olan. */ names: string[]; stack: number; /** Gem seviyesi. */ level: number | null; /** Tuşla istenen arama; 0 ise kendiliğinden aranmaz. */ auto: number }
let lastAuto = 0

export function ThingView({ ds, scout, thing, league }: { ds: Dataset; scout: ScoutBook | null; thing: Thing; league: League }) {
  const rows = usePriceList(ds, scout), row = thing.names.map((n) => rows.find((r) => r.n === n)).find(Boolean), { book } = useContext(PriceContext)
  const name = row?.n ?? thing.names.find((n) => scout?.refs[n]) ?? thing.names.at(-1) ?? '', ref = scout?.refs[name], days = useDays(league.name, ref?.[0])
  const n = thing.stack, unique = row?.k === 'Unique', many = n.toLocaleString('tr-TR')
  const price = row ? <><p class="big"><Art class="ico" a={artOf(ds, row)} />{n > 1 && <><b>{many}</b><svg class="swap" viewBox="0 0 16 16" aria-label="karşılığı"><path d="M2 5.5h11M10.5 3 13 5.5 10.5 8M14 10.5H3M5.5 8 3 10.5 5.5 13" /></svg></>}<Money ex={row.p * n} /></p>
    {n > 1 && <p class="dim">{many} × <Money ex={row.p} /></p>}
    <p class="hint">{row.own ? `GGG'nin son kapanan saatteki gerçek takasları${book ? `, ${new Date(book.at * 1000).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : ''}` : `En ucuz ilan${row.q ? `, ${row.q.toLocaleString('tr-TR')} ilan arasından` : ''}${row.t ? `, ${since(row.t)} önce ölçüldü` : ''} (poe2scout)`}</p></>
    : <p class="hint">{league.name} liginde bilinen bir fiyatı yok.</p>
  const chart = days && <Week days={days} what={row?.own ? 'takas' : 'ilan'} />
  return <div class="pricing">
    <LeagueBar league={league} />
    {ref?.[1] ? <Sellers ds={ds} thing={thing} code={ref[1]} league={league} fair={row?.own ? row.p : null} price={price} chart={chart} />
      : <Single ds={ds} thing={thing} type={row?.b ?? name.replace(/ \(Level \d+\)$/, '')} name={unique ? name : null} league={league} price={price} chart={chart} />}
  </div>
}

/** Yığınlanan eşyanın satıcıları: tek istek. */
function Sellers({ ds, thing, code, league, fair, price, chart }: { ds: Dataset; thing: Thing; code: string; league: League; fair: number | null; price: ComponentChildren; chart: ComponentChildren }) {
  const [last, setLast] = useState<Shown | null>(() => keptFor(thing)), [busy, setBusy] = useState(false), [problem, setProblem] = useState<Problem | null>(null), [pay, setPay] = useState('')
  const state = useTrade(), left = useLeft(state?.bulk ?? 0), off = busy || left > 0, got = last?.of === thing && last.league === league.name && !('left' in last.found) ? (last.found as Bulk) : null
  const search = () => {
    if (off) return
    setBusy(true); setProblem(null)
    void window.helper.tradeBulk(league.name, code).then((a) => { if (!a.ok) { setProblem(a); return } const s: Shown = { of: thing, league: league.name, query: code, found: a }; keep(s); setLast(s) }).finally(() => setBusy(false))
  }
  useEffect(() => { if (thing.auto && thing.auto !== lastAuto) { lastAuto = thing.auto; search() } }, [thing])
  const list = got?.list.filter((o) => !pay || o.currency === pay) ?? []
  return <>
    <section class="value">{price}{chart}</section>
    {isLocked(state) && <LockCard state={state} onSite={null} />}
    {!got && !isLocked(state) && <div class="go"><button class="primary" disabled={off} onClick={search}>{busy ? 'Aranıyor…' : left > 0 ? `${clockLeft(left)} bekle` : 'Satıcıları göster'}</button></div>}
    {busy ? <Searching /> : got && !got.list.length && <Notice title="Satıcı bulunamadı"><p>Arama bitti: şu an çevrimiçi satan yok. Oyundaki takas penceresinden bakabilirsin.</p></Notice>}
    <TradeNote state={state} problem={problem} left={left} />
    {got && <><Source seen={got.list.length} total={got.total} at={got.at} off={off} again={search} onSite={() => window.helper.tradeOpen(got.no)} />
      <div class="where one"><Menu name="Ödenen para birimi" value={pay} list={[['', 'Her para birimi'], ...PAY.filter(([c]) => c !== code)]} on={setPay} /></div>
      {list.length ? <Offers ds={ds} list={list} fair={fair} /> : got.list.length > 0 && <Notice title="Bu para birimiyle satan yok"><p>Yukarıdan “Her para birimi”ni seç.</p></Notice>}</>}
  </>
}

/** Toplu satılmayan eşya (skill gem, lineage gem, unique): pazarın normal aramasıyla. */
function Single({ ds, thing, type, name, league, price, chart }: { ds: Dataset; thing: Thing; type: string; name: string | null; league: League; price: ComponentChildren; chart: ComponentChildren }) {
  const [saved, setSaved] = useState<Saved>(readSaved), s = useSearch(thing, league), query = JSON.stringify(plainQuery({ type, name, level: thing.level }, saved))
  const search = () => s.search(query, league.name, () => {})
  useEffect(() => { if (thing.auto && thing.auto !== lastAuto) { lastAuto = thing.auto; if (!s.left) search() } }, [thing])
  return <Results ds={ds} s={s} text={query} count="" wanted={new Set()} onSearch={search} long={false} saved={saved} save={(x) => setSaved(writeSaved(x))} before={price}>{chart}</Results>
}
