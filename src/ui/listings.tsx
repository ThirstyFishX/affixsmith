import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { priceNote, type Offer } from '../core/bulk.ts'
import { SURE, estimate, type Asked } from '../core/estimate.ts'
import { gaps, recognize, type Gap, type Paper } from '../core/compare.ts'
import { RIGHTS } from '../core/guard.ts'
import { T, locale, s as plural } from '../core/lang.ts'
import { CURRENCY, type Bulk, type Found, type Listing, type ListingMod, type Problem, type TradeState } from '../core/listings.ts'
import type { On } from '../core/origin.ts'
import type { Dataset } from '../core/types.ts'
import { VALUED, worthOf } from '../core/value.ts'
import { Block, Card, Facts, Figure, Line, RANGE_HEAD, Rolls, SkillLine, TIER_HEAD, rangeLabel, tagOf, tierTip } from './card.tsx'
import { Art, Came, Money, Pips, PriceContext, Rule, since } from './parts.tsx'
import { Side } from './side.tsx'

/** Result of the last search. Kept here, in memory only, so it survives a change of tab. */
export interface Shown { /** What the listings are for: the item or the thing asked about. */ of: object; league: string; query: string; found: Found | Bulk }
let kept: Shown | null = null
export const keptFor = (of: object): Shown | null => (kept?.of === of ? kept : null)
export const keep = (s: Shown | null) => { kept = s }

const STATE = { online: T('online', 'çevrimiçi'), afk: 'AFK', offline: T('offline', 'çevrimdışı') }
const num = (n: number, d = 2) => n.toLocaleString(locale(), { maximumFractionDigits: n > 0 && n < 0.1 ? 4 : n >= 1000 ? 0 : d })
const Coin = ({ ds, code }: { ds: Dataset; code: string }) => { const name = CURRENCY[code], a = name ? ds.currencies[name]?.a : null; return a ? <Art class="coin" a={a} title={name} /> : <small lang="en">{name ?? code}</small> }
/** Value of a currency code in Exalted, from the trade prices of the selected league. */
export function useRate(): (code: string) => number | null {
  const { one } = useContext(PriceContext)
  return (code) => (code === 'exalted' ? 1 : CURRENCY[code] ? one(CURRENCY[code]) : null)
}

interface Col<T> { id: string; name: string; title?: string; /** Value to sort by. */ of: (x: T) => number | string; cell: (x: T) => ComponentChildren }
/** A table you can sort. Sorting only uses the rows at hand and asks the site nothing. */
function Table<T extends { id: string }>({ cls, cols, list, lead, under, tone }: { cls: string; cols: Col<T>[]; list: T[]; lead: (x: T) => ComponentChildren; /** The part that opens below the row. */ under?: (x: T) => ComponentChildren; tone?: (x: T) => string }) {
  const [by, setBy] = useState({ id: cols[0]!.id, up: true }), col = cols.find((c) => c.id === by.id)!
  const rows = [...list].sort((a, b) => { const x = col.of(a), y = col.of(b); return (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y), T('en', 'tr')) : x - y) * (by.up ? 1 : -1) })
  return <table class={`deals ${cls}`}>
    <thead><tr><th aria-label={T('Inspect', 'İncele')} />{cols.map((c) => <th class={`c-${c.id}`} aria-sort={by.id === c.id ? (by.up ? 'ascending' : 'descending') : 'none'}><button title={c.title ?? T('Sort', 'Sırala')} onClick={() => setBy({ id: c.id, up: by.id === c.id ? !by.up : true })}>{by.id === c.id && <i class={`arrow ${by.up ? '' : 'down'}`} />}{c.name}</button></th>)}</tr></thead>
    <tbody>{rows.map((x) => { const more = under?.(x); return <><tr key={x.id} class={`${tone?.(x) ?? ''} ${more ? 'open' : ''}`}><td>{lead(x)}</td>{cols.map((c) => <td class={`c-${c.id}`}>{c.cell(x)}</td>)}</tr>{more && <tr key={`${x.id}+`} class="under"><td colSpan={cols.length + 1}>{more}</td></tr>}</> })}</tbody>
  </table>
}
const Eye = () => <svg viewBox="0 0 16 16"><path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8z" /><circle cx="8" cy="8" r="2" /></svg>
/** Background of the line: a mod that says CoW instead of a tier comes from league crafting. */
const ground = (m: ListingMod): string => (/cow/i.test(m.tier ?? '') ? 'cow' : m.kind)
const Sheets = () => <svg viewBox="0 0 16 16"><path d="M6 2.5h7v8.5H6zM3.5 5v8.5h7" /></svg>
const Who = ({ seller, state, instant }: { seller: string; state: Offer['state']; instant?: boolean }) => <span class="who" title={`${seller}${instant ? T(', instant buyout', ', anında satın alınabilir') : `, ${STATE[state]}`}`}>{!instant && <i class={`lamp ${state}`} />}{seller}</span>

