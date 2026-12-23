import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { EMPTY, LIMIT, TIERS, WAYSTONE, kindOf, kindsOf, textOf, tongueOf, wishes, type Search } from '../core/stash-search.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset, Item } from '../core/types.ts'
import type { GameLang } from '../main/reader.ts'
import { NumberField } from './number-field.tsx'
import { Back, Menu } from './parts.tsx'

/** What was picked for each kind of item, so the same text is there again tomorrow. */
interface Kept { kind: string; picks: Record<string, Search> }
const KEY = 'stash-search'
function read(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>, picks: Record<string, Search> = {}, ids = (x: unknown): string[] => (Array.isArray(x) ? x.filter((i) => typeof i === 'string') : [])
    for (const [id, p] of Object.entries(k.picks ?? {})) picks[id] = { ...EMPTY, all: p.all === true, corrupted: typeof p.corrupted === 'boolean' ? p.corrupted : null, want: ids(p.want), not: ids(p.not), tier: Array.isArray(p.tier) ? [Number(p.tier[0]) || 1, Number(p.tier[1]) || TIERS] : null, least: Object.fromEntries(WAYSTONE.flatMap(([l]) => (Number(p.least?.[l]) > 0 ? [[l, Number(p.least[l])]] : []))) }
    return { kind: typeof k.kind === 'string' ? k.kind : '', picks }
  } catch { return { kind: '', picks: {} } }
}
/** How high the numbers of a Waystone usually go, for dragging. */
const USUAL: Record<string, number> = { 'Waystone Drop Chance': 200, 'Revives Available': 5 }

/** One of a few answers, all of them equally wide. */
const Pick = <V extends string | boolean | null>({ name, value, list, on }: { name: string; value: V | undefined; list: (readonly [V, string])[]; on: (v: V) => void }) =>
  <div class="seg even" role="radiogroup" aria-label={name}>{list.map(([v, t]) => <button role="radio" aria-checked={value === v} class={value === v ? 'on' : ''} onClick={() => on(v)}>{t}</button>)}</div>

