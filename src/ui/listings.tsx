import { useContext, useEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { priceNote, type Offer } from '../core/bulk.ts'
import { SURE, estimate, type Asked } from '../core/estimate.ts'
import { gaps, type Gap, type Paper } from '../core/compare.ts'
import { CURRENCY, type Bulk, type Found, type Listing, type ListingMod, type Problem, type TradeState } from '../core/listings.ts'
import type { On } from '../core/origin.ts'
import type { Dataset } from '../core/types.ts'
import { Art, Came, Holes, Legend, Level, Skill, Money, PriceContext, aura, since } from './parts.tsx'
import { Side } from './side.tsx'

/** Son aramanın sonucu. Sekme değişince kaybolmasın diye burada, yalnızca bellekte durur. */
export interface Shown { /** Neyin ilanları: item ya da sorulan eşya. */ of: object; league: string; query: string; found: Found | Bulk }
let kept: Shown | null = null
export const keptFor = (of: object): Shown | null => (kept?.of === of ? kept : null)
export const keep = (s: Shown | null) => { kept = s }

const STATE = { online: 'çevrimiçi', afk: 'AFK', offline: 'çevrimdışı' }
const num = (n: number, d = 2) => n.toLocaleString('tr-TR', { maximumFractionDigits: n > 0 && n < 0.1 ? 4 : n >= 1000 ? 0 : d })
const Coin = ({ ds, code }: { ds: Dataset; code: string }) => { const name = CURRENCY[code], a = name ? ds.currencies[name]?.a : null; return a ? <Art class="coin" a={a} title={name} /> : <small lang="en">{name ?? code}</small> }
/** Para kodunun Exalted karşılığı; seçili ligin takas fiyatından. */
export function useRate(): (code: string) => number | null {
  const { one } = useContext(PriceContext)
  return (code) => (code === 'exalted' ? 1 : CURRENCY[code] ? one(CURRENCY[code]) : null)
}

interface Col<T> { id: string; name: string; title?: string; /** Sıralama değeri. */ of: (x: T) => number | string; cell: (x: T) => ComponentChildren }
/** Sıralanan tablo. Sıralama yalnızca eldeki satırlarla yapılır, siteye bir şey sormaz. */
function Table<T extends { id: string }>({ cls, cols, list, lead, under, tone }: { cls: string; cols: Col<T>[]; list: T[]; lead: (x: T) => ComponentChildren; /** Satırın altında açılan kısım. */ under?: (x: T) => ComponentChildren; tone?: (x: T) => string }) {
  const [by, setBy] = useState({ id: cols[0]!.id, up: true }), col = cols.find((c) => c.id === by.id)!
  const rows = [...list].sort((a, b) => { const x = col.of(a), y = col.of(b); return (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y), 'tr') : x - y) * (by.up ? 1 : -1) })
  return <table class={`deals ${cls}`}>
    <thead><tr><th aria-label="İncele" />{cols.map((c) => <th class={`c-${c.id}`} aria-sort={by.id === c.id ? (by.up ? 'ascending' : 'descending') : 'none'}><button title={c.title ?? 'Sırala'} onClick={() => setBy({ id: c.id, up: by.id === c.id ? !by.up : true })}>{by.id === c.id && <i class={`arrow ${by.up ? '' : 'down'}`} />}{c.name}</button></th>)}</tr></thead>
    <tbody>{rows.map((x) => { const more = under?.(x); return <><tr key={x.id} class={`${tone?.(x) ?? ''} ${more ? 'open' : ''}`}><td>{lead(x)}</td>{cols.map((c) => <td class={`c-${c.id}`}>{c.cell(x)}</td>)}</tr>{more && <tr key={`${x.id}+`} class="under"><td colSpan={cols.length + 1}>{more}</td></tr>}</> })}</tbody>
  </table>
}
const Eye = () => <svg viewBox="0 0 16 16"><path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8z" /><circle cx="8" cy="8" r="2" /></svg>
/** Satırın zemini: kademe yerine CoW yazan mod lig craft'ındandır. */
const ground = (m: ListingMod): string => (/cow/i.test(m.tier ?? '') ? 'cow' : m.kind)
const Sheets = () => <svg viewBox="0 0 16 16"><path d="M6 2.5h7v8.5H6zM3.5 5v8.5h7" /></svg>
const Who = ({ seller, state, instant }: { seller: string; state: Offer['state']; instant?: boolean }) => <span class="who" title={`${seller}${instant ? ', anında satın alınabilir' : `, ${STATE[state]}`}`}>{!instant && <i class={`lamp ${state}`} />}{seller}</span>

