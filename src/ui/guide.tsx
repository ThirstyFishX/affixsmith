import { render, type ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { cardOf, mates, type Card, type CardStep, type Event, type Stop, type Verdict } from '../core/guide.ts'
import { EMPTY, change, players, record, restart, swap, trailOf, type Book, type Hero } from '../core/heroes.ts'
import { T } from '../core/lang.ts'
import type { Guide } from '../core/types.ts'

/** Kept on this PC only: how far each character is, with its ticks, and how the player likes the window. */
interface Saved {
  book: Book
  /** Stays open. Otherwise it opens in every new area and folds itself after a while. */ pin: boolean
  fold: boolean; /** Only what is needed: no loot, nothing that is for the first character. */ brief: boolean
  /** Ticks from 0.17.0, which only knew one character. */ old?: string[]
}
const KEY = 'guide'
const texts = (x: unknown): string[] => (Array.isArray(x) ? x.filter((t) => typeof t === 'string') : [])
function load(): Saved {
  let s: any
  try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {} } catch { s = {} }
  const b = s.book, hero = (h: any): Hero => ({ id: h.id, whole: h.whole === true, seen: texts(h.seen), ...(Array.isArray(h.trail) ? { trail: texts(h.trail) } : {}), ...(typeof h.home === 'string' ? { home: h.home } : {}), got: texts(h.got), sum: Number(h.sum) || 0, at: String(h.at ?? ''), ticks: texts(h.ticks), past: texts(h.past), left: texts(h.left) }), is = (h: any) => typeof h?.id === 'string', heroes = (Array.isArray(b?.heroes) ? b.heroes : []).filter(is).map(hero)
  const events = (Array.isArray(b?.turn?.events) ? b.turn.events : []).filter((e: any) => texts(e).length === 2), turn = events.length ? { turn: { was: is(b.turn.was) ? hero(b.turn.was) : null, born: typeof b.turn.born === 'string' ? b.turn.born : null, events } } : {}
  // If the clock was set back, what was written down under a later time would keep everything new out
  const book: Book = heroes.length && String(b.last) < stamp(Date.now() + 86_400_000) ? { heroes, login: b.login === true, visit: String(b.visit ?? ''), last: String(b.last), same: texts(b.same), ...turn } : EMPTY
  return { book, ...(book === EMPTY && s.ticks ? { old: texts(s.ticks) } : {}), pin: s.pin !== false, fold: s.fold === true, brief: s.brief === true }
}
const changed = new Set<() => void>()
function save(s: Saved): void { localStorage.setItem(KEY, JSON.stringify(s)); for (const f of changed) f() }
/** Starts over with the character being played. */
export function startOver(): void { const s = load(); save({ ...s, book: restart(s.book) }) }
/** A time the way the game's log writes it. */
function stamp(ms: number): string { const d = new Date(ms), two = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` }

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
  <button role="checkbox" aria-checked={s.done} disabled={s.sure} title={s.sure ? T('Ticked by itself', 'Kendiliğinden işaretlendi') : s.guess ? T('Counted as done. Click if you haven\'t done it', 'Yapılmış sayıldı. Yapmadıysan tıkla') : undefined} onClick={() => tick(s.key)}>
    <i>{s.done && <svg viewBox="0 0 16 16"><path d="M3 8.5 6.5 12 13 4.5" /></svg>}</i>
    <span>{s.text} {s.kind === 'once' && <em class="first">{T('first character', 'ilk karakter')}</em>}{s.loot?.split(', ').map((g) => <em class="gem">{g}</em>)}{s.perm.map((p) => <em class="perm">{p.replace(/ Skill Points?$/, '')}</em>)}</span></button></li>

const Tag = ({ s }: { s: Stop }) => (s.tag === 'must' ? <em class="perm">{s.why.replace(/ Skill Points?$/, '')}</em> : s.back ? <em class="first" title={T('You went past it without going there', 'Oraya gitmeden ilerledin')}>{T('not done', 'gidilmedi')}</em> : s.tag === 'town' ? <em class="first">Town</em> : s.tag === 'skip' ? <em class="first">{T('can skip', 'atlanabilir')}</em> : null)
/** The next stops on the way, the first one marked; folded only that one. */
const Route = ({ stops, one }: { stops: Stop[]; one: boolean }) => <footer class="route"><small>{T('Next', 'Sıradaki')}</small><ol>{stops.slice(0, one ? 1 : 3).map((s, i) => <li key={i} class={i ? '' : 'up'}><b>{s.n}</b><Tag s={s} /></li>)}</ol></footer>

const Cross = ({ on }: { on: () => void }) => <button class="icon" title={T('Close', 'Kapat')} aria-label={T('Close', 'Kapat')} onClick={on}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button>

/** How long (ms) the window stays open in a new area when it isn't pinned. */
const OPEN = 20_000
export function GuideCard({ card, count, saved, visit, tick, set, who, onWho }: { card: Card; count: [number, number] | null; saved: Saved; /** Another one means another area: the window opens again. */ visit: string; tick: (key: string) => void; set: (s: Partial<Saved>) => void; /** Which character this is, if there are several. */ who: number | null; onWho: () => void }) {
  const [folded, setFolded] = useState(''), over = useRef(false), self = useRef<HTMLElement>(null), short = saved.pin ? saved.fold : folded === visit
  useLayoutEffect(() => { if (self.current) window.helper.guideSize(self.current.getBoundingClientRect().height) }, [short]) // folding happens in here, so the window around it doesn't hear of it
  useEffect(() => {
    if (saved.pin || short) return
    let t: ReturnType<typeof setTimeout>
    const wait = () => { t = setTimeout(() => (over.current ? wait() : setFolded(visit)), OPEN) }
    wait()
    return () => clearTimeout(t)
  }, [saved.pin, short, visit])
  const flip = () => (saved.pin ? set({ fold: !short }) : setFolded(short ? '' : visit)), guessed = card.steps.some((s) => s.guess && s.perm.length)
  const [strong, text] = SAY[card.verdict](), extra = card.steps.filter((s) => s.kind !== 'need').length, steps = saved.brief ? card.steps.filter((s) => s.kind === 'need') : card.steps
  const say = card.verdict === 'must' ? `${card.why.join(' + ')}${T('', ' var')}` : card.verdict === 'town' ? (count ? `${T('Passive Skill Points', 'Passive Skill Point')} ${count[0]}/${count[1]}` : card.steps.some((s) => !s.done) ? T('There is something to do here', 'Burada işin var') : T('Nothing to do here', 'Burada işin yok')) : text
  return <section ref={self} class={`gcard ${short ? 'short' : ''}`} onMouseEnter={() => { over.current = true }} onMouseLeave={() => { over.current = false }}>
    <header><b>{card.area.n}</b><span class="gtools">
      <button class="icon" title={short ? T('Show the steps', 'Adımları göster') : T('Hide the steps', 'Adımları gizle')} aria-expanded={!short} aria-label={T('Steps', 'Adımlar')} onClick={flip}><svg viewBox="0 0 16 16"><path d={short ? 'M4 6.5 8 10.5 12 6.5' : 'M4 9.5 8 5.5 12 9.5'} /></svg></button>
      <button class="icon pin" aria-pressed={saved.pin} title={saved.pin ? T('Pinned: stays open. Click to let it fold by itself after 20 seconds', 'Sabit: hep açık kalır. Tıklarsan 20 saniye sonra kendi küçülür') : T('Pin: keep it open', 'Sabitle: hep açık kalsın')} aria-label={T('Pin', 'Sabitle')} onClick={() => set({ pin: !saved.pin, fold: false })}><svg viewBox="0 0 16 16"><path d="M5.5 2.5h5M6.5 2.5v4L4.5 9h7l-2-2.5v-4M8 9v4.5" /></svg></button></span></header>
    <div class={`say ${TONE[card.verdict]}`}><strong>{strong}</strong><span>{say}</span><small title={card.route?.on ? T(`Stop ${card.route.at} of ${card.route.of} in this act`, `Bu act'in ${card.route.of} durağından ${card.route.at}.`) : undefined}>Act {card.area.act}{card.route?.on ? ` · ${card.route.at}/${card.route.of}` : ''}</small></div>
    {!short && <>
      {(steps.length > 0 || extra > 0 || card.old || guessed) && <ul>
        {guessed && <li class="guess">{T('You came through here while the guide was off, so this counts as done. Click what you haven\'t done.', 'Buradan rehber kapalıyken geçtin, o yüzden yapılmış sayıldı. Yapmadığın varsa üstüne tıkla.')}</li>}
        {steps.map((s) => <Step key={s.key} s={s} tick={tick} />)}
        {extra > 0 && <li class="brief"><button onClick={() => set({ brief: !saved.brief })}>{saved.brief ? T(`Show ${extra} optional`, `İsteğe bağlı ${extra} adımı göster`) : T('Only what I need', 'Yalnızca gerekenler')}</button></li>}
        {card.old && <li class="old">{T('The last patch changed this area. Some steps may be out of date.', 'Son yama bu bölgeyi değiştirdi. Bazı adımlar eski olabilir.')}</li>}
      </ul>}
      {who !== null && <button class="who" title={T('Every character has its own ticks. If this is the wrong one, click for the next', 'Her karakterin işaretleri ayrı tutulur. Yanlış karakterse tıkla, sıradakine geçer')} onClick={onWho}>{T(`Character ${who}`, `Karakter ${who}`)}<svg viewBox="0 0 16 16"><path d="M3 6h9l-2.5-2.5M13 10H4l2.5 2.5" /></svg></button>}
      {!card.route && card.next && <footer><small>{T('Next', 'Sıradaki')}</small><b>{card.next}</b></footer>}</>}
    {card.route && card.route.stops.length > 0 && <Route stops={card.route.stops} one={short} />}
  </section>
}

