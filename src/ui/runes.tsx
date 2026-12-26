import { useMemo, useState } from 'preact/hooks'
import { caps, type Keys } from '../core/keys.ts'
import { namesInGame } from '../core/game-names.ts'
import { T } from '../core/lang.ts'
import { createMatcher, wordy, type Reward, type Runeshape } from '../core/rewards.ts'
import type { ScoutBook } from '../core/scout.ts'
import { finder, runeName } from '../core/turkish-names.ts'
import type { Dataset } from '../core/types.ts'
import { Labels, notice, type Tag } from './labels.tsx'
import { LeagueGone, type League } from './league.tsx'
import { Art, Back, Money, iconByName, shown } from './parts.tsx'
import { artOf, usePriceList, type Row } from './prices.tsx'
import { noPicture, shoot } from './shoot.ts'

/** The list that was read. A row without a reward: the strip was seen but its text was not recognized. x, y: the middle of its right edge, in game heights. */
export type Scan = { busy: true } | { error: string } | { at: number; rows: { is: Reward | null; x: number; y: number }[] }

let called: ReturnType<typeof namesInGame> | undefined
/** The key was pressed: one frame is taken and read, then the picture is dropped. */
export async function scanRunes(ds: Dataset, scout: ScoutBook | null, source: string): Promise<Scan> {
  const [picture = null] = await shoot(source).catch(() => []), said = await window.helper.readPicture(picture), r = picture ? said : { error: noPicture() }, known = ds.runeshapes
  const names = [...known.map((k) => k.n), ...known.flatMap((k) => k.r), ...Object.keys(ds.currencies), ...Object.keys(scout?.refs ?? {})]
  const rowsOf = async (read: typeof r) => {
    if ('error' in read) return []
    const match = createMatcher(names, known, read.game === 'tr' ? (called ??= namesInGame(await window.helper.gameNames())) : undefined)
    return read.rows.filter((l) => wordy(l.text) && !l.text.some((t) => /undiscovered|ke[sş]fedilmemi/i.test(t))).map((l) => ({ is: match(l.text), x: l.x1, y: (l.y0 + l.y1) / 2 }))
  }
  if ('error' in r) return { error: r.error }
  const first = await rowsOf(r), hits = (rows: typeof first) => rows.filter((x) => x.is).length
  if (hits(first) * 2 >= first.length) return { at: Date.now(), rows: first }
  // Most rows mean nothing in this language: the game may run in the other one. Which one it was is kept for the next time
  const other = await window.helper.readPicture(picture, true), second = await rowsOf(other), better = hits(second) > hits(first)
  if (better && 'rows' in other && other.game) window.helper.gameIs(other.game)
  return { at: Date.now(), rows: better ? second : first }
}

const RANDOM = /^(Unique |Rare Unique|Random |\d+x Random|Uncut \w+ Gem$)/
type Priced = Reward & { row: Row | undefined; total: number | null; note: string | null; /** The amount next to it could not be read. */ unread?: boolean }
function usePriced(ds: Dataset, rows: Row[]) {
  return useMemo(() => {
    const by = new Map(rows.map((r) => [r.n, r])), quest = new Set(ds.runeshapes.filter((r) => r.quest).map((r) => r.n))
    return (r: Reward): Priced => {
      const row = by.get(r.name) ?? by.get(shown(r.name))
      return { ...r, row, total: row && r.stack ? row.p * r.stack : null, unread: !!row && !r.stack && !quest.has(r.name), note: quest.has(r.name) ? T("quest item, can't be sold", 'görev eşyası, satılamaz') : row ? (r.stack ? null : T("couldn't read the amount", 'adedi okunamadı')) : RANDOM.test(r.name) ? T('random reward', 'rastgele ödül') : T('no price', 'fiyatı yok') }
    }
  }, [ds, rows])
}
const NO_LIST = () => T("There's no Runeshape Combinations list on the screen. Open the list, then press the key again.", 'Ekranda Runeshape Combinations listesi görünmüyor. Listeyi aç, sonra tuşa yeniden bas.')
/** What a row is worth at least: without its amount that is the price of one. */
const least = (p: Priced | null | undefined): number => p?.total ?? (p?.unread ? p.row!.p : 0)
const Each = ({ p }: { p: Row }) => T(<><Money ex={p.p} /> each</>, <>tanesi <Money ex={p.p} /></>)
/** The prices next to the rows of the list, on top of the game. */
export function RuneLabels({ ds, scout, scan, h }: { ds: Dataset; scout: ScoutBook | null; scan: Scan; h: number }) {
  const price = usePriced(ds, usePriceList(ds, scout))
  const tags = useMemo((): Tag[] => {
    if ('busy' in scan) return notice(T('Reading the list…', 'Liste okunuyor…'), 'busy')
    if ('error' in scan) return notice(T(`Couldn't read it: ${scan.error}. Press the key again.`, `Okunamadı: ${scan.error}. Tuşa yeniden bas.`), 'bad')
    if (!scan.rows.length) return notice(NO_LIST(), 'bad')
    const all = scan.rows.map((r) => ({ ...r, p: r.is && price(r.is) })), top = Math.max(0, ...all.map((r) => least(r.p))), edge = Math.max(...all.map((r) => r.x)) + 0.008
    return all.map(({ p, y }) => ({ x: edge, y, beside: true, cls: top > 0 && least(p) === top ? 'best' : p?.total ? '' : 'none', body: p?.total ? <Money ex={p.total} /> : p?.row ? <Each p={p.row} /> : p ? p.note : T("couldn't read it", 'okunamadı') }))
  }, [scan, price])
  return <Labels h={h} tags={tags} />
}
const Line = ({ ds, p, best, sub, open }: { ds: Dataset; p: Priced; best?: string; sub?: string; open: (name: string, stack: number) => void }) => <button class={`pricerow ${best ? 'best' : ''}`} disabled={!p.row} title={p.row ? T('Click for the chart and the sellers', 'Tıkla: grafiği ve satıcıları') : undefined} onClick={() => open(p.row!.n, p.stack ?? 1)}>
  <Art class="ico" a={p.row ? artOf(ds, p.row) : iconByName(ds, p.name)} /><span class="text"><span lang="en">{p.stack ? `${p.stack}x ` : ''}{shown(p.name)}</span>{(best || p.note || sub || (p.stack ?? 1) > 1) && <small>{[best, p.note, (p.stack ?? 1) > 1 && p.row && <Each p={p.row} />, sub].filter(Boolean).map((x, i) => <>{i > 0 && ' · '}{x}</>)}</small>}</span>
  {p.total !== null ? <Money ex={p.total} /> : p.row ? <span class="cost"><Each p={p.row} /></span> : <span class="cost dim">–</span>}</button>

