import { useContext, useEffect, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { PAY } from '../core/bulk.ts'
import { T, locale } from '../core/lang.ts'
import type { Bulk, Problem } from '../core/listings.ts'
import { stuffOf, type Gem } from '../core/gems.ts'
import { gemForm, plainQuery, type Edit, type GemForm } from '../core/market.ts'
import { span } from '../core/recent.ts'
import type { ScoutBook } from '../core/scout.ts'
import type { Dataset } from '../core/types.ts'
import { Trend, Week, useDays } from './chart.tsx'
import { LeagueGone, type League } from './league.tsx'
import { Notice, Offers, Paused, Searching, Strip, Total, isLocked, TradeNote, clockLeft, keep, keptFor, nextAsk, useConsent, useLeft, useTrade, type Shown } from './listings.tsx'
import { Results, readSaved, useSearch, writeSaved, type Saved } from './market.tsx'
import { StuffCrafts } from './methods.tsx'
import { Pages, Pill, YesNo } from './mine.tsx'
import { NumberField } from './number-field.tsx'
import { Recent, look, type Look } from './recent.tsx'
import { Art, GemHoles, Menu, Money, PriceContext, pictureOf, shown, since } from './parts.tsx'
import { Exchanged, Rates, artOf, baseArt, isRated, uniqueOf, usePriceList } from './prices.tsx'

/** Something you don't craft but want the price of: orb, gem, rune, map fragment or a unique picked from the list. */
export interface Thing { /** Possible names, the surest one first. */ names: string[]; stack: number; /** Gem level. */ level: number | null; /** The level of the areas it opens: a Barya, an Ultimatum, a Logbook; 0: it has one, but it isn't known. */ area?: number; /** The press that asked for a search, a number of its own; 0 means it doesn't search on its own. */ auto: number; /** What a copied gem says about itself. */ gem?: Gem | undefined; /** The base of a Unique, if the item itself told it. */ base?: string; /** An unidentified Unique: only its base is known. */ unknown?: string | undefined; /** Opened from the drops of this key: the way back leads there. */ from?: Thing; /** Named in the market search: its page belongs to that tool. */ sought?: true }
/** Searches asked for by a press that were started: coming back to a screen must not start one again. */
const started = new Set<number>()
/** Whether this press still has to start its search; true once. */
const fresh = (t: Thing): boolean => { if (!t.auto || started.has(t.auto)) return false; started.add(t.auto); return true }

export function ThingView({ ds, scout, thing, league, note }: { /** Said under the name. */ note?: string; ds: Dataset; scout: ScoutBook | null; thing: Thing; league: League }) {
  const { book } = useContext(PriceContext), rows = usePriceList(ds, scout), row = thing.names.map((n) => (thing.base ? uniqueOf(rows, n, thing.base) : undefined) ?? rows.find((r) => r.n === n && !(thing.base && r.k === 'Unique'))).find(Boolean)
  const name = row?.n ?? thing.names.find((n) => scout?.refs[n]) ?? thing.names.at(-1) ?? '', ref = scout?.refs[name], days = useDays(league.name, ref?.[0])
  const n = thing.stack, unique = row?.k === 'Unique' || !!thing.base, many = n.toLocaleString(locale())
  /** One of the three orbs everything is paid with: what it is worth in the other two says more than its price in Exalted. */
  const rated = !!row && isRated(row.n) && !!book?.rates.some((r) => r.of === row.n || r.for === row.n)
  const price = row ? <>{rated ? n > 1 && <Exchanged n={n} of={row.n} /> : <p class="big"><Art class="ico" or={baseArt(ds, row.b)} a={artOf(ds, row)} />{n > 1 && <><b>{many}</b><svg class="swap" viewBox="0 0 16 16" aria-label={T('is worth', 'karşılığı')}><path d="M2 5.5h11M10.5 3 13 5.5 10.5 8M14 10.5H3M5.5 8 3 10.5 5.5 13" /></svg></>}<Money ex={row.p * n} /></p>}
    {n > 1 && !rated && <p class="dim">{many} × <Money ex={row.p} /></p>}
    {rated && <Rates />}
    <p class="hint">{row.own ? row.old ? T(`Real trades in the Currency Exchange (Ange). Nobody traded it in the last full hour, so this is from ${since(row.t)} ago`, `Oyundaki takas penceresinin (Ange) gerçek takasları. Son kapanan saatte takas olmadı, bu fiyat ${since(row.t)} öncesinin`) : T(`Real trades in the Currency Exchange (Ange), last full hour, ${new Date(row.t!).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}`, `Oyundaki takas penceresinde (Ange) son kapanan saatin gerçek takasları, ${new Date(row.t!).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}`) : T(`Cheapest ${row.q ? `of ${row.q.toLocaleString(locale())} listings` : 'listing'}${row.t ? `, checked ${since(row.t)} ago` : ''} (poe2scout)`, `En ucuz ilan${row.q ? `, ${row.q.toLocaleString(locale())} ilan arasından` : ''}${row.t ? `, ${since(row.t)} önce ölçüldü` : ''} (poe2scout)`)}</p></>
    : <p class="hint">{T(`No known price in ${league.name}.`, `${league.name} liginde bilinen bir fiyatı yok.`)}</p>
  const chart = days && <Week days={days} what={row?.own ? T('traded', 'takas') : T('listed', 'ilan')} />
  const kind = stuffOf(ds, thing.names, thing.gem ?? null), title = shown(thing.gem ? thing.names.at(-1)! : name)
  /** Its place in the row of the last items. */
  const drawn: Look = { name: title, sub: thing.gem && thing.level ? `Level ${thing.level}` : n > 1 ? `Stack Size: ${many}` : undefined, rarity: unique ? 'Unique' : 'None', or: baseArt(ds, row?.b), a: (row ? artOf(ds, row) : thing.base ? ds.uniqueArt[name] : null) ?? thing.names.map((x) => pictureOf(ds, x, !!thing.gem?.sockets)).find(Boolean), also: [] }
  return <div class="pricing">
    <h1 class="thing"><Art class="ico" or={drawn.or} a={drawn.a} /><span lang="en">{title}{(thing.gem && thing.level) || n > 1 ? <small>{thing.gem && thing.level ? `Level ${thing.level}` : `Stack Size: ${many}`}</small> : null}{!!thing.gem?.sockets && <GemHoles n={thing.gem.sockets} />}</span></h1>
    <Pages of={(thing.gem ? thing.names.at(-1)! : name).replace(/ \(Level \d+\)$/, '')} />
    {note && <p class="hint mid">{note}</p>}
    <LeagueGone league={league} />
    {ref?.[1] && (thing.area === undefined || row?.own) ? <Sellers ds={ds} thing={thing} code={ref[1]} league={league} fair={row?.own ? row.p : null} price={price} chart={chart} drawn={{ ...drawn, ex: row ? row.p * n : null }} />
      : <Single ds={ds} thing={thing} type={thing.base ?? (unique ? null : name.replace(/ \(Level \d+\)$/, ''))} name={unique ? name : null} league={league} price={price} chart={chart} trend={<Trend days={days} />} own={!!row?.own} drawn={row?.own ? { ...drawn, ex: row.p * n } : drawn} />}
    {kind && <><h2 class="next">{T('What you can craft with it', 'Bununla yapılabilecek craft\'lar')}</h2><StuffCrafts ds={ds} kind={kind} gem={thing.gem ?? null} /></>}
  </div>
}

/** Sellers of a stackable item: a single request. */
function Sellers({ ds, thing, code, league, fair, price, chart, drawn }: { drawn: Look; ds: Dataset; thing: Thing; code: string; league: League; fair: number | null; price: ComponentChildren; chart: ComponentChildren }) {
  const [last, setLast] = useState<Shown | null>(() => keptFor(thing)), [busy, setBusy] = useState(false), [problem, setProblem] = useState<Problem | null>(null), [pay, setPay] = useState('')
  const state = useTrade(), left = useLeft(state?.bulk ?? 0), off = busy || left > 0, consent = useConsent(thing), got = last?.of === thing && last.league === league.name && !('left' in last.found) ? (last.found as Bulk) : null
  const ask = () => {
    const mine = nextAsk()
    setBusy(true); setProblem(null)
    void window.helper.tradeBulk(league.name, code).then((a) => { if (!mine()) return; if (!a.ok) { setProblem(a); return } const s: Shown = { of: thing, league: league.name, query: code, found: a }; keep(s); setLast(s) }).finally(() => { if (mine()) setBusy(false) })
  }
  const search = () => { if (!off) consent.first(ask, null) }
  useEffect(() => { if (fresh(thing)) search() }, [thing])
  const list = got?.list.filter((o) => !pay || o.currency === pay) ?? []
  useEffect(() => { if (got) look(thing, drawn) })
  const onSite = () => { if (got) window.helper.tradeOpen(got.no); else void window.helper.openTrade(league.name, null) }
  return <>
    <Strip state={state} off={off} again={got ? search : undefined} onSite={onSite} />
    <Recent ds={ds} now={thing} league={league} />
    <section class="value">{price}{chart}</section>
    {!consent.card && <Paused state={state} onSite={onSite} blank />}
    {consent.card}
    {!got && !isLocked(state) && !consent.card && <div class="go"><button class="primary" disabled={off} onClick={search}>{busy ? T('Searching…', 'Aranıyor…') : left > 0 ? T(`Wait ${clockLeft(left)}`, `${clockLeft(left)} bekle`) : T('Show sellers', 'Satıcıları göster')}</button></div>}
    {busy ? <Searching once /> : got && !got.list.length && <Notice title={T('No sellers found', 'Satıcı bulunamadı')}><p>{T('The search is done: nobody online is selling this right now. You can check the Currency Exchange in the game.', 'Arama bitti: şu an çevrimiçi satan yok. Oyundaki takas penceresinden bakabilirsin.')}</p></Notice>}
    <TradeNote state={state} problem={problem} left={left} />
    {got && <><Total total={got.total} at={got.at} />
      <div class="where"><Menu name={T('Currency you pay with', 'Ödenen para birimi')} value={pay} list={[['', T('Any currency', 'Her para birimi')], ...PAY.filter(([c]) => c !== code)]} on={setPay} /></div>
      {list.length ? <Offers ds={ds} list={list} fair={fair} /> : got.list.length > 0 && <Notice title={T('Nobody sells it for this currency', 'Bu para birimiyle satan yok')}><p>{T('Pick “Any currency” above.', 'Yukarıdan “Her para birimi”ni seç.')}</p></Notice>}</>}
  </>
}

/** What the gem has to have: each value is switched on by its name, the fields next to it narrow it. */
function GemFilters({ form, on, search }: { form: GemForm; on: (f: GemForm) => void; search: () => void }) {
  const put = (key: 'level' | 'quality' | 'sockets', x: Partial<Edit>) => on({ ...form, [key]: { ...form[key], ...x } })
  const field = (key: 'level' | 'quality' | 'sockets', end: 'min' | 'max', name: string) => <NumberField label={end === 'min' ? T(`Min: ${name}`, `En az: ${name}`) : T(`Max: ${name}`, `En çok: ${name}`)} empty={end} value={form[key][end]} own={Number(form[key].min) || 0} size={20} {...(end === 'min' ? { max: form[key].max } : { min: form[key].min })} set={(v) => put(key, { [end]: v, on: true })} enter={search} />
  const value = (key: 'level' | 'quality' | 'sockets', name: string) => <Pill on={form[key].on} press={() => put(key, { on: !form[key].on })} field={<span class="two">{field(key, 'min', name)}{field(key, 'max', name)}</span>}>{name}</Pill>
  const next = form.corrupted === null ? false : form.corrupted ? null : true
  return <div class="pills">{value('level', T('Level', 'Level'))}{value('quality', T('Quality', 'Quality'))}{value('sockets', T('Sockets', 'Socket'))}
    <YesNo name="Corrupted" v={form.corrupted} press={() => on({ ...form, corrupted: next })} title={form.corrupted === null ? T("Doesn't matter. Click to leave corrupted ones out", "Fark etmez. Corrupted olanları çıkarmak için tıkla") : form.corrupted ? T("Only corrupted ones. Click if it doesn't matter", 'Yalnızca Corrupted olanlar. Fark etmiyorsa tıkla') : T('No corrupted ones. Click to search only for those', 'Corrupted olanlar çıkmaz. Yalnızca onları aramak için tıkla')} /></div>
}

/** What a key for a trial is worth depends on the level of its areas. */
function AreaFilter({ level, edit, on, search }: { level: number; edit: Edit; on: (e: Edit) => void; search: () => void }) {
  const field = (end: 'min' | 'max') => <NumberField label={end === 'min' ? T('Min: Area Level', 'En az: Area Level') : T('Max: Area Level', 'En çok: Area Level')} empty={end} value={edit[end]} own={level || 80} size={100} {...(end === 'min' ? { max: edit.max } : { min: edit.min })} set={(v) => on({ ...edit, [end]: v, on: true })} enter={search} />
  return <div class="pills"><Pill on={edit.on} title={T('Click if the level of its areas matters or not', 'Bölge seviyesi fark edecek mi, tıkla')} press={() => on({ ...edit, on: !edit.on })} field={<span class="two">{field('min')}{field('max')}</span>}>Area Level</Pill></div>
}

/** The values its listings were searched with, for coming back to it. */
const forms = new WeakMap<Thing, { form: GemForm | null; area: Edit | null }>()
/** An item that isn't sold in bulk (skill gem, lineage gem, unique): uses the normal market search. */
function Single({ ds, thing, type, name, league, price, chart, trend, own, drawn }: { drawn: Look; /** The price comes from real trades in the Currency Exchange: it stays on screen, whatever the search finds. */ own: boolean; ds: Dataset; thing: Thing; type: string | null; name: string | null; league: League; price: ComponentChildren; chart: ComponentChildren; /** The same days, small, once the listings are in. */ trend: ComponentChildren }) {
  const [saved, setSaved] = useState<Saved>(readSaved), s = useSearch(ds, thing, league), [form, setForm] = useState<GemForm | null>(() => forms.get(thing)?.form ?? (thing.gem || thing.level ? gemForm(thing.level, thing.gem) : null)), [area, setArea] = useState<Edit | null>(() => forms.get(thing)?.area ?? (thing.area !== undefined ? { on: thing.area > 0, min: String(thing.area || ''), max: '' } : null)), query = JSON.stringify(plainQuery({ type, name, gem: form, area }))
  const search = () => s.search(query, league.name, () => {})
  useEffect(() => { if (fresh(thing) && !s.left) search() }, [thing])
  const save = (x: Partial<Saved>) => setSaved(writeSaved(x))
  useEffect(() => {
    if (s.shown?.query !== query) return
    const part = (name: string, e: Edit | null | undefined) => (e?.on ? [`${name} ${span(e)}`] : [])
    forms.set(thing, { form, area }); look(thing, { ...drawn, also: [...part('Level', form?.level), ...part('Quality', form?.quality), ...part(T('Sockets', 'Socket'), form?.sockets), ...(form?.corrupted ? ['Corrupted'] : []), ...part('Area Level', area)] })
  })
  const known = <section class="value">{price}{chart}</section>
  return <><Strip state={s.state} off={s.busy || s.left > 0} onSite={() => s.onSite(query)} again={s.shown?.query === query ? search : undefined} />
    <Recent ds={ds} now={thing} league={league} />
    {own && known}
    {form && <GemFilters form={form} on={setForm} search={() => { if (!s.busy && !s.left && s.shown?.query !== query) search() }} />}
    {area && <AreaFilter level={thing.area!} edit={area} on={setArea} search={() => { if (!s.busy && !s.left && s.shown?.query !== query) search() }} />}
    <Results ds={ds} s={s} text={query} count="" wanted={new Set()} onSearch={search} saved={saved} save={save} before={own ? null : known} trend={own ? null : trend} none={own ? T('Nobody has listed one on the site right now. It is traded in the Currency Exchange in the game (Ange); the price above comes from there.', 'Şu an sitede satışa koyan yok. Bu eşya oyundaki takas penceresinde (Ange) alınıp satılıyor, yukarıdaki fiyat oradan.') : undefined} /></>
}
