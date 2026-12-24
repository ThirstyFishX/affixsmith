import type { ComponentChildren } from 'preact'
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { cheapestWay } from '../core/advice.ts'
import { answerFor, bareOf, extras, forget, higher, isDone, isEdited, jobOf, keyOf, kindOfLine, lockText, lookAt, makesRoom, putBack, putOn, removers, startEdit, takeOff, type Answer, type Ask, type Edit, type Extra, type LineKind, type Look, type RowState, type Tool, unpriced } from '../core/change.ts'
import { slots, tiersOf } from '../core/engine.ts'
import { checkTargets } from '../core/goal.ts'
import { T } from '../core/lang.ts'
import { rollOf } from '../core/origin.ts'
import { reachAll } from '../core/reach.ts'
import type { Route } from '../core/route.ts'
import { typed } from '../core/scrub.ts'
import { canTry } from '../core/simulate.ts'
import { atLeast, isSkill } from '../core/skill.ts'
import { resolveSockets } from '../core/sockets.ts'
import { finder } from '../core/turkish-names.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { VALUED } from '../core/value.ts'
import { Odds, Steps, WayName, floorTier, nameOf, span, tidy } from './advice.tsx'
import { Block, Card, Facts, Figure, Line, RANGE_HEAD, Rolls, Stale, TIER_HEAD, aboutOf, flagsOf, hiddenMod, levelOf, spanLabel, spanTip, sureOf, tagOf, tipOf } from './card.tsx'
import { Art, Cash, EvenOdds, Pips, Price, PriceContext, Rule, Skill, auraOf, clean, flat, iconOf, pct, side } from './parts.tsx'
import { Well, type Lab } from './plan.tsx'
import { useBase, usePlan, withFallback } from './planner.ts'
import { Ways } from './reach.tsx'

interface Props {
  ds: Dataset; item: Item; actions: Action[]; lab: Lab; trial: boolean
  /** Kept outside: it has to outlive a look at another tab and the next copy of the item. */
  edit: Edit | null; setEdit: (e: Edit | null) => void
  toMarket: (mods: ModDef[] | null) => void; toSockets: () => void; toItems: (group: Action['group']) => void
}
/** Where a mod is being picked for. at: the mod on the item it goes in place of, was: the new mod it goes in place of, from: shows the higher tiers of this one first. */
interface Pick { side: Affix; at: string | null; was: ModDef | null; from: ModDef | null }
/** What stands under the card: the list to pick a mod from, the answer about a line, or something else that can be done. null: the way to the changes. */
type Below = { pick: Pick } | { say: Answer } | { extra: Extra } | null