/** Item listings. Clicking the eye opens the card of the listed item below its row; your own item stands next to the window meanwhile. */
export function Listings({ ds, found, wanted, mine, busy, onMore }: { ds: Dataset; found: Found; /** Your own item; if given, it is shown in the side window while a listing is open. */ mine?: Paper | undefined; /** Stat numbers selected in the filter; highlighted on the card. */ wanted: Set<string>; busy: boolean; onMore: () => void }) {
  const [open, setOpen] = useState<string | null>(null), [/** The side window could not be opened: your item comes below the listing. */ inline, setInline] = useState(false), rate = useRate()
  const ex = (l: Listing) => (l.amount === null || !l.currency ? Infinity : l.amount * (rate(l.currency) ?? 1e9)), next = Math.min(10, found.left)
  const seen = found.list.find((l) => l.id === open), cost = (l: Listing) => (l.gone ? <small>{T('sold', 'satıldı')}</small> : l.amount === null || !l.currency ? <small>{T('no price', 'fiyatsız')}</small> : <span class="sum"><b>{num(l.amount)}</b> × <Coin ds={ds} code={l.currency} /></span>)
  const own = (l: Listing, who?: string) => mine && <Sheet ds={ds} p={mine} wanted={wanted} who={who} diff={gaps(mine, l)} />
  return <>
    <Table cls="t-item" list={found.list} tone={(l) => `${l.gone ? 'gone' : ''} ${open === l.id ? 'open' : ''}`} under={(l) => open === l.id && <div class="inline" key={l.id} ref={intoView}><ListingCard ds={ds} l={l} wanted={wanted} no={found.no} />{inline && own(l, T('Your item', 'Senin itemin'))}</div>}
      lead={(l) => <button class={`look ${open === l.id ? 'on' : ''}`} aria-expanded={open === l.id} aria-label={T(`Open the card of ${l.name}`, `${l.name} kartını aç`)} onClick={() => setOpen(open === l.id ? null : l.id)}><Eye /></button>}
      cols={[
        { id: 'price', name: T('Price', 'Fiyat'), of: ex, cell: cost },
        { id: 'ilvl', name: 'iLvl', title: 'Item level', of: (l) => l.ilvl ?? 0, cell: (l) => l.ilvl ?? '–' },
        { id: 'q', name: 'Q%', title: T('Quality', 'Kalite'), of: (l) => l.quality, cell: (l) => `${l.quality}%` },
        { id: 'who', name: T('Seller', 'Hesap'), of: (l) => l.seller, cell: (l) => <Who {...l} /> },
        { id: 'at', name: T('Listed', 'İlanda'), title: T('How long it has been listed', 'İlan ne zamandır duruyor'), of: (l) => (l.at ? -Date.parse(l.at) : 0), cell: (l) => since(l.at) },
      ]} />
    {next > 0 && found.list.length > 0 && <button class="chip wide" disabled={busy} onClick={onMore}>{T(`Show ${next} more`, `${next} ilan daha göster`)}</button>}
    {!inline && mine && seen && <Side width={380} head={<b>{T('Your item', 'Senin itemin')}</b>} onClose={() => setOpen(null)} onFail={() => setInline(true)}>{own(seen)}</Side>}
  </>
}