/** Item ilanları. Gözün üstüne gelince ilandaki itemin kartı görünür, basınca kendi iteminle yan yana ayrı pencerede açılır. */
export function Listings({ ds, found, wanted, mine, busy, onMore }: { ds: Dataset; found: Found; /** Kendi itemin; verilirse açılan ilanın sağında durur. */ mine?: Paper | undefined; /** Filtrede seçili stat numaraları; kartta öne çıkar. */ wanted: Set<string>; busy: boolean; onMore: () => void }) {
  const [open, setOpen] = useState<string | null>(null), [/** Yan pencere açılamadı: kart satırın altında açılır. */ inline, setInline] = useState(false), [peek, setPeek] = useState<{ l: Listing; at: { top?: number; bottom?: number; maxHeight: number } } | null>(null), rate = useRate()
  const ex = (l: Listing) => (l.amount === null || !l.currency ? Infinity : l.amount * (rate(l.currency) ?? 1e9)), next = Math.min(10, found.left)
  const look = (l: Listing, e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), below = innerHeight - r.bottom
    setPeek({ l, at: below > r.top ? { top: r.bottom + 4, maxHeight: below - 12 } : { bottom: innerHeight - r.top + 4, maxHeight: r.top - 12 } })
  }
  const seen = found.list.find((l) => l.id === open), cost = (l: Listing) => (l.gone ? <small>satıldı</small> : l.amount === null || !l.currency ? <small>fiyatsız</small> : <span class="sum"><b>{num(l.amount)}</b> × <Coin ds={ds} code={l.currency} /></span>)
  const cards = (l: Listing) => <div class={mine ? 'versus' : ''}><ListingCard ds={ds} key={l.id} l={l} wanted={wanted} no={found.no} head={mine && 'İlandaki'} />{mine && <MyCard ds={ds} p={mine} other={l} wanted={wanted} />}</div>
  return <>
    <Table cls="t-item" list={found.list} tone={(l) => `${l.gone ? 'gone' : ''} ${open === l.id ? 'open' : ''}`} under={(l) => inline && open === l.id && <div class="inline">{cards(l)}</div>}
      lead={(l) => <button class={`look ${open === l.id ? 'on' : ''}`} aria-expanded={open === l.id} aria-label={`${l.name} kartını aç`} onMouseEnter={(e) => look(l, e)} onMouseLeave={() => setPeek(null)} onClick={() => { setPeek(null); setOpen(open === l.id ? null : l.id) }}><Eye /></button>}
      cols={[
        { id: 'price', name: 'Fiyat', of: ex, cell: cost },
        { id: 'ilvl', name: 'iLvl', title: 'Item level', of: (l) => l.ilvl ?? 0, cell: (l) => l.ilvl ?? '–' },
        { id: 'q', name: 'Q%', title: 'Kalite', of: (l) => l.quality, cell: (l) => `${l.quality}%` },
        { id: 'who', name: 'Hesap', of: (l) => l.seller, cell: (l) => <Who {...l} /> },
        { id: 'at', name: 'İlanda', title: 'İlan ne zamandır duruyor', of: (l) => (l.at ? -Date.parse(l.at) : 0), cell: (l) => since(l.at) },
      ]} />
    {next > 0 && found.list.length > 0 && <button class="chip wide" disabled={busy} onClick={onMore}>{next} ilan daha göster</button>}
    {!inline && seen && <Side width={mine ? 640 : 340} head={<>{cost(seen)}<span class="dim">{seen.seller}</span></>} onClose={() => setOpen(null)} onFail={() => setInline(true)}>{cards(seen)}</Side>}
    {peek && <div class="peek" style={peek.at}><ListingCard ds={ds} l={peek.l} wanted={wanted} no={null} /></div>}
  </>
}