/** The item as a workbench: take mods off, put others on, and read below how that is done, or why it can't be. */
export function MakeTab(p: Props) {
  const { ds, item, actions, lab, setEdit } = p, e = useMemo(() => p.edit ?? startEdit(item), [p.edit, item])
  const look = useMemo(() => lookAt(item, e), [item, e]), [open, setOpen] = useState<string | null>(null), [below, setBelow] = useState<Below>(null)
  const under = useRef<HTMLDivElement>(null), edited = isEdited(p.edit), hidden = item.mods.find((m) => m.pending && m.desecrated)
  const show = (b: Below) => { setBelow(b); setOpen(null) }, who = useMemo(() => JSON.stringify([item.name, item.base, item.corrupted, item.sanctified, item.mirrored, item.mods.map((m) => [m.lines, m.fractured, m.pending])]), [item])
  useEffect(() => show(null), [who]) // what was said about the last item isn't true for this one
  // The answer comes under the card, which can be taller than the window: bring it into view when it changes, but not when the tab opens
  const stamp = JSON.stringify([below, p.edit?.gone, p.edit?.add.map((a) => a.mod.id)]), first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } if (below || edited) requestAnimationFrame(() => bring(under.current)) }, [stamp])
  const change = (x: Edit, then: Below = null) => { setEdit(isEdited(x) ? x : null); show(then) }
  const swapFor = (m: ItemMod): Pick => ({ side: m.affix!, at: keyOf(m), was: null, from: m.def })
  /** A press on one of the buttons of a line. */
  const on = (kind: LineKind, mod: ItemMod | null, lines: string[], ask: Ask) => {
    const say = answerFor(item, actions, kind, mod, lines, ask)
    if (say || !mod) { if (say) show({ say }); return }
    change(takeOff(e, mod), ask === 'swap' ? { pick: swapFor(mod) } : null)
  }
  return <>
    <Bench {...p} e={e} look={look} open={open} setOpen={setOpen} on={on} back={(m) => change(putBack(e, m))} drop={(m) => change(forget(e, m))} pick={(x) => show({ pick: x })} swapFor={swapFor} extra={(id) => show({ extra: id })} now={below && 'extra' in below ? below.extra : null} />
    <div class="mk-under" ref={under}>
      {hidden && <><Well key={item.mods.indexOf(hidden)} ds={ds} mod={hidden} lab={lab} title={T(`Unrevealed ${side(hidden.affix)}`, `Kapalı ${side(hidden.affix)}`)} /><p class="mk-hint">{T('Reveal this one first. After that you can change the other mods.', 'Önce bunu aç. Sonra öbür modları değiştirebilirsin.')}</p></>}
      {below && 'pick' in below ? !hidden && <Picker key={`${below.pick.side}${below.pick.at}${below.pick.was?.id}`} {...p} e={e} of={below.pick} onPick={(m) => change(putOn(e, m, below.pick.at, below.pick.was))} onClose={() => setBelow(null)} />
        : <>
          {below && ('say' in below ? <Say ds={ds} item={item} lab={lab} a={below.say} close={() => setBelow(null)} /> : <More key={below.extra} {...p} id={below.extra} close={() => setBelow(null)} />)}
          {hidden ? null : edited ? <Result {...p} e={e} look={look} /> : !below && <p class="mk-hint">{lockText(item) ?? T('Press a mod to remove or replace it, or a free place to add one. How to do it comes up here.', 'Bir modu kaldırmak ya da değiştirmek için üstüne, yeni mod eklemek için boş yere bas. Nasıl yapılacağı burada çıkar.')}</p>}
        </>}
    </div>
  </>
}
/** Scrolls only as far as needed, so that the top of the answer can be read. */
function bring(el: HTMLElement | null): void {
  const box = el?.closest('.scroll')
  if (!el || !box) return
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top, room = box.clientHeight
  if (top > room * 0.55) box.scrollBy({ top: top - room * 0.3, behavior: 'smooth' })
}

const WORD: Record<Ask, string> = { remove: T('Remove', 'Kaldır'), swap: T('Replace', 'Değiştir'), value: T('Reroll value', 'Değerini yenile') }
const ASKS: Ask[] = ['remove', 'swap', 'value']
const EXTRA: Record<Extra, string> = { socket: T('Sockets and runes', 'Socket ve rune'), quality: T('Quality', 'Quality'), value: T('Values', 'Değerler'), anoint: 'Anoint', corrupt: 'Vaal' }
type Press = [label: string, press: () => void, tone?: string]