const Diff = ({ g }: { g: Gap | undefined }) => <em class={g?.by ? `gap ${g.clear ? (g.by > 0 ? 'up' : 'down') : ''}` : 'gap'}>{g ? (g.by ? `${g.by > 0 ? '+' : '−'}${num(Math.abs(g.by))}` : '=') : ''}</em>
/** A mod with a single tier has no number. */
const star = (tier: string) => (/^[PS]$/.test(tier) ? `${tier}★` : tier)
const LOW = ['implicit', 'skill', 'enchant', 'rune']
/** A listed item or your own one on the shared card; with `diff` each line also says how far it is from the other item. */
function Sheet({ ds, p, wanted, who, diff, under }: { ds: Dataset; p: Paper; wanted: Set<string>; who?: string | undefined; diff?: ReturnType<typeof gaps> | undefined; under?: ComponentChildren }) {
  const on: On = { base: p.base, runes: p.runes, corrupted: p.flags.includes('Corrupted') }, def = ds.bases[p.base], low = LOW.flatMap((k) => p.mods.filter((m) => m.kind === k)), high = p.mods.filter((m) => !LOW.includes(m.kind))
  const row = (m: ListingMod) => {
    if (m.kind === 'skill') return <SkillLine ds={ds} line={m.text} sockets={m.sockets} />
    const plain = p.rarity === 'Unique' && m.kind === 'explicit', [tag, tip] = tagOf(plain ? 'unique' : m.kind, on.corrupted), label = tag || (plain || m.kind === 'implicit' ? rangeLabel(m.range, [m.text], plain && high.some((x) => x.range?.length)) : ''), w = m.def && def && VALUED.has(def.k) ? worthOf(def.k, m.def) : null
    const affix = m.tier?.[0] === 'P' ? 'p' : m.tier ? 's' : null, many = (m.from?.length ?? 0) > 1 ? m.from!.map((f) => ({ label: star(f.tier), affix: f.tier[0] === 'P' ? 'p' as const : 's' as const })) : undefined
    return <Line kind={ground(m)} lines={[m.text]} affix={affix} label={m.tier ? star(m.tier) : label} labels={many} tip={affix ? tierTip(affix, m.def, m.def && p.tiers?.get(m.def), ground(m) === 'cow') : tip} roll={m.roll} hit={!!m.stat && wanted.has(m.stat.replace(/^\w+\./, ''))} stars={w && { n: w.stars, why: w.why }}
      came={<span class="end">{diff && <Diff g={diff.mods.get(m)} />}<Came ds={ds} on={on} line={{ kind: m.kind, text: m.text, league: ground(m) === 'cow', ...(m.def ? { def: m.def } : {}) }} /></span>} />
  }
  return <Card cls={`k-${p.rarity}`} who={who} title={p.name} sub={p.base} tall={def?.z[1] ?? 2} kinds={high.map(ground)} flags={p.flags} under={under}
    figure={<Figure ds={ds} def={def} base={p.base} name={p.name} rarity={p.rarity} sockets={p.sockets} worn={p.runes} />}
    facts={<Facts a={{ ...p, k: def?.k, quality: null }} more={(id) => { const x = diff && p.props.find((l) => l.startsWith(`${id}: `)), g = x ? diff.props.get(x) : undefined; return g?.by ? { after: <Diff g={g} /> } : undefined }} />}>
    {low.length > 0 && <Block>{low.map(row)}</Block>}
    {high.length > 0 && <Block head={high.some((m) => m.tier) ? TIER_HEAD(!!def && VALUED.has(def.k)) : high.some((m) => m.range?.length) ? RANGE_HEAD : undefined}>
      {p.rarity === 'Unique' && <Rolls of={high.flatMap((m) => m.roll ?? [])} />}
      {p.slots && p.slots.p.max + p.slots.s.max > 0 && <div class="slots"><Pips s={p.slots.p} label="Prefix" /><Rule /><Pips s={p.slots.s} label="Suffix" /></div>}
      {high.map(row)}</Block>}
  </Card>
}
function ListingCard({ ds, l, wanted, no, who }: { ds: Dataset; l: Listing; wanted: Set<string>; no: number; who?: string | undefined }) {
  const p = useMemo(() => recognize(ds, l), [ds, l]), [done, setDone] = useState<string | null>(null), copy = (what: string, text: string) => { window.helper.copy(text); setDone(what) }
  return <Sheet ds={ds} p={p} wanted={wanted} who={who} under={<p class="acts">
    {l.amount !== null && l.currency && <button class="chip" title={T('Copies the price note for an item in your stash. You paste it into the game yourself.', 'Sandıktaki itemine yazılacak fiyat notunu panoya kopyalar; oyuna kendin yapıştırırsın')} onClick={() => copy('price', priceNote(l.amount!, l.currency!))}>{done === 'price' ? T('Copied', 'Kopyalandı') : T('Copy price', 'Fiyatı kopyala')}</button>}
    {!l.instant && l.whisper && <button class="chip" title={T('Copies the message to the clipboard. You paste it into the game chat yourself.', 'Mesajı panoya kopyalar; oyunda sohbete kendin yapıştırırsın')} onClick={() => copy('whisper', l.whisper!)}>{done === 'whisper' ? T('Copied', 'Kopyalandı') : T('Copy message', 'Mesajı kopyala')}</button>}
    <button class="chip" title={T('Opens this search on the official site, in your browser', 'Bu aramayı resmi sitede, tarayıcında açar')} onClick={() => window.helper.tradeOpen(no)}>{T('Open on the site', 'Sitede aç')}</button></p>} />
}