const Diff = ({ g }: { g: Gap | undefined }) => <em class={g?.by ? `gap ${g.clear ? (g.by > 0 ? 'up' : 'down') : ''}` : 'gap'}>{g ? (g.by ? `${g.by > 0 ? '+' : '−'}${num(Math.abs(g.by))}` : '=') : ''}</em>
/** Oyundaki kart düzeni: solda kademe, ortada mod, kendi iteminde sağda ilana göre fark. */
function Sheet({ ds, p, wanted, diff }: { ds: Dataset; p: Paper; wanted: Set<string>; diff?: ReturnType<typeof gaps> }) {
  const on: On = { base: p.base, runes: p.runes, corrupted: p.flags.includes('Corrupted') }
  const block = (kinds: ListingMod['kind'][]) => { const list = p.mods.filter((m) => kinds.includes(m.kind)); return list.length > 0 && <div class="block">{list.map((m) => m.kind === 'skill' ? <Skill ds={ds} line={m.text} sockets={m.sockets} /> : <p class={`${aura(ground(m))} m-${m.kind} ${m.stat && wanted.has(m.stat.replace(/^\w+\./, '')) ? 'hit' : ''}`}><Level label={m.tier ?? (m.kind === 'rune' ? 'R' : m.kind === 'enchant' ? (on.corrupted ? 'C' : 'E') : '')} of={m.tier?.[0] === 'P' ? 'p' : m.tier ? 's' : 'other'} roll={m.roll} /><span>{m.text}</span><span class="end">{diff && <Diff g={diff.mods.get(m)} />}<Came ds={ds} on={on} line={{ kind: m.kind, text: m.text, league: ground(m) === 'cow', ...(m.def ? { def: m.def } : {}) }} /></span></p>)}</div> }
  return <div lang="en"><h4>{p.name}</h4>{p.base && p.base !== p.name && <p class="dim">{p.base}</p>}
    <p class="dim props">{p.ilvl && <span>Item Level {p.ilvl}</span>}{p.sockets > 0 && <Holes n={p.sockets} title={`${p.sockets} Augment soketi`} />}{p.props.map((x) => <span>{x}{diff?.props.get(x)?.by ? <> <Diff g={diff.props.get(x)} /></> : null}</span>)}</p>
    {p.runes.length > 0 && <p class="dim">{p.runes.join(', ')}</p>}
    {block(['skill', 'enchant', 'rune', 'implicit'])}{block(['fractured', 'explicit', 'crafted', 'desecrated', 'unrevealed'])}
    <Legend kinds={p.mods.map(ground)} />
    <p class="flags">{p.flags.length ? p.flags.map((f) => <b class={f}>{f}</b>) : <span lang="tr">Değiştirilebilir</span>}</p></div>
}
function ListingCard({ ds, l, wanted, no, head }: { ds: Dataset; l: Listing; wanted: Set<string>; /** null: yalnızca bakılıyor, düğmeler çizilmez. */ no: number | null; head?: string | undefined }) {
  const [done, setDone] = useState<string | null>(null), copy = (what: string, text: string) => { window.helper.copy(text); setDone(what) }
  return <div class={`paper k-${l.rarity}`}>
    {head && <small class="whose">{head}</small>}<Sheet ds={ds} p={l} wanted={wanted} />
    {no !== null && <p class="acts">
      {l.amount !== null && l.currency && <button class="chip" title="Sandıktaki itemine yazılacak fiyat notunu panoya kopyalar; oyuna kendin yapıştırırsın" onClick={() => copy('price', priceNote(l.amount!, l.currency!))}>{done === 'price' ? 'Kopyalandı' : 'Fiyatı kopyala'}</button>}
      {!l.instant && l.whisper && <button class="chip" title="Mesajı panoya kopyalar; oyunda sohbete kendin yapıştırırsın" onClick={() => copy('whisper', l.whisper!)}>{done === 'whisper' ? 'Kopyalandı' : 'Mesajı kopyala'}</button>}
      <button class="chip" title="Bu aramayı resmi sitede, tarayıcında açar" onClick={() => window.helper.tradeOpen(no)}>Sitede aç</button></p>}
  </div>
}
/** Kendi itemin, ilanın yanında. */
const MyCard = ({ ds, p, other, wanted }: { ds: Dataset; p: Paper; other: Paper; wanted: Set<string> }) => <div class={`paper mine k-${p.rarity}`}><small class="whose">Senin itemin</small><Sheet ds={ds} p={p} wanted={wanted} diff={gaps(p, other)} /></div>

