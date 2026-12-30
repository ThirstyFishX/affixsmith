import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren, RefObject } from 'preact'
import type { Rating } from '../core/advice.ts'
import { paperOf, type Paper } from '../core/compare.ts'
import { slots, tiersOf } from '../core/engine.ts'
import { T, locale, percent, s as plural } from '../core/lang.ts'
import type { Answer, Found, Listing, ListingMod, Problem } from '../core/listings.ts'
import { DEEPER, anyFractured, asIs, buildQuery, chosenRows, fieldsOf, firstWay, formOf, hasCategory, hasHidden, headOf, listingQuery, marketRows, marks, marksOf, presetEdits, runeLines, targetRows, totalsOf, twinsOf, wants, type Edit, type Form, type Mark, type Preset, type Row } from '../core/market.ts'
import { habitKey, habitOf, learn, readHabits, type Habits, type Switched } from '../core/habits.ts'
import { spanIn, type On } from '../core/origin.ts'
import { totalFor } from '../core/totals.ts'
import { span } from '../core/recent.ts'
import { atLeast, isSkill, skillOf, type Told } from '../core/skill.ts'
import { askOf, covers, findable, off as without, passes, ranking, sameSockets, weakest, type Ask } from '../core/sift.ts'
import { resolveSockets } from '../core/sockets.ts'
import type { Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { LeagueGone, type League } from './league.tsx'
import { Listings, LockCard, Notice, Searching, Strip, isLocked, TradeNote, Value, Worth, clockLeft, keep, keptFor, nextAsk, useConsent, useLeft, useTrade, type Shown } from './listings.tsx'
import { Figure, aboutOf, flagsOf, hiddenMod, levelOf, spanLabel, spanTip, tagOf, tipOf, type Extra } from './card.tsx'
import { AddMod } from './add-mod.tsx'
import { Filters, changed } from './filters.tsx'
import { Group, Head, HeadLine, MineRow, Pill, RollBar, YesNo } from './mine.tsx'
import { NumberField } from './number-field.tsx'
import { PickView, type Look } from './view.tsx'
import { Recent, look } from './recent.tsx'
import { Art, Came, TellSockets, runeNote, auraOf, isLeague, clean } from './parts.tsx'

export type Saved = Pick<Form, 'league'> & { /** How much lower than on the item the values may be when a search starts, in percent; 0: an exact search. */ margin: number; /** Your own item stands in a small window next to an open listing. */ compare: boolean; /** The item card on the crafting pages is closed. */ itemFolded: boolean; /** In an open listing: also the lines that all listings share. */ same: boolean; /** How this page looks; null: the player hasn't picked yet. */ view: Look | null }
const DEFAULTS: Saved = { league: 'Conquerors of Wraeclast', margin: 0, compare: false, itemFolded: false, same: false, view: null }
export const readSaved = (): Saved => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('market') ?? '{}') } } catch { return DEFAULTS } }
/** How much lower the values may be once the player wants similar items and hasn't said how much. */
const LOWER = 10
/** Is there a saved league? It's written together with the other choices. */
export const hasLeague = (): boolean => (localStorage.getItem('market') ?? '').includes('"league"')
export const writeSaved = (x: Partial<Saved>): Saved => { const n = { ...readSaved(), ...x }; localStorage.setItem('market', JSON.stringify(n)); return n }
/** What the player keeps switching by hand, unless they turned that off. */
const HABITS = 'habits', NO_HABITS = 'no-habits'
export const keepsHabits = (): boolean => !localStorage.getItem(NO_HABITS)
export const setHabits = (on: boolean): void => { if (on) localStorage.removeItem(NO_HABITS); else { localStorage.setItem(NO_HABITS, '1'); localStorage.removeItem(HABITS) } }
export const habitsNow = (): Habits => (keepsHabits() ? readHabits(localStorage.getItem(HABITS)) : {})
export const forgetHabits = (): void => localStorage.removeItem(HABITS)
/** The items whose changes were counted, in memory only: the same item twice is still one item. */
const counted = new Set<string>(), sameItem = (i: Item): string => JSON.stringify([i.name, i.base, i.ilvl, i.mods.map((m) => m.lines)])
/** What the player said about the sockets of the skill on the last item, for when it is opened again. */
let counts: { of: string; told: Told } = { of: '', told: {} }
const toldOf = (i: Item): Told => (counts.of === sameItem(i) ? counts.told : {})
const kindOf = (r: Row): string | undefined => (r.mod && isLeague(r.mod) ? 'cow' : r.mark ?? (r.mod && auraOf(r.mod)))
localStorage.removeItem('recent') // 0.8.0 and older wrote the searches to disk
/** The page of an item as it was when its listings answered it, for coming back from the row of the last items. */
interface View { preset: Preset; local: Omit<Form, 'league'>; edits: Record<string, Edit>; added: Row[]; looser: number | null; hand: Record<string, boolean>; plainly: Record<string, Edit>; at: { preset?: Preset; mod?: ItemMod; sockets?: number; mods: ModDef[] } }
const views = new WeakMap<object, View>()
/** How the page of this item was opened, to open it the same way. */
export const wayBack = (of: object): Partial<View['at']> => views.get(of)?.at ?? {}
let lastAuto = 0
const isGoal = (r: Row) => r.id.startsWith('t'), OFF: Edit = { on: false, min: '', max: '' }
/** What the small buttons over the mods stand for. Everything else about the whole item is a line above them. */
const FACTS = new Set(['ilvl', 'unidentified_tier', 'rune_sockets', 'quality', 'empty_p', 'empty_s'])
/** Plain names for the filters that look at the whole item instead of one mod. */
const HURTS = ['dps', 'pdps', 'edps', 'aps', 'crit'], GUARDS = ['ar', 'ev', 'es', 'ward', 'block', 'life', 'flat_es', 'more_es', 'fire_res', 'cold_res', 'lightning_res', 'chaos_res', 'all_res', 'res']
const WHOLE: Record<string, string> = {
  attributes: T('Total Attributes', 'Toplam attribute'), strength: T('Total Strength', 'Toplam Strength'), dexterity: T('Total Dexterity', 'Toplam Dexterity'), intelligence: T('Total Intelligence', 'Toplam Intelligence'),
  life: T('Total Life', 'Toplam life'), mana: T('Total Mana', 'Toplam mana'), flat_es: T('Total Energy Shield', 'Toplam energy shield'), more_es: T('Total increased Energy Shield', 'Toplam increased energy shield'), speed: T('Total Movement Speed', 'Toplam movement speed'),
  fire_res: T('Total Fire Resistance', 'Toplam fire resistance'), cold_res: T('Total Cold Resistance', 'Toplam cold resistance'), lightning_res: T('Total Lightning Resistance', 'Toplam lightning resistance'), chaos_res: T('Total Chaos Resistance', 'Toplam chaos resistance'), all_res: T('Total Resistance with Chaos', 'Chaos dahil toplam resistance'),
  res: T('Total Elemental Resistance', 'Toplam elemental resistance'), dps: T('Total DPS', 'Toplam DPS'), pdps: T('Physical DPS', 'Fiziksel DPS'), edps: T('Elemental DPS', 'Elemental DPS'),
}
/** A mod only has the name the game gives it. */
export const nameOfTotal = (r: Row): string | undefined => WHOLE[totalFor(r)?.id ?? r.id]
/** What the site counts in a total besides the lines with its name. */
const COUNTS: Record<string, string> = { life: T('The site counts 2 Life for every point of Strength', 'Site her Strength puanını 2 life sayar'), mana: T('The site counts 2 Mana for every point of Intelligence', 'Site her Intelligence puanını 2 mana sayar') }
/** Which filters get a column in the table first: DPS and defences, then the mods, then what the item is. */
const COLUMN: Record<Row['kind'], number> = { stat: 0, mod: 1, sum: 1, base: 2 }
/** The ways to search, with what each one does. */
const PRESETS: Record<Preset, [name: string, what: (tolerance: number, unique: boolean) => string]> = {
  base: [T('Crafting base', 'Üretim tabanı'), () => T('Ignores the mods: a white item on the same base, with the same item level', 'Modlar sayılmaz: aynı taban, aynı item level, beyaz item')],
  quick: [T('Exact', 'Birebir'), (_, unique) => (unique ? T('At least the values of your item', 'Değerler en az itemindeki kadar') : T('The rarity of your item, and at least its values', 'Rarity itemindekiyle aynı, değerler en az itemindeki kadar'))],
  wide: [T('Similar', 'Benzer'), (t, unique) => (unique ? T(`Values may be lower by up to ${t}% of the range they roll in`, `Değerler, gelebileceği aralığın en çok %${t}'i kadar düşük olabilir`) : T(`Values may be up to ${t}% lower, which finds more listings`, `Değerler en çok %${t} düşük olabilir, daha çok ilan bulunur`))],
  goal: [T('My picks', 'Seçtiklerim'), () => T('The mods you picked yourself', 'Kendi seçtiğin modlar')],
}
/** One search option: its name on the left, the choices on the right. */
const Choice = <V extends string>({ name, value, list, on }: { name: string; value: V; list: (readonly [value: V, name: string, what?: string])[]; on: (v: V) => void }) => <div class="opt"><span>{name}</span>
  <div class="seg" role="radiogroup" aria-label={name}>{list.map(([v, text, what]) => <button role="radio" title={what} aria-checked={v === value} class={v === value ? 'on' : ''} onClick={() => on(v)}>{text}</button>)}</div></div>