/** The card of the item, every line of it a button. */
function Bench({ ds, item, actions, trial, e, look, open, setOpen, on, back, drop, pick, swapFor, extra, now }: Props & {
  e: Edit; look: Look; open: string | null; setOpen: (k: string | null) => void; on: (kind: LineKind, mod: ItemMod | null, lines: string[], ask: Ask) => void
  back: (m: ItemMod) => void; drop: (m: ModDef) => void; pick: (p: Pick) => void; swapFor: (m: ItemMod) => Pick; extra: (id: Extra) => void; now: Extra | null
}) {
  const sk = useMemo(() => resolveSockets(ds, item), [item, ds]), worn = (sk.options[0] ?? []).map((a) => a.n), tiers = useMemo(() => tiersOf(ds, item), [ds, item]), other = useMemo(() => extras(item, actions), [item, actions])
  const s = slots(item), x = (k: string) => ({ open: open === k, press: () => setOpen(open === k ? null : k) })
  const acts = (list: Press[]) => <div class="mk-acts">{list.map(([l, f, tone]) => <button class={`chip ${tone ?? ''}`} onClick={f}>{l}</button>)}</div>
  const asks = (kind: LineKind, mod: ItemMod | null, lines: string[]): Press[] => ASKS.map((a): Press => [WORD[a], () => on(kind, mod, lines, a), a === 'remove' ? 'cut' : ''])
  /** A line that isn't a prefix or a suffix. */
  const plain = (kind: LineKind, look_: string, l: string, i: number, mod: ItemMod | null = null) => {
    const k = `${kind}${i}${l}`, [label, tip] = tagOf(look_, item.corrupted), ranged = look_ === 'unique' || look_ === 'implicit'
    return <div class="mk-row">{kind === 'skill' ? <button class="mk-skill" aria-expanded={open === k} onClick={x(k).press}><Skill ds={ds} line={clean(l)} sockets={atLeast(l)} /></button>
      : <Line kind={look_} lines={[l]} label={label || (ranged ? spanLabel([l], look_ === 'unique' && sureOf(item)) : '')} tip={label ? tip : spanTip([l], tip)} roll={look_ === 'rune' || look_ === 'enchant' ? [] : rollOf([l])} x={x(k)} />}
      {open === k && acts(asks(kind, mod, [l]))}</div>
  }
  const tag = (t: string) => <span class="came mk-tag" lang={T('en', 'tr')}>{t}</span>
  const row = ({ mod: m, state }: { mod: ItemMod; state: RowState }, i: number) => {
    const k = `m${i}`, tier = m.def ? tiers.get(m.def) : undefined, swapped = e.add.some((a) => a.at === keyOf(m))
    return <div class={`mk-row ${state}`}>
      <Line kind={m.pending ? 'unrevealed' : auraOf(m) || 'explicit'} lines={hiddenMod(m)} affix={m.affix} label={levelOf(m, tier?.tier)} tip={tipOf(m, tier)} roll={rollOf(m.lines)} x={x(k)}
        came={tag(state === 'gone' ? T('goes', 'gidecek') : state === 'new' ? T('in', 'geldi') : state === 'loose' && !m.pending ? T('extra', 'fazlalık') : '')} />
      {open === k && acts(state === 'gone' ? [[T('Undo', 'Geri al'), () => back(m)], ...(swapped ? [] : [[T('Pick one for its place', 'Yerine mod seç'), () => pick(swapFor(m))] as Press])]
        : [...(state === 'loose' && !m.pending ? [[T('Keep it', 'Kalsın'), () => back(m)] as Press] : []), ...asks('mod', m, m.lines)])}</div>
  }
  const ghost = ({ mod: d, lost }: Look['missing'][number]) => {
    const k = `g${d.id}`, t = tiers.get(d), at = e.add.find((a) => a.mod === d)?.at ?? null
    return <div class={`mk-row ghost ${lost ? 'lost' : ''}`}>
      <Line kind="explicit" lines={tidy(d).split(' / ')} affix={d.t} label={`${d.t === 'p' ? 'P' : 'S'}${t?.tier ?? '★'}`} tip={flat(d)} came={tag(lost ? T('lost', 'gitti') : T('new', 'yeni'))} x={x(k)} />
      {open === k && acts([[lost ? T("I don't need it", 'Gelmese de olur') : T('Take it back', 'Vazgeç'), () => drop(d), 'cut'], [T('Pick another one', 'Başka mod seç'), () => pick({ side: d.t!, at, was: d, from: null })]])}</div>
  }
  const of = (a: Affix) => <>
    {look.rows.map((r, i) => (r.mod.affix === a ? row(r, i) : null))}
    {look.missing.filter((m) => m.mod.t === a).map(ghost)}
    {look.free[a] > 0 && <button class={`mk-add ${a}`} lang={T('en', 'tr')} onClick={() => pick({ side: a, at: null, was: null, from: null })}><i>+</i>{a === 'p' ? T('Add a prefix', 'Prefix ekle') : T('Add a suffix', 'Suffix ekle')}<small>{T(`${look.free[a]} free`, `${look.free[a]} yer boş`)}</small></button>}</>
  const lines = (f: (m: ItemMod) => boolean) => item.mods.filter(f).flatMap((m) => m.lines.map((l) => [m, l] as const)), implicits = lines((m) => m.kind === 'implicit'), unique = lines((m) => !m.affix && m.kind !== 'implicit')
  return <section class="card make">
    <Card title={item.name} rarity={item.name === item.base ? '' : item.rarity} sub={item.base} tall={item.baseDef!.z[1]} kinds={look.rows.map((r) => auraOf(r.mod))} flags={flagsOf(item)}
      figure={<Figure ds={ds} def={item.baseDef} base={item.base} name={item.name} rarity={item.rarity} sockets={sk.total} worn={worn} unsure={item.runes.length > 0 && !worn.length} />}
      facts={<><Facts a={aboutOf(item, sk.total)} />{trial && <Stale item={item} />}</>}
      under={other.length > 0 && <div class="mk-more" lang={T('en', 'tr')}>{other.map((o) => <button class={`chip ${now === o.id ? 'on' : ''}`} aria-pressed={now === o.id} onClick={() => extra(o.id)}>{EXTRA[o.id]}</button>)}</div>}>
      {implicits.length + item.extras.length + item.runes.length > 0 && <Block>
        {implicits.map(([m, l], i) => plain('implicit', 'implicit', l, i, m))}
        {item.extras.map((l, i) => plain(kindOfLine(l), isSkill(l) ? 'skill' : 'enchant', l, i))}
        {item.runes.map((l, i) => plain('rune', 'rune', l, i))}</Block>}
      <Block head={look.rows.length ? TIER_HEAD(false) : unique.length && item.detailed && !item.corrupted ? RANGE_HEAD : undefined}>
        {item.rarity === 'Unique' && !item.corrupted && <Rolls of={rollOf(unique.map(([, l]) => l))} />}
        {look.max.p + look.max.s > 0 && <div class="slots"><Pips s={s.p} label="Prefix" later={Math.max(0, look.max.p - s.p.max)} /><Rule /><Pips s={s.s} label="Suffix" later={Math.max(0, look.max.s - s.s.max)} /></div>}
        {unique.map(([m, l], i) => plain('unique', 'unique', l, i, m))}
        {of('p')}{of('s')}
        {look.max.p + look.max.s === 0 && !unique.length && <p class="hint">{T('This item has no places for mods.', 'Bu itemde mod yeri yok.')}</p>}
      </Block>
    </Card>
  </section>
}

