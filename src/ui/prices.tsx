import { useContext, useMemo, useState } from 'preact/hooks'
import { KINDS, type Kind, type Quote, type ScoutBook } from '../core/scout.ts'
import type { Dataset } from '../core/types.ts'
import { LeagueBar, type League } from './league.tsx'
import { kindName } from './names.ts'
import { Art, Back, Money, PriceContext, iconByName, shown } from './parts.tsx'

export interface Row extends Quote { /** GGG'nin saatlik özetinden mi, poe2scout'tan mı. */ own: boolean }
const ago = (t: number): string => { const m = (Date.now() - t) / 60_000; return m < 2 ? 'şimdi' : m < 60 ? `${Math.round(m)} dk önce` : m < 1440 ? `${Math.round(m / 60)} sa önce` : `${Math.round(m / 1440)} gün önce` }
export const artOf = (ds: Dataset, r: Pick<Row, 'n' | 'k'>) => (r.k === 'Unique' ? ds.uniqueArt[r.n] : iconByName(ds, r.n))
const Trend = ({ d }: { d: number | null }) => (d === null || Math.abs(d) < 0.01 ? null : <small class={d > 0 ? 'up' : 'down'} title="Yaklaşık bir gün öncesine göre">{d > 0 ? '+' : '−'}%{Math.round(Math.abs(d) * 100).toLocaleString('tr-TR')}</small>)

/** İki kaynak tek listede: takas penceresinde satılanlar GGG'den, kalanı poe2scout'tan. */
export function usePriceList(ds: Dataset | null, scout: ScoutBook | null): Row[] {
  const { book, one } = useContext(PriceContext)
  return useMemo(() => {
    if (!ds) return []
    const rows: Row[] = (scout?.quotes ?? []).map((q) => {
      // Pahalı ilanlar Divine ile verilir: kaynağın kendi kuruyla Divine'a, oradan bizim kurla geri çevrilir
      const same = scout?.divine && book?.divine && q.p >= scout.divine ? { ...q, p: (q.p / scout.divine) * book.divine } : q, p = q.k === 'Unique' ? null : one(q.n)
      return p !== null && book ? { ...q, p, t: book.at * 1000, own: true } : { ...same, own: false }
    })
    const have = new Set(rows.map((r) => r.n))
    for (const [id, p] of Object.entries(book?.items ?? {})) { const n = ds.priceIds[id]; if (n && !have.has(n)) { have.add(n); rows.push({ n, k: 'Other', p: p.p, t: book!.at * 1000, q: p.n, d: null, own: true }) } }
    return rows.sort((a, b) => b.p - a.p)
  }, [ds, scout, book])
}
const detail = (r: Row) => (r.own ? `Son kapanan saatin gerçek takasları (GGG), ${ago(r.t!)}` : `En ucuz ilan${r.q ? `, ${r.q.toLocaleString('tr-TR')} ilan arasından` : ''}${r.t ? `, ${ago(r.t)} ölçüldü` : ''} (poe2scout)`)

/** Unique itemin kartındaki tek satır. */
export const UniquePrice = ({ row, live }: { row: Row; live: () => void }) => <div class="worth" title="Aynı unique'in iyi zar atmış, corrupted veya soketli olanı farklı fiyata satılır">
  <span>En ucuz ilan <Money ex={row.p} /><Trend d={row.d} /></span><small>{row.t ? `${ago(row.t)} ölçüldü` : ''}{row.q ? ` · ${row.q.toLocaleString('tr-TR')} ilan` : ''}</small><button class="link" onClick={live}>Şu anki ilanlar</button></div>

export function PricesPanel({ ds, rows, scout, league, back, open, toRunes }: { /** Expedition ödülleri. */ toRunes: () => void; ds: Dataset; rows: Row[]; scout: ScoutBook | null; league: League; back: () => void; /** Eşyanın grafiği ve ilanları. */ open: (r: Row) => void }) {
  const { book } = useContext(PriceContext), [q, setQ] = useState(''), [kind, setKind] = useState<Kind | null>(null), [many, setMany] = useState(60)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = rows.filter((r) => (!kind || r.k === kind) && words.every((w) => shown(r.n).toLowerCase().includes(w)))
  return <>
    <Back on={back} />
    <LeagueBar league={league} title="Fiyatlar" />
    <button class="chip wide" onClick={toRunes}>Expedition: Runeshape ödüllerinin fiyatı</button>
    <input class="find" type="search" placeholder="Eşya ara" aria-label="Eşya ara" value={q} onInput={(e) => { setQ(e.currentTarget.value); setMany(60) }} />
    <div class="chips facets">{KINDS.filter((k) => rows.some((r) => r.k === k)).map((k) => <button class={`chip ${kind === k ? 'on' : ''}`} aria-pressed={kind === k} onClick={() => { setKind(kind === k ? null : k); setMany(60) }}>{kindName(k)}</button>)}</div>
    {!rows.length ? <p class="hint">{league.name} ligi için fiyat henüz gelmedi. İnternet bağlantısını ve lig adını kontrol et; fiyatlar tepsi menüsünden kapatılmış da olabilir.</p> : !list.length && <p class="hint">Bu adla fiyatı bilinen bir eşya yok.</p>}
    {list.slice(0, many).map((r) => <button class="pricerow" title={`${detail(r)}. Tıkla: grafiği ve ilanları`} onClick={() => open(r)}><Art class="ico" a={artOf(ds, r)} /><span class="text"><span lang="en">{shown(r.n)}</span><small>{r.own ? 'takas' : 'en ucuz ilan'}{r.t ? ` · ${ago(r.t)}` : ''}</small></span><Trend d={r.d} /><Money ex={r.p} /></button>)}
    {list.length > many && <button class="chip wide" onClick={() => setMany(many + 100)}>Daha fazla göster ({list.length - many})</button>}
    <p class="hint">{league.name}. Takas fiyatları GGG'nin saatlik özetinden{book ? ` (son saat ${new Date(book.at * 1000).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })})` : ''}, unique ve kalanlar poe2scout.com'dan{scout ? ` (${ago(scout.at)} alındı)` : ''}. Unique'ler orada günde yaklaşık iki kez ölçülür.</p>
  </>
}
