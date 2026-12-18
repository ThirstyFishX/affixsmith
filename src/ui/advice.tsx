import type { ComponentChildren } from 'preact'
import { useContext, useEffect, useMemo, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { propose, type Cheapest, type Rating } from '../core/advice.ts'
import { affixes, canBeRare, family, type Tier } from '../core/engine.ts'
import { checkTargets } from '../core/goal.ts'
import { SNAPSHOT_DATE } from '../core/price-snapshot.ts'
import type { Reach } from '../core/reach.ts'
import { fits, type Miss, type Route, type Stage, type Use } from '../core/route.ts'
import { canTry } from '../core/simulate.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { THEME_NAME, VALUED, type Theme } from '../core/value.ts'
import { gradeName } from './names.ts'
import { Art, Cash, Money, PriceContext, iconOf, pct, shown } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { useBase, usePlans, withFallback } from './planner.ts'

/** "(22-24)% increased Cast Speed" -> "22-24% increased Cast Speed" */
export const tidy = (m: ModDef) => m.x.replace(/\((-?[\d.]+--?[\d.]+)\)/g, '$1').replace(/\n/g, ' / ')
const NUMBER = /\((-?[\d.]+)-(-?[\d.]+)\)|-?\d[\d.]*/g
/** İki kademenin ortak aralığı: T3 "(42-46)%" ile T1 "(52-57)%" -> "42-57%" */
export function span(low: ModDef, top: ModDef): string {
  const read = (m: ModDef) => [...m.x.matchAll(NUMBER)].map((x) => (x[1] !== undefined ? [Number(x[1]), Number(x[2])] : [Number(x[0]), Number(x[0])])), a = read(low), b = read(top)
  if (low === top || a.length !== b.length || low.x.replace(NUMBER, '#') !== top.x.replace(NUMBER, '#')) return tidy(low)
  let i = -1
  return top.x.replace(NUMBER, () => { i++; const n = [...a[i]!, ...b[i]!], lo = Math.min(...n), hi = Math.max(...n); return lo === hi ? `${lo}` : `${lo}-${hi}` }).replace(/\n/g, ' / ')
}
/** Alıcının kabul edeceği en düşük kademe: aradaki en iyi üç kademe. */
export function floorTier(r: Reach): Tier | null {
  const open = r.fam.tiers.filter((t) => !t.locked && r.ways.has(t.mod))
  return open[Math.min(open.length, Math.min(3, Math.max(1, Math.ceil(open.length * 0.4)))) - 1] ?? null
}
const list = (l: ComponentChildren[]) => l.map((x, i) => <>{i > 0 && (i === l.length - 1 ? ' ya da ' : ', ')}{x}</>)
export const nameOf = (u: Use) => [shown(u.action.name), ...u.omens.map((o) => shown(o).replace('Omen of ', ''))].join(' + ')
/** 1234 -> "1.234", 12.6 -> "13" */
const whole = (n: number) => Math.round(n).toLocaleString('tr-TR')
const times = (n: number) => (n < 1.5 ? '1 kez' : `${whole(n)} kez`)
export type Choice = 'start' | 'good' | 'top' | 'own'

interface Props {
  ds: Dataset; item: Item; actions: Action[]; rating: Rating | null; theme: Theme | null; setTheme: (t: Theme) => void
  choice: Choice; setChoice: (c: Choice) => void
  targets: ModDef[]; toggle: (m: ModDef) => void; setTargets: (t: ModDef[]) => void
  lab: Lab; toMods: () => void; toHow: () => void; toMarket: (mods: ModDef[] | null) => void; toItems: () => void; toBuilds: () => void
}

/** Açılış sekmesi: item ne durumda, neye dönüşürse satar, şimdi ne yapılır. Ayrıntılar dokununca açılır. */
export function AdviceTab(p: Props) {
  const { ds, item, actions, theme, choice, targets } = p, { book, one } = useContext(PriceContext)
  const price = useMemo(() => withFallback(one), [one])
  const sets = useMemo(() => (theme ? propose(ds, item, actions, price, theme) : []), [ds, item, actions, price, theme])
  const [base, setBase] = useBase(item.base)
  const own = targets.length > 0, now: Choice = choice === 'own' || !sets.length ? 'own' : sets.some((s) => s.id === choice) ? choice : sets[0]!.id
  const check = useMemo(() => checkTargets(item, targets, ds), [item, targets, ds])
  const bad = check.problems.length > 0 || check.statuses.some((s) => s.state === 'impossible')
  const all = [...sets.map((s) => ({ id: s.id as Choice, name: s.name, about: s.about, mods: s.targets })), ...(own ? [{ id: 'own' as Choice, name: 'Seninki', about: 'Senin seçtiğin modlar.', mods: bad ? [] : targets }] : [])]
  // Seçili hedef önce hesaplansın
  const order = [...all].sort((a, b) => Number(b.id === now) - Number(a.id === now)), solved = usePlans(item, order.map((s) => s.mods), base, price, `${book?.league}|${book?.at}`)
  const planOf = (id: Choice) => { const i = order.findIndex((s) => s.id === id); return i < 0 ? undefined : solved[i] }
  const costOf = (id: Choice) => { const plan = planOf(id); return plan ? (plan.better === 'keep' ? plan.keep : plan.fresh)?.cost ?? null : undefined }
  const among = all.flatMap((s) => costOf(s.id) ?? [])
  const closed = item.corrupted || item.sanctified || item.mirrored || item.unidentified, set = all.find((s) => s.id === now)
  if (item.rarity === 'Unique') return <Stop title={closed ? 'Bu Unique kilitli (Corrupted ya da Mirrored); değiştirilemez.' : 'Unique itemin modları craft ile değişmez.'} market={() => p.toMarket(null)}>{closed ? 'Değeri, sayılarının ne kadar yüksek geldiğine ve enchantment\'ına bağlı.' : 'Değerini artıran şeyler: Divine Orb ile sayıları yenilemek, soket ve rün, en sonda Vaal Orb.'}</Stop>
  return <>
    <Verdict {...p} />
    {closed && <p class="warn">{item.unidentified ? 'Önce itemi identify et (Scroll of Wisdom).' : <>Bu item kilitli, craft yapılamaz. Aşağıdaki yol aynı tabanın beyazı için. <button class="link" onClick={p.toHow}>Bunun aynısı nasıl yapılır?</button></>}</p>}
    {!theme && !own && <p class="hint">{VALUED.has(item.baseDef!.k) ? '' : 'Bu item türü için hazır hedef listesi yok. '}<button class="link" onClick={p.toMods}>Ne gelebilir?</button> sekmesinden istediğin modları seç, yolu burada çıkarayım.</p>}
    {all.length > 0 && <>
      <h3>Ne kadar iyi olsun?</h3>
      <div class="goals" role="tablist">{all.map((s) => { const c = costOf(s.id); return <button role="tab" aria-selected={s.id === now} class={s.id === now ? 'on' : ''} title={s.about} onClick={() => p.setChoice(s.id)}>
        <b>{s.name}</b><span>{s.id === 'own' && bad ? 'mümkün değil' : c === undefined ? <i class="wait">hesaplanıyor</i> : c === null ? 'yol yok' : <>≈ <Cash ex={c} among={among} /></>}</span></button> })}</div>
      {set && <Goal key={now} {...p} id={now} mods={now === 'own' ? targets : set.mods} plan={planOf(now)} among={among} base={base} setBase={setBase} fresh={closed} problems={now === 'own' ? [...check.problems, ...check.statuses.filter((s) => s.state === 'impossible').map((s) => `${tidy(s.target)}: ${s.why}`)] : []} />}
    </>}
    <details class="more"><summary>Craft bilmiyorum, bunlar ne demek?</summary>
      <p><b>Prefix ve suffix:</b> bir itemin iki mod tarafı. Rare itemde en çok 3 prefix ve 3 suffix olur (jewel'de 2 ve 2); Magic itemde 1 ve 1.</p>
      <p><b>T1, T2…:</b> modun kademesi. T1 en iyisi. Yüksek kademeler yüksek item level ister.</p>
      <p><b>Orb, essence, kemik:</b> iteme atılan eşyalar. Her biri mod ekler, siler ya da değiştirir. <b>Omen</b> envanterde açık durur ve bir sonraki eşyanın davranışını değiştirir.</p>
      <p><b>Beyaz taban:</b> modsuz item. Ucuzdur; kötü gelirse bırakıp yenisiyle başlanır.</p>
      <p><b>Hedefler neye göre:</b> alıcıların genelde ne aradığına göre hazırlanmış bir rehber; canlı satış verisi değil. <button class="link" onClick={p.toBuilds}>Şu an oynanan build'ler (poe.ninja)</button></p></details>
  </>
}

const Stop = ({ title, children, market }: { title: string; children: ComponentChildren; market: () => void }) => <div class="verdict-box"><p class="lead2">{title}</p><p>{children}</p><button class="chip" onClick={market}>Fiyatına bak</button></div>

function Verdict({ item, rating, setTheme, toMarket }: Props) {
  if (!rating) return <div class="verdict-box"><p>{canBeRare(item) ? 'Bu türde hangi modların satıldığına dair listem yok.' : 'Bu tür yalnızca Magic olabilir: 1 prefix ve 1 suffix.'}</p><p class="acts"><button class="chip" onClick={() => toMarket(null)}>Fiyatına bak</button></p></div>
  const tone = { great: 'good', good: 'good', ok: 'mid', weak: 'bad', empty: 'mid' }[rating.label]
  return <div class="verdict-box">
    <div class="verdict-top"><b class={`grade ${tone}`}>{gradeName(rating.label)}</b><p>{rating.text}</p><button class="chip" title="Benzer itemlerin ilanlarını arayabileceğin ekranı açar" onClick={() => toMarket(null)}>Fiyatına bak</button></div>
    {rating.themes.length > 1 && <div class="themes"><span>Kimin için:</span>{rating.themes.map((t) => <button class={`chip ${t === rating.theme ? 'on' : ''}`} aria-pressed={t === rating.theme} onClick={() => setTheme(t)}>{THEME_NAME[t]}</button>)}</div>}
  </div>
}

type GoalProps = Props & { id: Choice; mods: ModDef[]; plan: ReturnType<typeof usePlans>[number]; /** Hedef kutularındaki masraflar; birim onlarla aynı kalsın. */ among: number[]; base: number; setBase: (n: number) => void; fresh: boolean; problems: string[] }
function Goal(p: GoalProps) {
  const { item, mods, plan, problems, id } = p, has = affixes(item)
  const [way, setWay] = useState<'keep' | 'fresh' | null>(null), white = item.rarity === 'Normal'
  const use = p.fresh || white ? 'fresh' : way ?? plan?.better ?? 'keep', route = plan ? plan[use] : null, both = [plan?.keep?.cost ?? 0, plan?.fresh?.cost ?? 0]
  return <section class="goal">
    {mods.map((t) => { const ok = has.some((m) => fits(m.def, t)), low = !ok && has.some((m) => m.def && family(m.def) === family(t)); return <div class={`want ${t.t}`}>
      <i class={`dot ${ok ? 'full' : ''}`} /><span class="text" lang="en">{tidy(t)}</span>
      <span class={`state ${ok ? 'done' : low ? 'low' : ''}`}>{ok ? 'var' : low ? 'kademesi düşük' : 'eksik'}</span>{id === 'own' && <button class="add" title="Hedeften çıkar" onClick={() => p.toggle(t)}>✕</button>}</div> })}
    <p class="acts">{id === 'own' ? <><button class="link" onClick={p.toMods}>Mod ekle</button><button class="link" onClick={() => { p.setTargets([]); p.setChoice('start') }}>Hazır hedeflere dön</button></> : <button class="link" title="Bu modları kendi hedefin yapar; ekleyip çıkarabilirsin" onClick={() => { p.setTargets(mods); p.setChoice('own') }}>Modları değiştir</button>}</p>
    {problems.map((x) => <p class="warn">{x}</p>)}
    {!problems.length && <>
      {!white && !p.fresh && plan?.fresh && <div class="pickway">
        <p>{use !== plan.better ? <>{use === 'keep' ? 'Bu itemle yapıyorsun' : 'Beyazdan yapıyorsun'}; <b>{use === 'keep' ? 'beyazdan başlamak' : 'bu itemle devam etmek'} daha ucuz.</b></> : use === 'fresh' ? <><b>Bu itemi harcama,</b> beyaz bir <span lang="en">{item.base}</span> ile başla.</> : <b>Bu itemle devam et.</b>}
          <small>{plan.keep ? <>Bu itemle ≈ <Cash ex={plan.keep.cost} among={both} />, beyazdan ≈ <Cash ex={plan.fresh.cost} among={both} /></> : 'Bu itemle hedefe ulaşan bir yol yok.'}</small></p>
        {plan.keep && <button class="chip" onClick={() => setWay(use === 'keep' ? 'fresh' : 'keep')}>{use === 'keep' ? 'Beyazdan yap' : 'Yine de bununla'}</button>}</div>}
      {plan === undefined ? <p class="hint wait">Yol hesaplanıyor…</p> : !route ? <p class="warn">{use === 'keep' ? 'Bu itemle hedefe giden bir yol bulamadım.' : 'Bu hedefe giden bir yol bulamadım.'} <button class="link" onClick={p.toItems}>Tek tek eşyalara bak</button></p> : route.stages.length ? <Steps key={use} {...p} route={route} now={use === 'keep' || (white && !p.fresh)} /> : <p class="lead2">Hedef tamam: istediğin bütün modlar itemde var.</p>}
      {route && route.stages.length > 0 && <Profit route={route} among={p.among} base={p.base} setBase={p.setBase} white={use === 'fresh'} mods={mods} look={() => p.toMarket(mods)} />}
    </>}
  </section>
}

/** Ardışık aynı eşyalar tek satırda toplanır. */
function pack(stages: Stage[]): (Stage & { n: number })[] {
  const out: (Stage & { n: number })[] = []
  for (const s of stages) { const last = out.at(-1); if (last && s.use && last.use && nameOf(last.use) === nameOf(s.use) && !s.gains.length && !last.gains.length) last.n++; else out.push({ ...s, n: 1 }) }
  return out
}
/** İlk adım tam açık, kalanlar tek satır. */
export function Steps({ ds, item, lab, route, now, recipe }: { ds: Dataset; item: Item; lab: Lab; route: Route; now: boolean; /** Tarif olarak okunuyor; henüz kullanıcının hedefi değil. */ recipe?: boolean }) {
  const { book } = useContext(PriceContext), steps = pack(route.stages), [first, ...rest] = steps, [open, setOpen] = useState<number | null>(null), u = first!.use
  return <>
    <div class="do">
      <h4>{recipe ? 'İlk adım' : 'Şimdi bunu yap'}</h4>
      {u ? <><div class="use"><Art class="ico cell" a={iconOf(ds, u.action)} /><span class="text"><b class="game-text gold" lang="en">{shown(u.action.name)}{first!.n > 1 && ` ×${first!.n}`}</b>{u.omens.map((o) => <small class="omen" lang="en"><Art class="ico" a={ds.currencies[o]?.a} />{shown(o)}</small>)}</span><Money ex={first!.cost} /></div>
        <Detail s={first!} />
        {!recipe && <p class="else">Sonra itemi yeniden kopyala (Ctrl+Alt+C); sıradaki adımı yeni haline göre söylerim.</p>}
        {now && canTry(u.action, new Set(u.omens), item) && <button class="chip" title="Gerçek iteme dokunmaz" onClick={() => lab.run(u.action, new Set(u.omens))}>Önce denemede at</button>}</>
      : <p>Itemi bırak, beyaz bir <span lang="en">{item.base}</span> ile baştan başla.</p>}
    </div>
    {rest.length > 0 && <><h4>Tutarsa sıradakiler</h4><ol class="next">{rest.map((s, i) => <li>{s.use ? <>
      <button aria-expanded={open === i} class={open === i ? 'open' : ''} onClick={() => setOpen(open === i ? null : i)}><Art class="ico" a={iconOf(ds, s.use.action)} /><span class="text" lang="en">{nameOf(s.use)}{s.n > 1 && ` ×${s.n}`}</span><span class="num">{s.hit < 0.995 ? `${pct(s.hit)} şans` : 'kesin'}</span><i class="chev" /></button>
      {open === i && <div class="body"><Detail s={s} /><p class="else">Bir tanesi <Money ex={s.cost} /></p></div>}</> : <p>Itemi bırak, yeni beyaz tabanla başla.</p>}</li>)}</ol></>}
    {!book && <p class="note">Canlı takas fiyatı yok; masraflar {SNAPSHOT_DATE} fiyatlarıyla hesaplandı.</p>}
  </>
}
const Detail = ({ s }: { s: Stage }) => {
  const miss = s.miss.filter((m) => m.p > 0.04).slice(0, 3)
  return <><p>{purpose(s)}</p>{[...new Set(miss.map((m) => m.why))].slice(0, 2).map((w) => <p class="else">{otherwise(miss.filter((m) => m.why === w))}</p>)}</>
}
/** Adımın amacı, düz Türkçe. */
function purpose(s: Stage): ComponentChildren {
  const n = s.use!.action.name, aim = [...s.gains].sort((a, b) => b.p - a.p).slice(0, 4)
  const also = s.also === 'any' ? 'Başka bir mod gelirse de devam edilir.' : s.also ? `Herhangi bir ${s.also === 'p' ? 'prefix' : 'suffix'} gelirse de devam edilir.` : ''
  if (aim.length) return <>{aim.length === 1 && aim[0]!.p > 0.995 ? 'Kesin getirir: ' : 'Aradığın: '}{list(aim.map((g) => <span class="game-text" lang="en">{tidy(g.target)}{g.p < 0.995 && <i> {pct(g.p)}</i>}</span>))}. {also}</>
  if (n === 'Orb of Annulment') return s.use!.omens.includes('Omen of Light') ? 'Yalnızca Desecrated modu siler, yeniden kemik atabilirsin.' : 'İşe yaramayan modu sildirmek için.'
  if (n === 'Fracturing Orb') return 'İyi modlardan birini kalıcı kilitler; sonraki denemelerde silinmez.'
  if (n === 'Orb of Alchemy') return 'Rare yapar ve 4 mod getirir; üstüne çalışacağın zemini hazırlar.'
  if (/Regal/.test(n)) return 'Rare yapar ve yeni mod yerleri açar.'
  if (/Exalted/.test(n)) return 'Boş yeri doldurur; böylece sonraki mod istediğin tarafa gelir.'
  return 'Sonraki adım için yer hazırlar.'
}
const THEN = (m: Miss): ComponentChildren => (m.then === null ? 'itemi bırak, yeni beyaz tabanla başla' : m.then === 'same' ? 'aynısını tekrar at' : m.then === 'done' ? 'zaten tamam' : <><span lang="en">{nameOf(m.then)}</span> at</>)
const IF = { lost: 'İyi bir mod silinirse', nothing: 'İşe yaramazsa', other: 'Aradıklarından başka biri gelirse', junk: 'Başka mod gelirse' }
/** Aynı sebepten birkaç sonuç varsa tek satırda: hangisinin olduğunu yeni kopya belli eder. */
function otherwise(l: Miss[]): ComponentChildren {
  const m = l[0]!
  if (m.why === 'dead') return <>Yanlış mod kilitlenirse ({pct(m.p)}): item biter, baştan başla.</>
  return l.length === 1 ? <>{IF[m.why]} ({pct(m.p)}): {THEN(m)}.</> : <>{IF[m.why]}, gelen moda göre: {l.map((x, i) => <>{i > 0 && ' ya da '}{THEN(x)} ({pct(x.p)})</>)}.</>
}

/** Ortalama masraf ile pazarda görülen fiyatı karşılaştırır. */
function Profit({ route, among, base, setBase, white, mods, look }: { route: Route; among: number[]; base: number; setBase: (n: number) => void; white: boolean; mods: ModDef[]; look: () => void }) {
  const { book } = useContext(PriceContext), [seen, setSeen] = useState(''), [unit, setUnit] = useState<'d' | 'e'>('d')
  const key = mods.map((m) => m.id).join()
  useEffect(() => setSeen(''), [key])
  const value = Number(seen.replace(',', '.')) * (unit === 'd' ? book?.divine ?? 150 : 1), gain = value - route.cost
  const num = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0)
  return <div class="profit">
    <div class="pay"><span>Ortalama masraf</span><b>≈ <Cash ex={route.cost} among={among} /></b></div>
    <div class="pay"><label for="seen">Satış fiyatı <button class="link" onClick={look}>fiyatına bak</button></label><span><input id="seen" inputMode="decimal" placeholder="?" value={seen} onInput={(e) => setSeen(e.currentTarget.value)} /><button class="chip" title="Birimi değiştir" onClick={() => setUnit(unit === 'd' ? 'e' : 'd')}>{unit === 'd' ? 'Divine' : 'Exalted'}</button></span></div>
    {value > 0 && <p class={gain > 0 ? 'win' : 'loss'}>{gain > 0 ? <>Ortalama <Cash ex={gain} among={[value]} /> kâr.{gain < route.cost * 0.3 ? ' Şans oynamasının yanında küçük.' : ''}</> : <>Ortalama <Cash ex={-gain} among={[route.cost]} /> zarar: craftlama, hazırını almak daha ucuz.</>}</p>}
    <details class="more"><summary>Bu masraf nasıl çıktı?</summary><p>Yaklaşık {times(route.uses)} eşya kullanımı{route.bases > 1.5 ? ` ve ${whole(route.bases)} beyaz taban` : ''}. Bu bir ortalama: şansına göre yarısı da olur, üç katı da.</p>
      {white && <label>Beyaz tabanın fiyatı <input inputMode="decimal" value={String(base).replace('.', ',')} onChange={(e) => setBase(num(e.currentTarget.value))} /> Exalted</label>}</details>
  </div>
}

export const WayName = ({ ds, c }: { ds: Dataset; c: Cheapest }) => <><Art class="ico" a={iconOf(ds, c.way.action)} /> <span lang="en">{nameOf(c.way)}</span>{c.way.need && <em title={c.way.need}>{c.way.need.replace(/ \(.*\)$/, '')}</em>}</>
export const Odds = ({ c, tier }: { c: Cheapest; tier?: Tier | undefined }) => <span class="chance"><b title={`${tier && tier.tier > 1 ? `T${tier.tier} veya daha iyisinin tek` : 'Tek'} kullanımda gelme şansı${c.guess ? '. Well of Souls şansını oyun söylemiyor; her seçenek eşit sayıldı' : ''}`}>{c.guess ? '≈' : ''}{pct(c.p)}</b>{c.one !== null && <small title="Bir denemenin fiyatı"><Money ex={c.one} /></small>}</span>