// ---------------------------------------------------------------- picking a mod

function Picker({ ds, item, actions, e, of, onPick, onClose }: Props & { e: Edit; of: Pick; onPick: (m: ModDef) => void; onClose: () => void }) {
  const { one } = useContext(PriceContext), price = useMemo(() => withFallback(one), [one]), [q, setQ] = useState(''), [open, setOpen] = useState<string | null>(null), [max, setMax] = useState(30)
  const shut = lockText(item), tiers = useMemo(() => tiersOf(ds, item), [ds, item])
  const list = useMemo(() => {
    const keep = [...e.keep, ...e.add.map((a) => a.mod)].filter((m) => m !== of.was)
    return shut ? [] : reachAll(ds, bareOf(item, e), actions).filter((r) => r.fam.affix === of.side).map((r) => {
      const lead = r.fam.tiers[0]!.mod, clash = keep.find((k) => k.g.some((g) => lead.g.includes(g))), floor = floorTier(r), top = r.fam.tiers.find((t) => !t.locked && r.ways.has(t.mod)) ?? null
      return { r, floor, top, best: floor ? cheapestWay(r, floor.mod, price) : null, no: clash ? T(`the item already has a mod of this type: ${tidy(clash)}`, `itemde bu türden bir mod zaten var: ${tidy(clash)}`) : r.state === 'never' ? r.why : null }
    })
  }, [ds, item, e, actions, price, of])
  const find = useMemo(() => finder(q), [q]), hits = list.filter(({ r }) => find.empty || find(r.fam.label, ...r.fam.tags)), valued = VALUED.has(item.baseDef!.k)
  const can = hits.filter((x) => !x.no).sort((a, b) => (valued ? b.r.worth.stars - a.r.worth.stars : 0) || (a.best?.ex ?? 1e9) - (b.best?.ex ?? 1e9)), not = hits.filter((x) => x.no)
  const own = of.from && list.find(({ r }) => r.fam.tiers.some((t) => t.mod === of.from)), up = own ? higher(own.r.fam.tiers.filter((t) => own.r.ways.has(t.mod)), of.from) : []
  const row = (x: typeof list[number]) => {
    const { fam } = x.r, on = open === fam.key
    return <div class={`fam ${fam.affix} ${x.no ? 'off' : ''} ${on ? 'open' : ''}`}>
      <button class="head" aria-expanded={on} disabled={!!x.no} onClick={() => setOpen(on ? null : fam.key)}>
        <span class="text"><span class="game-text" lang="en">{x.top && x.floor ? span(x.floor.mod, x.top.mod) : fam.label}</span><small>{x.no ?? (x.best && <WayName ds={ds} c={x.best} />)}</small></span>
        {!x.no && x.best && <Odds c={x.best} tier={x.floor ?? undefined} />}</button>
      {on && <div class="mk-tiers"><small class="cap">{T('Which tier? Better ones count too.', 'Hangi kademe? Daha iyisi gelirse o da sayılır.')}</small>{fam.tiers.map((t) => {
        const c = x.r.ways.has(t.mod) && !t.locked ? cheapestWay(x.r, t.mod, price) : null
        return <Tier n={t.tier} mod={t.mod} off={!c} right={t.locked ? T(`needs item level ${t.mod.l}`, `item level ${t.mod.l} ister`) : c ? pct(c.p) : ''} on={() => onPick(t.mod)} /> })}</div>}
    </div>
  }
  const name = side(of.side).toLowerCase()
  return <section class="mk-pick">
    <div class="mk-top"><h3>{of.at || of.was ? T(`Pick the new ${name}`, `Yeni ${name} seç`) : T(`Pick a ${name} to add`, `Eklenecek ${name} seç`)}</h3><button class="chip" onClick={onClose}>{T('Cancel', 'Vazgeç')}</button></div>
    {shut ? <p class="warn">{shut}</p> : <>
      {up.length > 0 && <div class="mk-up"><small class="cap">{T('The same mod, higher tier', 'Aynı modun daha yüksek kademesi')}</small>{up.slice(0, 4).map((m) => <Tier n={tiers.get(m)?.tier ?? null} mod={m} on={() => onPick(m)} />)}</div>}
      <div class="tools"><input type="search" placeholder={T('Search mods: life, fire res, attack…', 'Mod ara: life, fire res, attack…')} value={q} onInput={(x) => setQ(x.currentTarget.value)} /></div>
      <EvenOdds ds={ds} item={item} />
      {can.slice(0, max).map(row)}
      {can.length > max && <button class="link" onClick={() => setMax(max + 60)}>{T('Show more', 'Devamını göster')} ({can.length - max})</button>}
      {!can.length && !not.length && <p class="empty">{T('No mods match your search.', 'Aramana uyan mod yok.')}</p>}
      {not.length > 0 && <details class="more" open={!can.length}><summary>{T(`Not possible on this item (${not.length})`, `Bu iteme gelmeyenler (${not.length})`)}</summary>{not.map(row)}</details>}</>}
  </section>
}
const Tier = ({ n, mod, off = false, right, on }: { n: number | null; mod: ModDef; off?: boolean; right?: string; on: () => void }) => <button class="mk-tier" disabled={off} onClick={on}><b>T{n ?? '★'}</b><span class="game-text" lang="en">{flat(mod)}</span>{right !== undefined && <small>{right}</small>}</button>

