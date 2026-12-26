import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { Offer } from '../core/bulk.ts'
import { SURE, estimate, type Asked, type Estimate as Guess } from '../core/estimate.ts'
import { commonLines, gaps, recognize, type Gap, type Paper } from '../core/compare.ts'
import { CHECKS, RIGHTS } from '../core/guard.ts'
import { T, locale, s as plural } from '../core/lang.ts'
import { CURRENCY, type Bulk, type Found, type Listing, type ListingMod, type Problem, type TradeState } from '../core/listings.ts'
import { RAISED, headOf, lowerIsBetter, signed, valueIn, wants, type Row } from '../core/market.ts'
import { createRecent } from '../core/recent.ts'
import type { Ask } from '../core/sift.ts'
import type { Dataset } from '../core/types.ts'
import { gemOn, skillOf } from '../core/skill.ts'
import { Figure, named, tagOf, tierTip } from './card.tsx'
import { Art, Came, GemHoles, Links, Money, PriceContext, pictureOf, since } from './parts.tsx'
import { Side } from './side.tsx'

/** What a search found. */
export interface Shown { /** What the listings are for: the item or the thing asked about. */ of: object; league: string; query: string; /** The filters it was sent with, to tell which new ones it answers too. */ ask?: Ask | undefined; found: Found | Bulk }
const recent = createRecent<Shown>()
export const { keep, tell, textOf, forget, of: keptFor, list: recentFor } = recent
/** Searches asked for so far. An answer that comes after the player went on to another item doesn't belong on the screen. */
let asks = 0
export const nextAsk = (): (() => boolean) => { const n = ++asks; return () => n === asks }
/** How long the site took for its last answer, in ms. Told for ten minutes, then it may have changed. */
let took = { ms: 0, at: 0 }

const clock = (t: number) => new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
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
function Table<T extends { id: string }>({ cls, cols, list, top, press, under, tone }: { cls: string; cols: Col<T>[]; list: T[]; /** A row that always stays first. */ top?: ComponentChildren; press?: (x: T) => void; /** The part that opens below the row. */ under?: (x: T) => ComponentChildren; tone?: (x: T) => string }) {
  const [by, setBy] = useState({ id: cols[0]!.id, up: true }), col = cols.find((c) => c.id === by.id) ?? cols[0]!
  const rows = [...list].sort((a, b) => { const x = col.of(a), y = col.of(b); return (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y), T('en', 'tr')) : x - y) * (by.up ? 1 : -1) })
  const draw = (x: T) => { const more = under?.(x); return <><tr key={x.id} class={`${tone?.(x) ?? ''} ${more ? 'open' : ''}`} onClick={press && (() => press(x))}>{cols.map((c) => <td class={`c-${c.id}`}>{c.cell(x)}</td>)}</tr>{more && <tr key={`${x.id}+`} class="under"><td colSpan={cols.length}>{more}</td></tr>}</> }
  return <table class={`deals ${cls}`}>
    <thead><tr>{cols.map((c) => <th class={`c-${c.id}`} aria-sort={col.id === c.id ? (by.up ? 'ascending' : 'descending') : 'none'}><button title={c.title ?? T('Sort', 'Sırala')} onClick={() => setBy({ id: c.id, up: by.id === c.id ? !by.up : true })}>{col.id === c.id && <i class={`arrow ${by.up ? '' : 'down'}`} />}{c.name}</button></th>)}</tr></thead>
    <tbody>{top}{rows.map(draw)}</tbody>
  </table>
}
/** Prefixes come first, then suffixes, then what has no such place (mods of a Unique). */
const group = (m: ListingMod): number => { const x = m.from?.[0]?.tier || m.tier || (m.kind === 'unrevealed' ? m.text.replace('Unrevealed ', '') : ''); return x[0] === 'P' ? 0 : x[0] === 'S' ? 1 : 2 }
/** Background of the line: a mod that says CoW instead of a tier comes from league crafting. */
const ground = (m: ListingMod): string => (/cow/i.test(m.tier ?? '') ? 'cow' : m.kind)
const Who = ({ seller, state, instant }: { seller: string; state: Offer['state']; instant?: boolean }) => <span class="who" title={`${seller}${instant ? T(', instant buyout', ', anında satın alınabilir') : `, ${STATE[state]}`}`}>{!instant && <i class={`lamp ${state}`} />}{seller}</span>