/** Sellers of orbs and other stackables; one request brings them all, the currency is filtered here. */
export function Offers({ ds, list, fair }: { ds: Dataset; list: Offer[]; /** Trade price in Exalted; a listing far below it is drawn faded. */ fair: number | null }) {
  const rate = useRate(), [done, setDone] = useState<string | null>(null), ex = (o: Offer) => (o.pay / o.get) * (rate(o.currency) ?? 1e9)
  const odd = (o: Offer) => fair !== null && ex(o) < fair * 0.5
  return <>
    <Table cls="t-bulk" list={list.slice(0, 60)} tone={(o) => (odd(o) ? 'odd' : '')}
      lead={(o) => <button class={`look ${done === o.id ? 'on' : ''}`} title={done === o.id ? T('Copied', 'Kopyalandı') : T('Copy price', 'Fiyatı kopyala')} aria-label={T('Copy price', 'Fiyatı kopyala')} onClick={() => { window.helper.copy(priceNote(o.pay, o.currency, o.get)); setDone(o.id) }}><Sheets /></button>}
      cols={[
        { id: 'price', name: T('Price', 'Fiyat'), title: T('Each', 'Tanesi'), of: ex, cell: (o) => <span class="sum" title={T(`${num(o.pay)} for ${num(o.get)}`, `${num(o.get)} adet için ${num(o.pay)}`)}><b>{num(o.pay / o.get)}</b> × <Coin ds={ds} code={o.currency} /></span> },
        { id: 'stock', name: T('Stock', 'Stok'), of: (o) => o.stock, cell: (o) => num(o.stock, 0) },
        { id: 'who', name: T('Seller', 'Hesap'), of: (o) => o.seller, cell: (o) => <Who {...o} /> },
        { id: 'at', name: T('Listed', 'İlanda'), title: T('How long it has been listed', 'İlan ne zamandır duruyor'), of: (o) => (o.at ? -Date.parse(o.at) : 0), cell: (o) => since(o.at) },
      ]} />
    {list.some(odd) && <p class="hint">{T("Faded rows ask less than half the trade price. Most of the time those aren't real sales.", 'Soluk satırlar takas fiyatının yarısından ucuz; bunlar çoğu zaman gerçek satış değildir.')}</p>}
  </>
}