// ---------------------------------------------------------------- answers

const Head = ({ tone, title, children, close }: { tone: 'yes' | 'maybe' | 'no'; title: ComponentChildren; children?: ComponentChildren; close?: (() => void) | undefined }) => <div class={`mk-say ${tone}`}><i aria-hidden="true">{tone === 'yes' ? '✓' : tone === 'no' ? '✕' : '!'}</i><div><b>{title}</b>{children}</div>{close && <button class="mk-x" title={T('Close', 'Kapat')} aria-label={T('Close', 'Kapat')} onClick={close}>✕</button>}</div>

/** One thing to use: what it does, what it costs, and a try. */
function ToolRow({ ds, item, lab, t, text, right }: { ds: Dataset; item: Item; lab: Lab; t: Tool; text?: ComponentChildren; right?: ComponentChildren }) {
  const can = !t.out.blocked && canTry(t.action, new Set(t.omens), item)
  return <div class={`way mk-tool ${t.out.blocked ? 'off' : ''}`}><Art class="ico cell" a={iconOf(ds, t.action)} /><span class="text"><span class="game-text gold" lang="en">{nameOf(t)}</span><small>{text ?? (t.out.blocked ? T(`Not now: ${t.out.blocked}`, `Şu an olmaz: ${t.out.blocked}`) : t.out.effect)}</small></span>{right}<Price names={[t.action.name, ...t.omens]} />
    {can && <button class="chip" title={T("Doesn't touch the real item", 'Gerçek iteme dokunmaz')} onClick={() => lab.run(t.action, new Set(t.omens))}>{T('Try', 'Dene')}</button>}</div>
}

