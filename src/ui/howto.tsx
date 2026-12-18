import { useContext, useMemo, useState } from 'preact/hooks'
import type { Rating } from '../core/advice.ts'
import { METHODS, clues, fullAbyss, suits, targetsOf, type Gamble } from '../core/howto.ts'
import { T, locale } from '../core/lang.ts'
import type { Route } from '../core/route.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { Steps, tidy } from './advice.tsx'
import { Art, Cash, EvenOdds, PriceContext, iconByName, pct, shown } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { useBase, useJobs, withFallback, type Want } from './planner.ts'

/** With fewer hits than this, a number for the full Abyss estimate would mislead. */
const ENOUGH = 5
const ALL_ROWS = [...METHODS.map((m) => ({ id: m.id, name: m.name, groups: m.groups as readonly string[] | null, kind: 'plan' as const })), { id: 'putrefaction' as const, name: T('Full Abyss (Putrefaction)', 'Tam Abyss (Putrefaction)'), groups: null, kind: 'gamble' as const }]
type Cell = { route: Route } | { gamble: Gamble } | null | undefined

/** "How do I make this?": ways to rebuild a finished item from a white base, the methods side by side. */
export function HowTo({ ds, item, rating, lab, aim, toMarket }: { ds: Dataset; item: Item; rating: Rating | null; lab: Lab; /** Makes these mods the target of the Advice tab; null while that tab is off. */ aim: ((mods: ModDef[]) => void) | null; toMarket: (mods: ModDef[]) => void }) {
  const [base] = useBase(item.base), { book, one } = useContext(PriceContext), price = useMemo(() => withFallback(one), [one])
  const ROWS = useMemo(() => ALL_ROWS.filter((r) => suits(r.id, item)), [item])
  const t = useMemo(() => targetsOf(item, rating), [item, rating]), seen = useMemo(() => clues(item), [item])
  const sets = [...(t.valued.length ? [{ id: 'valued', name: T('Valuable mods', 'Değerli modlar'), mods: t.valued }] : []), { id: 'exact', name: T('Exact copy', 'Birebir aynısı'), mods: t.exact }]
  const wants: Want[] = sets.flatMap((s) => ROWS.map((r) => ({ targets: s.mods, kind: r.kind, groups: r.groups })))
  const res = useJobs(item, wants, base, price, `${book?.league}|${book?.at}`)
  const cell = (si: number, ri: number): Cell => {
    const r = res[si * ROWS.length + ri]
    if (r === undefined || r === null) return r
    if (Array.isArray(r)) { const g = r.find((x) => x.cost !== null && x.p * x.trials >= ENOUGH); return g ? { gamble: g } : null }
    return r.fresh ? { route: r.fresh } : null
  }
  const costOf = (c: Cell) => (!c ? null : 'route' in c ? c.route.cost : c.gamble.cost!)
  const all = sets.flatMap((_, si) => ROWS.map((_, ri) => costOf(cell(si, ri)) ?? [])).flat()
  const best = (si: number) => { let at = -1, low = Infinity; ROWS.forEach((_, ri) => { const c = costOf(cell(si, ri)); if (c !== null && c < low) { low = c; at = ri } }); return at }
  const full = fullAbyss(item)
  const [pick, setPick] = useState<[number, number] | null>(null), chosen = pick ?? (best(0) >= 0 ? [0, best(0)] as [number, number] : null)
  const shown = chosen ? cell(chosen[0], chosen[1]) : undefined, set = chosen ? sets[chosen[0]]! : null
  if (item.rarity === 'Unique') return <p class="lead2">{T('You don\'t craft a Unique step by step: it drops, or you buy it. Using an Orb of Chance on a white base is a pure gamble.', 'Unique item adım adım craftlanmaz; düşer ya da pazardan alınır. Beyaz tabana Orb of Chance atmak ise tam bir şans oyunu.')}</p>
  if (!t.exact.length) return <p class="lead2">{T('This item has no mods to recreate. Copy a finished item with mods on it and I\'ll compare the ways to make it from scratch.', 'Bu itemde yeniden yapılacak mod yok. Üstünde mod olan bitmiş bir itemi okutursan onu sıfırdan yapmanın yollarını burada karşılaştırırım.')}</p>
  return <div class="howto">
    {seen.length > 0 && <><h3>{T('How was this item made?', 'Bu item nasıl yapılmış?')}</h3><ul class="seen">{seen.map((x) => <li>{x}</li>)}</ul></>}
    <h3>{T('Ways to make the same one', 'Aynısını yapmanın yolları')}</h3>
    <p class="hint">{T(<>They all start from a white <span lang="en">{item.base}</span>. An exact copy needs item level {t.ilvl} or higher. Costs are averages and include the base. Click a price to see the steps.</>, <>Hepsi beyaz bir <span lang="en">{item.base}</span> ile başlar; birebir aynısı için item level en az {t.ilvl}. Masraflar ortalamadır, taban dahil. Adımları görmek için bir fiyata dokun.</>)}</p>
    {t.valued.length > 0 && <details class="more"><summary>{T('Valuable mods: ', 'Değerli modlar: ')}{t.valued.length} / {t.exact.length}</summary>{t.valued.map((m) => <p lang="en" class="game-text">{tidy(m)}</p>)}<p class="hint">{T('The rest are low tiers or mods buyers don\'t look for, so the copy skips them.', 'Diğerleri alıcının aramadığı ya da kademesi düşük modlar; kopyada aranmaz.')}</p></details>}
    <EvenOdds ds={ds} item={item} />
    <table class="cmp">
      <thead><tr><th>{T('Method', 'Yöntem')}</th>{sets.map((s) => <th>{s.name}</th>)}</tr></thead>
      <tbody>{ROWS.map((r, ri) => <tr>
        <th>{r.name}{r.kind === 'gamble' && full && <small>{T('this item looks made this way', 'bu item böyle yapılmış görünüyor')}</small>}</th>
        {sets.map((_, si) => { const c = cell(si, ri), on = chosen?.[0] === si && chosen[1] === ri, cost = costOf(c)
          return <td><button class={`${on ? 'on' : ''} ${best(si) === ri ? 'best' : ''}`} disabled={!c} aria-pressed={on} onClick={() => setPick([si, ri])}>
            {c === undefined ? <i class="wait">…</i> : cost === null ? <small>{r.kind === 'gamble' ? T('too rare', 'tutmuyor') : T('no route', 'yol yok')}</small> : <>≈ <Cash ex={cost} among={all} />{c && 'gamble' in c && <small title={T('Rough estimate', 'Kaba tahmin')}>?</small>}</>}</button></td> })}
      </tr>)}</tbody>
    </table>
    {chosen && set && shown && <section class="goal">
      <h3>{ROWS[chosen[1]]!.name} · {set.name}</h3>
      {'route' in shown ? <Steps ds={ds} item={item} lab={lab} route={shown.route} now={false} recipe /> : <Gambled ds={ds} item={item} g={shown.gamble} ilvl={Math.max(1, ...set.mods.map((m) => m.l))} />}
      <div class="chips after">{aim && <button class="primary" title={T('Get a white base and copy it: the Advice tab will then guide you toward these mods', 'Beyaz tabanı alıp okuttuğunda Öneri sekmesi bu modlara göre yol gösterir')} onClick={() => aim(set.mods)}>{T('Make this my target', 'Bunu hedefim yap')}</button>}<button class={aim ? 'chip' : 'primary'} onClick={() => toMarket(set.mods)}>{T('Price of a finished one', 'Hazırının fiyatına bak')}</button></div>
    </section>}
  </div>
}