/** The small window itself. It only exists while there is something to show, so it costs nothing outside the campaign. */
function Panel({ children }: { children: ComponentChildren }) {
  const root = useRef<HTMLElement | null>(null), [ready, setReady] = useState(false)
  // Opened at once: a passive effect waits for a frame, and the main window, often hidden while playing, draws none
  useLayoutEffect(() => {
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
  const [saved, setSaved] = useState(load), start = useRef(stamp(Date.now()))
  /** The visit during which the key hid it, and the one the key asked for. */
  const [shut, setShut] = useState<string | null>(null), [asked, setAsked] = useState<string | null>(null), fresh = useRef({ visit: '', keys: new Set<string>() })
  useEffect(() => {
    const again = () => setSaved(load()), write = (events: Event[]) => { const s = load(), book = record(guide, s.book, events, start.current); if (book !== s.book) save({ ...s, old: undefined, book: s.old ? change(book, (h) => ({ ...h, ticks: s.old! })) : book }) }, off = window.helper.onGuide(write)
    changed.add(again); void window.helper.guide().then(write)
    return () => { off(); changed.delete(again) }
  }, [guide])
  const { book } = saved, hero = book.heroes.at(-1), trail = trailOf(guide, hero), visit = book.visit, all = players(book)
  if (fresh.current.visit !== visit) fresh.current = { visit, keys: new Set() }
  const card = hero ? cardOf(guide, trail, new Set(hero.ticks), fresh.current.keys, new Set(hero.past)) : null, shown = asked === visit || (!!card && shut !== visit)
  const set = (s: Partial<Saved>) => save({ ...saved, ...s }), close = () => { setShut(visit); setAsked(null) }
  const tick = (key: string) => set({ book: change(book, (h) => {
    if (h.past.includes(key)) { const same = mates(guide, key); return { ...h, past: h.past.filter((k) => !same.includes(k)) } }
    if (h.ticks.includes(key)) { fresh.current.keys.delete(key); return { ...h, ticks: h.ticks.filter((k) => k !== key) } }
    fresh.current.keys.add(key); return { ...h, ticks: [...h.ticks, key] }
  }) })
  const next = () => { if (hero) set({ book: swap(guide, book, all[(all.findIndex((h) => h.id === hero.id) + 1) % all.length]!.id, start.current) }) }
  const turn = useRef(() => {}); turn.current = () => { if (shown) close(); else { setShut(null); setAsked(visit) } }
  useEffect(() => window.helper.onGuideKey(() => turn.current()), [])
  if (!shown) return null
  return <Panel>{card ? <GuideCard card={card} count={trail.count} saved={saved} visit={visit} tick={tick} set={set} who={all.length > 1 ? all.findIndex((h) => h.id === hero!.id) + 1 : null} onWho={next} /> : <section class="gcard"><header><b>{T('Campaign guide', 'Campaign rehberi')}</b><span class="gtools"><Cross on={close} /></span></header><div class="say mid"><span>{T('It opens in the areas of the campaign.', 'Campaign bölgelerine girince açılır.')}</span></div></section>}</Panel>
}
