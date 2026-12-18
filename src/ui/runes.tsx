import { useMemo, useState } from 'preact/hooks'
import { caps, type Keys } from '../core/keys.ts'
import { createMatcher, type Reward, type Runeshape } from '../core/rewards.ts'
import type { ScoutBook } from '../core/scout.ts'
import type { Dataset } from '../core/types.ts'
import { LeagueBar, type League } from './league.tsx'
import { Art, Back, Money, iconByName, shown } from './parts.tsx'
import { artOf, usePriceList, type Row } from './prices.tsx'
import { shoot } from './shoot.ts'

/** Okunan liste. null satır: şerit görüldü ama yazısı tanınamadı. */
export type Scan = { busy: true } | { error: string } | { at: number; rows: (Reward | null)[] }

/** Tuşa basıldı: bir kare alınır, okunur, resim bırakılır. */
export async function scanRunes(ds: Dataset, scout: ScoutBook | null, source: string): Promise<Scan> {
  const r = await window.helper.readPicture(await shoot(source).catch(() => null))
  if ('error' in r) return { error: r.error }
  const known = ds.runeshapes, match = createMatcher([...known.map((k) => k.n), ...Object.keys(scout?.refs ?? {})], known)
  return { at: Date.now(), rows: r.lines.filter((l) => !/undiscovered/i.test(l)).map(match) }
}

const RANDOM = /^(Unique |Rare Unique|Random |\d+x Random|Uncut \w+ Gem$)/
type Priced = Reward & { row: Row | undefined; total: number | null; note: string | null; /** The amount next to it could not be read. */ unread?: boolean }
function usePriced(ds: Dataset, rows: Row[]) {
  return useMemo(() => {
    const by = new Map(rows.map((r) => [r.n, r])), quest = new Set(ds.runeshapes.filter((r) => r.quest).map((r) => r.n))
    return (r: Reward): Priced => {
      const row = by.get(r.name) ?? by.get(shown(r.name))
      return { ...r, row, total: row && r.stack ? row.p * r.stack : null, unread: !!row && !r.stack && !quest.has(r.name), note: quest.has(r.name) ? 'görev eşyası, satılamaz' : row ? (r.stack ? null : 'adedi okunamadı') : RANDOM.test(r.name) ? 'rastgele ödül' : 'fiyatı bilinmiyor' }
    }
  }, [ds, rows])
}
const Line = ({ ds, p, best, sub, open }: { ds: Dataset; p: Priced; /** En değerli satırın etiketi. */ best?: string; sub?: string; open: (name: string, stack: number) => void }) => <button class={`pricerow ${best ? 'best' : ''}`} disabled={!p.row} title={p.row ? 'Tıkla: grafiği ve satıcıları' : undefined} onClick={() => open(p.row!.n, p.stack ?? 1)}>
  <Art class="ico" a={p.row ? artOf(ds, p.row) : iconByName(ds, p.name)} /><span class="text"><span lang="en">{p.stack ? `${p.stack}x ` : ''}{shown(p.name)}</span>{(best || p.note || sub || (p.stack ?? 1) > 1) && <small>{[best, p.note, (p.stack ?? 1) > 1 && p.row && <>tanesi <Money ex={p.row.p} /></>, sub].filter(Boolean).map((x, i) => <>{i > 0 && ' · '}{x}</>)}</small>}</span>
  {p.total !== null ? <Money ex={p.total} /> : p.row ? <span class="cost">? × <Money ex={p.row.p} /></span> : <span class="cost dim">–</span>}</button>

export function RunesPanel({ ds, scout, league, keys, scan, back, open, toKeys }: { ds: Dataset; scout: ScoutBook | null; league: League; keys: Keys; scan: Scan | null; back: () => void; open: (name: string, stack: number) => void; toKeys: () => void }) {
  const rows = usePriceList(ds, scout), price = usePriced(ds, rows), [q, setQ] = useState(''), [many, setMany] = useState(40)
  const read = scan && 'rows' in scan ? scan.rows.map((r) => r && price(r)) : null, top = Math.max(0, ...(read ?? []).map((r) => r?.total ?? 0)), sure = !!read && read.every((r) => r && !r.unread)
  const all = useMemo(() => ds.runeshapes.map((s) => ({ s, p: price({ name: s.n, stack: s.q }) })).sort((a, b) => (b.p.total ?? -1) - (a.p.total ?? -1)), [ds, price])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), list = all.filter(({ s }) => { const t = `${shown(s.n)} ${s.r.join(' ')}`.toLowerCase(); return words.every((w) => t.includes(w)) })
  const level = (s: Runeshape) => `bölge ${s.l[0]}${s.l[1] ? `–${s.l[1]}` : '+'}`
  return <>
    <Back on={back} />
    <LeagueBar league={league} title="Runeshape ödülleri" />
    {scan && 'busy' in scan ? <p class="hint mid">Liste okunuyor…</p>
      : scan && 'error' in scan ? <p class="warn">Okunamadı: {scan.error}. Oyunda liste açıkken tuşa yeniden bas.</p>
      : read && !read.length ? <p class="warn">Ekranda Runeshape Combinations listesi görünmüyor. Listeyi aç, sonra tuşa yeniden bas.</p>
      : read ? <section class="runes">{read.map((r) => r ? <Line ds={ds} p={r} best={top > 0 && r.total === top ? (sure ? 'en değerlisi' : 'okunanların en değerlisi') : undefined} open={open} /> : <p class="pricerow off"><span class="text">Bu satır okunamadı</span></p>)}
        <p class="hint">{sure ? '' : 'Okunamayan satır olduğu için en değerlisi kesin değildir. '}Sıra oyundaki listeyle aynıdır. Liste aşağı kayıyorsa kaydırıp yeniden bas.</p></section>
      : <section class="scan"><p><b>Oyunda fiyatlamak için</b></p><p>{keys.runes ? <>Expedition'da Runeshape Combinations listesi açıkken {caps(keys.runes).map((k, i) => <>{i > 0 && ' + '}<kbd>{k}</kbd></>)} bas.</> : <>Önce bu iş için bir tuş seç. Sonra Expedition'da liste açıkken o tuşa bas.</>}</p>{!keys.runes && <button class="chip" onClick={toKeys}>Tuş seç</button>}</section>}
    <p class="hint">Her basışta oyun penceresinin tek bir resmi alınır, yazısı bu bilgisayarda okunur ve resim silinir. Oyuna hiçbir şey gönderilmez.</p>
    <details class="more" open={!scan}><summary>Bütün kombinasyonlar ({ds.runeshapes.length})</summary>
      <input class="find" type="search" placeholder="Ödül veya rün ara" aria-label="Ödül veya rün ara" value={q} onInput={(e) => { setQ(e.currentTarget.value); setMany(40) }} />
      {!list.length && <p class="hint">Bu adla bir ödül veya rün yok.</p>}
      {list.slice(0, many).map(({ s, p }) => <Line ds={ds} p={p} sub={`${s.r.join(' + ')} · ${level(s)}`} open={open} />)}
      {list.length > many && <button class="chip wide" onClick={() => setMany(many + 100)}>Daha fazla göster ({list.length - many})</button>}
    </details>
  </>
}
