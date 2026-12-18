import { useContext, useMemo, useState } from 'preact/hooks'
import type { Rating } from '../core/advice.ts'
import { tiersOf } from '../core/engine.ts'
import { METHODS, clues, fullAbyss, suits, targetsOf, type Gamble } from '../core/howto.ts'
import { T, locale } from '../core/lang.ts'
import type { Route } from '../core/route.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { Steps, tidy } from './advice.tsx'
import { Line } from './card.tsx'
import { Art, Cash, EvenOdds, PriceContext, iconByName, pct, shown } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { useBase, useJobs, withFallback, type Want } from './planner.ts'

/** With fewer hits than this, a number for the full Abyss estimate would mislead. */
const ENOUGH = 5
const ALL_ROWS = [...METHODS.map((m) => ({ id: m.id, name: m.name, icons: m.icons as readonly string[], groups: m.groups as readonly string[] | null, kind: 'plan' as const })), { id: 'putrefaction' as const, name: T('Full Abyss (Putrefaction)', 'Tam Abyss (Putrefaction)'), icons: ['Omen of Putrefaction'] as readonly string[], groups: null, kind: 'gamble' as const }]
type Cell = { route: Route } | { gamble: Gamble } | null | undefined

/** "How do I make this?": what the item shows about its past, then the ways to rebuild it from a white base, cheapest first. */
export function HowTo({ ds, item, rating, lab, aim, toMarket }: { ds: Dataset; item: Item; rating: Rating | null; lab: Lab; /** Makes these mods the target of the Advice tab; null while that tab is off. */ aim: ((mods: ModDef[]) => void) | null; toMarket: (mods: ModDef[]) => void }) {
  const [base] = useBase(item.base), { book, one } = useContext(PriceContext), price = useMemo(() => withFallback(one), [one])
  const ROWS = useMemo(() => ALL_ROWS.filter((r) => suits(r.id, item)), [item])
  const t = useMemo(() => targetsOf(item, rating), [item, rating]), seen = useMemo(() => clues(item), [item]), tiers = useMemo(() => tiersOf(ds, item), [ds, item])
  const sets = [...(t.valued.length ? [{ id: 'valued', name: T('Valuable mods', 'Değerli modlar'), mods: t.valued }] : []), { id: 'exact', name: T('Exact copy', 'Birebir aynısı'), mods: t.exact }]
  const wants: Want[] = sets.flatMap((s) => ROWS.map((r) => ({ targets: s.mods, kind: r.kind, groups: r.groups })))
  const res = useJobs(item, wants, base, price, `${book?.league}|${book?.at}`)
  const [at, setAt] = useState(0), [pick, setPick] = useState<string | null>(null), set = sets[at]
  if (item.rarity === 'Unique') return <p class="lead2">{T('You don\'t craft a Unique step by step: it drops, or you buy it. Using an Orb of Chance on a white base is a pure gamble.', 'Unique item adım adım craftlanmaz; düşer ya da pazardan alınır. Beyaz tabana Orb of Chance atmak ise tam bir şans oyunu.')}</p>
  if (!t.exact.length || !set) return <p class="lead2">{T('This item has no mods to recreate. Copy a finished item with mods on it and I\'ll compare the ways to make it from scratch.', 'Bu itemde yeniden yapılacak mod yok. Üstünde mod olan bitmiş bir itemi okutursan onu sıfırdan yapmanın yollarını burada karşılaştırırım.')}</p>
  const cell = (ri: number): Cell => {
    const r = res[at * ROWS.length + ri]
    if (r === undefined || r === null) return r
    if (Array.isArray(r)) { const g = r.find((x) => x.cost !== null && x.p * x.trials >= ENOUGH); return g ? { gamble: g } : null }
    return r.fresh ? { route: r.fresh } : null
  }
  const costOf = (c: Cell) => (!c ? null : 'route' in c ? c.route.cost : c.gamble.cost!)
  const rows = ROWS.map((r, i) => { const c = cell(i); return { ...r, c, cost: costOf(c) } }), waiting = rows.some((r) => r.c === undefined)
  const single = Math.min(...rows.flatMap((r) => (r.id !== 'all' && r.cost !== null ? [r.cost] : []))), full = fullAbyss(item)
  // "All together" only says something new when it's cheaper than the best single method
  const useful = rows.filter((r) => r.cost !== null && !(r.id === 'all' && r.cost > single * 0.98)), none = waiting ? [] : rows.filter((r) => r.c === null)
  const list = waiting ? rows : useful.sort((a, b) => a.cost! - b.cost!), low = waiting ? null : list[0] ?? null, high = Math.max(...list.map((r) => r.cost ?? 0)), among = list.flatMap((r) => r.cost ?? [])
  const open = pick ?? low?.id ?? null
  return <div class="howto">
    {seen.length > 0 && <section><h3>{T('How was this item made?', 'Bu item nasıl yapılmış?')}</h3>
      <ol class="trail">{seen.map((x) => <li><Art class="ico cell" a={iconByName(ds, x.icon)} /><p><b>{x.title}</b><small>{x.text}</small></p></li>)}</ol></section>}
    <section><h3>{T('Make one like it', 'Aynısını yap')}</h3>
      {sets.length > 1 && <div class="two" role="tablist">{sets.map((x, i) => <button role="tab" aria-selected={i === at} class={i === at ? 'on' : ''} onClick={() => { setAt(i); setPick(null) }}><b>{x.name}</b><small>{x.id === 'valued' ? T(x.mods.length === 1 ? 'The mod buyers look for' : `The ${x.mods.length} mods buyers look for`, `Alıcının aradığı ${x.mods.length} mod`) : T(`All ${x.mods.length} mods`, `${x.mods.length} modun hepsi`)}</small></button>)}</div>}
      <div class="ic aims">{set.mods.map((m) => <Line kind="explicit" lines={[tidy(m)]} affix={m.t} label={`${m.t === 'p' ? 'P' : 'S'}${tiers.get(m)?.tier ?? '★'}`} />)}</div>
      <p class="hint">{T(<>Start: a white <span lang="en">{item.base}</span>, item level {Math.max(1, ...set.mods.map((m) => m.l))} or higher.</>, <>Başlangıç: beyaz <span lang="en">{item.base}</span>, item level en az {Math.max(1, ...set.mods.map((m) => m.l))}.</>)}</p></section>
    <section><h3>{T('Which way?', 'Hangi yoldan?')}</h3>
      <EvenOdds ds={ds} item={item} />
      <div class="ways2">{list.map((r) => { const on = open === r.id && !!r.c; return <div class={`way2 ${on ? 'on' : ''}`}>
        <button aria-expanded={on} disabled={!r.c} onClick={() => setPick(on ? '' : r.id)}>
          <span class="pics">{r.icons.map((n) => <Art class="ico" a={iconByName(ds, n)} />)}</span>
          <span class="text"><b>{r.name}</b>{r === low ? <small class="good">{T('Cheapest', 'En ucuzu')}</small> : r.kind === 'gamble' && full && !waiting && <small class="des">{T('This item was probably made this way', 'Bu item büyük ihtimalle böyle yapılmış')}</small>}
            {r.cost !== null && !waiting && <i class="bar"><u style={{ width: `${Math.max(3, (r.cost / high) * 100)}%` }} /></i>}</span>
          <span class="cost">{r.c === undefined ? <i class="wait">{T('working…', 'hesaplanıyor')}</i> : r.cost !== null && <>≈ <Cash ex={r.cost} among={among} /></>}</span><i class="chev" /></button>
        {on && <div class="body">{'route' in r.c! ? <Steps ds={ds} item={item} lab={lab} route={r.c.route} now={false} recipe /> : <Gambled ds={ds} item={item} g={(r.c as { gamble: Gamble }).gamble} ilvl={Math.max(1, ...set.mods.map((m) => m.l))} />}</div>}</div> })}</div>
      {none.length > 0 && <p class="hint">{list.length ? T(`Can't get there: ${none.map((r) => r.name).join('; ')}.`, `Buraya varamayanlar: ${none.map((r) => r.name).join('; ')}.`) : T("I couldn't find a way to these mods. Try “Valuable mods”, or buy a finished one.", 'Bu modlara giden bir yol bulamadım. “Değerli modlar”ı dene ya da hazırını al.')}</p>}
      {low && <p class="hint">{T('Costs are averages and include the white base. One try can cost half as much, or three times as much.', 'Masraflar ortalamadır, beyaz taban dahil. Şansına göre yarısı da tutar, üç katı da.')}</p>}
      <div class="chips after">{aim && <button class="primary" title={T('Get a white base and copy it: the Advice tab will then guide you toward these mods', 'Beyaz tabanı alıp okuttuğunda Öneri sekmesi bu modlara göre yol gösterir')} onClick={() => aim(set.mods)}>{T('Make this my target', 'Bunu hedefim yap')}</button>}<button class={aim ? 'chip' : 'primary'} onClick={() => toMarket(set.mods)}>{T('Check the price of a finished one', 'Hazırının fiyatına bak')}</button></div></section>
  </div>
}

