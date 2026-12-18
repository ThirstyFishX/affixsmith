import { render, type ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { cardOf, follow, type Card, type CardStep, type Event, type Verdict } from '../core/guide.ts'
import { T } from '../core/lang.ts'
import type { Guide } from '../core/types.ts'

/** Kept on this PC only: the ticked steps of the current character and how the player likes the window. */
interface Saved { run: string; from: string; ticks: string[]; fold: boolean; /** Only what is needed: no loot, nothing that is for the first character. */ brief: boolean }
const KEY = 'guide'
function load(): Saved {
  const fresh: Saved = { run: '', from: '', ticks: [], fold: false, brief: false }
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { run: String(s.run ?? ''), from: String(s.from ?? ''), ticks: Array.isArray(s.ticks) ? s.ticks.filter((x: unknown) => typeof x === 'string') : [], fold: s.fold === true, brief: s.brief === true } } catch { return fresh }
}
const changed = new Set<() => void>()
function save(s: Saved): void { localStorage.setItem(KEY, JSON.stringify(s)); for (const f of changed) f() }
/** Another character: what was ticked and visited so far no longer counts. The area the player is in now stays. */
export async function startOver(): Promise<void> {
  const at = (await window.helper.guide()).findLast((e) => e[1] && !e[1].startsWith('+'))?.[0] ?? ''
  save({ ...load(), run: at, from: at, ticks: [] })
}

const SAY: Record<Verdict, () => [strong: string, text: string]> = {
  must: () => [T('Important', 'Önemli'), ''],
  done: () => [T('Done', 'Tamam'), T('Nothing permanent left here', 'Burada kalıcı ödül kalmadı')],
  way: () => [T('On your way', 'Yolunun üstünde'), T('No permanent reward', 'Kalıcı ödül yok')],
  once: () => [T('You can skip it', 'Atlayabilirsin'), T('Only worth it on a first character', 'Yalnızca ilk karakterde işe yarar')],
  skip: () => [T('You can skip it', 'Atlayabilirsin'), T('No permanent reward', 'Kalıcı ödül yok')],
  town: () => [T('Town', 'Town'), ''],
  new: () => [T('New area', 'Yeni bölge'), T('Not in the guide yet', 'Rehberde henüz yok')],
}
const TONE: Record<Verdict, string> = { must: 'yes', done: 'yes', way: 'mid', town: 'mid', once: 'no', skip: 'no', new: 'no' }

const Step = ({ s, tick }: { s: CardStep; tick: (key: string) => void }) => <li class={`${s.done ? 'done' : ''} ${s.now ? 'now' : ''} ${s.kind === 'need' ? '' : 'extra'}`}>
  <button role="checkbox" aria-checked={s.done} disabled={s.sure} title={s.sure ? T('Ticked by itself', 'Kendiliğinden işaretlendi') : undefined} onClick={() => tick(s.key)}>
    <i>{s.done && <svg viewBox="0 0 16 16"><path d="M3 8.5 6.5 12 13 4.5" /></svg>}</i>
    <span>{s.text} {s.kind === 'once' && <em class="first">{T('first character', 'ilk karakter')}</em>}{s.loot?.split(', ').map((g) => <em class="gem">{g}</em>)}{s.perm.map((p) => <em class="perm">{p.replace(/ Skill Points?$/, '')}</em>)}</span></button></li>

const Cross = ({ on }: { on: () => void }) => <button class="icon" title={T('Hide until the next area', 'Sonraki bölgeye kadar gizle')} aria-label={T('Hide', 'Gizle')} onClick={on}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button>