/** Orb ve yığınların satıcıları; tek istekle hepsi gelir, para birimi burada süzülür. */
export function Offers({ ds, list, fair }: { ds: Dataset; list: Offer[]; /** Takas fiyatı (Exalted); bunun çok altındaki ilan soluk yazılır. */ fair: number | null }) {
  const rate = useRate(), [done, setDone] = useState<string | null>(null), ex = (o: Offer) => (o.pay / o.get) * (rate(o.currency) ?? 1e9)
  const odd = (o: Offer) => fair !== null && ex(o) < fair * 0.5
  return <>
    <Table cls="t-bulk" list={list.slice(0, 60)} tone={(o) => (odd(o) ? 'odd' : '')}
      lead={(o) => <button class={`look ${done === o.id ? 'on' : ''}`} title={done === o.id ? 'Kopyalandı' : 'Fiyatı kopyala'} aria-label="Fiyatı kopyala" onClick={() => { window.helper.copy(priceNote(o.pay, o.currency, o.get)); setDone(o.id) }}><Sheets /></button>}
      cols={[
        { id: 'price', name: 'Fiyat', title: 'Tanesi', of: ex, cell: (o) => <span class="sum" title={`${num(o.get)} adet için ${num(o.pay)}`}><b>{num(o.pay / o.get)}</b> × <Coin ds={ds} code={o.currency} /></span> },
        { id: 'stock', name: 'Stok', of: (o) => o.stock, cell: (o) => num(o.stock, 0) },
        { id: 'who', name: 'Hesap', of: (o) => o.seller, cell: (o) => <Who {...o} /> },
        { id: 'at', name: 'İlanda', title: 'İlan ne zamandır duruyor', of: (o) => (o.at ? -Date.parse(o.at) : 0), cell: (o) => since(o.at) },
      ]} />
    {list.some(odd) && <p class="hint">Soluk satırlar takas fiyatının yarısından ucuz; bunlar çoğu zaman gerçek satış değildir.</p>}
  </>
}