export function RunesPanel({ ds, scout, league, keys, scan, back, open, toKeys }: { ds: Dataset; scout: ScoutBook | null; league: League; keys: Keys; scan: Scan | null; back: () => void; open: (name: string, stack: number) => void; toKeys: () => void }) {
  const rows = usePriceList(ds, scout), price = usePriced(ds, rows), [q, setQ] = useState(''), [many, setMany] = useState(40)
  const read = scan && 'rows' in scan ? scan.rows.map((r) => r.is && price(r.is)) : null, top = Math.max(0, ...(read ?? []).map(least)), sure = !!read && read.every((r) => r && !r.unread)
  const all = useMemo(() => ds.runeshapes.map((s) => ({ s, p: price({ name: s.n, stack: s.q }) })).sort((a, b) => (b.p.total ?? -1) - (a.p.total ?? -1)), [ds, price])
  const find = finder(q), list = all.filter(({ s }) => find(shown(s.n), ...s.r, ...s.r.map(runeName)))
  const level = (s: Runeshape) => T(`area level ${s.l[0]}${s.l[1] ? `-${s.l[1]}` : '+'}`, `bölge ${s.l[0]}${s.l[1] ? `–${s.l[1]}` : '+'}`)
  return <>
    <Back on={back} />
    <h2>{T('Runeshape rewards', 'Runeshape ödülleri')}</h2>
    <LeagueGone league={league} />
    {scan && 'busy' in scan ? <p class="hint mid">{T('Reading the list…', 'Liste okunuyor…')}</p>
      : scan && 'error' in scan ? <p class="warn">{T(`Couldn't read it: ${scan.error}. Press the key again with the list open in the game.`, `Okunamadı: ${scan.error}. Oyunda liste açıkken tuşa yeniden bas.`)}</p>
      : read && !read.length ? <p class="warn">{NO_LIST()}</p>
      : read ? <section class="runes">{read.map((r) => r ? <Line ds={ds} p={r} best={top > 0 && least(r) === top ? (sure ? T('most valuable', 'en değerlisi') : T('most valuable of those read', 'okunanların en değerlisi')) : undefined} open={open} /> : <p class="pricerow off"><span class="text">{T("Couldn't read this row", 'Bu satır okunamadı')}</span></p>)}
        <p class="hint">{sure ? '' : T("Some of it couldn't be read, so the most valuable one isn't certain. ", 'Okunamayan satır olduğu için en değerlisi kesin değildir. ')}{T('Same order as the list in the game. If the list goes on further down, scroll and press again.', 'Sıra oyundaki listeyle aynıdır. Liste aşağı kayıyorsa kaydırıp yeniden bas.')}</p></section>
      : <section class="scan"><p><b>{T('To price them in the game', 'Oyunda fiyatlamak için')}</b></p><p>{keys.runes ? <>{T('With the Runeshape Combinations list open in an Expedition, press', "Expedition'da Runeshape Combinations listesi açıkken")} {caps(keys.runes).map((k, i) => <>{i > 0 && ' + '}<kbd>{k}</kbd></>)}{T('. The prices appear next to the rows.', ' bas. Fiyatlar satırların yanında çıkar.')}</> : T('Pick a key for this first. Then press it while the list is open in an Expedition.', "Önce bu iş için bir tuş seç. Sonra Expedition'da liste açıkken o tuşa bas.")}</p>{!keys.runes && <button class="chip" onClick={toKeys}>{T('Pick a key', 'Tuş seç')}</button>}</section>}
    <p class="hint">{T('Each press takes a single picture of the game window. Its text is read on this computer, then the picture is deleted. Nothing is sent to the game.', 'Her basışta oyun penceresinin tek bir resmi alınır, yazısı bu bilgisayarda okunur ve resim silinir. Oyuna hiçbir şey gönderilmez.')}</p>
    <details class="more" open={!scan}><summary>{T('All combinations', 'Bütün kombinasyonlar')} ({ds.runeshapes.length})</summary>
      <input class="find" type="search" placeholder={T('Search rewards or runes', 'Ödül veya rune ara')} aria-label={T('Search rewards or runes', 'Ödül veya rune ara')} value={q} onInput={(e) => { setQ(e.currentTarget.value); setMany(40) }} />
      {!list.length && <p class="hint">{T('No reward or rune matches that name.', 'Bu adla bir ödül veya rune yok.')}</p>}
      {list.slice(0, many).map(({ s, p }) => <Line ds={ds} p={p} sub={`${s.r.map(runeName).join(' + ')} · ${level(s)}`} open={open} />)}
      {list.length > many && <button class="chip wide" onClick={() => setMany(many + 100)}>{T('Show more', 'Daha fazla göster')} ({list.length - many})</button>}
    </details>
  </>
}