export function GuideCard({ card, count, saved, tick, set, close }: { card: Card; count: [number, number] | null; saved: Saved; tick: (key: string) => void; set: (s: Partial<Saved>) => void; close: () => void }) {
  const [strong, text] = SAY[card.verdict](), extra = card.steps.filter((s) => s.kind !== 'need').length, steps = saved.brief ? card.steps.filter((s) => s.kind === 'need') : card.steps
  const say = card.verdict === 'must' ? `${card.why.join(' + ')}${T('', ' var')}` : card.verdict === 'town' ? (count ? `${T('Passive Skill Points', 'Passive Skill Point')} ${count[0]}/${count[1]}` : card.steps.some((s) => !s.done) ? T('There is something to do here', 'Burada işin var') : T('Nothing to do here', 'Burada işin yok')) : text
  return <section class={`gcard ${saved.fold ? 'short' : ''}`}>
    <header><b>{card.area.n}</b><small>Act {card.area.act}</small><span class="gtools">
      <button class="icon" title={saved.fold ? T('Show the steps', 'Adımları göster') : T('Hide the steps', 'Adımları gizle')} aria-expanded={!saved.fold} aria-label={T('Steps', 'Adımlar')} onClick={() => set({ fold: !saved.fold })}><svg viewBox="0 0 16 16"><path d={saved.fold ? 'M4 6.5 8 10.5 12 6.5' : 'M4 9.5 8 5.5 12 9.5'} /></svg></button>
      <Cross on={close} /></span></header>
    <div class={`say ${TONE[card.verdict]}`}><strong>{strong}</strong><span>{say}</span></div>
    {!saved.fold && <>
      {(steps.length > 0 || extra > 0 || card.old) && <ul>
        {steps.map((s) => <Step key={s.key} s={s} tick={tick} />)}
        {extra > 0 && <li class="brief"><button onClick={() => set({ brief: !saved.brief })}>{saved.brief ? T(`Show ${extra} optional`, `İsteğe bağlı ${extra} adımı göster`) : T('Only what I need', 'Yalnızca gerekenler')}</button></li>}
        {card.old && <li class="old">{T('The last patch changed this area. Some steps may be out of date.', 'Son yama bu bölgeyi değiştirdi. Bazı adımlar eski olabilir.')}</li>}
      </ul>}
      {card.next && <footer><small>{T('Next', 'Sıradaki')}</small><b>{card.next}</b></footer>}</>}
  </section>
}

/** The small window itself. It only exists while there is something to show, so it costs nothing outside the campaign. */
function Panel({ children }: { children: ComponentChildren }) {
  const root = useRef<HTMLElement | null>(null), [ready, setReady] = useState(false)
  useEffect(() => {
    const w = open('about:blank', 'guide', 'width=300,height=120')
    if (!w) return
    const d = w.document, css = d.createElement('link'), box = d.createElement('div')
    d.documentElement.lang = T('en', 'tr'); d.documentElement.className = 'guide'; d.title = T('Campaign guide', 'Campaign rehberi')
    css.rel = 'stylesheet'; css.href = new URL('styles.css', location.href).href; css.onload = () => setReady(true)
    d.head.append(css); d.body.append(box)
    root.current = box
    return () => { render(null, box); root.current = null; w.close() }
  }, [])
  useLayoutEffect(() => {
    const box = root.current
    if (!ready || !box) return
    render(children, box)
    window.helper.guideSize(box.getBoundingClientRect().height)
  })
  return null
}

/** Follows the game's log (main/guide.ts) and decides what the guide says, if anything. */
export function GuideWindow({ guide }: { guide: Guide }) {
  const [events, setEvents] = useState<Event[]>([]), [saved, setSaved] = useState(load)
  /** The visit during which × was pressed, and the one the key asked for. A visit is named by its time. */
  const [shut, setShut] = useState<string | null>(null), [asked, setAsked] = useState<string | null>(null), fresh = useRef({ visit: '', keys: new Set<string>() })
  useEffect(() => {
    const again = () => setSaved(load()), off = window.helper.onGuide(setEvents)
    changed.add(again); void window.helper.guide().then((e) => setEvents((now) => (now.length ? now : e)))
    return () => { off(); changed.delete(again) }
  }, [])
  const trail = useMemo(() => follow(guide, events, saved.from), [guide, events, saved.from]), visit = events.findLast((e) => !e[1].startsWith('+'))?.[0] ?? ''
  if (fresh.current.visit !== visit) fresh.current = { visit, keys: new Set() }
  // A new character in the log drops the ticks of the one before
  const ticks = trail.run > saved.run ? [] : saved.ticks, card = cardOf(guide, trail, new Set(ticks), fresh.current.keys), shown = asked === visit || (!!card && shut !== visit)
  const set = (s: Partial<Saved>) => save({ ...saved, run: trail.run > saved.run ? trail.run : saved.run, ticks, ...s }), close = () => { setShut(visit); setAsked(null) }
  const tick = (key: string) => { if (ticks.includes(key)) { fresh.current.keys.delete(key); set({ ticks: ticks.filter((k) => k !== key) }) } else { fresh.current.keys.add(key); set({ ticks: [...ticks, key] }) } }
  const turn = useRef(() => {}); turn.current = () => { if (shown) close(); else { setShut(null); setAsked(visit) } }
  useEffect(() => window.helper.onGuideKey(() => turn.current()), [])
  if (!shown) return null
  return <Panel>{card ? <GuideCard card={card} count={trail.count} saved={saved} tick={tick} set={set} close={close} /> : <section class="gcard"><header><b>{T('Campaign guide', 'Campaign rehberi')}</b><span class="gtools"><Cross on={close} /></span></header><div class="say mid"><span>{T('It opens in the areas of the campaign.', 'Campaign bölgelerine girince açılır.')}</span></div></section>}</Panel>
}