/** Makes a text for the search box in the stash and the shops. The app doesn't type it anywhere: the player copies and pastes it. */
export function StashSearch({ ds, item, back }: { ds: Dataset; item: Item | null; back: () => void }) {
  const kinds = useMemo(() => kindsOf(ds), [ds]), own = item?.baseDef && kindOf(item.base, item.baseDef.c)
  const [kept, setKept] = useState(() => { const k = read(); return { ...k, kind: [own, k.kind].find((x) => kinds.some((y) => y.id === x)) ?? kinds[0]!.id } })
  const kind = kinds.find((k) => k.id === kept.kind)!, s = kept.picks[kind.id] ?? EMPTY, map = kind.id === 'Waystones'
  const save = (k: Kept) => { setKept(k); localStorage.setItem(KEY, JSON.stringify(k)) }, set = (x: Partial<Search>) => save({ ...kept, picks: { ...kept.picks, [kind.id]: { ...s, ...x } } })
  /** The text has to use the words that stand on the items in the game. The app knows the game's language from the last item it read. */
  const [game, setGame] = useState<{ game: GameLang; words: Parameters<typeof tongueOf>[0] | null } | null>(null)
  useEffect(() => void window.helper.gameLines().then(setGame), [item])
  const tongue = useMemo(() => (game?.words ? tongueOf(game.words) : null), [game])
  const list = useMemo(() => (game ? wishes(ds, kind.pools, [...kind.names, kind.id], tongue) : []), [ds, kind, game])
  const [q, setQ] = useState(''), find = useMemo(() => finder(q), [q]), shown = list.filter((w) => find.empty || find(w.lines.join(' ')))
  const text = game ? textOf(s, list, tongue) : '', long = text.length > LIMIT, picked = s.want.length + s.not.length

  const box = useRef<HTMLTextAreaElement>(null), [ready, setReady] = useState(false)
  useEffect(() => setReady(false), [text])
  /** Same as in "Report a problem": the app never writes to the clipboard, and for Ctrl+C this window needs the keyboard. */
  const pick = () => { window.helper.typing(true); box.current?.focus(); box.current?.select(); setReady(true) }
  const vote = (id: string, as: 'want' | 'not') => { const other = as === 'want' ? 'not' : 'want'; set({ [as]: s[as].includes(id) ? s[as].filter((x) => x !== id) : [...s[as], id], [other]: s[other].filter((x) => x !== id) }) }
  const least = (label: string) => <label class="ss-num"><span lang="en">{label}</span><NumberField label={T(`Min: ${label}`, `En az: ${label}`)} empty="–" value={s.least[label] ? String(s.least[label]) : ''} own={0} size={USUAL[label] ?? 100} min="0" set={(v) => { const { [label]: _, ...rest } = s.least, n = Math.min(999, Math.floor(Number(v))); set({ least: n > 0 ? { ...rest, [label]: n } : rest }) }} enter={pick} /></label>
  const [from, to] = s.tier ?? [1, TIERS], tier = (at: 0 | 1) => <NumberField label={at ? T('Highest tier', 'En yüksek tier') : T('Lowest tier', 'En düşük tier')} empty={at ? String(TIERS) : '1'} value={s.tier ? String(s.tier[at]) : ''} own={at ? TIERS : 1} size={TIERS} min={at ? String(from) : '1'} max={at ? String(TIERS) : String(to)} late
    set={(v) => { const n = Math.floor(Number(v)), ok = n >= 1 && n <= TIERS ? n : at ? TIERS : 1, t: [number, number] = at ? [Math.min(from, ok), ok] : [ok, Math.max(to, ok)]; set({ tier: t[0] === 1 && t[1] === TIERS ? null : t }) }} enter={pick} />

  return <div class="ss">
    <Back on={back} />
    <h2>{T('Stash search', 'Stash araması')}</h2>
    <p>{T('Pick what you want and what you don\'t. The app writes a short text for it. Paste that into the search box of your stash or a shop, and the items that fit light up.', 'İstediğini ve istemediğini seç, uygulama bunun için kısa bir metin yazar. Metni stash\'in ya da dükkânın arama kutusuna yapıştır, uyan itemler parlar.')}</p>
    <div class="opt"><span>{T('Kind of item', 'Item türü')}</span><Menu name={T('Kind of item', 'Item türü')} value={kind.id} list={kinds.map((k) => [k.id, k.id] as const)} on={(id) => { setQ(''); save({ ...kept, kind: id }) }} /></div>
    <div class="opt"><span>{T('Mods you want', 'İstediğin modlar')}</span><Pick name={T('Mods you want', 'İstediğin modlar')} value={s.all} list={[[false, T('One is enough', 'Biri yeter')], [true, T('All of them', 'Hepsi olsun')]]} on={(all) => set({ all })} /></div>
    <div class="opt"><span class="Corrupted">Corrupted</span><Pick name="Corrupted" value={s.corrupted} list={[[null, T('Either', 'Fark etmez')], [false, T('Leave out', 'Olmasın')], [true, T('Only these', 'Yalnız bunlar')]]} on={(corrupted) => set({ corrupted })} /></div>
    {map && <>
      <div class="opt"><span lang="en">Waystone Tier</span><span class="ss-tier">{tier(0)}<i>–</i>{tier(1)}</span></div>
      <h4>{T('At least', 'En az')}</h4>
      <div class="ss-nums">{WAYSTONE.map(([label]) => least(label))}</div></>}
    <input class="find" type="search" placeholder={T('Search mods', 'Mod ara')} aria-label={T('Search mods', 'Mod ara')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
    <div class="ss-list">{shown.map((w) => { const want = s.want.includes(w.id), not = s.not.includes(w.id); return <div key={w.id} class={`ss-row ${want ? 'want' : not ? 'not' : ''} ${w.find ? '' : 'none'}`}>
      <small class={w.side ?? ''}>{w.side === 'p' ? 'P' : 'S'}</small>
      <span class="ss-line" lang="en">{w.lines.map((l) => <span>{l}</span>)}{!!w.also.length && (want || not) && <small class="ss-also">{T('Also finds: ', 'Şunu da bulur: ')}{w.also.slice(0, 2).map((l) => l.replace(/\n/g, ' / ')).join('; ')}{w.also.length > 2 && T(` and ${w.also.length - 2} more`, ` ve ${w.also.length - 2} mod daha`)}</small>}</span>
      {w.find ? <span class="ss-vote"><button aria-pressed={want} title={T('I want this mod', 'Bu mod olsun')} onClick={() => vote(w.id, 'want')}>{T('Want', 'Olsun')}</button><button aria-pressed={not} title={T("Leave out items with this mod", 'Bu mod olan itemleri çıkar')} onClick={() => vote(w.id, 'not')}>{T('Avoid', 'Olmasın')}</button></span>
        : <small class="ss-cant" title={T("The search box can't tell this mod apart from other lines on the item", 'Arama kutusu bu modu itemdeki başka satırlardan ayıramıyor')}>{T("can't be searched", 'aranamıyor')}</small>}</div> })}
      {!shown.length && game && <p class="hint">{T('No mod like that comes on this item.', 'Bu iteme böyle bir mod gelmiyor.')}</p>}</div>
    <div class="go ss-out">
      <textarea ref={box} readOnly spellcheck={false} rows={3} translate={false} aria-label={T('Text for the search box', 'Arama kutusu için metin')} placeholder={T('Pick something above, and the text appears here.', 'Yukarıdan bir şey seç, metin burada çıkar.')} value={text} />
      <div class="ss-acts"><button class="primary" disabled={!text || long} onClick={pick}>{ready ? T('Now press Ctrl+C', 'Şimdi Ctrl+C bas') : T('Select the text', 'Metni seç')}</button>
        <small class={long ? 'bad' : ''}>{text.length} / {LIMIT}</small>
        <button class="chip" disabled={!text && !picked} onClick={() => set(EMPTY)}>{T('Clear', 'Temizle')}</button></div>
      {long && <p class="warn">{T(`Too long: the game's search box takes ${LIMIT} characters. Take a few mods out.`, `Çok uzun: oyunun arama kutusu ${LIMIT} harf alıyor. Birkaç modu çıkar.`)}</p>}
    </div>
  </div>
}