/** Runs the search: one press, one search. Shared by the screens for items and for things you don't craft. */
export function useSearch(ds: Dataset, of: object, league: League) {
  const [problem, setProblem] = useState<Problem | null>(null), [busy, setBusy] = useState(false), [last, setLast] = useState<Shown | null>(() => keptFor(of)), state = useTrade(), left = useLeft(state?.until ?? 0), consent = useConsent(of)
  useEffect(() => { setLast(keptFor(of)); setProblem(null); setBusy(false) }, [of])
  const shown = last?.of === of && last.league === league.name && 'left' in last.found ? (last as Shown & { found: Found }) : null // a listing from another league is not a price in this one
  const run = (ask: Promise<Answer>, done: (f: Found) => void) => { const mine = nextAsk(); setBusy(true); setProblem(null); void ask.then((a) => { if (!mine()) return; if (!a.ok) { setProblem(a); return } done(a); setProblem(a.problem ?? null) }).finally(() => { if (mine()) setBusy(false) }) }
  const put = (s: Shown) => { keep(s); setLast(s) }
  const open = (query: string) => void window.helper.openTrade(league.name, query).then((bad) => setProblem(bad ? { why: 'error', text: bad } : null)), openSite = (query: string) => { if (shown?.query === query) window.helper.tradeOpen(shown.found.no); else open(query) }
  return {
    shown, problem, setProblem, busy, left, state, consent: consent.card,
    /** site: the search to open on the site, if the user would rather have it there. */
    search(query: string, on: string, then: () => void, ask?: Ask) { if (!busy) consent.first(() => run(window.helper.tradeSearch(on, query), (found) => { put({ of, league: on, query, ask, found }); then() }), () => openSite(query)) },
    more() { if (!busy && shown) run(window.helper.tradeMore(shown.found.no), (f) => put({ ...shown, found: { ...f, list: [...shown.found.list, ...f.list] } })) },
    /** Opens the search on the site. */
    onSite: openSite,
    /** Opens one listing there. */
    onListing(l: Listing) { open(JSON.stringify(listingQuery(ds, l))) },
  }
}
export type Search = ReturnType<typeof useSearch>
/** Search button, what the search found and the table. The button stays in sight at the bottom of the window. */
export function Results({ free = false, found: some, none, ds, s, text, count, wanted, rows, mine, onSearch, note, anchor, saved, save, before, trend, gated = false, ease, bare = false, quiet = false }: { /** The search button is somewhere else. */ quiet?: boolean; /** There are listings, but none to show: the note says why. */ bare?: boolean; /** The listings at hand answer these filters too, so there is nothing to search for. */ free?: boolean; /** Only these of them fit the filters. */ found?: Found | undefined; /** Said when nothing is for sale, instead of the usual words. */ none?: string | undefined; /** Loosens the filters when nothing was found; the search still needs a press. */ ease?: () => void; /** Part of the item's own page: the lock and the estimate are shown above. */ gated?: boolean; ds: Dataset; s: Search; text: string; count: string; wanted: Set<string>; /** The chosen filters, for the columns of the table. */ rows?: Row[]; /** Your own item, to compare the listings with. */ mine?: Paper; onSearch: () => void; /** Shown above the results. */ note?: ComponentChildren; /** Where the window scrolls to when the listings are in. */ anchor?: RefObject<HTMLDivElement | null>; saved: Saved; save: (x: Partial<Saved>) => void; /** What is known about the price before a search. */ before: ComponentChildren; trend?: ComponentChildren }) {
  const { shown } = s, found = some ?? shown?.found, fresh = !!shown && (free || shown.query === text), off = s.busy || s.left > 0, locked = isLocked(s.state), bar = !fresh && !locked && !s.consent
  return <>
    {locked && (shown ? <p class="warn mid">{T(`Searching is off for another ${clockLeft(s.left)}. Your last results are below.`, `Arama kapalı, ${clockLeft(s.left)} sonra açılır. Son sonuçların aşağıda.`)}</p> : !gated && <LockCard state={s.state} onSite={() => s.onSite(text)} />)}
    {s.consent}
    {bar && !quiet && <div class="go"><button class="primary" disabled={off} onClick={onSearch}>{s.busy ? T('Searching…', 'Aranıyor…') : s.left > 0 ? T(`Wait ${clockLeft(s.left)}`, `${clockLeft(s.left)} bekle`) : <>{shown ? T('Search again', 'Yeniden ara') : T('Check price', 'Fiyatına bak')} {count && <small>{count}</small>}</>}</button></div>}
    {s.busy ? <Searching /> : shown && fresh && !bare && !found!.total && <Notice title={T('No listings found', 'İlan bulunamadı')}><p>{none ?? T(`The search is done: nothing for sale in ${shown.league} matches these filters.`, `Arama bitti: ${shown.league} liginde bu filtrelere uyan satılık item yok.`)}</p>
      {ease && <><button class="chip" onClick={ease}>{T('Loosen the filters', 'Filtreleri gevşet')}</button><p class="hint">{T('Or turn off a few mods on the card and lower the “min” values.', 'Ya da kartta birkaç modu kapat, “en az” değerlerini düşür.')}</p></>}</Notice>}
    <div ref={anchor} class="anchor" />
    {note}
    <TradeNote state={s.state} problem={s.problem} left={s.left} />
    {bare ? null : !shown || !found!.total ? before : <div class={fresh ? '' : 'stale'}>
      {!gated && <Value list={found!.list} total={found!.total} trend={trend} />}
      <Listings ds={ds} found={found!} wanted={wanted} {...(rows ? { rows } : {})} mine={mine} beside={saved.compare} onBeside={() => save({ compare: !saved.compare })} same={saved.same} onSame={() => save({ same: !saved.same })} simple={saved.view === 'simple'} busy={off} onMore={s.more} onSite={(l) => s.onListing(l)} /></div>}
  </>
}