/** The estimated value box: from the listings if there are any, otherwise from what poe2scout measured. */
export function Value({ list, total, before, children }: { list: Asked[] | null; total: number; /** Price shown before the search. */ before: ComponentChildren; children?: ComponentChildren }) {
  const rate = useRate(), e = list && estimate(list, rate)
  return <section class="value"><small>{T('Estimated value', 'Tahmini Değer')}</small>
    {e ? <><p class="big">≈ <Money ex={e.value} /></p><p class="span">{T('Range:', 'Aralık:')} <Money ex={e.low} /> {T('to', '–')} <Money ex={e.high} /><span>{T('Confidence:', 'Güvenilirlik:')} <b class={`sure-${e.sure}`}>{SURE()[e.sure]}</b></span></p>
      <p class="hint">{total > e.n ? T(`Based on the ${e.n} cheapest seller${plural(e.n)} of ${total.toLocaleString(locale())} listings`, `${total.toLocaleString(locale())} ilanın en ucuz ${e.n} satıcısına göre`) : T(`Based on ${e.n} seller${plural(e.n)}`, `${e.n} satıcıya göre`)}{T('. These are asking prices, not sale prices.', '; istenen fiyattır, satılan değil.')}</p></>
      : list?.length ? <p class="hint">{T("Couldn't convert the listing prices to Exalted.", "İlanların fiyatı Exalted'a çevrilemedi.")}</p> : before}
    {children}
  </section>
}