function Say({ ds, item, lab, a, close }: { ds: Dataset; item: Item; lab: Lab; a: Answer; close: () => void }) {
  return <section><Head tone={a.ok ? 'yes' : 'no'} title={a.title} close={close}><p>{a.text}</p></Head>
    {a.tools.length > 0 && <>{!a.ok && <h3>{T('What you can still do', 'Hâlâ yapabileceklerin')}</h3>}{a.tools.slice(0, 8).map((t) => <ToolRow ds={ds} item={item} lab={lab} t={t} />)}</>}</section>
}

const ABOUT: Record<Extra, string> = {
  socket: T('Sockets and runes make the item stronger without taking a mod place.', 'Socket ve rune, mod yeri harcamadan itemi güçlendirir.'), quality: T('Quality raises what the item already gives.', 'Quality, itemin zaten verdiğini artırır.'),
  value: T("Rerolls the numbers. The mods themselves don't change.", 'Sayıları yeniden atar. Modların kendisi değişmez.'), anoint: T('Adds a Notable from the passive tree.', 'Pasif ağaçtan bir Notable ekler.'),
  corrupt: T('The very last step: after this the item is closed for normal crafting.', "En son adım: bundan sonra item normal craft'a kapanır."),
}
function More({ ds, item, actions, lab, id, close, toSockets, toItems }: Props & { id: Extra; close: () => void }) {
  const x = useMemo(() => extras(item, actions).find((y) => y.id === id), [item, actions, id]), [all, setAll] = useState(false)
  if (!x) return null
  return <section><Head tone={x.open ? 'yes' : 'no'} title={x.open ? EXTRA[id] : T(`${EXTRA[id]}: not possible right now`, `${EXTRA[id]}: şu an yapılamaz`)} close={close}><p>{ABOUT[id]}</p></Head>
    {(all ? x.tools : x.tools.slice(0, 4)).map((t) => <ToolRow ds={ds} item={item} lab={lab} t={t} />)}
    <p class="acts">{x.tools.length > 4 && <button class="link" onClick={() => setAll(!all)}>{all ? T('Show less', 'Daha az göster') : T(`Show all (${x.tools.length})`, `Hepsini göster (${x.tools.length})`)}</button>}
      {id === 'socket' && <><button class="link" onClick={toSockets}>{T('How many sockets it can have', 'Kaç socket\'i olabilir')}</button><button class="link" onClick={() => toItems('Runes and sockets')}>{T('Runes that fit', 'Takılabilen rune\'lar')}</button></>}</p></section>
}