/** Price check: the item's card is also the filter; you click mods to choose what to search for. */
export function MarketTab({ ds, item, rating, targets, start, only, sockets, auto, back = false, league, before, trend }: { /** Brought back from the last items: with the filters it had. */ back?: boolean; /** Search asked for by shortcut: if not 0 and not done before, it runs once, with the filters on screen. */ auto: number; ds: Dataset; item: Item; rating: Rating | null; targets: ModDef[]; start: Preset | null; /** The mod picked on the card: only that one starts switched on. */ only: ItemMod | null; /** Fewest sockets wanted on the crafting base; 0 means as many as the item has. */ sockets: number; league: League; /** What is known about the price before a search. */ before?: ComponentChildren; trend?: ComponentChildren }) {
  const [saved, setSaved] = useState<Saved>(readSaved), save = (x: Partial<Saved>) => setSaved(writeSaved(x))
  const [preset, setPreset] = useState<Preset>(start ?? firstWay(item, saved.margin))
  const [local, setLocal] = useState<Omit<Form, 'league'>>(() => formOf(item, preset, !!only))
  const /** Any base of a class, named by the player. */ wide = item.typed?.what === 'class'
  const simple = saved.view === 'simple', /** In the simple view: the filters that are put away are open. */ [all, setAll] = useState(!!item.typed && item.rarity !== 'Unique'), /** The mods are folded away, to see more of the list. */ [folded, setFolded] = useState(false)
  const [panel, setPanel] = useState(false), s = useSearch(ds, item, league)
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const given = useMemo(() => [...targetRows(targets), ...marketRows(ds, item)], [ds, item, targets]), /** Lines the player added on this screen. */ [added, setAdded] = useState<Row[]>([]), fresh = useRef<string | null>(null)
  const rows = useMemo(() => [...added, ...given], [added, given])
  const tiers = useMemo(() => tiersOf(ds, item), [ds, item])
  /** The mods worth searching for, best first: from the verdict of the Advice tab and the tiers. */
  const worth = useMemo(() => ranking(ds, item, rating), [ds, item, rating])
  const unique = item.rarity === 'Unique'
  /** The player's habits, as they were before this item, and what was switched on this one by hand. */
  const known = useMemo(habitsNow, [item]), twice = useMemo(() => counted.has(sameItem(item)), [item]), hand = useRef<Record<string, boolean>>({}), plainly = useRef<Record<string, Edit>>({})
  /** The search is about what the item has. */
  const byMods = preset === 'quick' || preset === 'wide'
  /** Says so on a line that is on or off because the player always has it that way. */
  const yours = (r: Row) => { const h = byMods && !unique && !only && !item.typed && !isGoal(r) && !added.includes(r) ? habitOf(known, habitKey(item.cls, r)) : null; return h !== null && h === !!edits[r.id]?.on && h !== !!plainly.current[r.id]?.on && <em class="yours" title={h ? T(`You always switch this on for ${item.cls}, so the app does it for you. Switch it off once and the app forgets.`, `Bunu ${item.cls} için hep açıyorsun, artık uygulama açıyor. Bir kere kapatırsan unutur.`) : T(`You always switch this off for ${item.cls}, so the app does it for you. Switch it on once and the app forgets.`, `Bunu ${item.cls} için hep kapatıyorsun, artık uygulama kapatıyor. Bir kere açarsan unutur.`)}>{T('your pick', 'senin seçimin')}</em> }
  /** A good mod the app left out of the search by itself, not the player. */
  const spare = (r: Row): boolean => byMods && !unique && !only && !!rating && !isGoal(r) && !added.includes(r) && r.kind === 'mod' && !edits[r.id]?.on && !(r.id in hand.current) && habitOf(known, habitKey(item.cls, r)) === null && worth(r) >= 2
  const always = (r: Row): number => worth(r) + (habitOf(known, habitKey(item.cls, r)) ? 10 : 0)
  const switched = (r: Row, on: boolean) => {
    turn(r, on)
    if (!byMods || unique || only || item.typed || isGoal(r) || added.includes(r) || !keepsHabits()) return
    hand.current = { ...hand.current, [r.id]: on }
    const by: Switched[] = given.flatMap((x) => (x.id in hand.current ? [{ key: habitKey(item.cls, x), base: !!plainly.current[x.id]?.on, now: hand.current[x.id]! }] : []))
    counted.add(sameItem(item)); localStorage.setItem(HABITS, JSON.stringify(learn(known, by, twice)))
  }
  /** Set for this item only. How every item starts is in the settings: a margin that stayed on from the last item is easily overlooked, and then +2 to a level finds +1. */
  const [looser, setLooser] = useState<number | null>(null), tolerance = looser ?? (saved.margin || LOWER)
  const apply = (p: Preset, kept: Row[] = added, margin = tolerance) => {
    setPreset(p)
    const all = presetEdits(rows, p, margin, worth), own = p === 'quick' || p === 'wide', picks = own && !unique, bare = picks ? findable(ds, item, rows, all, worth) : all
    // What the player always switches comes first, and the mods picked by the app make room for it
    const mine = picks && !only && !item.typed ? Object.fromEntries(rows.flatMap((r) => { const h = isGoal(r) || kept.includes(r) ? null : habitOf(known, habitKey(item.cls, r)); return h === null ? [] : [[r.id, { ...all[r.id]!, on: h }]] })) : {}
    const learned = Object.keys(mine).length ? findable(ds, item, rows, { ...all, ...mine }, always) : bare, e = chosenRows(rows, learned).length ? learned : bare
    plainly.current = bare
    if (only && own) for (const r of rows) e[r.id]!.on = twinsOf(rows, r).some((x) => x.mod === only)
    if (sockets && p === 'base' && e.rune_sockets) e.rune_sockets = { on: true, min: String(sockets), max: '' }
    // What the player added stays the way it is
    setEdits((was) => ({ ...e, ...Object.fromEntries(kept.flatMap((r) => (was[r.id] ? [[r.id, was[r.id]!]] : []))) }))
    setLocal(formOf(item, p, !!only))
  }
  /** Switches to similar items first, then the mod that matters least goes, then a Magic item may be a Rare one, then the margin gets wider. */
  const ease = () => {
    if (preset !== 'wide' && !item.typed) { apply('wide'); return }
    if (!item.typed && marks.some((m) => local[m])) { setLocal({ ...local, ...marksOf(item, false) }); return }
    const least = unique && !item.typed ? null : weakest(rows, edits, always)
    if (least) { setEdits(without(rows, edits, least)); return }
    if (item.typed) { setLocal(formOf(item, preset)); return } // no filter is left, so it has to be one of the choices
    if (local.rarity === 'magic' && !item.unidentified) { setLocal({ ...local, rarity: 'any' }); return }
    const more = Math.min(50, tolerance + 15)
    setLooser(more); lower(more)
  }
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => { // before it is drawn: the page never shows other filters than its own first
    const was = back ? views.get(item) : undefined
    if (was) { hand.current = was.hand; plainly.current = was.plainly; setAdded(was.added); setLooser(was.looser); setPreset(was.preset); setLocal(was.local); setEdits(was.edits); setReady(true); return }
    hand.current = {}; setAdded([]); setLooser(null); const { margin } = readSaved(), way = firstWay(item, margin); apply(start === 'goal' && !targets.length ? way : start ?? way, [], margin || LOWER); setReady(true)
  }, [given])
  useEffect(() => { if (auto && ready && auto !== lastAuto) { lastAuto = auto; if (!s.left) search() } }, [ready, auto])
  /** A mod the item already has is only switched on; any other one becomes a line of its own, without a number until one is typed. */
  const add = (r: Row) => {
    const own = given.find((x) => x.kind === 'mod' && x.any.some((id) => r.ids.includes(id)))
    if (!own) { setAdded((l) => [...l, r]); fresh.current = r.id }
    if (own) turn(own, true); else set(r.id, { on: true })
  }
  const drop = (r: Row) => { setAdded((l) => l.filter((x) => x.id !== r.id)); setEdits(({ [r.id]: _, ...rest }) => rest) }
  const set = (id: string, x: Partial<Edit>) => setEdits((e) => ({ ...e, [id]: { ...(e[id] ?? OFF), ...x } }))
  /** Two mods with the same line are one filter, so they go on and off together. */
  const turn = (r: Row, on: boolean) => { for (const x of twinsOf(rows, r)) set(x.id, { on }) }

  const form: Form = { ...local, league: league.name }, text = JSON.stringify(buildQuery(item, rows, edits, form))
  const chosen = chosenRows(rows, edits).map((x) => x.row), count = chosen.length
  /** What the listings at hand were searched with. A narrower question is answered from them, without asking the site again. */
  const sent = s.shown?.ask, now = askOf(rows, edits, form), same = s.shown?.query === text, had = s.shown?.found, everything = !!had && had.total <= had.list.length
  const fit = useMemo(() => (had && sent && !same && covers(sent, now, rows) ? had.list.filter((l) => passes(l, item, rows, now, sent)) : null), [had, sent, text]), sifted = !!fit && (fit.length > 0 || everything), free = same || sifted
  const found = useMemo<Found | undefined>(() => (sifted ? { ...had!, list: fit!, total: fit!.length } : had), [had, fit, sifted])
  /** How many support gem sockets the item's skill has, if the player said so. That is no filter of the search: it only decides which of the listings at hand are shown. */
  const [told, setTold] = useState<Told>(() => toldOf(item)), say = (name: string, n: number | null) => { const { [name]: _, ...rest } = told, next = n ? { ...rest, [name]: n } : rest; counts = { of: sameItem(item), told: next }; setTold(next) }
  useEffect(() => setTold(toldOf(item)), [item])
  const holed = Object.keys(told).length > 0 && !!found?.list.length, like = useMemo(() => (holed ? found!.list.filter((l) => sameSockets(l, told)) : []), [found, told, holed]), none = holed && !like.length
  const seen = useMemo<Found | undefined>(() => (holed && like.length < found!.list.length ? { ...found!, list: like, total: like.length } : found), [found, like, holed])
  /** The search for Fractured items that the site refused without a login. It isn't sent again: the button goes off, and the next press searches the plain way. */
  const [refused, setRefused] = useState<string | null>(null)
  useEffect(() => { if (s.problem?.complex && anyFractured(rows, form)) { setRefused(text); setLocal({ ...local, fractured: null }); s.setProblem(null) } }, [s.problem])
  useEffect(() => setRefused(null), [item])
  const box = useRef<HTMLDivElement>(null)
  /** One press, one search. */
  const search = () => s.search(text, league.name, () => {
    setRefused(null)
    // Your item stays in sight as long as a few listings fit below it; the row of the last items goes first
    requestAnimationFrame(() => {
      const e = box.current, all = e?.closest('.scroll'), more = e && all ? 230 - (all.getBoundingClientRect().bottom - e.getBoundingClientRect().top) : 0, row = all?.querySelector<HTMLElement>('.recent')?.offsetHeight ?? 0
      if (more > row - all!.scrollTop) e!.scrollIntoView({ block: 'start' }); else if (more > 0) all!.scrollTop = row
    })
  }, now)
  const locked = isLocked(s.state), wanted = new Set(chosen.filter((r) => r.kind === 'mod').flatMap((r) => r.any))

  /** The mods of a Waystone go with its own tier, which has a line of its own: a number next to them would say nothing. */
  const tierOf = (m: ItemMod): string => (m.affix && m.def?.id.startsWith('Map') ? m.affix.toUpperCase() : levelOf(m, m.def && tiers.get(m.def)?.tier)), sk = useMemo(() => resolveSockets(ds, item), [ds, item]), worn = (sk.options[0] ?? []).map((a) => a.n), holes = sk.total
  const mine = useMemo(() => { const p = paperOf(wide ? { ...item, base: item.name } : item, rows, tierOf, worn); return { ...p, tiers, mods: p.mods.map((m) => { const n = m.kind === 'skill' && told[skillOf(m.text)?.[1] ?? '']; return n ? { ...m, sockets: { n, sure: true } } : m }) } }, [ds, item, rows, tiers, told])
  /** For the row of the last items, as long as the listings at hand answer the filters: how it looks there, what it was searched for, and the way back to it. */
  useEffect(() => {
    if (!ready || !free || !s.shown) return
    views.set(item, { preset, local, edits, added, looser, hand: hand.current, plainly: plainly.current, at: { ...(start ? { preset: start } : {}), ...(only ? { mod: only } : {}), ...(sockets ? { sockets } : {}), mods: targets } })
    const by = chosen.filter((r) => r.kind === 'mod').map((r) => ({ r, any: new Set(r.any) })), hit = (m: ListingMod) => by.find(({ any }) => wants(any, m))?.r, onPaper = new Set(mine.mods.map(hit)), say = (r: Row) => span(edits[r.id]!)
    look(item, { name: item.name || item.base, rarity: item.rarity, a: (unique ? ds.uniqueArt[item.name] : null) ?? item.baseDef?.a, or: item.baseDef?.a, list: seen?.list ?? [], paper: mine, asked: (m) => { const r = hit(m); return r ? say(r) : null },
      also: [...(unique ? [] : [local.scope === 'type' ? item.base : item.cls]), ...(local.rarity === 'any' ? [] : [local.rarity[0]!.toUpperCase() + local.rarity.slice(1)]), ...(local.corrupted ? ['Corrupted'] : []), ...marks.filter((m) => local[m]).map((m) => (m === 'twice' ? 'Twice Corrupted' : m[0]!.toUpperCase() + m.slice(1))), ...chosen.filter((r) => !onPaper.has(r)).map((r) => `${nameOfTotal(r) ?? headOf(r)} ${say(r)}`)] })
  }, [ready, free, s.shown, edits, local, preset, added, looser, seen, mine])
  const tip = (m: ItemMod): string => tipOf(m, m.def ? tiers.get(m.def) : null)
  const on: On = useMemo(() => ({ base: item.base, corrupted: item.corrupted, runes: worn }), [item, worn])
  const field = (r: Row, end: 'min' | 'max') => { const e = edits[r.id] ?? OFF, own = r.reach?.[end === 'min' ? 0 : 1] ?? Math.abs(r.value ?? 0); return <NumberField label={end === 'min' ? T(`Min: ${r.label}`, `En az: ${r.label}`) : T(`Max: ${r.label}`, `En çok: ${r.label}`)} empty={end} value={e[end]} own={own} size={Math.max(own, r.reach?.[1] ?? 0)} {...(end === 'min' ? { max: e.max } : { min: e.min })}
    first={end === 'min' && fresh.current === r.id && !(fresh.current = null)} set={(v) => { const own = item.typed && r.kind !== 'mod' && !isGoal(r), other = e[end === 'min' ? 'max' : 'min']; turn(r, !own || !!v || !!other); set(r.id, { [end]: v }) }} enter={() => { if (!s.busy && !s.left && !free) search() }} /> }
  /** In the simple view: where the item's value sits in the range of its tier, and the lowest one to search for. */
  const roll = (r: Row) => {
    if (!simple || r.value === null || r.flip) return undefined
    const span = r.reach ?? (r.mod ? r.mod.lines.filter((l) => clean(l) === r.label).map(spanIn)[0] : null)
    if (!span || span[0] < 0 || span[0] === span[1] || (!r.absent && (r.value < span[0] || r.value > span[1]))) return undefined
    return <RollBar span={span} own={r.absent ? null : r.value} min={edits[r.id]?.min ?? ''} label={T(`Lowest value: ${r.label}`, `En düşük değer: ${r.label}`)} set={(min) => { turn(r, true); set(r.id, { min }) }} />
  }
  /** Lines of the mod the site has no filter for (what a Waystone mod pays for): they are still shown, under its first line. */
  const unmatched = (r: Row): string[] => { const list = r.mod ? rows.filter((x) => x.mod === r.mod && x.kind === 'mod') : []; return list[0] === r && r.mod!.affix && !simple ? r.mod!.lines.map(clean).filter((l) => !list.some((x) => x.label.includes(l))) : [] }
  /** Makes a line of the card a filter: the line switches it, the fields on the right narrow it. */
  const pick = (r: Row): Extra => ({ on: !!edits[r.id]?.on, press: () => (added.includes(r) && edits[r.id]?.on ? drop(r) : switched(r, !edits[r.id]?.on)), ...(added.includes(r) && edits[r.id]?.on ? { title: T('Click to take it out of the search', 'Aramadan çıkarmak için tıkla') } : {}), range: r.value !== null && <span class="range" onClick={(e) => e.stopPropagation()}>{field(r, 'min')}{field(r, 'max')}</span> })
  /** The total that is searched for and already counts this mod. */
  const within = (r: Row): Row | undefined => (edits[r.id]?.on || isGoal(r) ? undefined : (r.mod && rows.find((x) => edits[x.id]?.on && x.parts?.includes(r.mod!) && totalFor(x)?.of(r.label))) || totalsOf(rows, r, rows).find((t) => !t.parts && edits[t.id]?.on))
  const line = (r: Row) => {
    const mods = isGoal(r) ? [] : r.mod?.affix ? [r.mod] : r.parts?.filter((m) => m.affix) ?? [], /** The part of a mod without tiers that this row is about. */ bare = (r.mod && !r.mod.affix ? r.mod.lines : r.mark === 'implicit' ? implicits : []).filter((l) => clean(l) === r.label), [tag, about] = r.mark === 'enchant' || r.mark === 'rune' || r.mark === 'implicit' ? tagOf(r.mark, item.corrupted) : bare.length ? tagOf(r.mod!.kind, item.corrupted) : ['', '']
    const inside = within(r)
    if (simple && !all && inside) return null
    return <MineRow key={r.id} wide={simple} kind={kindOf(r) || 'explicit'} affix={mods[0]?.affix} side={r.copies ? (r.copies.length > 1 ? `${r.copies.length}×` : undefined) : mods.length ? mods.map(tierOf).join('+') : tag || spanLabel(bare, false)} tip={r.copies ? T('How many of this Legacy the item has. The number on the right is how many you search for.', 'Itemde bu Legacy\'den kaç tane olduğu. Sağdaki sayı, kaç tane aradığın.') : about ? spanTip(bare, about) : mods.map(tip).join('\n')}
      lines={[r.id === 'uses' ? `${r.value} ${r.value === 1 ? 'use' : 'uses'} remaining` : nameOfTotal(r) ?? r.label, ...unmatched(r)]}
      came={r.kind === 'mod' && !isGoal(r) ? <Came ds={ds} on={on} note={runeNote(sk)} line={{ kind: r.mark ?? (r.mod?.affix ? 'explicit' : 'implicit'), text: r.label, league: !!r.mod && isLeague(r.mod), ...(r.mod?.def ? { def: r.mod.def } : {}) }} /> : undefined}
      after={yours(r)} tell={inside ? <span class="now">{T('in the total', 'toplamda')}</span> : !simple && spare(r) && <span class="now" title={T('Also good, but left out: with everything at once the search would hardly find a listing. Tick it to narrow the search down.', 'Bu da iyi bir mod ama dışarıda kaldı: hepsi birden aranırsa neredeyse hiç ilan çıkmaz. Aramayı daraltmak için işaretle.')}>{T('good too', 'bu da iyi')}</span>} x={{ ...pick(r), ...(inside ? { part: true, title: T(`Already counted in ${nameOfTotal(inside) ?? headOf(inside)}`, `${nameOfTotal(inside) ?? headOf(inside)} içinde zaten sayılıyor`) } : {}) }} below={roll(r)} />
  }
  /** A line that can't be searched for. */
  const plain = (kind: string, l: string[], m?: ItemMod) => { if (simple && !all) return null; const [label, t] = tagOf(kind, item.corrupted); return <MineRow kind={kind} lines={l} affix={m?.affix} side={m?.affix ? tierOf(m) : label || spanLabel(l, false)} tip={m?.affix ? tip(m) : t} came={m?.pending ? undefined : <Came ds={ds} on={on} note={runeNote(sk)} line={{ kind, text: l.map(clean).join('\n') }} />} /> }
  const skill = (l: string) => { const r = rowOf('skill', l), s = atLeast(l), name = skillOf(l)?.[1] ?? ''; return <MineRow kind="skill" lines={[l]} tip={T('A skill the item grants', 'Itemin verdiği skill')} came={<Art class="from" a={ds.skillArt[skillOf(l)?.[1] ?? '']} />} after={r && yours(r)} tell={s && <TellSockets s={s} told={told[name] ?? null} on={(n) => say(name, n)} />} wide={simple} x={r && pick(r)} /> }
  const about = { ...aboutOf(item, holes), ...(wide ? { base: item.name } : {}) }
  const goals = rows.filter(isGoal), own = rows.filter((r) => r.kind === 'mod' && !isGoal(r)), enchants = own.filter((r) => r.mark === 'enchant'), /** The row of a line that isn't a mod of its own. */ rowOf = (mark: Row['mark'], l: string) => own.find((r) => r.mark === mark && r.label === (mark === 'skill' ? l : clean(l))), sums = rows.filter((r) => !item.typed && r.kind !== 'mod' && !isGoal(r) && r.id !== 'uses' && !FACTS.has(r.id)).sort((a, b) => Number(a.kind === 'sum') - Number(b.kind === 'sum'))

  const implicits = item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines), rest = item.mods.filter((m) => m.kind !== 'implicit'), enchanted = item.extras.filter((l) => !isSkill(l) && !enchants.some((r) => r.label === clean(l)))
  const unknown = item.mods.filter((m) => !m.pending && m.kind !== 'implicit' && m.lines.length && !own.some((r) => r.mod === m) && !(unique && m.kind === 'unique')).length
  /** A value of the whole item, as a line above the mods. */
  const sum = (r: Row) => <MineRow key={r.id} wide={simple} kind="sum" tip={COUNTS[r.id]} lines={[item.typed ? nameOfTotal(r) ?? r.label : `${nameOfTotal(r) ?? r.label.replace(/ \(%\)$/, '')}: ${/%/.test(r.label) || totalFor(r)?.percent ? percent(r.value!) : r.value!.toLocaleString(locale())}`]} x={pick(r)} after={<>{yours(r)}{!simple && r.now !== undefined && <small class="now">{T(`20% quality, now ${r.now.toLocaleString(locale())}`, `%20 quality, şimdi ${r.now.toLocaleString(locale())}`)}</small>}</>} />
  /** A small button for something the item is; picked, it says from which value on. */
  const fact = (id: string, text: string, name: string) => { const r = rows.find((x) => x.id === id), x = r && pick(r); return r && x ? <Pill key={id} on={!!x.on} press={x.press!} field={field(r, 'min')}>{x.on ? `${name} ≥` : item.typed ? name : text}</Pill> : null }
  /** A small button for what an item can be besides Corrupted. A click goes on to the next choice: only such items, none of them, doesn't matter. */
  const mark = (m: Mark, name: string, more = '') => { const v = local[m]; return <YesNo key={m} name={name} v={v ?? null} press={() => setLocal({ ...local, [m]: v === null ? true : v ? false : null })} title={(v === null ? T(`Doesn't matter. Click to search only for ${name} items`, `Fark etmez. Yalnızca ${name} olanları aramak için tıkla`) : v ? T(`Only ${name} items. Click to leave them out`, `Yalnızca ${name} olanlar. Onları çıkarmak için tıkla`) : T(`No ${name} items. Click if it doesn't matter`, `${name} olanlar çıkmaz. Fark etmiyorsa tıkla`)) + more} /> }
  const ways: Preset[] = [...(unique || item.unidentified ? [] : ['base' as const]), 'quick', 'wide', ...(goals.length ? ['goal' as const] : [])]
  const lower = (t: number) => { if (preset === 'wide') for (const r of rows) if (r.value !== null && !isGoal(r) && !asIs(r)) set(r.id, fieldsOf(r, t)) }, widen = (t: number) => { setLooser(t); lower(t) }
  const base = !unique && hasCategory(item), free0 = slots(item), rarity = local.rarity !== 'any' ? local.rarity : item.rarity.toLowerCase()
  const pills = item.typed ? <Filters item={item} rows={rows} edits={edits} local={local} set={setLocal} field={field} /> : <div class="pills">
    {base && <Pill on={local.scope === 'type'} title={T(`Only ${item.base}. When this is off, any ${item.cls} counts.`, `Yalnızca ${item.base}. Kapalıyken bütün ${item.cls} aranır.`)} press={() => setLocal({ ...local, scope: local.scope === 'type' ? 'class' : 'type' })}><span lang="en">{item.base}</span></Pill>}
    {fact('ilvl', `Item Level ${item.ilvl}`, 'Item Level')}
    {fact('unidentified_tier', `Unidentified (Tier ${item.hiddenTier})`, 'Unidentified Tier')}
    {fact('rune_sockets', T(`${holes} socket${plural(holes)}`, `${holes} socket`), T('Sockets', 'Socket'))}
    {fact('quality', `Quality ${percent(about.quality?.value ?? 0)}`, 'Quality')}
    {fact('empty_p', T(`${free0.p.open} free prefix${free0.p.open === 1 ? '' : 'es'}`, `${free0.p.open} boş prefix`), T('Free prefixes', 'Boş prefix'))}
    {fact('empty_s', T(`${free0.s.open} free suffix${free0.s.open === 1 ? '' : 'es'}`, `${free0.s.open} boş suffix`), T('Free suffixes', 'Boş suffix'))}
    {!unique && <Pill on={local.rarity !== 'any'} title={local.rarity === 'any' ? T(`Any rarity. Click to search only for ${rarity} items`, `Rarity fark etmez. Yalnızca ${rarity} olanları aramak için tıkla`) : T(`Only ${rarity} items. Click if it doesn't matter`, `Yalnızca ${rarity} olanlar. Fark etmiyorsa tıkla`)} press={() => setLocal({ ...local, rarity: local.rarity === 'any' ? rarity as Form['rarity'] : 'any' })}>{rarity[0]!.toUpperCase() + rarity.slice(1)}</Pill>}
    <YesNo name="Corrupted" v={local.corrupted} title={local.corrupted ? T('Click to search for items that are not corrupted', 'Corrupted olmayanları aramak için tıkla') : T('Click to search for corrupted items', 'Corrupted olanları aramak için tıkla')} press={() => setLocal({ ...local, corrupted: !local.corrupted, ...Object.fromEntries(DEEPER.map((m) => [m, null])) })} />
    {local.corrupted && mark('twice', 'Twice Corrupted', T(". An Architect's Orb does that.", ". Bunu Architect's Orb yapar."))}
    {local.corrupted && unique && mark('cultivated', 'Cultivated', T('. The trade site calls them “Cultivated Vaal Unique”: Vaal Uniques with changed mods.', '. Ticaret sitesindeki adı “Cultivated Vaal Unique”: modları değiştirilmiş Vaal Unique\'ler.'))}
    {item.rarity !== 'Normal' && mark('mirrored', 'Mirrored')}
    {hasHidden(item) && mark('unrevealed', 'Unrevealed', T('. A mod on them is still to be revealed.', '. Üstlerinde henüz açılmamış bir mod var.'))}
    {item.foreseeing && mark('foreseeing', 'Foreseeing', T(". Hinekora's Lock is on them.", ". Üstlerinde Hinekora's Lock var."))}
    {!unique && !item.unidentified && (item.rarity === 'Rare' || item.mods.some((m) => m.fractured)) && mark('fractured', 'Fractured')}
    {!unique && !item.unidentified && (item.rarity === 'Rare' || item.sanctified) && mark('sanctified', 'Sanctified')}
    <Pill on open={panel} title={PRESETS[preset][1](tolerance, unique)} press={() => setPanel(!panel)}>{preset === 'wide' ? T(`Up to ${tolerance}% lower`, `%${tolerance} düşük olabilir`) : PRESETS[preset][0]}</Pill>
  </div>
  const drawer = panel && <div class="drawer">
    <Choice name={T('How', 'Arama şekli')} value={preset} list={ways.map((p) => [p, PRESETS[p][0], PRESETS[p][1](tolerance, unique)] as const)} on={(p) => apply(p)} />
    {preset === 'wide' && <label class="slider" title={PRESETS.wide[1](tolerance, unique)}><span>{T('How much lower', 'Ne kadar düşük olabilir')}</span><input type="range" min="5" max="50" step="5" value={tolerance} onInput={(e) => widen(Number(e.currentTarget.value))} /><b>{percent(tolerance)}</b></label>}
    <p class="hint">{T('For this item only. How every search starts is under Settings.', 'Yalnızca bu item için. Aramaların nasıl başlayacağı Ayarlar\'da.')}</p>
  </div>

  const note = refused ? <Notice title={T('The site wants a login for that search', 'Site bu arama için giriş istiyor')}><p>{T('It didn\'t accept Fractured items with these mods in a search without a login. The Fractured button is off again. The app waits a moment now, then you can search again.', 'Bu modlarla Fractured item aramasını girişsiz kabul etmedi. Fractured düğmesi kapandı. Uygulama şimdi biraz bekler, sonra yeniden arayabilirsin.')}</p>
    <button class="chip" onClick={() => s.onSite(refused)}>{T('Open the wide search on the site', 'Geniş aramayı sitede aç')}</button></Notice>
    : !simple && sifted && fit.length > 0 && !s.busy && <p class="sifted"><span>{T(`${fit.length} of the ${had!.list.length} listings you have fit. The site wasn't asked again.`, `Eldeki ${had!.list.length} ilandan ${fit.length} tanesi uyuyor. Siteye yeniden sorulmadı.`)}</span>
      {!everything && <button class="chip" disabled={s.left > 0} onClick={() => search()}>{T('Search again', 'Yeniden ara')}</button>}</p>
  /** What the sockets left over. More listings are only looked for when the player asks. */
  const many = Object.values(told).join(' / '), socketed = holed && !s.busy && <p class="sifted"><span>{none ? T(`None of the ${found!.list.length} listings here has a skill with ${many} sockets.`, `Buradaki ${found!.list.length} ilanın hiçbirinde skill ${many} socket'li değil.`)
    : T(`${like.length} of the ${found!.list.length} listings here have a skill with ${many} sockets. The site wasn't asked again.`, `Buradaki ${found!.list.length} ilandan ${like.length} tanesinde skill ${many} socket'li. Siteye yeniden sorulmadı.`)}</span>
    {none && found!.left > 0 && <button class="chip" disabled={s.busy || s.left > 0} onClick={s.more}>{T(`Show ${Math.min(10, found!.left)} more`, `${Math.min(10, found!.left)} ilan daha göster`)}</button>}</p>

  /** The simple view leaves out the totals that aren't searched for. */
  const shownSums = simple && !all ? sums.filter((r) => edits[r.id]?.on) : sums
  const just = (ids: string[]) => sums.every((r) => ids.includes(r.id)), skills = item.extras.filter(isSkill)
  /** What the item has besides its mods, each kind under its name. */
  const groups = ([
    [just(HURTS) ? T('Damage', 'Hasar') : just(GUARDS) ? T('Defences', 'Savunma') : T('Totals', 'Toplamlar'), shownSums.length > 0 && <div lang={T('en', 'tr')}>{shownSums.map(sum)}</div>],
    ['Skill', skills.length > 0 && skills.map(skill)],
    ['Enchant', enchants.length + enchanted.length > 0 && <>{enchants.map(line)}{enchanted.map((l) => plain('enchant', [l]))}</>],
    [T('Runes', 'Rune'), item.runes.length > 0 && runeLines(ds, item).map(({ line: l }) => { const r = rowOf('rune', l); return r ? line(r) : plain('rune', [l]) })],
    ['Implicit', implicits.length > 0 && implicits.map((l) => { const r = /^\d+ uses? remaining/.test(l) && rows.find((x) => x.id === 'uses'); const x = r || rowOf('implicit', l); return x ? line(x) : plain('implicit', [l]) })],
    [T('Mods you picked', 'Seçtiğin modlar'), goals.length > 0 && goals.map(line)],
  ] as [string, ComponentChildren][]).filter(([, list]) => list)

  const strip = <Strip state={s.state} off={s.busy || s.left > 0} onSite={() => s.onSite(text)} again={s.shown?.query === text ? () => search() : undefined} />, price = seen?.total && !none ? <Worth list={seen.list} total={seen.total} old={!free} trend={trend} /> : before
  /** In the simple view: what else the search asks for, in words, because its buttons are put away. */
  const besides = [local.scope === 'type' ? item.base : item.cls, ...(unique || local.rarity === 'any' ? [] : [rarity[0]!.toUpperCase() + rarity.slice(1)]), ...([['Corrupted', local.corrupted], ...marks.map((m) => [m === 'twice' ? 'Twice Corrupted' : m[0]!.toUpperCase() + m.slice(1), local[m] ?? null])] as [string, boolean | null][]).flatMap(([n, v]) => (v === null ? [] : [v ? n : T(`not ${n}`, `${n} değil`)])), ...rows.filter((r) => FACTS.has(r.id) && edits[r.id]?.on).map((r) => `${headOf(r)} ≥ ${edits[r.id]!.min || r.value}`)]
  const parts = rows.filter((r) => (r.kind === 'mod' || edits[r.id]?.on) && !FACTS.has(r.id) && !within(r)), listed = parts.length, ticked = parts.filter((r) => edits[r.id]?.on).length
  const current = s.shown?.query === text, /** In the simple view: how many there are, and the two buttons, in one line above the list. */ bar = simple && <div class="tally"><button class="shut" aria-expanded={!folded} onClick={() => setFolded(!folded)}>{folded ? T('Show mods', 'Modları göster') : T('Collapse', 'Daralt')}<i class="chev" /></button><span title={sifted && fit.length > 0 ? T(`${fit.length} of the ${had!.list.length} listings you have fit. The site wasn't asked again.`, `Eldeki ${had!.list.length} ilandan ${fit.length} tanesi uyuyor. Siteye yeniden sorulmadı.`) : undefined}>{!!seen?.total && !none && T(`${seen.total.toLocaleString(locale())} listing${plural(seen.total)}`, `${seen.total.toLocaleString(locale())} ilan`)}</span>
    {!s.consent && !locked && <button class={current || free ? 'chip' : 'primary'} disabled={s.busy || s.left > 0} onClick={() => search()}>{s.busy ? T('Searching…', 'Aranıyor…') : s.left > 0 ? T(`Wait ${clockLeft(s.left)}`, `${clockLeft(s.left)} bekle`) : current ? T('Refresh', 'Yenile') : T('Search', 'Ara')}</button>}
    <button class="chip" title={T('Opens the same search on the official site, pathofexile2.com/trade, in your browser. The listings come from there.', 'Aynı aramayı resmi sitede, pathofexile2.com/trade üzerinde tarayıcında açar. İlanlar oradan gelir.')} onClick={() => s.onSite(text)}>Trade<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5H3V13h9.5V9.5M9.5 3H13v3.5M13 3 7.5 8.5" /></svg></button></div>
  return <div class={`pricing ${simple ? 'simple' : ''}`}>
    {simple ? null : strip}
    {saved.view === null && <PickView on={(view) => save({ view })} />}
    {!simple && <Recent ds={ds} now={item} league={league} />}
    <LeagueGone league={league} />
    <div class={`gate ${locked ? 'locked' : ''}`}><LockCard state={s.state} onSite={() => s.onSite(text)} /><div inert={locked}>
      {simple ? <HeadLine a={about} flags={flagsOf(item)} /> : <Head a={about} flags={flagsOf(item)} page={wide ? null : unique && item.name ? item.name : item.base} figure={<Figure ds={ds} def={item.baseDef} base={item.base} name={item.name} rarity={item.rarity} sockets={holes} worn={worn} unsure={item.runes.length > 0 && !worn.length} needs={item.props.find((l) => l.startsWith('Requires'))} />}>
        {price}</Head>}
      {simple && <div class="besides"><Pill on={all} open={all} title={T(`Also searched for: ${besides.join(', ')}. Click for all filters.`, `Bunlar da aranır: ${besides.join(', ')}. Bütün filtreler için tıkla.`)} press={() => { setAll(!all); setFolded(false) }}>{item.typed ? `${T('Filters', 'Filtreler')}${changed(item, rows, edits, local) ? ` · ${changed(item, rows, edits, local)}` : ''}` : T(`${ticked} of ${listed} mods`, `${ticked} / ${listed} mod`)}</Pill>{!seen?.total && before}</div>}
      {(!simple || all) && <>{pills}{drawer}</>}
      <div class="mine" lang="en" hidden={simple && folded}>
        {groups.map(([name, list]) => <Group key={name} name={name} bare={simple}>{list}</Group>)}
        <Group name={goals.length ? T('Mods on the item', 'Itemdeki modlar') : T('Mods', 'Modlar')} bare={simple || !groups.length || !rest.length}>{rest.filter((m) => !own.some((r) => r.copies?.includes(m) && r.mod !== m)).flatMap((m) => { const list = own.filter((r) => r.mod === m && r.mark !== 'enchant'); return list.length ? list.map(line) : hiddenMod(m).map((l) => plain(m.affix ? 'explicit' : 'unique', [l], m)) })}</Group>
        {!rest.length && !item.typed && <p class="hint" lang={T('en', 'tr')}>{item.unidentified ? T('Its mods show once you identify it. It is compared with other unidentified ones.', 'Modları identify edince görünür. Öbür kimliksizlerle karşılaştırılır.') : T('No mods on it yet.', 'Üzerinde henüz mod yok.')}</p>}
        {(item.typed || (!unique && !item.unidentified && (!simple || all))) && <AddMod ds={ds} item={item} own={given} wholeClass={local.scope === 'class'} taken={new Set(chosen.flatMap((r) => r.any))} pick={add} />}
      </div></div></div>
    {unknown > 0 && <p class="hint">{T(`${unknown} mod${plural(unknown)} couldn't be matched to the market, so ${unknown === 1 ? 'it' : 'they'} can't be added to the search.`, `${unknown} modun pazar karşılığı bulunamadı; aramaya eklenemiyor.`)}</p>}
    {bar}
    <Results anchor={box} gated quiet={simple} ease={ease} ds={ds} s={s} text={text} count={count ? T(`${count} filter${plural(count)}`, `${count} filtre`) : T('no filters', 'filtresiz')} wanted={wanted} free={free} found={seen} bare={none} rows={[...chosen].sort((a, b) => COLUMN[a.kind] - COLUMN[b.kind])} mine={item.typed ? undefined : mine} onSearch={() => search()} note={<>{note}{socketed}</>} saved={saved} save={save} before={null} />
  </div>
}
