import { useContext, useMemo, useState } from 'preact/hooks'
import { T, locale, percent, s } from '../core/lang.ts'
import { KINDS, type Kind, type Quote, type ScoutBook } from '../core/scout.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset } from '../core/types.ts'
import { LeagueGone, type League } from './league.tsx'
import { kindName } from './names.ts'
import { Art, Back, Money, PriceContext, iconByName, shown } from './parts.tsx'

export interface Row extends Quote { /** From GGG's hourly summary; otherwise from poe2scout. */ own: boolean; /** Of GGG's prices: nobody traded it in the last full hour, the price is from an earlier one. */ old?: boolean }
const ago = (t: number): string => { const m = (Date.now() - t) / 60_000; return m < 2 ? T('just now', 'şimdi') : m < 60 ? T(`${Math.round(m)} min ago`, `${Math.round(m)} dk önce`) : m < 1440 ? T(`${Math.round(m / 60)} h ago`, `${Math.round(m / 60)} sa önce`) : T(`${Math.round(m / 1440)} day${s(Math.round(m / 1440))} ago`, `${Math.round(m / 1440)} gün önce`) }
/** The picture of its base if a unique has none of its own in the game data (relics, tablets). */
export const baseArt = (ds: Dataset, b = '') => (ds.bases[b] ?? ds.bases[b.replace('Precursor ', '')] ?? (/Tablet$/.test(b) ? ds.bases['Irradiated Tablet'] : undefined))?.a
export const artOf = (ds: Dataset, r: Pick<Row, 'n' | 'k' | 'b' | 'a'>) => (r.k === 'Unique' ? ds.uniqueArt[r.n] ?? r.a ?? baseArt(ds, r.b) : iconByName(ds, r.n))
const Trend = ({ d }: { d: number | null }) => (d === null || Math.abs(d) < 0.01 ? null : <small class={d > 0 ? 'up' : 'down'} title={T('Compared with about a day ago', 'Yaklaşık bir gün öncesine göre')}>{d > 0 ? '+' : '−'}{percent(Math.round(Math.abs(d) * 100).toLocaleString(locale()))}</small>)

/** Two sources in one list: what the Currency Exchange sells comes from GGG, the rest from poe2scout. */
export function usePriceList(ds: Dataset | null, scout: ScoutBook | null): Row[] {
  const { book, one } = useContext(PriceContext)
  return useMemo(() => {
    if (!ds) return []
    const last = book?.at ?? 0, when = new Map(Object.entries(book?.items ?? {}).map(([id, p]) => [ds.priceIds[id], p.t ?? last])), own = (n: string) => { const t = when.get(n) ?? last; return { t: t * 1000, own: true, old: t < last } }
    const rows: Row[] = (scout?.quotes ?? []).map((q) => {
      // Expensive listings are priced in Divine: converted to Divine at the source's own rate, then back at ours
      const same = scout?.divine && book?.divine && q.p >= scout.divine ? { ...q, p: (q.p / scout.divine) * book.divine } : q, p = q.k === 'Unique' ? null : one(q.n)
      return p !== null && book ? { ...q, p, ...own(q.n) } : { ...same, own: false }
    })
    const have = new Set(rows.map((r) => r.n))
    for (const [id, p] of Object.entries(book?.items ?? {})) { const n = ds.priceIds[id]; if (n && !have.has(n)) { have.add(n); rows.push({ n, k: 'Other', p: p.p, q: p.n, d: null, ...own(n) }) } }
    return rows.sort((a, b) => b.p - a.p)
  }, [ds, scout, book])
}
/** The row of a Unique. A few share their name (Grand Spectrum), and then the base says which one it is. */
export const uniqueOf = (rows: readonly Row[], name: string, base?: string): Row | undefined => { const all = rows.filter((r) => r.k === 'Unique' && r.n === name); return all.length > 1 && base ? all.find((r) => r.b === base) : all[0] }
const detail = (r: Row) => (r.own ? r.old ? T(`Real trades (GGG). Nobody traded it in the last full hour, this is from ${ago(r.t!)}`, `Gerçek takaslar (GGG). Son kapanan saatte takas olmadı, bu fiyat ${ago(r.t!)}`) : T(`Real trades from the last full hour (GGG), ${ago(r.t!)}`, `Son kapanan saatin gerçek takasları (GGG), ${ago(r.t!)}`) : T(`Cheapest ${r.q ? `of ${r.q.toLocaleString(locale())} listings` : 'listing'}${r.t ? `, checked ${ago(r.t)}` : ''} (poe2scout)`, `En ucuz ilan${r.q ? `, ${r.q.toLocaleString(locale())} ilan arasından` : ''}${r.t ? `, ${ago(r.t)} ölçüldü` : ''} (poe2scout)`))