/** How to get from the item to what is drawn on the card. */
function Result(p: Props & { e: Edit; look: Look }) {
  const { ds, item, lab, e, look, setEdit, toMarket } = p, { book, one } = useContext(PriceContext), [base, setBase] = useBase(item.base), [way, setWay] = useState<'keep' | 'fresh'>('keep')
  const job = useMemo(() => jobOf(item, e), [item, e]), price = useMemo(() => withFallback(one), [one]), shut = lockText(item)
  const bad = useMemo(() => { const c = checkTargets(item, job.targets, ds); return [...c.problems, ...c.statuses.filter((s) => s.state === 'impossible').map((s) => `${tidy(s.target)}: ${s.why}`)] }, [item, job, ds])
  const done = isDone(look, e)
  const plan = usePlan(item, bad.length || done || shut ? null : job, base, price, `${book?.league}|${book?.at}`), key = `${job.targets.map((t) => t.id)}|${job.gone}`
  useEffect(() => setWay('keep'), [key])
  const acts = <p class="acts"><button class="link" onClick={() => setEdit(null)}>{T('Undo all changes', 'Değişiklikleri sıfırla')}</button>{job.targets.length > 0 && <button class="link" onClick={() => toMarket(job.targets)}>{T('Price of an item like this', 'Böyle bir itemin fiyatına bak')}</button>}</p>
  if (done) return <section><Head tone="yes" title={T('Done: the item is what you wanted', 'Tamam: item istediğin hale geldi')} />{acts}</section>
  if (shut || bad.length) return <section><Head tone="no" title={T("This can't be done", 'Bu yapılamaz')}>{shut ? <p>{shut}</p> : bad.map((b) => <p>{b}</p>)}</Head>{acts}</section>
  if (plan === undefined) return <section><p class="hint wait">{T('Working out the steps…', 'Yol hesaplanıyor…')}</p>{acts}</section>
  const keep = plan?.keep ?? null, fresh = plan?.fresh ?? null, luck = plan?.luck ?? null, both = [keep?.cost ?? 0, fresh?.cost ?? 0], white = item.rarity === 'Normal'
  const dear = !white && !!keep && !!fresh && keep.cost > fresh.cost * 1.5 && keep.cost - fresh.cost > 5, use = way === 'fresh' && fresh ? 'fresh' : 'keep'
  const route: Route | null = use === 'fresh' ? fresh : keep ?? luck?.route ?? null, others = <Others {...p} />
  return <section>
    {keep ? dear
        ? <Head tone="maybe" title={T('Possible, but starting over is cheaper', 'Yapılabilir ama sıfırdan yapmak daha ucuz')}><p>{T(<>About <Cash ex={keep.cost} among={both} /> on this item. Making the same one from a white base costs about <Cash ex={fresh!.cost} among={both} />.</>, <>Bu itemle ≈ <Cash ex={keep.cost} among={both} />. Aynısını beyaz bir tabandan yapmak ≈ <Cash ex={fresh!.cost} among={both} />.</>)}</p></Head>
        : <Head tone="yes" title={sure(keep) ? T('Possible, no luck needed', 'Yapılabilir, şansa bağlı değil') : T('Possible', 'Yapılabilir')}><p>{T(<>It costs about <Cash ex={keep.cost} among={both} /> on average.</>, <>Ortalama masrafı ≈ <Cash ex={keep.cost} among={both} />.</>)}</p></Head>
      : luck ? <Head tone="maybe" title={T(`Down to luck: ${pct(luck.p)} chance`, `Şansa kalmış: ${pct(luck.p)}`)}><p>{T("If it goes wrong, the item can't be repaired, because at least one of its mods can't be brought back.", 'Tutmazsa item düzeltilemez, çünkü modlarından en az biri geri getirilemiyor.')}</p></Head>
      : fresh ? <Head tone="no" title={T('Not possible on this item', 'Bu itemle olmuyor')}><p>{T(<>From a white base it costs about <Cash ex={fresh.cost} among={both} />.</>, <>Beyaz bir tabandan ≈ <Cash ex={fresh.cost} among={both} />.</>)}</p></Head>
      : <NoWay {...p} />}
    {fresh && !white && <div class="mk-two" role="tablist">{([['keep', T('On this item', 'Bu itemle'), keep?.cost ?? luck?.route.cost], ['fresh', T('From a white base', 'Beyaz tabandan'), fresh.cost]] as const).map(([id, label, c]) => c !== undefined && <button role="tab" aria-selected={use === id} class={use === id ? 'on' : ''} onClick={() => setWay(id)}><b>{label}</b><span>≈ <Cash ex={c} among={both} /></span></button>)}</div>}
    {route && route.stages.length > 0 ? <>
      <h3>{T('Step by step', 'Adım adım')}</h3>
      <Steps key={`${use}${key}`} ds={ds} item={item} lab={lab} route={route} now={use === 'keep' || white} />
      <details class="more"><summary>{T('Where does this cost come from?', 'Bu masraf nasıl çıktı?')}</summary><p>{T("It's an average over many tries. Your other mods are counted in: if one is lost on the way, the steps bring it back. With luck it's half of that, without it three times as much.", 'Çok sayıda denemenin ortalaması. Öbür modların da hesapta: yolda biri silinirse adımlar onu geri getirir. Şansına göre yarısı da olur, üç katı da.')}</p>
        {(use === 'fresh' || white) && <label>{T('Price of a white base ', 'Beyaz tabanın fiyatı ')}<input inputMode="decimal" value={T(String(base), String(base).replace('.', ','))} onChange={(x) => setBase(Math.max(0, typed(x.currentTarget.value) ?? 0))} /> Exalted</label>}</details>
      <details class="more" open={!look.missing.length}><summary>{T('What else can be used?', 'Başka neler kullanılabilir?')}</summary>{others}</details></> : others}
    {e.unknown.length > 0 && <p class="warn">{T("The data doesn't know one of the mods on this item, so the steps can't protect it.", 'Itemdeki modlardan biri veride yok, adımlar onu koruyamaz.')}</p>}
    {acts}
  </section>
}
const sure = (r: Route) => r.stages.every((s) => s.hit > 0.995)