/** State of the search: running, or done without a listing. In a box so it isn't missed. */
export const Notice = ({ busy, locked, title, children }: { busy?: boolean; locked?: boolean; title: string; children?: ComponentChildren }) => <div class={`notice ${busy ? 'busy' : ''}`} role="status">
  {busy ? <i class="spin" /> : locked ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M8 8l5 5M13 8l-5 5" /></svg>}
  <div><b>{title}</b>{children}</div></div>
export const Searching = () => <Notice busy title={T('Searching the market…', 'Pazarda aranıyor…')}><p>{T('The listings come from the official trade site. This can take a few seconds.', "İlanlar resmi pazardan geliyor, birkaç saniye sürebilir.")}</p></Notice>
/** At the top of every price page, and in sight while scrolling: where the listings come from, the refresh button and the searches left. */
export function Strip({ state, onSite, again, off = false }: { state: TradeState | null; /** Opens the same search on the official site. */ onSite: () => void; /** Only there while a list is shown. */ again?: (() => void) | undefined; /** Can't refresh right now. */ off?: boolean }) {
  const at = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { // the header of the table stops right below the strip
    const me = at.current!, box = me.closest<HTMLElement>('.scroll'), o = new ResizeObserver(() => box?.style.setProperty('--strip', `${me.offsetHeight}px`))
    o.observe(me)
    return () => { o.disconnect(); box?.style.removeProperty('--strip') }
  }, [])
  return <div class="strip" ref={at}>
    <div class="origin"><span>{T('Source', 'Kaynak')}</span><button title={T('Opens the same search on the official site, in your browser', 'Aynı aramayı resmi sitede, tarayıcında açar')} onClick={onSite}>pathofexile2.com/trade<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5H3V13h9.5V9.5M9.5 3H13v3.5M13 3 7.5 8.5" /></svg></button>
      {again && <button class="renew" title={T('The same search is sent at most once a minute. If you press sooner, the list you have stays.', 'Aynı arama en sık dakikada bir sorulur; daha erken basarsan eldeki liste kalır.')} disabled={off} onClick={again}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3" /></svg>{T('Refresh', 'Yenile')}</button>}</div>
    {state && !isLocked(state) && <Rights r={state.rights} />}
  </div>
}
/** The line "245 listings found, 10 of them below". */
export const Total = ({ seen, total, at }: { seen: number; total: number; at: number }) => <p class="source"><span><b>{total.toLocaleString(locale())}</b> {T(`listing${plural(total)} found`, 'ilan bulundu')}</span>
  <span>{T(`${seen} below, as of ${new Date(at).toLocaleTimeString(locale(), HM)}`, `${seen} tanesi aşağıda, saat ${new Date(at).toLocaleTimeString(locale(), HM)}`)}</span></p>
const HM = { hour: '2-digit', minute: '2-digit' } as const

/** Time left to wait; the ticker only runs while waiting. */
export function useLeft(until: number): number {
  const [, tick] = useState(0), left = Math.max(0, Math.ceil((until - Date.now()) / 1000))
  useEffect(() => { if (left <= 0) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [until, left > 0])
  return left
}
export const clockLeft = (s: number) => (s >= 3600 ? T(`${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`, `${Math.floor(s / 3600)} sa ${Math.floor((s % 3600) / 60)} dk`) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
/** State of the search limit. */
export function useTrade(): TradeState | null {
  const [state, setState] = useState<TradeState | null>(null)
  useEffect(() => { void window.helper.tradeState().then(setState); return window.helper.onTradeState(setState) }, [])
  return state
}

/**
 * Before the first search inside the app the user is asked once. Main keeps the answer and refuses searches without it, so a mistake
 * here can't send anything.
 */
const intoView = (e: HTMLElement | null) => { e?.scrollIntoView({ block: 'nearest' }) }
export function useConsent(of: object) {
  const [asked, setAsked] = useState<{ run: () => void; site: (() => void) | null } | null>(null), close = (then: (() => void) | null) => { setAsked(null); then?.() }
  useEffect(() => setAsked(null), [of])
  return {
    /** Runs the search if the user has agreed before, asks otherwise. */
    first(run: () => void, site: (() => void) | null) { void window.helper.tradeState().then((s) => (s.allowed ? run() : setAsked({ run, site }))) },
    card: asked && <section ref={intoView} class="consent" role="dialog" aria-label={T('Listings inside the app', 'Uygulamanın içinde ilanlar')}>
      <b>{T('Show the listings here?', 'İlanlar burada gösterilsin mi?')}</b>
      <p>{T("For that the app sends your search to the service behind GGG's trade site. GGG hasn't documented it for apps. Other price checkers use it too, but that doesn't make it official: the risk is low, not zero.", "Bunun için uygulama aramanı GGG'nin pazar sitesinin arkasındaki servise gönderir. GGG bu servisi uygulamalar için belgelemedi. Öbür fiyat araçları da kullanıyor, ama bu onu resmi yapmaz: riski düşüktür, sıfır değildir.")}</p>
      <p>{T(`A search only starts when you press. There are ${RIGHTS.max}, then a break. No login, so your account isn't part of it.`, `Arama yalnızca sen basınca başlar. ${RIGHTS.max} hak vardır, sonra ara verilir. Giriş yoktur, yani hesabın işin içinde değildir.`)}</p>
      <div class="chips"><button class="primary" onClick={() => { window.helper.setOption('listings', true); close(asked.run) }}>{T('Show them here', 'Burada göster')}</button>{asked.site && <button class="chip" onClick={() => close(asked.site)}>{T('Open on the site instead', 'Sitede aç')}</button>}<button class="chip" onClick={() => close(null)}>{T('Cancel', 'Vazgeç')}</button></div>
      <p class="hint">{T('You can change this later in Settings > General.', 'Bunu sonra Ayarlar > Genel bölümünden değiştirebilirsin.')}</p></section>,
  }
}

const LOCKED = {
  spent: T("All searches are used up. The app takes a break so the site doesn't block you.", 'Arama hakların bitti. Sitenin seni engellememesi için ara veriliyor.'), hour: T('Hourly search limit reached.', 'Bir saatlik arama sınırına ulaştın.'), day: T('Daily search limit reached.', 'Bir günlük arama sınırına ulaştın.'),
  site: T("The site didn't accept the last request. Nothing is sent to the site during this time, so the block doesn't get worse.", 'Site son isteği kabul etmedi. Engel büyümesin diye bu sürede siteye hiç istek gitmez.'),
}
/** The countdown in front of the price check while searching is off; goes away on its own when the time is up. */
export function LockCard({ state, onSite }: { state: TradeState | null; onSite: (() => void) | null }) {
  const l = state?.lock, left = useLeft(l?.until ?? 0), from = useRef(0)
  if (!l || left <= 0) { from.current = 0; return null }
  from.current = Math.max(from.current, left, l.why === 'spent' ? 600 : 0)
  return <div class="lock" role="status"><b class="clock">{clockLeft(left)}</b><div class="bar"><i style={{ width: `${100 - (left / from.current) * 100}%` }} /></div>
    <p>{l.text ?? LOCKED[l.why]}</p><p class="hint">{T('The price check opens again on its own when the time is up. Everything else keeps working.', 'Süre dolunca fiyat ekranı kendiliğinden açılır. Programın geri kalanı çalışmaya devam eder.')}</p>
    {onSite && (l.why !== 'site' || l.text) && <button class="chip" onClick={onSite}>{T('Search on the official site', 'Resmi sitede ara')}</button>}</div>
}
export const isLocked = (s: TradeState | null): boolean => !!s?.lock && s.lock.until > Date.now()
/** Searches left. Used ones come back one by one: the next square fills up while you wait, and a "+1" shows when it's back. */
export function Rights({ r }: { r: TradeState['rights'] }) {
  const [, tick] = useState(0), now = Date.now(), n = r.left + r.back.filter((t) => t <= now).length, ms = Math.max(0, (r.back.find((t) => t > now) ?? now) - now)
  useEffect(() => { if (!ms) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [r, ms > 0])
  const was = useRef(n), [gained, setGained] = useState(0)
  useEffect(() => { if (n > was.current) setGained((g) => g + 1); was.current = n }, [n])
  return <div class={`rights ${n <= 3 ? 'few' : ''}`} title={T("Each search uses one. One comes back every 15 seconds, up to 22 searches in five minutes. No login, your account isn't used. The site counts searches by IP address, so searches from other price programs and your browser count toward the same limit there. The same search isn't sent again within a minute and doesn't use one up.", 'Her arama bir hak harcar. 15 saniyede bir hak geri gelir, beş dakikada en çok 22 arama yapılır. Giriş yok, hesabın kullanılmaz. Site aramaları IP adresine göre sayar; başka fiyat programlarının ve tarayıcının aramaları da aynı yere yazılır. Aynı arama bir dakika içinde yeniden sorulmaz ve hak harcamaz.')}>
    <p><span>{T('Searches left', 'Arama hakkı')} <b>{n}/{r.max}</b>{gained > 0 && <em key={gained}>+1</em>}</span><span>{ms > 0 ? <>{T('Next one in', 'Sıradaki hak')} <b>{clockLeft(Math.ceil(ms / 1000))}</b></> : T('All ready', 'Hepsi hazır')}</span></p>
    <div class="pegs" aria-hidden="true">{Array.from({ length: r.max }, (_, i) => <i class={i < n ? 'full' : ''}>{i === n && ms > 0 && <u style={{ width: `${Math.max(0, Math.min(100, 100 - (ms / r.every) * 100))}%` }} />}</i>)}</div>
    {n <= 3 && <small class="low">{n === 1 ? T('This is your last one. If you use it now, the price check closes for 10 minutes.', 'Son hakkın. Şimdi kullanırsan fiyat ekranı 10 dakika kapanır.') : T('If you run out, the price check closes for 10 minutes. Waiting gives them back.', 'Biterse fiyat ekranı 10 dakika kapanır. Beklersen geri gelir.')}</small>}</div>
}

export function TradeNote({ state, problem, left }: { state: TradeState | null; problem: Problem | null; left: number }) {
  if (isLocked(state)) return null
  return <>
    {problem && problem.why !== 'wait' && <p class="warn">{problem.text}</p>}
    {left > 0 && <p class="warn mid">{state?.resting ? T(`Taking a short break. You can try again in ${clockLeft(left)}.`, `Kısa bir ara veriliyor, ${clockLeft(left)} sonra yeniden deneyebilirsin.`) : T(`Too many searches too fast. You can search again in ${clockLeft(left)}.`, `Çok hızlı arandı, ${clockLeft(left)} sonra devam edebilirsin.`)}</p>}
  </>
}