/** Full Abyss: a one-shot gamble, so the order is written by hand instead of coming from the planner. */
function Gambled({ ds, item, g, ilvl }: { ds: Dataset; item: Item; g: Gamble; ilvl: number }) {
  const use = (n: string) => <span class="use-in" lang="en"><Art class="ico" a={iconByName(ds, n)} />{shown(n)}</span>
  return <>
    <ol class="steps">
      <li><p>{T(<>Get a white <span lang="en">{item.base}</span> (item level {ilvl} or higher) and make it Rare with {use('Orb of Alchemy')}.</>, <>Beyaz bir <span lang="en">{item.base}</span> al (item level en az {ilvl}), {use('Orb of Alchemy')} ile Rare yap.</>)}</p></li>
      <li><p>{T(<>With {use('Omen of Putrefaction')} active, use {use(g.bone)}. All mods are replaced by unrevealed ones and the item becomes Corrupted.</>, <>{use('Omen of Putrefaction')} açıkken {use(g.bone)} at. Bütün modlar silinir, yerine kapalı modlar gelir, item Corrupted olur.</>)}</p></li>
      <li><p>{T(<>Reveal each mod at the Well of Souls. If one you want is among the options, pick it.{g.echoes && <> If a slot would go to waste, reroll its options once with {use('Omen of Abyssal Echoes')}.</>}</>, <>Well of Souls'ta her kapalı modu aç. Aradıklarından biri seçeneklerde varsa onu seç.{g.echoes && <> Bir yer boşa giderse {use('Omen of Abyssal Echoes')} ile seçenekleri bir kez yenile.</>}</>)}</p></li>
    </ol>
    <div class="profit">
      <div class="pay"><span>{T('Chance per try', 'Bir denemede tutma şansı')}</span><b>≈ {pct(g.p)}</b></div>
      <div class="pay"><span>{T('One try', 'Bir deneme')}</span><b>≈ <Cash ex={g.perTry ?? 0} among={[g.cost ?? 0]} /></b></div>
      <div class="pay"><span>{T('Average until it hits', 'Tutana kadar ortalama')}</span><b>≈ <Cash ex={g.cost ?? 0} /></b></div>
    </div>
    <p class="note unsure">{T(`Not verified: the game text doesn't say how many unrevealed mods you get or what the odds of the Well of Souls options are. These numbers come from ${g.trials.toLocaleString(locale())} simulated tries, with every mod type counted as equally likely.`, `Doğrulanmadı: kaç kapalı mod geldiği ve Well of Souls seçeneklerinin şansı oyun metninde yok. Deneme motoruyla ${g.trials.toLocaleString(locale())} kez oynatıldı; her mod türü eşit şanslı sayıldı.`)}</p>
  </>
}