/** Full Abyss: a one-shot gamble, so the order is written by hand instead of coming from the planner. */
function Gambled({ ds, item, g, ilvl }: { ds: Dataset; item: Item; g: Gamble; ilvl: number }) {
  const steps: [icon: string, name: string, text: string][] = [
    ['Orb of Alchemy', shown('Orb of Alchemy'), T(`On a white ${item.base}, item level ${ilvl} or higher. It becomes Rare.`, `Beyaz ${item.base} üstüne, item level en az ${ilvl}. Item Rare olur.`)],
    [g.bone, `${shown(g.bone)} + ${shown('Omen of Putrefaction').replace('Omen of ', '')}`, T('All mods are replaced by unrevealed ones and the item becomes Corrupted.', 'Bütün modlar silinir, yerine kapalı modlar gelir, item Corrupted olur.')],
    [g.echoes ? 'Omen of Abyssal Echoes' : g.bone, 'Well of Souls', T(`Reveal each mod. If one you want is among the options, pick it.${g.echoes ? ' If a slot would go to waste, reroll its options once with Omen of Abyssal Echoes.' : ''}`, `Her kapalı modu aç. Aradıklarından biri seçeneklerdeyse onu seç.${g.echoes ? ' Bir yer boşa giderse Omen of Abyssal Echoes ile seçenekleri bir kez yenile.' : ''}`)],
  ]
  return <>
    <ol class="flow">{steps.map(([icon, name, text]) => <li class="open"><div class="head"><Art class="ico" a={iconByName(ds, icon)} /><span class="text" lang="en">{name}</span></div><div class="body"><p>{text}</p></div></li>)}</ol>
    <div class="profit">
      <div class="pay"><span>{T('Chance per try', 'Bir denemede tutma şansı')}</span><b>≈ {pct(g.p)}</b></div>
      <div class="pay"><span>{T('One try', 'Bir deneme')}</span><b>≈ <Cash ex={g.perTry ?? 0} among={[g.cost ?? 0]} /></b></div>
      <div class="pay"><span>{T('Average until it hits', 'Tutana kadar ortalama')}</span><b>≈ <Cash ex={g.cost ?? 0} /></b></div>
    </div>
    <p class="note unsure">{T(`Not verified: the game text doesn't say how many unrevealed mods you get or what the odds of the Well of Souls options are. These numbers come from ${g.trials.toLocaleString(locale())} simulated tries, with every mod type counted as equally likely.`, `Doğrulanmadı: kaç kapalı mod geldiği ve Well of Souls seçeneklerinin şansı oyun metninde yok. Deneme motoruyla ${g.trials.toLocaleString(locale())} kez oynatıldı; her mod türü eşit şanslı sayıldı.`)}</p>
  </>
}