/** No plan: usually because something it takes wasn't traded in the last hour, so there is nothing to compare the ways by. */
function NoWay({ ds, item, actions, e, look }: Props & { e: Edit; look: Look }) {
  const { one } = useContext(PriceContext), bare = useMemo(() => bareOf(item, e), [item, e])
  const names = useMemo(() => { const price = withFallback(one); return look.missing.length ? unpriced(reachAll(ds, bare, actions), look.missing.map((m) => m.mod), price) : [] }, [ds, bare, actions, look.missing, one])
  return names.length
    ? <Head tone="maybe" title={T('Possible, but I have no price for it', 'Yapılabilir ama fiyatını bilmiyorum')}><p>{T(`Nobody traded ${names.join(', ')} in the last hour. Without its price I can't compare the steps. What can bring the mod is below.`, `Son bir saatte hiç satılmamış: ${names.join(', ')}. Fiyatı olmadan adımları karşılaştıramıyorum. Modu getirebilenler aşağıda.`)}</p></Head>
    : <Head tone="maybe" title={T("I can't work out the steps for this", 'Bunun yolunu hesaplayamıyorum')}><p>{T("The game doesn't say how likely some of these are. What can bring or remove the mod is below.", 'Oyun bazılarının ne kadar olası olduğunu söylemiyor. Modu getirebilen ya da silebilenler aşağıda.')}</p></Head>
}

/** Every way to take the mods off and to bring the new ones, with the chance of a single use. */
function Others({ ds, item, actions, lab, e, look }: Props & { e: Edit; look: Look }) {
  const { one } = useContext(PriceContext), price = useMemo(() => withFallback(one), [one]), bare = useMemo(() => bareOf(item, e), [item, e]), gone = look.rows.filter((r) => r.state === 'gone').map((r) => r.mod)
  const reach = useMemo(() => (look.missing.length ? reachAll(ds, bare, actions) : []), [ds, bare, actions, look.missing.length])
  return <>
    {gone.map((m) => <><h4>{T('Can remove it: ', 'Kaldırabilenler: ')}<span class="game-text" lang="en">{clean(m.lines.join(' / '))}</span></h4>
      {removers(item, m, actions).slice(0, 8).map((r) => <ToolRow ds={ds} item={item} lab={lab} t={r} right={<span class="num">{r.chosen ? '' : pct(r.p)}</span>}
        text={r.chosen ? undefined : r.fills ? T('A random mod comes in its place', 'Yerine rastgele bir mod gelir') : T('Its place stays empty', 'Yeri boş kalır')} />)}</>)}
    {gone.length > 0 && makesRoom(item, actions) && <p class="hint">{T('Perfect Essences, Alloys and bones also remove a random mod, but put one of their own in its place.', 'Perfect Essence, Alloy ve kemikler de rastgele bir modu siler ama yerine kendi modunu koyar.')}</p>}
    {look.missing.map(({ mod }) => { const r = reach.find((x) => x.fam.tiers.some((t) => t.mod === mod)); return r && r.ways.size > 0 ? <Ways ds={ds} item={bare} r={r} at={mod} price={price} lab={null} head={<>{T('Can bring it: ', 'Getirebilenler: ')}<span class="game-text" lang="en">{tidy(mod)}</span></>} /> : null })}
  </>
}