/** Divine, Chaos and Exalted against each other. The same three stand on top of the price list and on the page of each of these orbs. */
export const isRated = (n: string): boolean => /^(?:Divine|Chaos|Exalted) Orb$/.test(n)
const rateText = (v: number): string => v.toLocaleString(locale(), { maximumFractionDigits: v < 1 ? 3 : v < 10 ? 2 : v < 100 ? 1 : 0 })
export function Rates() {
  const { ds, book } = useContext(PriceContext)
  if (!ds || !book?.rates.length) return null
  const say = rateText, orb = (n: string) => <Art class="coin" a={ds.currencies[n]?.a} />
  return <div class="orb-rates">{book.rates.map((r) => <div key={r.of + r.for} aria-label={`1 ${r.of} = ${say(r.p)} ${r.for}`} title={`1 ${r.of} = ${say(r.p)} ${r.for}\n1 ${r.for} = ${say(1 / r.p)} ${r.of}\n${T(`Real trades of these two in the Currency Exchange (GGG), last full hour with trades: ${ago(r.t * 1000)}`, `Bu ikisinin Currency Exchange'teki gerçek takasları (GGG), takas olan son kapanan saat: ${ago(r.t * 1000)}`)}`}>
    <p><span>1{orb(r.of)}</span><i>=</i><b>{r.n < 10 && '~'}{say(r.p)}{orb(r.for)}</b></p>{r.d !== null && <small>{Math.abs(r.d) < 0.01 ? T('same as a day ago', 'bir gündür aynı') : <><Trend d={r.d} /> {T('in a day', 'bir günde')}</>}</small>}</div>)}</div>
}
/** A stack of one of these orbs in the other two. */
export function Exchanged({ n, of }: { n: number; of: string }) {
  const { ds, book } = useContext(PriceContext), into = (book?.rates ?? []).flatMap((r) => (r.of === of ? [{ name: r.for, v: n * r.p }] : r.for === of ? [{ name: r.of, v: n / r.p }] : []))
  return <p class="big"><Art class="ico" a={ds?.currencies[of]?.a} /><b>{n.toLocaleString(locale())}</b>{into.map((x) => <><i>=</i><span class="cost">{rateText(x.v)}<Art class="coin" a={ds?.currencies[x.name]?.a} /></span></>)}</p>
}

/** The one line on the card of a unique. */
export const UniquePrice = ({ row, live }: { row: Row; live: () => void }) => <div class="worth" title={T('The same unique sells for a different price if it has good rolls, sockets or is corrupted', "Aynı unique'in iyi zar atmış, corrupted veya socket'li olanı farklı fiyata satılır")}>
  <span class="sum"><b>{T('Cheapest listing', 'En ucuz ilan')}</b><Money ex={row.p} /><Trend d={row.d} /></span><button class="chip" onClick={live}>{T('Current listings', 'Şu anki ilanlar')}</button><small>{row.t ? T(`checked ${ago(row.t)}`, `${ago(row.t)} ölçüldü`) : ''}{row.q ? T(` · ${row.q.toLocaleString(locale())} listing${s(row.q)}`, ` · ${row.q.toLocaleString(locale())} ilan`) : ''}</small></div>

export function PricesPanel({ ds, rows, scout, league, back, toRunes, open }: { ds: Dataset; rows: Row[]; scout: ScoutBook | null; league: League; back: () => void; toRunes: () => void; /** The item's chart and listings. */ open: (r: Row) => void }) {
  const { book } = useContext(PriceContext), [q, setQ] = useState(''), [kind, setKind] = useState<Kind | null>(null), [many, setMany] = useState(60)
  const find = finder(q)
  const list = rows.filter((r) => (!kind || r.k === kind) && find(shown(r.n)))
  return <>
    <Back on={back} />
    <h2>{T('Prices', 'Fiyatlar')}</h2>
    <LeagueGone league={league} />
    <Rates />
    <input class="find" type="search" placeholder={T('Search items', 'Eşya ara')} aria-label={T('Search items', 'Eşya ara')} value={q} onInput={(e) => { setQ(e.currentTarget.value); setMany(60) }} />
    <button class="pricerow link" onClick={toRunes}><span class="text"><span>{T('Runeshape rewards', 'Runeshape ödülleri')}</span><small>{T('What every combination is worth', 'Hangi kombinasyon ne kadar ediyor')}</small></span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg></button>
    <div class="chips facets">{KINDS.filter((k) => rows.some((r) => r.k === k)).map((k) => <button class={`chip ${kind === k ? 'on' : ''}`} aria-pressed={kind === k} onClick={() => { setKind(kind === k ? null : k); setMany(60) }}>{kindName(k)}</button>)}</div>
    {!rows.length ? <p class="hint">{T(`No prices for ${league.name} yet. Check your internet connection and the league name. Prices may also be turned off in the tray menu.`, `${league.name} ligi için fiyat henüz gelmedi. İnternet bağlantısını ve lig adını kontrol et; fiyatlar tepsi menüsünden kapatılmış da olabilir.`)}</p> : !list.length && <p class="hint">{T('No item with a known price matches that name.', 'Bu adla fiyatı bilinen bir eşya yok.')}</p>}
    {list.slice(0, many).map((r) => <button class="pricerow" title={T(`${detail(r)}. Click for the chart and the listings`, `${detail(r)}. Tıkla: grafiği ve ilanları`)} onClick={() => open(r)}><Art class="ico" or={baseArt(ds, r.b)} a={artOf(ds, r)} /><span class="text"><span lang="en">{shown(r.n)}</span><small>{r.own ? T('traded', 'takas') : T('cheapest listing', 'en ucuz ilan')}{r.t ? ` · ${ago(r.t)}` : ''}</small></span><Trend d={r.d} /><Money ex={r.p} of={r.n} /></button>)}
    {list.length > many && <button class="chip wide" onClick={() => setMany(many + 100)}>{T('Show more', 'Daha fazla göster')} ({list.length - many})</button>}
    <p class="hint">{T(<>{league.name}. Trade prices come from GGG's hourly summary{book ? ` (last hour ${new Date(book.at * 1000).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })})` : ''}, uniques and the rest from poe2scout.com{scout ? ` (fetched ${ago(scout.at)})` : ''}. That site checks uniques about twice a day.</>, <>{league.name}. Takas fiyatları GGG'nin saatlik özetinden{book ? ` (son saat ${new Date(book.at * 1000).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })})` : ''}, unique ve kalanlar poe2scout.com'dan{scout ? ` (${ago(scout.at)} alındı)` : ''}. Unique'ler orada günde yaklaşık iki kez ölçülür.</>)}</p>
  </>
}