/** The listed item, small: its picture with its sockets and what is in them. A gem has its sockets below the picture. */
const rowArt = (ds: Dataset, l: Listing) => (l.rarity === 'Unique' ? ds.uniqueArt[l.name] : null) ?? ds.bases[l.base]?.a ?? pictureOf(ds, l.base, l.sockets > 0)
function Mini({ ds, l }: { ds: Dataset; l: Listing }) {
  const a = rowArt(ds, l)
  if (a && l.sockets > 0 && gemOn(ds, l)) return <span class="mini dotted"><Art class="art" a={a} /><GemHoles n={l.sockets} /></span>
  return a ? <span class="mini"><Art class="art" a={a} />{l.sockets > 0 && <span>{Array.from({ length: l.sockets }, (_, i) => l.runes[i] ? <Art class="hole" a={ds.augments.find((x) => x.n === l.runes[i])?.a} /> : <i class="hole" />)}</span>}</span> : null
}
/** How many chosen mods fit into the table as columns. */
function useRoom(): number {
  const fit = () => (innerWidth < 450 ? 2 : innerWidth < 560 ? 3 : 4), [n, setN] = useState(fit)
  useEffect(() => { const on = () => setN(fit()); addEventListener('resize', on); return () => removeEventListener('resize', on) }, [])
  return n
}
/** Support gem sockets of the skill such a column is about: "4 sockets", or "4+" if the site didn't say. */
const holesIn = (l: Pick<Listing, 'mods'>, r: Row): string => { const s = r.mark === 'skill' ? l.mods.find((m) => m.kind === 'skill' && wants(new Set(r.any), m))?.sockets : null; return s ? T(`${s.n}${s.sure ? '' : '+'} socket${plural(s.n)}`, `${s.n}${s.sure ? '' : '+'} socket`) : '' }
/** The sign behind a number in such a column. */
const unit = (r: Row) => (/[\d#]%/.test(r.label) || /%/.test(r.label) && r.kind !== 'mod' || r.id === 'res' ? '%' : '')
/**
 * Item listings. The table shows what each one has of the mods you searched for, with your own item on top. A click on a row opens the
 * listed item below it; your own item can stand next to the window meanwhile.
 */
export function Listings({ ds, found, wanted, rows = [], mine, beside, onBeside, same, onSame, busy, onMore, onSite }: { /** Lines that all listings share are spread out. */ same: boolean; onSame: () => void; ds: Dataset; found: Found; /** The chosen filters; the ones with a number become columns. */ rows?: Row[]; /** Your own item. */ mine?: Paper | undefined; /** Show it in the side window while a listing is open. */ beside?: boolean; onBeside: () => void; /** Stat filters of the search; their lines are highlighted. */ wanted: Set<string>; busy: boolean; onMore: () => void; /** Opens one listing on the site. */ onSite: (l: Listing) => void }) {
  const [open, setOpen] = useState<string | null>(null), [/** The side window could not be opened: your item comes below the listing. */ inline, setInline] = useState(false), rate = useRate()
  const ex = (l: Listing) => (l.amount === null || !l.currency ? Infinity : l.amount * (rate(l.currency) ?? 1e9)), next = Math.min(10, found.left)
  const room = useRoom(), cols = useMemo(() => rows.filter((r) => r.value !== null && found.list.some((l) => valueIn(l, r) !== null)).slice(0, room), [rows, found, room]), plain = !cols.length, guess = estimate(found.list, rate)
  const seen = beside && mine ? found.list.find((l) => l.id === open) : undefined, cost = (l: Listing) => (l.gone ? <small>{T('sold', 'satıldı')}</small> : l.amount === null || !l.currency ? <small>{T('no price', 'fiyatsız')}</small> : <span class="sum"><b>{num(l.amount)}</b> <Coin ds={ds} code={l.currency} /></span>)
  const common = useMemo(() => commonLines(found.list, mine), [found, mine])
  const own = (l: Listing, who?: string) => mine && <Peek ds={ds} p={mine} pic={!who} wanted={wanted} head={who && <b>{who}</b>} diff={gaps(mine, l)} />
  const qs = found.list.some((l) => l.quality)
  /** Better than yours is green, worse is red; a tie and a line where less is better stay plain. */
  const tone = (v: number, r: Row) => (v === r.value || r.absent || r.flip || lowerIsBetter(r) || /\b(reduced|less|taken)\b/i.test(r.label) ? '' : v > r.value! ? 'up' : 'down')
  return <>
    <Table cls="t-item" list={found.list} tone={(l) => `hot ${l.gone ? 'gone' : ''}`} press={(l) => setOpen(open === l.id ? null : l.id)}
      top={!!mine && (!!guess || !plain) && <tr class="own"><td class="c-price" colSpan={2}>{T('Yours', 'Seninki')}{guess && <span class="sum" title={basis(guess, found.total)}>≈ <Money ex={guess.value} /></span>}</td>{cols.map((r, i) => <td class={`c-v${i}`}>{r.absent ? '–' : <>{num(signed(r, r.value!))}{unit(r)}{holesIn(mine, r) && <small class="holes-in">{holesIn(mine, r)}</small>}</>}</td>)}{plain && qs && <td class="c-q" />}</tr>}
      under={(l) => open === l.id && <div class="inline" key={l.id} ref={intoView}><Opened ds={ds} l={l} wanted={wanted} fold={{ lines: common, open: same, toggle: onSame }} mine={cols.length ? mine : undefined} onSite={() => onSite(l)} {...(mine ? { beside: !!beside, onBeside } : {})} />{beside && inline && own(l, T('Your item', 'Senin itemin'))}</div>}
      cols={[
        { id: 'price', name: T('Price', 'Fiyat'), of: ex, cell: (l) => <button class="row-at" aria-expanded={open === l.id} aria-label={T(`Open ${l.name}`, `${l.name} ilanını aç`)}><Mini ds={ds} l={l} />{cost(l)}</button> },
        { id: 'at', name: T(`${found.total.toLocaleString(locale())} listing${plural(found.total)}`, `${found.total.toLocaleString(locale())} ilan`), title: T(`From the official site, ${clock(found.at)}. Click to sort by how long they have been listed.`, `Resmi siteden, saat ${clock(found.at)}. İlan süresine göre sıralamak için tıkla.`), of: (l) => (l.at ? -Date.parse(l.at) : 0), cell: (l) => <><Who {...l} /><small>{l.at && T(`${since(l.at)} ago`, `${since(l.at)} önce`)}</small></> },
        ...cols.map((r, i): Col<Listing> => ({ id: `v${i}`, name: headOf(r), title: RAISED.has(r.id) ? T(`${r.label} with 20% quality, the way the site counts it`, `%20 quality ile ${r.label}, site böyle sayıyor`) : r.label, of: (l) => { const v = valueIn(l, r); return v === null ? -1e9 : signed(r, v) }, cell: (l) => { const v = valueIn(l, r); const s = holesIn(l, r); return v === null ? '–' : <><b class={tone(v, r)}>{num(signed(r, v))}{unit(r)}</b>{s && <small class="holes-in">{s}</small>}</> } })),
        ...(plain && qs ? [{ id: 'q', name: 'Q%', title: T('Quality', 'Quality'), of: (l: Listing) => l.quality, cell: (l: Listing) => `${l.quality}%` }] : []),
      ]} />
    {next > 0 && found.list.length > 0 && <button class="chip wide" disabled={busy} onClick={onMore}>{T(`Show ${next} more`, `${next} ilan daha göster`)}</button>}
    {!inline && seen && <Side title={T('Comparison', 'Karşılaştırma')} width={360} head={<b>{T('Your item', 'Senin itemin')}</b>} onClose={() => setOpen(null)} onFail={() => setInline(true)}>{own(seen)}</Side>}
  </>
}

const Diff = ({ g }: { g: Gap | undefined }) => <em class={g?.by ? `gap ${g.clear ? (g.by > 0 ? 'up' : 'down') : ''}` : 'gap'}>{g ? (g.by ? `${g.by > 0 ? '+' : '−'}${num(Math.abs(g.by))}` : '=') : ''}</em>
/** A mod with a single tier has no number. */
const star = (tier: string) => (/^[PS]$/.test(tier) ? `${tier}★` : tier)
const LOW = ['implicit', 'skill', 'enchant', 'rune']
/** Lines put away under one that says how many there are. */
interface Fold { lines: Set<string>; open: boolean; toggle: () => void }
/** An item the way the trade site lists it: its name, its base, then one line per mod. With `diff` each line also says how far it is from the other item. */
export function Peek({ ds, p, pic, inRow, fold, wanted, asked, head, foot, diff }: { /** What a line was searched for with, said next to it. */ asked?: ((m: ListingMod) => string | null) | undefined; ds: Dataset; p: Paper; /** With its picture. A listing has it in its row already. */ pic?: boolean; /** The row above shows its sockets. */ inRow?: boolean; fold?: Fold; wanted: Set<string>; /** Above the name. */ head?: ComponentChildren; /** Below the mods. */ foot?: ComponentChildren; diff?: ReturnType<typeof gaps> | undefined }) {
  const corrupted = p.flags.includes('Corrupted'), def = ds.bases[p.base], low = LOW.flatMap((k) => p.mods.filter((m) => m.kind === k)), high = [...p.mods.filter((m) => !LOW.includes(m.kind))].sort((a, b) => group(a) - group(b)), unique = p.rarity === 'Unique', on = { base: p.base, corrupted, runes: p.runes }
  const shared = high.filter((m) => m.kind === 'explicit' && fold?.lines.has(m.text) && !wants(wanted, m)), /** A single line isn't worth a line of its own. */ dull = shared.length > 1 ? shared : []
  const row = (m: ListingMod) => {
    const plain = unique && m.kind === 'explicit', [tag, tip] = tagOf(plain ? 'unique' : m.kind, corrupted), affix = m.tier?.[0] === 'P' ? 'p' : m.tier ? 's' : null, many = m.from && m.from.length > 1 ? m.from : null
    const side = m.kind === 'skill' ? '' : affix ? (many ? many.map((f) => star(f.tier)).join('+') : star(m.tier!)) : tag || (m.range?.length ? m.range.slice(0, 2).join('\n') : '')
    const ask = asked?.(m)
    return <p class={`peek-row k-${ground(m)} ${ask || wants(wanted, m) ? 'hit' : ''}`}><small class={affix ?? ''}>{side && <span title={(affix ? tierTip(affix, m.def, m.def && p.tiers?.get(m.def), ground(m) === 'cow') : tip) || undefined}>{side}</span>}{m.kind === 'skill' ? <Art class="from" a={ds.skillArt[skillOf(m.text)?.[1] ?? '']} /> : <Came ds={ds} on={on} line={{ kind: m.kind, text: m.text, league: ground(m) === 'cow', def: m.def ?? null }} />}</small><span>{m.kind === 'skill' ? <>{m.text}<Links s={m.sockets} /></> : m.text}</span>{diff ? <Diff g={diff.mods.get(m)} /> : ask ? <em class="ask">{ask}</em> : <i />}</p>
  }
  return <section class={`peek k-${p.rarity}`} lang="en">
    {head && <header lang={T('en', 'tr')}>{head}</header>}
    <div class={`peek-name ${pic ? 'pic' : ''}`}>{pic && <Figure ds={ds} def={def} base={p.base} name={p.name} rarity={p.rarity} sockets={p.sockets} worn={p.runes} needs={p.needs} />}
      <h4 title={pic ? undefined : p.needs}>{named(p.name, p.base === p.name ? '' : p.rarity)}{p.base !== p.name && <small>{p.base}</small>}</h4>
      <p class="peek-facts">{!!p.ilvl && <span>Item Level <b>{p.ilvl}</b></span>}{p.sockets > 0 && !inRow && (gemOn(ds, p) ? <GemHoles n={p.sockets} /> : <span><b>{p.sockets}</b> {T(`socket${plural(p.sockets)}`, 'socket')}</span>)}{p.flags.map((f) => <span class={f === 'Corrupted' ? f : undefined}>{f}</span>)}</p>
      {p.props.length > 0 && <p class="peek-facts">{p.props.map((l) => { const g = diff?.props.get(l), i = l.indexOf(': ') + 2; return <span>{i > 1 ? <>{l.slice(0, i)}<b>{l.slice(i)}</b></> : l}{g?.by ? <Diff g={g} /> : null}</span> })}</p>}</div>
    {low.length > 0 && <div class="peek-mods">{low.map(row)}</div>}
    {high.length > 0 && <div class="peek-mods">{high.filter((m) => !dull.includes(m)).map(row)}
      {fold && dull.length > 0 && <><button class={`same ${fold.open ? 'open' : ''}`} lang={T('en', 'tr')} aria-expanded={fold.open} title={T('Word for word the same on all the listings here', 'Buradaki ilanların hepsinde birebir aynı')} onClick={fold.toggle}>{T(`The same on every listing: ${dull.length} lines`, `Bütün ilanlarda aynı: ${dull.length} satır`)}<i class="chev" /></button>{fold.open && dull.map(row)}</>}</div>}
    {foot && <div class="peek-foot" lang={T('en', 'tr')}>{foot}</div>}
  </section>
}
/** The listed item, opened below its row. Under it: your item next to the window, and the way to the listing on the site. */
function Opened({ ds, l, wanted, fold, mine, beside, onBeside, onSite }: { ds: Dataset; l: Listing; wanted: Set<string>; fold: Fold; mine?: Paper | undefined; beside?: boolean; onBeside?: () => void; onSite: () => void }) {
  const p = useMemo(() => recognize(ds, l), [ds, l]), diff = useMemo(() => mine && gaps(p, mine), [p, mine])
  return <Peek ds={ds} p={p} inRow={!!rowArt(ds, l) && !gemOn(ds, l)} fold={fold} wanted={wanted} diff={diff} foot={<>{onBeside ? <button class="beside" role="switch" aria-checked={!!beside} title={T('While a listing is open, your item stands next to the window', 'Bir ilan açıkken kendi itemin pencerenin yanında durur')} onClick={onBeside}><i class={`switch ${beside ? 'on' : ''}`} />{T('My item beside it', 'Itemim yanda dursun')}</button> : <span />}
    <button class="chip" title={T("Opens the official site in your browser and searches for exactly this seller's item", 'Resmi siteyi tarayıcında açar ve tam olarak bu satıcının bu itemini arar')} onClick={onSite}>{T('Open on the site', 'Sitede aç')}</button></>} />
}

/** Sellers of orbs and other stackables; one request brings them all, the currency is filtered here. */
export function Offers({ ds, list, fair }: { ds: Dataset; list: Offer[]; /** Trade price in Exalted; a listing far below it is drawn faded. */ fair: number | null }) {
  const rate = useRate(), ex = (o: Offer) => (o.pay / o.get) * (rate(o.currency) ?? 1e9)
  const odd = (o: Offer) => fair !== null && ex(o) < fair * 0.5
  return <>
    <Table cls="t-bulk" list={list.slice(0, 60)} tone={(o) => (odd(o) ? 'odd' : '')}
      cols={[
        { id: 'price', name: T('Price', 'Fiyat'), title: T('Each', 'Tanesi'), of: ex, cell: (o) => <span class="sum" title={T(`${num(o.pay)} for ${num(o.get)}`, `${num(o.get)} adet için ${num(o.pay)}`)}><b>{num(o.pay / o.get)}</b> × <Coin ds={ds} code={o.currency} /></span> },
        { id: 'stock', name: T('Stock', 'Stok'), of: (o) => o.stock, cell: (o) => num(o.stock, 0) },
        { id: 'who', name: T('Seller', 'Hesap'), of: (o) => o.seller, cell: (o) => <Who {...o} /> },
        { id: 'at', name: T('Listed', 'İlanda'), title: T('How long it has been listed', 'İlan ne zamandır duruyor'), of: (o) => (o.at ? -Date.parse(o.at) : 0), cell: (o) => since(o.at) },
      ]} />
    {list.some(odd) && <p class="hint">{T("Faded rows ask less than half the trade price. Most of the time those aren't real sales.", 'Soluk satırlar takas fiyatının yarısından ucuz; bunlar çoğu zaman gerçek satış değildir.')}</p>}
  </>
}

/** What the estimate is based on, and how sure it is. */
const basis = (e: Guess, total: number) => `${total > e.n ? T(`Based on the ${e.n} cheapest seller${plural(e.n)} of ${total.toLocaleString(locale())} listings`, `${total.toLocaleString(locale())} ilanın en ucuz ${e.n} satıcısına göre`) : T(`Based on ${e.n} seller${plural(e.n)}`, `${e.n} satıcıya göre`)}${T('. These are asking prices, not sale prices.', '; istenen fiyattır, satılan değil.')}`
const trust = (e: Guess) => T(`${SURE()[e.sure]} confidence`, `Güven: ${SURE()[e.sure].toLocaleLowerCase(locale())}`)
/** The estimated value from the listings, in one line. What it is based on is in the tooltip. */
export function Value({ list, total, trend }: { list: Asked[]; total: number; /** The last days, drawn small. */ trend?: ComponentChildren }) {
  const rate = useRate(), e = estimate(list, rate)
  if (!e) return list.length ? <p class="est"><span class="hint">{T("Couldn't convert the listing prices to Exalted.", "İlanların fiyatı Exalted'a çevrilemedi.")}</span></p> : null
  return <p class="est" title={basis(e, total)}>
    <span>{T('Estimate', 'Tahmini')}</span><b class="big">≈ <Money ex={e.value} /></b>{e.high > e.low * 1.05 && <span><Money ex={e.low} /> – <Money ex={e.high} /></span>}
    <span class={`trust sure-${e.sure}`}>{trust(e)}</span>{trend}</p>
}
/** A price in a small box, next to the name of the item. */
export const Tag = ({ title, sure, old, children, under }: { title: string; /** The filters have changed since. */ old?: boolean; /** How sure it is, as a colored dot. */ sure?: 0 | 1 | 2; children: ComponentChildren; under?: ComponentChildren }) => <div class={`tagged ${old ? 'stale' : ''}`} title={title}><b>{sure !== undefined && <i class={`sure-${sure}`} />}{children}</b>{under}</div>
/** The same estimate in such a box, with the lowest and highest price right below it. */
export function Worth({ list, total, old, trend }: { list: Asked[]; total: number; old: boolean; trend?: ComponentChildren }) {
  const rate = useRate(), e = estimate(list, rate)
  if (!e) return <Tag old={old} title={T("Couldn't convert the listing prices to Exalted.", "İlanların fiyatı Exalted'a çevrilemedi.")}>?</Tag>
  return <Tag old={old} sure={e.sure} title={`${old ? T('From your last search, before you changed the filters.\n', 'Filtreleri değiştirmeden önceki aramadan.\n') : ''}${trust(e)}\n${basis(e, total)}`} under={<>{e.high > e.low * 1.05 && <small><Money ex={e.low} /> – <Money ex={e.high} /></small>}{trend}</>}>≈ <Money ex={e.value} /></Tag>
}

/** State of the search: running, or done without a listing. In a box so it isn't missed. */
export const Notice = ({ busy, locked, title, children }: { busy?: boolean; locked?: boolean; title: string; children?: ComponentChildren }) => <div class={`notice ${busy ? 'busy' : ''}`} role="status">
  {busy ? <i class="spin" /> : locked ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M8 8l5 5M13 8l-5 5" /></svg>}
  <div><b>{title}</b>{children}</div></div>
/** The site is asked twice, for the search and for its first listings, and each answer can take seconds. What the first one says is shown right away. */
export function Searching({ once = false }: { /** A bulk listing comes in one answer. */ once?: boolean }) {
  const [total, setTotal] = useState(0), [slow, setSlow] = useState(false), secs = !once && took.ms > 2500 && Date.now() - took.at < 600_000 ? Math.round(took.ms / 1000) : 0
  useEffect(() => { const at = performance.now(), t = setTimeout(() => setSlow(true), 2500), off = window.helper.onTradeTotal((n) => { took = { ms: performance.now() - at, at: Date.now() }; setTotal(n) }); return () => { clearTimeout(t); off() } }, [])
  return <Notice busy title={total ? T(`${total.toLocaleString(locale())} listing${plural(total)} found`, `${total.toLocaleString(locale())} ilan bulundu`) : T('Searching the market…', 'Pazarda aranıyor…')}>
    <p>{total ? T('Getting the cheapest ones.', 'En ucuzları geliyor.') : T('The listings come from the official trade site.', 'İlanlar resmi pazardan geliyor.')}{slow && <> {secs ? T(`The site is slow right now, each of its two answers takes about ${secs} seconds.`, `Site şu an yavaş, iki yanıtının her biri yaklaşık ${secs} saniye sürüyor.`) : T('The site is slow to answer right now, the app is waiting for it.', 'Site şu an yavaş yanıt veriyor, program onu bekliyor.')}</>}</p></Notice>
}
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
/** The line "245 listings, 14:05" above the table, with what belongs to the table on its right. */
export const Total = ({ total, at, children }: { total: number; at: number; children?: ComponentChildren }) => <div class="source"><span><b>{total.toLocaleString(locale())}</b> {T(`listing${plural(total)}`, 'ilan')}, {clock(at)}</span>{children}</div>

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
      <p>{T(`A search only starts when you press. There are ${RIGHTS.max}, and one comes back every 15 seconds, up to ${CHECKS} in five minutes. No login, so your account isn't part of it.`, `Arama yalnızca sen basınca başlar. ${RIGHTS.max} hakkın olur, 15 saniyede bir yenisi gelir, beş dakikada en çok ${CHECKS} arama yapılır. Giriş yoktur, yani hesabın işin içinde değildir.`)}</p>
      <div class="chips"><button class="primary" onClick={() => { window.helper.setOption('listings', true); close(asked.run) }}>{T('Show them here', 'Burada göster')}</button>{asked.site && <button class="chip" onClick={() => close(asked.site)}>{T('Open on the site instead', 'Sitede aç')}</button>}<button class="chip" onClick={() => close(null)}>{T('Cancel', 'Vazgeç')}</button></div>
      <p class="hint">{T('You can change this later in Settings > Prices.', 'Bunu sonra Ayarlar > Fiyatlar bölümünden değiştirebilirsin.')}</p></section>,
  }
}

const LOCKED = {
  long: T('That was 540 searches in six hours, and the site allows 600.', 'Altı saatte 540 arama yaptın, sitenin sınırı 600.'),
  others: T('Somebody else is searching on your internet connection: your browser, another program or another PC at home. The site counts you together, so the app waits before you both get blocked.', 'Aynı internetten başka aramalar da gidiyor: tarayıcın, başka bir program ya da evdeki başka bir bilgisayar. Site hepinizi birlikte sayar. İkiniz de engellenmeyin diye uygulama bekliyor.'),
  site: T("The site didn't accept the last request. Nothing is sent to the site during this time, so the block doesn't get worse.", 'Site son isteği kabul etmedi. Engel büyümesin diye bu sürede siteye hiç istek gitmez.'),
}
/** The countdown in front of the price check while searching is off; goes away on its own when the time is up. */
export function LockCard({ state, onSite }: { state: TradeState | null; onSite: (() => void) | null }) {
  const l = state?.lock, left = useLeft(l?.until ?? 0), from = useRef(0)
  if (!l || left <= 0) { from.current = 0; return null }
  from.current = Math.max(from.current, left)
  return <div class="lock" role="status"><b class="clock">{clockLeft(left)}</b><div class="bar"><i style={{ width: `${100 - (left / from.current) * 100}%` }} /></div>
    <p>{l.text ?? LOCKED[l.why]}</p><p class="hint">{T('The price check opens again on its own when the time is up. Everything else keeps working.', 'Süre dolunca fiyat ekranı kendiliğinden açılır. Programın geri kalanı çalışmaya devam eder.')}</p>
    {onSite && (l.why !== 'site' || l.text) && <button class="chip" onClick={onSite}>{T('Search on the official site', 'Resmi sitede ara')}</button>}</div>
}
export const isLocked = (s: TradeState | null): boolean => !!s?.lock && s.lock.until > Date.now()
/** Searches left. Used ones come back one by one: the next square fills up while you wait, and a "+1" shows when it's back. The time to the next one only shows when few are left: with ten left, "in 4 minutes" looks as if the app were closed. */
export function Rights({ r }: { r: TradeState['rights'] }) {
  const [, tick] = useState(0), now = Date.now(), n = r.left + r.back.filter((t) => t <= now).length, ms = Math.max(0, (r.back.find((t) => t > now) ?? now) - now)
  useEffect(() => { if (!ms) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [r, ms > 0])
  const was = useRef(n), [gained, setGained] = useState(0)
  useEffect(() => { if (n > was.current) setGained((g) => g + 1); was.current = n }, [n])
  return <div class={`rights ${n <= 3 ? 'few' : ''}`} title={T(`Each search that finds something uses one. One comes back every 15 seconds, up to ${CHECKS} searches in five minutes: a little above that the trade site closes your connection for ten minutes. After 150 searches in six hours they come back more slowly, so that you stay below the limit of the site. There is no limit per hour or per day. A search that finds nothing is free, but these limits count it too, because the site does. No login, your account isn't used. The site counts searches by IP address, so searches from other price programs and your browser count toward the same limit there. The same search isn't sent again within a minute and doesn't use one up.`, `İlan bulan her arama bir hak harcar. 15 saniyede bir hak geri gelir, beş dakikada en çok ${CHECKS} arama yapılır: bunun biraz üstünde pazar sitesi bağlantını on dakika kapatıyor. Altı saatte 150 aramadan sonra haklar daha yavaş gelir, böylece sitenin sınırına takılmazsın. Saatlik ve günlük sınır yok. Boş dönen arama haktan düşmez, ama bu sınırlara sayılır, çünkü site de sayar. Giriş yok, hesabın kullanılmaz. Site aramaları IP adresine göre sayar; başka fiyat programlarının ve tarayıcının aramaları da aynı yere yazılır. Aynı arama bir dakika içinde yeniden sorulmaz ve hak harcamaz.`)}>
    <p><span>{T('Searches left', 'Arama hakkı')} <b>{n}/{r.max}</b>{gained > 0 && <em key={gained}>+1</em>}</span><span>{ms <= 0 ? T('All ready', 'Hepsi hazır') : n <= 3 && <>{T('Next one in', 'Sıradaki hak')} <b>{clockLeft(Math.ceil(ms / 1000))}</b></>}</span></p>
    <div class="pegs" aria-hidden="true">{Array.from({ length: r.max }, (_, i) => <i class={i < n ? 'full' : ''}>{i === n && ms > 0 && <u style={{ width: `${Math.max(0, Math.min(100, 100 - (ms / r.every) * 100))}%` }} />}</i>)}</div></div>
}

export function TradeNote({ state, problem, left }: { state: TradeState | null; problem: Problem | null; left: number }) {
  if (isLocked(state)) return null
  return <>
    {problem && problem.why !== 'wait' && <p class="warn">{problem.text}</p>}
    {left > 0 && <p class="warn mid">{state?.resting ? T(`Taking a short break. You can try again in ${clockLeft(left)}.`, `Kısa bir ara veriliyor, ${clockLeft(left)} sonra yeniden deneyebilirsin.`) : T(`You can search again in ${clockLeft(left)}.`, `${clockLeft(left)} sonra yeniden arayabilirsin.`)}</p>}
    {left > RIGHTS.every / 1000 && !state?.resting && <p class="hint mid">{T(`After ${CHECKS} searches in five minutes the app waits a little, because the trade site closes your connection for ten minutes soon after.`, `Beş dakikada ${CHECKS} aramadan sonra uygulama biraz bekler, çünkü pazar sitesi hemen ardından bağlantını on dakika kapatıyor.`)}</p>}
  </>
}