/** Tahmini değer kutusu: ilanlar geldiyse onlardan, gelmediyse poe2scout ölçümünden. */
export function Value({ list, total, before, children }: { list: Asked[] | null; total: number; /** Aramadan önce gösterilecek fiyat. */ before: ComponentChildren; children?: ComponentChildren }) {
  const rate = useRate(), e = list && estimate(list, rate)
  return <section class="value"><small>Tahmini Değer</small>
    {e ? <><p class="big">≈ <Money ex={e.value} /></p><p class="span">Aralık: <Money ex={e.low} /> – <Money ex={e.high} /><span>Güvenilirlik: <b class={`sure-${e.sure}`}>{SURE[e.sure]}</b></span></p>
      <p class="hint">{total > e.n ? `${total.toLocaleString('tr-TR')} ilanın en ucuz ${e.n} satıcısına göre` : `${e.n} satıcıya göre`}; istenen fiyattır, satılan değil.</p></>
      : list?.length ? <p class="hint">İlanların fiyatı Exalted'a çevrilemedi.</p> : before}
    {children}
  </section>
}

/** Aramanın durumu: sürüyor ya da bitti ama ilan çıkmadı. Gözden kaçmasın diye kutu içinde durur. */
export const Notice = ({ busy, locked, title, children }: { busy?: boolean; locked?: boolean; title: string; children?: ComponentChildren }) => <div class={`notice ${busy ? 'busy' : ''}`} role="status">
  {busy ? <i class="spin" /> : locked ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M8 8l5 5M13 8l-5 5" /></svg>}
  <div><b>{title}</b>{children}</div></div>
export const Searching = () => <Notice busy title="Pazarda aranıyor…"><p>İlanlar pathofexile.com/trade'den geliyor, birkaç saniye sürebilir.</p></Notice>
/** "245 ilan bulundu · Sonuç kaynağı · yenile" satırı. */
export const Source = ({ seen, total, at, onSite, again, off }: { seen: number; total: number; at: number; onSite: () => void; again: () => void; /** Yenileme şu an yapılamıyor. */ off: boolean }) => <p class="source">
  <span title={`${seen} tanesi aşağıda. ${new Date(at).toLocaleTimeString('tr-TR')} itibarıyla`}><b>{total.toLocaleString('tr-TR')}</b> ilan bulundu</span><span class="src">Kaynak: <button class="link" title="Aynı aramayı resmi sitede, tarayıcında açar" onClick={onSite}>pathofexile.com/trade</button></span>
  <button class="look" title="Yenile. Aynı arama en sık dakikada bir sorulur; daha erken basarsan eldeki liste kalır." aria-label="Yenile" disabled={off} onClick={again}><svg viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3" /></svg></button></p>

/** Bekleme süresi; saniyelik sayaç yalnızca beklenirken çalışır. */
export function useLeft(until: number): number {
  const [, tick] = useState(0), left = Math.max(0, Math.ceil((until - Date.now()) / 1000))
  useEffect(() => { if (left <= 0) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [until, left > 0])
  return left
}
export const clockLeft = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} sa ${Math.floor((s % 3600) / 60)} dk` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
/** Arama hakkının durumu. */
export function useTrade(): TradeState | null {
  const [state, setState] = useState<TradeState | null>(null)
  useEffect(() => { void window.helper.tradeState().then(setState); return window.helper.onTradeState(setState) }, [])
  return state
}

const LOCKED = {
  spent: '10 arama hakkın bitti. Sitenin seni engellememesi için ara veriliyor.', hour: 'Bir saatlik arama sınırına ulaştın.', day: 'Bir günlük arama sınırına ulaştın.',
  site: 'Site son isteği kabul etmedi. Engel büyümesin diye bu sürede siteye hiç istek gitmez.',
}
/** Arama kapalıyken fiyat ekranının önünde duran geri sayım; süre bitince kendiliğinden kalkar. */
export function LockCard({ state, onSite }: { state: TradeState | null; onSite: (() => void) | null }) {
  const l = state?.lock, left = useLeft(l?.until ?? 0), from = useRef(0)
  if (!l || left <= 0) { from.current = 0; return null }
  from.current = Math.max(from.current, left, l.why === 'spent' ? 600 : 0)
  return <div class="lock" role="status"><b class="clock">{clockLeft(left)}</b><div class="bar"><i style={{ width: `${100 - (left / from.current) * 100}%` }} /></div>
    <p>{LOCKED[l.why]}</p><p class="hint">Süre dolunca fiyat ekranı kendiliğinden açılır. Öbür sekmeler çalışmaya devam eder.</p>
    {onSite && l.why !== 'site' && <button class="chip" onClick={onSite}>Resmi sitede ara</button>}</div>
}
export const isLocked = (s: TradeState | null): boolean => !!s?.lock && s.lock.until > Date.now()
/** Kalan arama hakkı; harcanan haklar tek tek geri gelir. */
function Rights({ r }: { r: TradeState['rights'] }) {
  const [, tick] = useState(0), now = Date.now(), back = r.nextAt && now >= r.nextAt ? 1 + Math.floor((now - r.nextAt) / r.every) : 0, n = Math.min(r.max, r.left + back), next = n < r.max ? Math.ceil((r.nextAt + back * r.every - now) / 1000) : 0
  useEffect(() => { if (!next) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [r, next > 0])
  return <><p class={`rights ${n <= 3 ? 'few' : ''}`} title="Her arama bir hak harcar. Site IP adresine göre sayar; başka fiyat programlarının ve tarayıcının aramaları da sitede aynı yere yazılır. Aynı arama bir dakika içinde yeniden sorulmaz ve hak harcamaz.">
    <span>Arama hakkı</span><span class="pegs" aria-hidden="true">{Array.from({ length: r.max }, (_, i) => <i class={i < n ? 'full' : ''} />)}</span><b>{n}/{r.max}</b>{next > 0 && <small>+1 hak {clockLeft(next)}</small>}</p>
    {n <= 3 && n > 0 && <p class="warn mid">{n === 1 ? 'Son arama hakkın. Şimdi kullanırsan fiyat ekranı 10 dakika kapanır.' : `${n} arama hakkın kaldı. Biterse fiyat ekranı 10 dakika kapanır.`} Beklersen her {r.every / 1000} saniyede bir hak geri gelir.</p>}</>
}

export function TradeNote({ state, problem, left }: { state: TradeState | null; problem: Problem | null; left: number }) {
  if (isLocked(state)) return null
  return <>
    {problem && problem.why !== 'wait' && <p class="warn">{problem.text}</p>}
    {left > 0 && <p class="warn mid">{state?.resting ? `Kısa bir ara veriliyor, ${clockLeft(left)} sonra yeniden deneyebilirsin.` : `Çok hızlı arandı, ${clockLeft(left)} sonra devam edebilirsin.`}</p>}
    {state && <Rights r={state.rights} />}
    <p class="quota">Girişsiz arama, hesabın kullanılmaz</p>
  </>
}
