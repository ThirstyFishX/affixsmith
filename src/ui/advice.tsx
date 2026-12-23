import type { ComponentChildren } from 'preact'
import { useContext, useEffect, useMemo, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { propose, type Cheapest, type Rating } from '../core/advice.ts'
import { affixes, canBeRare, family, type Tier } from '../core/engine.ts'
import { checkTargets } from '../core/goal.ts'
import { T, locale } from '../core/lang.ts'
import { SNAPSHOT_DATE } from '../core/price-snapshot.ts'
import type { Reach } from '../core/reach.ts'
import { fits, type Miss, type Route, type Stage, type Use } from '../core/route.ts'
import { typed } from '../core/scrub.ts'
import { canTry } from '../core/simulate.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { inTurkish } from '../core/turkish-names.ts'
import { THEME_NAME, VALUED, type Theme } from '../core/value.ts'
import { gradeName } from './names.ts'
import { Art, Cash, EvenOdds, Money, PriceContext, iconOf, pct, shown } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { useBase, usePlans, withFallback } from './planner.ts'

/** "(22-24)% increased Cast Speed" -> "22-24% increased Cast Speed" */
export const tidy = (m: ModDef) => m.x.replace(/\((-?[\d.]+--?[\d.]+)\)/g, '$1').replace(/\n/g, ' / ')
const NUMBER = /\((-?[\d.]+)-(-?[\d.]+)\)|-?\d[\d.]*/g
/** The range two tiers cover together: T3 "(42-46)%" and T1 "(52-57)%" -> "42-57%" */
export function span(low: ModDef, top: ModDef): string {
  const read = (m: ModDef) => [...m.x.matchAll(NUMBER)].map((x) => (x[1] !== undefined ? [Number(x[1]), Number(x[2])] : [Number(x[0]), Number(x[0])])), a = read(low), b = read(top)
  if (low === top || a.length !== b.length || low.x.replace(NUMBER, '#') !== top.x.replace(NUMBER, '#')) return tidy(low)
  let i = -1
  return top.x.replace(NUMBER, () => { i++; const n = [...a[i]!, ...b[i]!], lo = Math.min(...n), hi = Math.max(...n); return lo === hi ? `${lo}` : `${lo}-${hi}` }).replace(/\n/g, ' / ')
}
/** The lowest tier a buyer would still take: within the best three that can roll. */
export function floorTier(r: Reach): Tier | null {
  const open = r.fam.tiers.filter((t) => !t.locked && r.ways.has(t.mod))
  return open[Math.min(open.length, Math.min(3, Math.max(1, Math.ceil(open.length * 0.4)))) - 1] ?? null
}
/** The English omens are known by their last words; the Turkish ones are written out, or they couldn't be found in the game. */
export const nameOf = (u: Use) => [shown(u.action.name), ...u.omens.map((o) => (inTurkish() ? shown(o) : shown(o).replace('Omen of ', '')))].join(' + ')
/** 1234 -> "1,234", 12.6 -> "13" */
const whole = (n: number) => Math.round(n).toLocaleString(locale())
const times = (n: number) => (n < 1.5 ? T('1 currency use', '1 kez') : T(`${whole(n)} currency uses`, `${whole(n)} kez`))
export type Choice = 'start' | 'good' | 'top' | 'own'

interface Props {
  ds: Dataset; item: Item; actions: Action[]; rating: Rating | null; theme: Theme | null; setTheme: (t: Theme) => void
  choice: Choice; setChoice: (c: Choice) => void
  targets: ModDef[]; toggle: (m: ModDef) => void; setTargets: (t: ModDef[]) => void
  lab: Lab; toMods: () => void; toHow: () => void; toMarket: (mods: ModDef[] | null) => void; toItems: () => void; toBuilds: () => void
}

/** The first tab: what shape the item is in, what it could sell as, what to do now. Details open on tap. */
export function AdviceTab(p: Props) {
  const { ds, item, actions, theme, choice, targets } = p, { book, one } = useContext(PriceContext)
  const price = useMemo(() => withFallback(one), [one])
  const sets = useMemo(() => (theme ? propose(ds, item, actions, price, theme) : []), [ds, item, actions, price, theme])
  const [base, setBase] = useBase(item.base)
  const own = targets.length > 0, now: Choice = choice === 'own' || !sets.length ? 'own' : sets.some((s) => s.id === choice) ? choice : sets[0]!.id
  const check = useMemo(() => checkTargets(item, targets, ds), [item, targets, ds])
  const bad = check.problems.length > 0 || check.statuses.some((s) => s.state === 'impossible')
  const all = [...sets.map((s) => ({ id: s.id as Choice, name: s.name, about: s.about, mods: s.targets })), ...(own ? [{ id: 'own' as Choice, name: T('Yours', 'Seninki'), about: T('The mods you picked.', 'Senin seçtiğin modlar.'), mods: bad ? [] : targets }] : [])]
  // The selected target is worked out first
  const order = [...all].sort((a, b) => Number(b.id === now) - Number(a.id === now)), solved = usePlans(item, order.map((s) => s.mods), base, price, `${book?.league}|${book?.at}`)
  const planOf = (id: Choice) => { const i = order.findIndex((s) => s.id === id); return i < 0 ? undefined : solved[i] }
  const costOf = (id: Choice) => { const plan = planOf(id); return plan ? (plan.better === 'keep' ? plan.keep : plan.fresh)?.cost ?? null : undefined }
  const among = all.flatMap((s) => costOf(s.id) ?? [])
  const closed = item.corrupted || item.sanctified || item.mirrored || item.unidentified, set = all.find((s) => s.id === now)
  // The plan would count it as a useless mod and could throw it away, and it may be the best one
  if (!closed && item.mods.some((m) => m.pending)) return <><Verdict {...p} /><div class="verdict-box"><p class="lead2">{T('Reveal the hidden mod first, at the Well of Souls.', "Önce gizli modu aç: Well of Souls'ta.")}</p><p>{T('Then copy the item again and I\'ll work out the steps. Until it is revealed, the next currency could remove it.', 'Sonra itemi yeniden kopyala, yolu çıkarayım. Açılmadan atılan bir eşya onu silebilir.')}</p></div></>
  if (item.rarity === 'Unique') return <Stop title={closed ? T('This Unique is locked (Corrupted or Mirrored) and can\'t be changed.', 'Bu Unique kilitli (Corrupted ya da Mirrored); değiştirilemez.') : T('Crafting doesn\'t change the mods on a Unique.', 'Unique itemin modları craft ile değişmez.')} market={() => p.toMarket(null)}>{closed ? T('Its value depends on how high the numbers rolled and on its enchantment.', 'Değeri, sayılarının ne kadar yüksek geldiğine ve enchantment\'ına bağlı.') : T('What adds value: rerolling the numbers with a Divine Orb, sockets and runes, and a Vaal Orb at the very end.', 'Değerini artıran şeyler: Divine Orb ile sayıları yenilemek, socket ve rune, en sonda Vaal Orb.')}</Stop>
  return <>
    <Verdict {...p} />
    {closed && <p class="warn">{item.unidentified ? T('Identify the item first (Scroll of Wisdom).', 'Önce itemi identify et (Scroll of Wisdom).') : <>{T('This item is locked, so it can\'t be crafted. The steps below are for a white one of the same base. ', 'Bu item kilitli, craft yapılamaz. Aşağıdaki yol aynı tabanın beyazı için. ')}<button class="link" onClick={p.toHow}>{T('How do I make one like this?', 'Bunun aynısı nasıl yapılır?')}</button></>}</p>}
    {!theme && !own && <p class="hint">{VALUED.has(item.baseDef!.k) ? '' : T('I have no ready-made targets for this item type. ', 'Bu item türü için hazır hedef listesi yok. ')}{T(<>Pick the mods you want in <button class="link" onClick={p.toMods}>Possible mods</button> and I'll work out the steps here.</>, <><button class="link" onClick={p.toMods}>Ne gelebilir?</button> sekmesinden istediğin modları seç, yolu burada çıkarayım.</>)}</p>}
    {all.length > 0 && <>
      <h3>{T('How good should it be?', 'Ne kadar iyi olsun?')}</h3>
      <div class="goals" role="tablist">{all.map((s) => { const c = costOf(s.id); return <button role="tab" aria-selected={s.id === now} class={s.id === now ? 'on' : ''} title={s.about} onClick={() => p.setChoice(s.id)}>
        <b>{s.name}</b><span>{s.id === 'own' && bad ? T('not possible', 'mümkün değil') : c === undefined ? <i class="wait">{T('working…', 'hesaplanıyor')}</i> : c === null ? T('no route', 'yol yok') : <>≈ <Cash ex={c} among={among} /></>}</span></button> })}</div>
      <EvenOdds ds={p.ds} item={item} />
      {set && <Goal key={now} {...p} id={now} mods={now === 'own' ? targets : set.mods} plan={planOf(now)} among={among} base={base} setBase={setBase} fresh={closed} problems={now === 'own' ? [...check.problems, ...check.statuses.filter((s) => s.state === 'impossible').map((s) => `${tidy(s.target)}: ${s.why}`)] : []} />}
    </>}
    <Words toBuilds={p.toBuilds} />
  </>
}

/** The words of crafting, for somebody who starts. */
export const Words = ({ toBuilds }: { /** Only where targets are shown. */ toBuilds?: () => void }) => <details class="more"><summary>{T('New to crafting? Here\'s what the words mean', 'Craft bilmiyorum, bunlar ne demek?')}</summary>
  <p>{T(<><b>Prefix and suffix:</b> the two kinds of mods on an item. A Rare item has up to 3 prefixes and 3 suffixes (2 and 2 on a jewel), a Magic item 1 and 1.</>, <><b>Prefix ve suffix:</b> bir itemin iki mod tarafı. Rare itemde en çok 3 prefix ve 3 suffix olur (jewel'de 2 ve 2); Magic itemde 1 ve 1.</>)}</p>
  <p>{T(<><b>T1, T2…:</b> the tier of a mod. T1 is the best. High tiers need a high item level.</>, <><b>T1, T2…:</b> modun kademesi. T1 en iyisi. Yüksek kademeler yüksek item level ister.</>)}</p>
  <p>{T(<><b>Orb, essence, bone:</b> currency you use on an item. Each one adds, removes or replaces mods. An <b>Omen</b> sits active in your inventory and changes what the next currency does.</>, <><b>Orb, essence, kemik:</b> iteme atılan eşyalar. Her biri mod ekler, siler ya da değiştirir. <b>Omen</b> envanterde açık durur ve bir sonraki eşyanın davranışını değiştirir.</>)}</p>
  <p>{T(<><b>White base:</b> an item with no mods. It's cheap, so if it goes badly you drop it and start on a new one.</>, <><b>Beyaz taban:</b> modsuz item. Ucuzdur; kötü gelirse bırakıp yenisiyle başlanır.</>)}</p>
  {toBuilds && <p>{T(<><b>Where the targets come from:</b> a guide to what buyers usually look for, not live sales data. </>, <><b>Hedefler neye göre:</b> alıcıların genelde ne aradığına göre hazırlanmış bir rehber; canlı satış verisi değil. </>)}<button class="link" onClick={toBuilds}>{T('Builds people play right now (poe.ninja)', 'Şu an oynanan build\'ler (poe.ninja)')}</button></p>}</details>

const Stop = ({ title, children, market }: { title: string; children: ComponentChildren; market: () => void }) => <div class="verdict-box"><p class="lead2">{title}</p><p>{children}</p><button class="chip" onClick={market}>{T('Check price', 'Fiyatına bak')}</button></div>

function Verdict({ item, rating, setTheme, toMarket }: Props) {
  if (!rating) return <div class="verdict-box"><p>{canBeRare(item) ? T('I don\'t have a list of which mods sell on this item type.', 'Bu türde hangi modların satıldığına dair listem yok.') : T('This type can only be Magic: 1 prefix and 1 suffix.', 'Bu tür yalnızca Magic olabilir: 1 prefix ve 1 suffix.')}</p><p class="acts"><button class="chip" onClick={() => toMarket(null)}>{T('Check price', 'Fiyatına bak')}</button></p></div>
  const tone = { great: 'good', good: 'good', ok: 'mid', weak: 'bad', empty: 'mid' }[rating.label]
  return <div class="verdict-box">
    <div class="verdict-top"><b class={`grade ${tone}`}>{gradeName(rating.label)}</b><p>{rating.text}</p><button class="chip" title={T('Opens the page where you can search listings for similar items', 'Benzer itemlerin ilanlarını arayabileceğin ekranı açar')} onClick={() => toMarket(null)}>{T('Check price', 'Fiyatına bak')}</button></div>
    {rating.themes.length > 1 && <div class="themes"><span>{T('For:', 'Kimin için:')}</span>{rating.themes.map((t) => <button class={`chip ${t === rating.theme ? 'on' : ''}`} aria-pressed={t === rating.theme} onClick={() => setTheme(t)}>{THEME_NAME[t]}</button>)}</div>}
  </div>
}

type GoalProps = Props & { id: Choice; mods: ModDef[]; plan: ReturnType<typeof usePlans>[number]; /** Costs in the target boxes, so the unit stays the same as there. */ among: number[]; base: number; setBase: (n: number) => void; fresh: boolean; problems: string[] }
function Goal(p: GoalProps) {
  const { item, mods, plan, problems, id } = p, has = affixes(item)
  const [way, setWay] = useState<'keep' | 'fresh' | null>(null), white = item.rarity === 'Normal'
  const use = p.fresh || white ? 'fresh' : way ?? plan?.better ?? 'keep', route = plan ? plan[use] : null, both = [plan?.keep?.cost ?? 0, plan?.fresh?.cost ?? 0]
  return <section class="goal">
    {mods.map((t) => { const ok = has.some((m) => fits(m.def, t)), low = !ok && has.some((m) => m.def && family(m.def) === family(t)); return <div class={`want ${t.t}`}>
      <i class={`dot ${ok ? 'full' : ''}`} /><span class="text" lang="en">{tidy(t)}</span>
      <span class={`state ${ok ? 'done' : low ? 'low' : ''}`}>{ok ? T('have it', 'var') : low ? T('tier too low', 'kademesi düşük') : T('missing', 'eksik')}</span>{id === 'own' && <button class="add" title={T('Remove from targets', 'Hedeften çıkar')} onClick={() => p.toggle(t)}>✕</button>}</div> })}
    <p class="acts">{id === 'own' ? <><button class="link" onClick={p.toMods}>{T('Add a mod', 'Mod ekle')}</button><button class="link" onClick={() => { p.setTargets([]); p.setChoice('start') }}>{T('Ready-made targets', 'Hazır hedeflere dön')}</button></> : <button class="link" title={T('Makes these mods your own target, so you can add or remove some', 'Bu modları kendi hedefin yapar; ekleyip çıkarabilirsin')} onClick={() => { p.setTargets(mods); p.setChoice('own') }}>{T('Change the mods', 'Modları değiştir')}</button>}</p>
    {problems.map((x) => <p class="warn">{x}</p>)}
    {!problems.length && <>
      {!white && !p.fresh && plan?.fresh && <div class="pickway">
        <p>{use !== plan.better ? T(<>{use === 'keep' ? 'You\'re using this item' : 'You\'re starting from white'}, but <b>{use === 'keep' ? 'starting from white' : 'carrying on with this item'} is cheaper.</b></>, <>{use === 'keep' ? 'Bu itemle yapıyorsun' : 'Beyazdan yapıyorsun'}; <b>{use === 'keep' ? 'beyazdan başlamak' : 'bu itemle devam etmek'} daha ucuz.</b></>) : use === 'fresh' ? T(<><b>Don't waste this item.</b> Start with a white <span lang="en">{item.base}</span>.</>, <><b>Bu itemi harcama,</b> beyaz bir <span lang="en">{item.base}</span> ile başla.</>) : <b>{T('Keep going with this item.', 'Bu itemle devam et.')}</b>}
          <small>{plan.keep ? <>{T('With this item ≈ ', 'Bu itemle ≈ ')}<Cash ex={plan.keep.cost} among={both} />{T(', from white ≈ ', ', beyazdan ≈ ')}<Cash ex={plan.fresh.cost} among={both} /></> : T('There\'s no way to reach the target with this item.', 'Bu itemle hedefe ulaşan bir yol yok.')}</small></p>
        {plan.keep && <button class="chip" onClick={() => setWay(use === 'keep' ? 'fresh' : 'keep')}>{use === 'keep' ? T('Start from white', 'Beyazdan yap') : T('Use this anyway', 'Yine de bununla')}</button>}</div>}
      {plan === undefined ? <p class="hint wait">{T('Working out the steps…', 'Yol hesaplanıyor…')}</p> : !route ? <p class="warn">{use === 'keep' ? T('I couldn\'t find a way to reach the target with this item.', 'Bu itemle hedefe giden bir yol bulamadım.') : T('I couldn\'t find a way to reach this target.', 'Bu hedefe giden bir yol bulamadım.')} <button class="link" onClick={p.toItems}>{T('See all crafting items', 'Tek tek eşyalara bak')}</button></p> : route.stages.length ? <Steps key={use} {...p} route={route} now={use === 'keep' || (white && !p.fresh)} /> : <p class="lead2">{T('Target reached: the item has every mod you want.', 'Hedef tamam: istediğin bütün modlar itemde var.')}</p>}
      {route && route.stages.length > 0 && <Profit route={route} among={p.among} base={p.base} setBase={p.setBase} white={use === 'fresh'} mods={mods} look={() => p.toMarket(mods)} />}
    </>}
  </section>
}

/** The same currency several times in a row becomes one line. */
function pack(stages: Stage[]): (Stage & { n: number })[] {
  const out: (Stage & { n: number })[] = []
  for (const s of stages) { const last = out.at(-1); if (last && s.use && last.use && nameOf(last.use) === nameOf(s.use) && !s.gains.length && !last.gains.length) last.n++; else out.push({ ...s, n: 1 }) }
  return out
}
/** The steps in order, one line each; the open one says what to look for and what to do if it goes wrong. */
export function Steps({ ds, item, lab, route, now, recipe }: { ds: Dataset; item: Item; lab: Lab; route: Route; now: boolean; /** Read as a recipe: not the user's target yet. */ recipe?: boolean }) {
  const { book } = useContext(PriceContext), steps = pack(route.stages), [open, setOpen] = useState<number | null>(0)
  return <>
    <ol class="flow">{steps.map((s, i) => { const on = open === i; return <li class={on ? 'open' : ''}>{s.use ? <>
      <button class="head" aria-expanded={on} onClick={() => setOpen(on ? null : i)}><Art class="ico" a={iconOf(ds, s.use.action)} /><span class="text" lang="en">{nameOf(s.use)}{s.n > 1 && ` ×${s.n}`}</span><span class="num">{s.hit < 0.995 ? T(`${pct(s.hit)} chance`, `${pct(s.hit)} şans`) : T('certain', 'kesin')}</span><i class="chev" /></button>
      {on && <div class="body"><Detail ds={ds} s={s} />
        {!recipe && i === 0 && <p class="else">{T('Then copy the item again and I\'ll tell you the next step based on what you got.', 'Sonra itemi yeniden okut; sıradaki adımı yeni haline göre söylerim.')}</p>}
        {now && i === 0 && canTry(s.use.action, new Set(s.use.omens), item) && <button class="chip" title={T('Doesn\'t touch the real item', 'Gerçek iteme dokunmaz')} onClick={() => lab.run(s.use!.action, new Set(s.use!.omens))}>{T('Try it here first', 'Önce denemede at')}</button>}</div>}</>
      : <p class="body">{T(<>Drop this item and start over with a white <span lang="en">{item.base}</span>.</>, <>Itemi bırak, beyaz bir <span lang="en">{item.base}</span> ile baştan başla.</>)}</p>}</li> })}</ol>
    {!book && <p class="note">{T(`No live trade prices right now. These costs use prices from ${SNAPSHOT_DATE}.`, `Canlı takas fiyatı yok; masraflar ${SNAPSHOT_DATE} fiyatlarıyla hesaplandı.`)}</p>}
  </>
}
/** One step, opened: what you want to see (with its chance), what else is fine, and what to do if something else comes. */
const Detail = ({ ds, s }: { ds: Dataset; s: Stage }) => {
  const miss = s.miss.filter((m) => m.p > 0.04).slice(0, 3), aims = [...s.gains].sort((a, b) => b.p - a.p).slice(0, 4), also = also_(s)
  return <>
    {aims.length > 0 ? <><small class="cap">{aims.length === 1 && aims[0]!.p > 0.995 ? T('It brings', 'Getirdiği mod') : aims.length > 1 ? T('You want one of these', 'Bunlardan biri gelsin') : T('You want this', 'Bu gelsin')}</small>
      <ul class="wish">{aims.map((g) => <li><span class="game-text" lang="en">{tidy(g.target)}</span><b>{g.p < 0.995 ? pct(g.p) : T('certain', 'kesin')}</b></li>)}</ul>{also && <p class="ok">{also}</p>}</> : <p>{purpose(s)}</p>}
    {miss.length > 0 && <><small class="cap">{T('If not', 'Gelmezse')}</small><ul class="else2">{miss.map((m) => <li><span>{m.why === 'junk' && miss.filter((x) => x.why === 'junk').length > 1 ? T('Some other mod, depending on which', 'Başka bir mod, gelene göre') : IF[m.why]} <i>{pct(m.p)}</i></span><b>{m.then && typeof m.then === 'object' && <Art class="ico" a={iconOf(ds, m.then.action)} />}{THEN(m)}</b></li>)}</ul></>}
    <p class="else">{T('One costs ', 'Tanesi ')}<Money ex={s.cost} /></p></>
}
const also_ = (s: Stage): string => s.also === 'any' ? T('Any other mod is fine too, just carry on.', 'Başka mod gelirse de sorun değil, devam et.') : s.also ? T(`Any ${s.also === 'p' ? 'prefix' : 'suffix'} is fine too, just carry on.`, `Herhangi bir ${s.also === 'p' ? 'prefix' : 'suffix'} gelirse de sorun değil, devam et.`) : ''
/** What the step is for, in plain words. */
function purpose(s: Stage): ComponentChildren {
  const n = s.use!.action.name
  if (n === 'Orb of Annulment') return s.use!.omens.includes('Omen of Light') ? T('Removes only the Desecrated mod, so you can use a bone again.', 'Yalnızca Desecrated modu siler, yeniden kemik atabilirsin.') : T('To get rid of a useless mod.', 'İşe yaramayan modu sildirmek için.')
  if (n === 'Fracturing Orb') return T('Locks one of the good mods permanently, so later tries can\'t remove it.', 'İyi modlardan birini kalıcı kilitler; sonraki denemelerde silinmez.')
  if (n === 'Orb of Alchemy') return T('Makes it Rare with 4 mods, which gives you something to work on.', 'Rare yapar ve 4 mod getirir; üstüne çalışacağın zemini hazırlar.')
  if (/Regal/.test(n)) return T('Makes it Rare and opens more mod slots.', 'Rare yapar ve yeni mod yerleri açar.')
  if (/Exalted/.test(n)) return T('Fills a free slot, so the next mod lands on the side you want.', 'Boş yeri doldurur; böylece sonraki mod istediğin tarafa gelir.')
  return T('Makes room for the next step.', 'Sonraki adım için yer hazırlar.')
}
const THEN = (m: Miss): ComponentChildren => (m.why === 'dead' || m.then === null ? T('Start over with a new white base', 'Yeni beyaz tabanla baştan başla') : m.then === 'same' ? T('Use the same one again', 'Aynısını yeniden at') : m.then === 'done' ? T("You're already done", 'Zaten tamam') : <span lang="en">{nameOf(m.then)}</span>)
const IF = { dead: T('The wrong mod gets locked', 'Yanlış mod kilitlenirse'), lost: T('You lose a good mod', 'İyi bir mod silinirse'), nothing: T("It doesn't work", 'İşe yaramazsa'), other: T('Another mod you want comes', 'Aradığın başka bir mod gelirse'), junk: T('Some other mod comes', 'Başka bir mod gelirse'), wrong: T('A different mod goes', 'Başka bir mod silinirse') }

/** Compares the average cost with the price seen on the market. */
function Profit({ route, among, base, setBase, white, mods, look }: { route: Route; among: number[]; base: number; setBase: (n: number) => void; white: boolean; mods: ModDef[]; look: () => void }) {
  const { book } = useContext(PriceContext), [seen, setSeen] = useState(''), [unit, setUnit] = useState<'d' | 'e'>('d')
  const key = mods.map((m) => m.id).join()
  useEffect(() => setSeen(''), [key])
  const rate = unit === 'd' ? book?.divine ?? null : 1, value = rate === null ? 0 : (typed(seen) ?? 0) * rate, gain = value - route.cost
  const num = (s: string) => Math.max(0, typed(s) ?? 0)
  return <div class="profit">
    <div class="pay"><span>{T('Average cost', 'Ortalama masraf')}</span><b>≈ <Cash ex={route.cost} among={among} /></b></div>
    <div class="pay"><label for="seen">{T('Sells for ', 'Satış fiyatı ')}<button class="link" onClick={look}>{T('check price', 'fiyatına bak')}</button></label><span><input id="seen" inputMode="decimal" placeholder="?" value={seen} onInput={(e) => setSeen(e.currentTarget.value)} /><button class="chip" title={T('Switch currency', 'Birimi değiştir')} onClick={() => setUnit(unit === 'd' ? 'e' : 'd')}>{unit === 'd' ? 'Divine' : 'Exalted'}</button></span></div>
    {rate === null && !!typed(seen) && <p class="hint">{T("What a Divine Orb costs isn't known right now. Switch to Exalted.", "Divine Orb'un fiyatı şu anda bilinmiyor. Exalted'a geç.")}</p>}
    {value > 0 && <p class={gain > 0 ? 'win' : 'loss'}>{gain > 0 ? T(<><Cash ex={gain} among={[value]} /> profit on average.{gain < route.cost * 0.3 ? ' That\'s small next to how much luck can swing it.' : ''}</>, <>Ortalama <Cash ex={gain} among={[value]} /> kâr.{gain < route.cost * 0.3 ? ' Şans oynamasının yanında küçük.' : ''}</>) : T(<><Cash ex={-gain} among={[route.cost]} /> loss on average: don't craft it, buying one is cheaper.</>, <>Ortalama <Cash ex={-gain} among={[route.cost]} /> zarar: craftlama, hazırını almak daha ucuz.</>)}</p>}
    <details class="more"><summary>{T('Where does this cost come from?', 'Bu masraf nasıl çıktı?')}</summary><p>{T(<>About {times(route.uses)}{route.bases > 1.5 ? ` and ${whole(route.bases)} white bases` : ''}. This is an average: depending on your luck it can be half of that or three times as much.</>, <>Yaklaşık {times(route.uses)} eşya kullanımı{route.bases > 1.5 ? ` ve ${whole(route.bases)} beyaz taban` : ''}. Bu bir ortalama: şansına göre yarısı da olur, üç katı da.</>)}</p>
      {white && <label>{T('Price of a white base ', 'Beyaz tabanın fiyatı ')}<input inputMode="decimal" value={T(String(base), String(base).replace('.', ','))} onChange={(e) => setBase(num(e.currentTarget.value))} /> Exalted</label>}</details>
  </div>
}

export const WayName = ({ ds, c }: { ds: Dataset; c: Cheapest }) => <><Art class="ico" a={iconOf(ds, c.way.action)} /> <span lang="en">{nameOf(c.way)}</span>{c.way.need && <em title={c.way.need}>{c.way.need.replace(/ \(.*\)$/, '')}</em>}</>
export const Odds = ({ c, tier }: { c: Cheapest; tier?: Tier | undefined }) => <span class="chance"><b title={T(`Chance per use${tier && tier.tier > 1 ? ` to get T${tier.tier} or better` : ''}${c.guess ? '. The game doesn\'t give these odds, so every option counts as equally likely' : ''}`, `${tier && tier.tier > 1 ? `T${tier.tier} veya daha iyisinin tek` : 'Tek'} kullanımda gelme şansı${c.guess ? '. Bu şansı oyun söylemiyor; her seçenek eşit sayıldı' : ''}`)}>{c.guess ? '≈' : ''}{pct(c.p)}</b>{c.one !== null && <small title={T('Price of one try', 'Bir denemenin fiyatı')}><Money ex={c.one} /></small>}</span>
