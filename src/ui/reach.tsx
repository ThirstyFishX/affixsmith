import type { ComponentChildren } from 'preact'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { cheapestWay, type Cheapest, type Rating } from '../core/advice.ts'
import { T, capital, s as plural } from '../core/lang.ts'
import { affixes, family } from '../core/engine.ts'
import { reachAll, type Reach, type Way } from '../core/reach.ts'
import { white } from '../core/route.ts'
import { canTry } from '../core/simulate.ts'
import { sourcesOf } from '../core/sources.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { finder } from '../core/turkish-names.ts'
import { THEME_NAME, VALUED, fitsTheme, type Theme } from '../core/value.ts'
import { Notice } from './listings.tsx'
import { Pages } from './mine.tsx'
import { Odds, WayName, floorTier, nameOf, span } from './advice.tsx'
import { Art, EvenOdds, clean, Money, Price, PriceContext, flat, iconOf, pct, side } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { withFallback } from './planner.ts'

interface Props { ds: Dataset; item: Item; actions: Action[]; rating: Rating | null; theme: Theme | null; targets: ModDef[]; toggle: (m: ModDef) => void; start: { only?: Affix; q?: string; /** Prefixes and suffixes apart. */ split?: boolean }; /** null: no trial. */ lab: Lab | null; /** Shows the steps to the picked mods; null while the Advice tab is off. */ toAdvice: (() => void) | null; /** Prices an item with the picked mods. */ toMarket: () => void }
const SOURCES: [id: string, label: string, fits: (w: Way) => boolean][] = [
  ['orb', T('Orbs', 'Orb\'lar'), (w) => w.action.group === 'Basic orbs'], ['essence', 'Essence', (w) => w.action.group === 'Essence'], ['alloy', 'Alloy', (w) => w.action.group === 'Alloy'], ['emotion', 'Liquid Emotion', (w) => w.action.group === 'Delirium (Emotion)'],
  ['abyss', T('Abyss (bone)', 'Abyss (kemik)'), (w) => w.action.group === 'Abyss (Desecration)'], ['forge', 'Forgemark, Bloodmark', (w) => w.action.group === 'Forgemark'],
]
const STARS: [title: string, what: string][] = [[T('Dead weight', 'Boşa yer tutan'), T('Takes up a slot and adds nothing to the value', 'Yer kaplar, itemin değerine katkısı yok')], [T('Filler or niche', 'Dolgu ya da özel build'), T('Only some builds look for these', 'Yalnızca bazı build\'ler arar')], [T('Good', 'İyi'), T('Adds value, but won\'t make an item expensive on its own', 'Değer katar ama tek başına pahalı yapmaz')], [T('In high demand', 'Çok aranan'), T('The mods buyers pay the most for', 'Alıcıların en çok para verdiği modlar')]]

/** Everything this item can get from any source, in one list: the most valuable first, each with its cheapest way. */
export function ReachTab(props: Props) {
  const [split, setSplit] = useState(!!props.start.split), top = useRef<HTMLDivElement>(null)
  // Opened with the key: the list is what was asked for, the item card stays above it
  useLayoutEffect(() => { const e = top.current, box = e?.closest('.scroll'); if (props.start.split && e && box) box.scrollTop += e.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.querySelector('nav')?.offsetHeight ?? 0) - 8 }, [])
  // A locked item can't get mods, so this shows what a white one of the same base can get
  const closed = props.item.corrupted ? 'Corrupted' : props.item.mirrored ? 'Mirrored' : props.item.sanctified ? 'Sanctified' : props.item.rarity === 'Unique' && split ? 'Unique' : null, real = props.item
  const p = useMemo(() => (closed ? { ...props, item: white(real), lab: null } : props), [props, closed, real])
  const { ds, item, actions, theme, targets, start } = p, { one } = useContext(PriceContext)
  const price = useMemo(() => withFallback(one), [one])
  const [q, setQ] = useState(start.q ?? ''), [only, setOnly] = useState<Affix | null>(start.only ?? null), [src, setSrc] = useState('all'), [open, setOpen] = useState<string | null>(null)
  const reach = useMemo(() => reachAll(ds, item, actions), [ds, item, actions])
  const extra = useMemo(() => sourcesOf(ds, item).filter((s) => s.id === 'vaal' || s.id === 'anoint'), [ds, item])
  /** What the item itself has, by family: marked in the list, also when the list is for a white one. */
  const mine = useMemo(() => new Map(affixes(real).flatMap((m) => (m.def ? [[family(m.def), m] as const] : []))), [real]), listed = useMemo(() => new Set(reach.map((r) => r.fam.key)), [reach])
  const rows = useMemo(() => reach.map((r) => {
    const by = SOURCES.find(([id]) => id === src)?.[2], ways = by ? new Map([...r.ways].flatMap(([m, l]) => { const x = l.filter(by); return x.length ? [[m, x] as const] : [] })) : r.ways, own = { ...r, ways }
    const tiers = r.fam.tiers.filter((t) => !t.locked && ways.has(t.mod)), top = tiers[0] ?? null, floor = floorTier(own)
    return { r: own, top, floor, best: floor ? cheapestWay(own, floor.mod, price) : null }
  }), [reach, src, price])
  const find = useMemo(() => finder(q), [q])
  const shown = rows.filter(({ r }) => (!only || r.fam.affix === only) && (src === 'all' || r.ways.size) && (find.empty || find(r.fam.label, ...r.fam.tags, ...new Set([...r.ways.values()].flat().map((w) => w.action.name)))))
  const valued = VALUED.has(item.baseDef!.k), star = (r: Reach) => (valued ? (theme && r.worth.stars > 1 && !fitsTheme(r.worth.theme, theme) ? 1 : r.worth.stars) : 2)
  const has = (x: typeof rows[number]) => mine.has(x.r.fam.key), can = shown.filter((x) => x.r.state !== 'never'), never = shown.filter((x) => x.r.state === 'never')
  /** Mods of the item that no list has, like one a league added: they are shown without tiers. */
  const alone = src === 'all' ? affixes(real).filter((m) => !(m.def && listed.has(family(m.def))) && (!only || m.affix === only) && (find.empty || find(m.lines.join(' / ')))) : []
  const owned = shown.filter(has).sort((a, b) => (a.r.fam.affix === b.r.fam.affix ? 0 : a.r.fam.affix === 'p' ? -1 : 1))
  const order = (a: typeof can[number], b: typeof can[number]) => (a.r.state === 'now' ? 0 : 1) - (b.r.state === 'now' ? 0 : 1) || (a.best?.ex ?? 1e9) - (b.best?.ex ?? 1e9)
  const sides = (['p', 's'] as const).map((a) => ({ a, own: alone.filter((m) => m.affix === a), list: [...owned.filter((x) => x.r.fam.affix === a), ...can.filter((x) => x.r.fam.affix === a && !has(x)).sort((x, y) => star(y.r) - star(x.r) || order(x, y)), ...never.filter((x) => x.r.fam.affix === a && !has(x))] }))
  const groups = valued ? [3, 2, 1, 0].map((n) => ({ title: STARS[n]![0], what: STARS[n]![1], n, list: can.filter((x) => star(x.r) === n && !has(x)).sort(order) })) : [{ title: T('Possible mods', 'Gelebilecek modlar'), what: T('Not ranked by value on this item', 'Bu itemde modların değeri sıralanmaz'), n: -1, list: can.filter((x) => !has(x)).sort(order) }]
  const row = (x: typeof can[number]) => <Row key={x.r.fam.key} {...p} x={x} own={mine.get(x.r.fam.key)} open={open === x.r.fam.key} onOpen={() => setOpen(open === x.r.fam.key ? null : x.r.fam.key)} price={price} />
  const list = extra.find((s) => s.id === src)
  const others = never.filter((x) => !has(x))
  return <>
    <div ref={top}><Pages of={item.base} mods={item.baseDef!.page} big /></div>
    <div class="tools">
      <input type="search" placeholder={src === 'anoint' ? T('Search Notables or effects…', 'Notable veya etki ara…') : T('Search mods: life, fire res, attack…', 'Mod ara: life, fire res, attack…')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      {!list && (['p', 's'] as const).map((a) => <button class={`chip ${a} ${only === a ? 'on' : ''}`} aria-pressed={only === a} onClick={() => setOnly(only === a ? null : a)}>{side(a)}</button>)}
      <select aria-label={T('Source', 'Kaynak')} value={src} onChange={(e) => setSrc(e.currentTarget.value)}><option value="all">{T('Any source', 'Her yoldan')}</option>{SOURCES.filter(([, , f]) => reach.some((r) => [...r.ways.values()].some((l) => l.some(f)))).map(([id, label]) => <option value={id}>{label}</option>)}{extra.map((s) => <option value={s.id}>{s.id === 'vaal' ? 'Vaal enchant' : 'Anoint'}</option>)}</select>
    </div>
    {list ? <>
      <p class="hint">{list.how}</p>
      {list.id === 'vaal' && list.mods.filter((m) => find(m.x)).map((m) => <div class="mod"><span class="text" lang="en">{flat(m)}{list.up.has(m) && <small class="to">→ {flat(list.up.get(m)!)}</small>}</span></div>)}
      {list.id === 'anoint' && <Notables ds={ds} find={find} />}</>
    : <>
      {closed && <Notice locked title={T(`This item is ${closed}, it can't get new mods`, `Bu item ${closed}, yeni mod gelmez`)}><p>{T(<>The list below is for a white <b lang="en">{item.base}</b>.</>, <>Aşağıdaki liste beyaz bir <b lang="en">{item.base}</b> için.</>)}</p></Notice>}
      <p class="order-note">{split ? T('Prefixes first, then suffixes; in each the most wanted on top. ', 'Önce prefix\'ler, sonra suffix\'ler; ikisinde de en çok arananlar üstte. ') : theme && T(<>Most wanted first (<b>{THEME_NAME[theme]}</b>). </>, <><b>{THEME_NAME[theme]}</b> için en çok aranandan aza. </>)}{T('On the right: chance and price of one try. Click a row for details.', 'Sağda tek denemede gelme şansı ve fiyatı yazar. Ayrıntı için satıra dokun.')} <button class="link" onClick={() => setSplit(!split)}>{split ? T('Sort by value', 'Değere göre sırala') : T('Sort by prefix and suffix', 'Prefix ve suffix diye ayır')}</button></p>
      <EvenOdds ds={ds} item={item} />
      {targets.length > 0 && <p class="tip2">{T(`${targets.length} mod${plural(targets.length)} picked. `, `${targets.length} mod seçtin. `)}{p.toAdvice && <><button class="link" onClick={p.toAdvice}>{T('Show the steps', 'Yolunu göster')}</button>{' · '}</>}<button class="link" onClick={p.toMarket}>{T('Price of an item with them', 'Bunlarla bir item kaça?')}</button></p>}
      {split ? sides.map(({ a, list: l, own }) => l.length + own.length > 0 && <Group title={a === 'p' ? T('Prefixes', 'Prefix\'ler') : T('Suffixes', 'Suffix\'ler')} what={T(`${l.filter((x) => x.r.state !== 'never').length} of them can still come on this item`, `${l.filter((x) => x.r.state !== 'never').length} tanesi bu iteme şu an gelebilir`)} stars={-1} side={a} count={l.length + own.length} folded={false}>{() => <>{own.map(bare)}{l.map(row)}</>}</Group>)
      : <>{owned.length + alone.length > 0 && <Group title={T('On this item', 'Bu itemin modları')} what={T('Click one for its tiers and how to get a better one', 'Kademeleri ve daha iyisinin nasıl geleceği için tıkla')} stars={-1} own count={owned.length + alone.length} folded={false}>{() => <>{owned.map(row)}{alone.map(bare)}</>}</Group>}{groups.map((g) => g.list.length > 0 && <Group title={g.title} what={g.what} stars={g.n} count={g.list.length} folded={valued && g.n < 2 && find.empty && src === 'all' && !only}>{() => g.list.map(row)}</Group>)}</>}
      {!split && others.length > 0 && <Group title={T('Not possible on this item now', 'Bu iteme şu an gelmez')} what={T('The reason is under each row', 'Nedeni her satırın altında yazar')} stars={-2} count={others.length} folded={find.empty}>{() => others.map(row)}</Group>}
      {!shown.length && !alone.length && <p class="empty">{T('No mods match your search.', 'Aramana uyan mod yok.')}</p>}</>}
  </>
}
/** A mod of the item that has no tiers to show. */
const bare = (m: ItemMod) => <div class={`fam ${m.affix} owned`}><div class="head"><span class="tag" title={side(m.affix!)}>{m.affix === 'p' ? 'P' : 'S'}</span><span class="text"><span class="game-text" lang="en">{m.lines.map((l) => clean(l)).join(' / ') || m.name}</span><em class="flag have">✓ {T('On the item', 'Itemde')}</em></span></div></div>
function Group({ title, what, stars, side: of, own = false, count, folded, children }: { /** The mods the item has. */ own?: boolean; side?: Affix; title: string; what: string; /** 0-3: value; -1: not ranked; -2: can't be had. */ stars: number; count: number; folded: boolean; children: () => preact.ComponentChildren }) {
  const [open, setOpen] = useState(!folded)
  useEffect(() => setOpen(!folded), [folded])
  return <section class={`band ${stars === -2 ? 'never' : `s${Math.max(stars, 0)}`} ${of ? `side-${of}` : own ? 'own' : ''} ${open ? 'open' : ''}`}><h3><button aria-expanded={open} onClick={() => setOpen(!open)}>
    {stars >= 0 && <span class="rank" aria-hidden="true">{[0, 1, 2].map((i) => <i class={i < stars ? 'on' : ''}>★</i>)}</span>}
    <span class="text"><b>{title}</b><small>{what}</small></span><span class="count">{T(`${count} mod${plural(count)}`, `${count} mod`)}</span><i class="chev" /></button></h3>{open && <div class="rows">{children()}</div>}</section>
}

function Row({ ds, item, x, own, open, onOpen, targets, toggle, price, lab }: Props & { /** The item has a mod of this family. */ own: ItemMod | undefined; x: { r: Reach; top: Reach['fam']['tiers'][number] | null; floor: Reach['fam']['tiers'][number] | null; best: Cheapest | null }; open: boolean; onOpen: () => void; price: (n: string) => number | null }) {
  const { r, top, floor, best } = x, f = r.fam, picked = f.tiers.find((t) => targets.includes(t.mod)), at = own && f.tiers.find((t) => t.mod === own.def)
  return <div class={`fam ${f.affix} ${own ? 'owned' : ''} ${r.state === 'never' ? 'off' : ''} ${open ? 'open' : ''}`}>
    <button class="head" aria-expanded={open} onClick={onOpen}>
      <span class="tag" title={side(f.affix)}>{f.affix === 'p' ? 'P' : 'S'}</span>
      <span class="text"><span class="game-text" lang="en">{top && floor ? span(floor.mod, top.mod) : f.label}</span>{own && <em class="flag have" title={own.lines.map((l) => clean(l)).join('\n')}>✓ {T('On the item', 'Itemde')}{at && f.tiers.length > 1 && ` T${at.tier}`}</em>}{picked && <em class="flag goal">{T('Picked', 'Seçili')} T{picked.tier}+</em>}
        <small>{r.state === 'never' ? r.why : r.state === 'have' ? T('the item has its best tier', 'itemde en iyi kademesi var') : best && <WayName ds={ds} c={best} />}</small></span>
      {best && r.state !== 'have' && r.state !== 'never' && <Odds c={best} tier={floor ?? undefined} />}
    </button>
    {open && <div class="body">
      {r.worth.why && <p class="why2">{capital(r.worth.why)}.</p>}
      <table><tbody>{f.tiers.map((t) => { const c = r.ways.has(t.mod) && !t.locked ? cheapestWay(r, t.mod, price) : null; return <tr class={t === at ? 'at' : t.locked ? 'off' : ''}>
        <td>T{t.tier}</td><td>{flat(t.mod)}{t === at && <em class="flag have">✓ {T('on the item', 'itemde')}</em>}</td><td title={T('Required item level', 'Gereken item level')}>ilvl {t.mod.l}</td><td class="num" title={T('This tier or better, with the cheapest way', 'En ucuz yolla, bu kademe ya da daha iyisi')}>{t.locked ? T('locked', 'kilitli') : c ? pct(c.p) : ''}</td>
        <td><button class={`add ${targets.includes(t.mod) ? 'on' : ''}`} disabled={t.locked || (r.state === 'never' && !!r.genesis)} title={T(`Pick it: T${t.tier} or better`, `Seç: T${t.tier} veya daha iyisi`)} onClick={() => toggle(t.mod)}>{targets.includes(t.mod) ? '✓' : '+'}</button></td></tr> })}</tbody></table>
      {top && <Ways ds={ds} item={item} r={r} at={top.mod} price={price} lab={lab} />}
    </div>}
  </div>
}
/** The ways to get the top tier, cheapest first. */
export function Ways({ ds, item, r, at, price, lab, head }: { ds: Dataset; item: Item; r: Reach; at: ModDef; price: (n: string) => number | null; lab: Lab | null; head?: ComponentChildren }) {
  const [all, setAll] = useState(false)
  const list = useMemo(() => {
    const by = new Map<string, Way[]>()
    for (const l of r.ways.values()) for (const w of l) { const k = `${w.action.id}|${w.omens}|${w.need}`; by.set(k, [...(by.get(k) ?? []), w]) }
    return [...by.values()].flatMap((l) => { const c = cheapestWay({ ...r, ways: new Map([...r.ways].map(([m, x]) => [m, x.filter((w) => l.includes(w))])) }, at, price); return c ? [c] : [] }).sort((a, b) => Number(!!a.way.need) - Number(!!b.way.need) || (a.ex ?? 1e9) - (b.ex ?? 1e9))
  }, [r, at, price])
  return <><h4>{head ?? T(`How to get the top tier (T${r.fam.tiers.find((t) => t.mod === at)?.tier}), easiest first`, `En yüksek kademe (T${r.fam.tiers.find((t) => t.mod === at)?.tier}) nasıl gelir, kolaydan zora`)}</h4>{(all ? list : list.slice(0, 4)).map((c) => <div class="way"><Art class="ico" a={iconOf(ds, c.way.action)} /><span class="text"><span lang="en">{nameOf(c.way)}</span>{c.way.need && <small>{c.way.need}</small>}</span>
    <span class="num">{c.guess ? '≈' : ''}{pct(c.p)}</span><span class="num">{c.one !== null ? <Money ex={c.one} title={T('Price of one try', 'Bir denemenin fiyatı')} /> : '?'}</span>
    {lab && !c.way.need && canTry(c.way.action, new Set(c.way.omens), item) ? <button class="chip" title={T('Try it here: the real item isn\'t touched', 'Denemede at: gerçek iteme dokunmaz')} onClick={() => lab.run(c.way.action, new Set(c.way.omens))}>{T('Try', 'Dene')}</button> : <span />}</div>)}
    {list.length > 4 && <button class="link" onClick={() => setAll(!all)}>{all ? T('Show less', 'Daha az göster') : T(`Other ways (${list.length - 4})`, `Diğer yollar (${list.length - 4})`)}</button>}</>
}

/** Anoint recipes. */
function Notables({ ds, find }: { ds: Dataset; find: ReturnType<typeof finder> }) {
  const [max, setMax] = useState(40)
  const list = useMemo(() => ds.notables.filter((n) => find(n.n, ...n.x, ...n.e)), [ds, find])
  useEffect(() => setMax(40), [find])
  return <>
    {list.slice(0, max).map((n) => <div class="mod notable"><span class="text"><span class="game-text gold" lang="en">{n.n}</span><small>{n.x.join(' / ')}</small><small class="to">{n.e.join(' + ')}</small></span><Price names={n.e} />{n.e.map((e) => <Art class="ico" a={ds.currencies[e]?.a} title={e} />)}</div>)}
    {list.length > max && <button class="link" onClick={() => setMax(max + 100)}>{T('Show more', 'Devamını göster')} ({list.length - max})</button>}
    {!list.length && <p class="empty">{T('No Notables match your search.', 'Aramana uyan Notable yok.')}</p>}</>
}
