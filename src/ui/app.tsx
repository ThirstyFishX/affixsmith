import './turkish.ts'
import { render, type ComponentChildren } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { NAME, newer } from '../core/brand.ts'
import { language, T, locale, type Lang } from '../core/lang.ts'
import { changeName, summaryOf } from '../data/compare.ts'
import { buildActions, type Action, type Group } from '../core/actions.ts'
import { rateItem, type Judged, type Rating } from '../core/advice.ts'
import { unknownItems } from '../core/coverage.ts'
import { isSame, renew, type Edit } from '../core/change.ts'
import { affixes, canBeRare, canCraft, families, maxSlots, poolOf, slots, type Family } from '../core/engine.ts'
import { ADVICE } from '../core/features.ts'
import type { Ends } from '../core/army/ends.ts'
import type { Target } from '../core/goal.ts'
import type { Picture } from '../core/plates.ts'
import type { Event as GuideEvent } from '../core/guide.ts'
import type { Missed } from '../main/copy-listener.ts'
import type { GameNames } from '../core/game-names.ts'
import type { Order } from '../core/loot-filter.ts'
import type { FilterState } from '../main/loot-file.ts'
import type { GameLang, Reading } from '../main/reader.ts'
import { parseItem } from '../core/parse.ts'
import { resolveSockets } from '../core/sockets.ts'
import { reveal, revealOptions, tryAction, tryVaal, type Trial, type VaalOutcome } from '../core/simulate.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef, Wanted } from '../core/types.ts'
import type { Theme } from '../core/value.ts'
import type { DataState } from '../main/data.ts'
import type { UpgradeState } from '../main/upgrade.ts'
import { updateGate } from '../core/update-gate.ts'
import { UpdateScreen } from './update-screen.tsx'
import { ReportPanel } from './report.tsx'
import { WAND_REAL } from '../../test/samples.ts'
import type { Preset } from '../core/market.ts'
import { rollOf, type On } from '../core/origin.ts'
import { atLeast, isSkill } from '../core/skill.ts'
import { isGone, leagueFor, type PriceBook } from '../core/price.ts'
import { AdviceTab, type Choice } from './advice.tsx'
import type { PlanKind, Rect } from '../core/army/panel.ts'
import { ArmyLabels, ArmyPanel, armyLog, scanArmy, type ArmyScan } from './army.tsx'
import { TemplePanel, takeIn, type Told } from './temple.tsx'
import { scanTemple, templeLog } from './temple-scan.ts'
import { GuideWindow } from './guide.tsx'
import { HowTo } from './howto.tsx'
import { Notice, Tag, forget, keptFor, tell, textOf, type Shown } from './listings.tsx'
import { MakeTab } from './make.tsx'
import { MarketTab, hasLeague, readSaved, wayBack, writeSaved } from './market.tsx'
import { MethodsTab, type View } from './methods.tsx'
import { Block, Card, Facts, Figure, Line, RANGE_HEAD, Rolls, Stale, TIER_HEAD, aboutOf, flagsOf, hiddenMod, levelOf, spanLabel, spanTip, sureOf, tagOf, tipOf } from './card.tsx'
import { Back, Money, Came, runeNote, auraOf, isLeague, Pips, Price, PriceContext, Rule, Skill, makePrices, shown, since, clean, flat, setNames } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { setPlanData } from './planner.ts'
import { ReachTab } from './reach.tsx'
import { RecentContext } from './recent.tsx'
import { DEFAULT_KEYS, KEY_ACTIONS, canCopy, caps, takesPicture, type ClickAway, type CopyThen, type Go, type KeyAction, type Picked, type PictureKey } from '../core/keys.ts'
import type { Answer, BulkAnswer, TradeState } from '../core/listings.ts'
import type { Day, ScoutBook } from '../core/scout.ts'
import { Caps, StartKeys, type KeyState } from './keys.tsx'
import { RuneLabels, RunesPanel, scanRunes, type Scan } from './runes.tsx'
import { StashLabels, readyGear, readyIcons, scanStash, stashLog, type StashScan } from './stash.tsx'
import { ToolBar } from './bar.tsx'
import { LoginNote } from './account.tsx'
import { PlusOffer } from './plus-offer.tsx'
import { PickView } from './view.tsx'
import type { Tool } from '../core/bar.ts'
import { Badge } from './logo.tsx'
import { LATEST, SettingsPanel, cameBack, hasNews, type Options, type Page } from './settings.tsx'
import { Trend, useDays } from './chart.tsx'
import type { League } from './league.tsx'
import { PricesPanel, UniquePrice, uniqueOf, usePriceList, type Row } from './prices.tsx'
import { FilterNews, LootFilter } from './loot-filter.tsx'
import { StashSearch } from './stash-search.tsx'
import { FindPage } from './find.tsx'
import { typedItem } from '../core/typed.ts'
import { gemText, type Line as TextLine } from '../core/gem-line.ts'
import { readGem } from './gem-name.ts'
import { ThingView, type Thing } from './thing.tsx'
import { Drops } from './drops.tsx'
import { scaleOf, type TextSize } from '../core/text-size.ts'
import { ScaleContext } from './side.tsx'
import { dropsOf } from '../core/boss-drops.ts'
import { Which } from './which.tsx'

declare global {
  interface Window { helper: { plusSwitch(): Promise<import('../main/plus-setup.ts').Switched>; onPlusState(f: (s: UpgradeState) => void): () => void; data(): Promise<string>; dataState(): Promise<DataState>; onDataState(f: (s: DataState) => void): void; onDataChanged(f: () => void): void; upgradeState(): Promise<UpgradeState>; onUpgradeState(f: (s: UpgradeState) => void): void; /** Downloads and installs the new version. */ upgrade(): Promise<'ok' | 'page' | 'failed'>; checkData(): void; /** Opens the project page in the browser. */ openRepo(page?: 'releases'): void; /** Opens a page of GGG in the browser. */ openOfficial(page: import('../main/site.ts').Official): void; report(item: string | null, data: string, open?: boolean): Promise<{ text: string; cut: boolean }>; readClipboard(): Promise<string>; hide(): void; /** The side window has drawn its content; this is its height. */ sideSize(name: 'side' | 'drops', height: number): void; /** What the guide knows from the game's log, oldest first. */ guide(): Promise<GuideEvent[]>; onGuide(f: (events: GuideEvent[]) => void): () => void; onGuideKey(f: () => void): () => void; /** The guide is drawn, this high. */ guideSize(height: number): void; /** Lets the player pick the game's log; returns the reason if it isn't one. */ pickLog(): Promise<string | null>; /** Opens the official market page in the browser; returns the reason if it can't. */ openTrade(league: string, query: string | null): Promise<string | null>; tradeState(): Promise<TradeState>; /** Returns a function that stops listening. */ /** The search is answered, the first listings are still on the way. */ onTradeTotal(f: (total: number) => void): () => void; onTradeState(f: (s: TradeState) => void): () => void; tradeSearch(league: string, query: string): Promise<Answer>; tradeMore(no: number): Promise<Answer>; /** Sellers of a stackable item; code is its code on the site. */ tradeBulk(league: string, code: string): Promise<BulkAnswer>; tradeOpen(no: number): void; /** Seven days of an item's prices; id is its poe2scout number. */ priceDays(league: string, id: number): Promise<Day[] | null>; /** Hourly trade prices of the league; null if off or not downloaded yet. */ openBuilds(league: string): void; openPage(site: 'wiki' | 'db' | 'mods', name: string): void; planner(how: string): void; prices(league: string): Promise<PriceBook | null>; onPrices(f: () => void): void; /** Is a text box in use; the window only takes the keyboard then. */ typing(on: boolean): void; onShoot(f: (source: string, h: number, what: PictureKey, again: boolean) => void): void; /** The price key copied nothing and may look for a support gem on the screen. */ onLook(f: (source: string, then: Go) => void): void; looked(read: boolean): void; readLines(lines: TextLine[], again: boolean): Promise<{ texts: string[] } | { error: string }>; /** The stash was read; how it went, for the log. */ pictureRead(how: string): void; /** The labels on top of the game are drawn and need this much of it. */ labelsAt(box: { x: number; y: number; width: number; height: number }, places: { x: number; y: number; w: number; h: number }[], holds: 'passing' | 'busy' | 'stays', ends?: Ends): void; /** The movable box with the plan for the army is drawn: which screen it is for, where it usually goes and what it must not cover. */ panelAt(kind: PlanKind, box: Rect, keep: Rect | null): void; panelHome(): void; panelClose(): void; onPanelMoved(f: (moved: boolean) => void): () => void; onLabelsGone(f: () => void): void; /** The items at these places of the list were clicked in the stash or the inventory. */ onLabelTaken(f: (at: number[]) => void): void; /** null: no picture could be taken. */ readPicture(p: Picture | null, again?: boolean): Promise<Reading & { game?: GameLang }>; gameNames(): Promise<GameNames>; /** The app's own loot filter: a file next to the player's. Whatever comes back as a text went wrong. */ lootFilter: { state(): Promise<FilterState>; /** The player's filter has a new version that isn't in the app's one yet. */ changed(): Promise<boolean>; /** Picks a filter the game keeps in sync. */ follow(id: string): Promise<void>; pick(): Promise<string | null>; none(): Promise<void>; /** The bytes of a sound file. */ sound(name: string): Promise<Uint8Array<ArrayBuffer> | null>; /** Its name, once one is picked. */ pickSound(): Promise<string | null>; save(order: Order): Promise<string | null>; remove(): Promise<string | null> }; /** What the game writes on items, when it runs in Turkish. */ gameLines(): Promise<{ game: GameLang; words: { lines: Record<string, string>; texts: Record<string, string>; unsure?: string[] } | null }>; gameIs(game: GameLang): void; onMissed(f: (why: Missed) => void): void; marketPrices(league: string): Promise<ScoutBook | null>; itemShown(now?: boolean): void; planView(on: boolean): void; onItemText(f: (t: string, asked: boolean, then: Go | null) => void): void; onAction(f: (a: Go | 'settings') => void): void; keys(): Promise<KeyState>; options(): Promise<Options>; setOption(name: keyof Options, on: boolean | CopyThen | ClickAway | Lang | TextSize): void; /** Returns the key that was saved, and what the player has to know about it. */ setKey(a: KeyAction, keys: string | null, /** Also on a skill key of the game. */ anyway?: boolean): Promise<Picked>; resetKeys(): void; /** Keeps the old keys from firing while waiting for a new one. */ pauseKeys(on: boolean): void; onKeys(f: () => void): void; onDemo(f: () => void): void } }
}

const clock = (iso: string) => new Date(iso).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
type Tab = 'advice' | 'how' | 'mods' | 'ways' | 'make' | 'market'
/** The tab to open after a click and how it starts. A new n builds the tab from scratch. */
interface Jump { tab: Tab; n: number; only?: Affix; q?: string; group?: Group; view?: View; preset?: Preset; mod?: ItemMod; sockets?: number; mods?: ModDef[]; /** Prefixes and suffixes apart, instead of the most wanted first. */ split?: boolean; /** Brought back from the row of the last items. */ back?: boolean; /** Search as soon as the market tab opens. */ search?: boolean; /** The key was pressed with the tab open already: the same, without building it again. */ press?: number }
const TABS = ([['advice', T('Advice', 'Öneri')], ['how', T('How to', 'Nasıl yapılır?')], ['mods', T('Possible mods', 'Ne gelebilir?')], ['ways', T('Methods', 'Craft yolları')], ['make', T('Craft it yourself', 'Kendin craft et')]] as [Tab, string][]).filter(([t]) => ADVICE || t !== 'advice')
/** The tab a new kind of item opens on. */
const HOME: Tab = ADVICE ? 'advice' : 'mods'

function App() {
  const [ds, setDs] = useState<Dataset | null>(null)
  /** The real item copied from the game; trials don't touch it. */
  const [real, setReal] = useState<Item | null>(null)
  const [trials, setTrials] = useState<Trial[]>([])
  const item = trials.at(-1)?.item ?? real
  /** The item read last; events in quick succession look here instead of waiting for the screen to be drawn. */
  const current = useRef<Item | null>(null)
  const setItem = (i: Item) => { current.current = i; setTrials([]); setReal(i) }
  /** The screen shown instead of the item. */
  const [panel, setPanel] = useState<'settings' | 'prices' | 'runes' | 'report' | 'stash' | 'loot' | 'army' | 'temple' | 'find' | null>(() => (cameBack() ? 'settings' : null)), [scan, setScan] = useState<Scan | null>(null), [stash, setStash] = useState<StashScan | null>(null), [army, setArmy] = useState<ArmyScan | null>(null), [temple, setTemple] = useState<Told>({ n: 0 }), nthStash = useRef(0), /** The player moved an item while the inventory was still being read: what the picture shows of it is old. */ moved = useRef(false), [/** Items of it that were clicked since. */ taken, setTaken] = useState<ReadonlySet<number>>(new Set()), [/** Prices stand on top of the game, this high. */ above, setAbove] = useState<{ h: number; what: PictureKey } | null>(null), [page, setPage] = useState<Page>('general'), [options, setOptions] = useState<Options | null>(null)
  /** Something you don't craft but want the price of. */
  const [seekNo, setSeekNo] = useState(0), [seekText, setSeekText] = useState(''), /** The item copied last, while one that was only named in the market search stands in its place. */ kept = useRef<{ item: Item; text: string } | null>(null)
  const [asked, setThing] = useState<Thing | null>(null), /** The key on the page, or the one this page was opened from, and what it leads to. */ keyed = asked && (dropsOf(asked.names) ? asked : asked.from), boss = keyed ? dropsOf(keyed.names) : undefined, thing = useRef<Thing | null>(null), nth = useRef(0), /** The update screen is up. */ held = useRef(false)
  const setAsked = (t: Thing | null) => { thing.current = t; setThing(t) }
  const [keyState, setKeyState] = useState<KeyState>({ keys: DEFAULT_KEYS, taken: [] })
  const [message, setMessage] = useState<string | null>(null)
  const [jump, setJump] = useState<Jump>({ tab: HOME, n: 0 })
  const tab = jump.tab
  /** The crafting page left last: the Craft button at the top goes back there from the price. */
  const craft = useRef<Tab>(HOME); if (tab !== 'market') craft.current = tab
  const [targets, setTargets] = useState<Target[]>([])
  const [choice, setChoice] = useState<Choice>('start')
  /** What the player wants changed on the item in "Craft it yourself"; it stays while the same item is copied again. */
  const [edit, setEdit] = useState<Edit | null>(null)
  const [wantTheme, setTheme] = useState<Theme | null>(null)
  /** Pages that are used while clicking in the game: a crafting plan, the army, the temple, the Runeshape list, the stash search, and the first page with the keys. A click back into the game hides everything else. */
  const follows = panel ? panel === 'army' || panel === 'temple' || panel === 'runes' || panel === 'stash' : !asked && !(item && tab === 'market')
  useEffect(() => window.helper.planView(follows), [follows])
  const [data, setData] = useState<DataState | null>(null)
  const [upgrade, setUpgrade] = useState<UpgradeState | null>(null), [skipped, setSkipped] = useState<string | null>(null), /** The update button: pressed, and what came of it. */ [update, setUpdate] = useState<{ version: string; waiting: boolean; bad: boolean } | null>(null)
  /** The last item text: when the data is updated, the same item is read again with it. */
  const last = useRef<string | null>(null), /** The same for a problem report, with items that only have a price. Text that isn't an item never gets here. */ seen = useRef<string | null>(null)

  useEffect(() => {
    const load = () => window.helper.data().then((t) => { const d = JSON.parse(t) as Dataset; setNames(d); setPlanData(d, t, buildActions(d)); setDs(d) })
    void load()
    void window.helper.dataState().then(setData)
    window.helper.onDataState(setData)
    void window.helper.upgradeState().then(setUpgrade)
    window.helper.onUpgradeState(setUpgrade)
    window.helper.onDataChanged(() => { setTargets([]); void load() })
  }, [])
  /** Puts an item on the page. same: it is the one from before, so what was picked and found for it stays. */
  const place = (i: Item, text: string, same: boolean) => {
    const other = current.current?.baseDef?.p !== i.baseDef?.p
    if (i.typed && current.current && !current.current.typed && last.current) kept.current = { item: current.current, text: last.current }
    last.current = text; tell(i, text)
    if (same) setTrials([]); else setItem(i)
    setAsked(null); setPanel(null); setMessage(null); setEdit((e) => (e && isSame(e, i) ? e : null))
    if (other) { setTargets([]); setChoice('start'); setTheme(null); craft.current = HOME; setJump((j) => ({ tab: j.tab === 'market' || j.tab === 'make' ? j.tab : HOME, n: j.n + 1 })) }
    else if (!same) setJump((j) => (j.back ? { tab: j.tab, n: j.n + 1 } : j)) // how the other one was looked for says nothing about this one
  }
  useEffect(() => {
    if (!ds) return
    forget()
    const show = (text: string, asked: boolean, then: Go | null = null) => {
      const r = parseItem(ds, text)
      if (r.ok || r.why === 'unsupported') seen.current = text
      if (r.ok) {
        const same = text === last.current && !!current.current
        place(same ? current.current! : r.item, text, same)
        if (then) doAction(then, same)
      } else if (r.why === 'not-item') { if (asked) setMessage(T('No item found. Hover an item in the game and press again.', 'Item bulunamadı. Oyunda bir itemin üstüne gelip yeniden bas.')); return }
      else if (r.why === 'language') setMessage(T('This language of the game can\'t be read yet. It works with the game in English or Turkish.', 'Oyunun bu dili henüz okunamıyor. Oyun İngilizce ya da Türkçeyken çalışıyor.'))
      else {
        const t: Thing = { names: r.names ?? [], stack: r.stack ?? 1, level: r.level ?? null, ...(r.area ? { area: r.area } : {}), gem: r.gem, unknown: r.unknown, auto: then === 'search' ? ++nth.current : 0 }, old = thing.current
        tell(t, text)
        setPanel(null); setAsked(old && JSON.stringify({ ...old, auto: 0 }) === JSON.stringify({ ...t, auto: 0 }) && (!t.auto || found(old)) ? old : t); setMessage(then === 'affixes' ? NO_AFFIX : null); return
      } // gem, currency and so on: only the price is shown, the window doesn't open on its own
      window.helper.itemShown()
    }
    showText = show
    setEdit((e) => e && renew(e, ds))
    if (kept.current) { const { text } = kept.current, r = parseItem(ds, text); kept.current = r.ok ? { item: r.item, text } : null }
    const named = current.current?.typed, typed = named && typedItem(ds, named)
    if (named) { if (typed) setItem(typed); else { current.current = null; setTrials([]); setReal(null) } return }
    const again = last.current && parseItem(ds, last.current)
    if (again && again.ok) { tell(again.item, last.current!); setItem(again.item) }
  }, [ds])
  /** Pressed, for this version. A download that was already running when it was pressed says by itself how it ended. */
  const mine = !!update && update.version === upgrade?.version, failed = mine && !update.waiting && (update.bad || upgrade?.step === 'out')
  const gate = updateGate(upgrade, { failed, skipped, auto: options?.selfUpdate !== false })
  held.current = !!gate
  shootNow = (source, h, what, again) => {
    if (gate) { void window.helper.readPicture(null); window.helper.itemShown(true); return }
    if (!ds) { void window.helper.readPicture(null); return }
    // The army key takes its plan away. If another screen is open by now, the plan for that one comes instead
    if (what === 'army' && again) {
      const at = performance.now(), show = (s: ArmyScan) => { setTaken(new Set()); setArmy(s); setPanel('army'); setAbove({ h, what }) }
      void scanArmy(ds, source, show, army).then((s) => { if (s && !('error' in s)) show(s); else window.helper.labelsAt({ x: 0, y: 0, width: 0, height: 0 }, [], 'passing'); window.helper.pictureRead(`${s ? armyLog(s) : 'the same screen, plan taken away'}, ${Math.round(performance.now() - at)} ms`) })
      return
    }
    if (what === 'temple') { // nothing is drawn over the game
      const at = performance.now()
      window.helper.labelsAt({ x: 0, y: 0, width: 0, height: 0 }, [], 'passing')
      void scanTemple(source).then((s) => { setTemple((t) => takeIn(ds, s, t.n + 1)); setPanel('temple'); window.helper.itemShown(true); window.helper.pictureRead(`${templeLog(s)}, ${Math.round(performance.now() - at)} ms`) })
      return
    }
    setAbove({ h, what })
    if (what === 'runes') { setScan({ busy: true }); void scanRunes(ds, scout, source).then(setScan); return }
    setTaken(new Set()); moved.current = false
    if (what === 'army') {
      const at = performance.now()
      setArmy({ busy: T('Reading both armies… Click nothing until it is done.', 'İki ordu okunuyor… Bitene kadar bir yere tıklama.') }); setPanel('army')
      void scanArmy(ds, source, setArmy).then((s) => { if (!s) return; setArmy(s); window.helper.pictureRead(`${armyLog(s)}, ${Math.round(performance.now() - at)} ms`) })
      return
    }
    const n = ++nthStash.current, show = (s: StashScan) => { if (n === nthStash.current && !moved.current) setStash(s) }, at = performance.now() // a late answer must not replace a newer one
    show({ busy: T('Reading your items… Click nothing until the prices are there.', 'Itemlerin okunuyor… Fiyatlar çıkana kadar bir yere tıklama.') })
    void scanStash(ds, scout, book, source, show).then((s) => { show(s); window.helper.pictureRead(`${stashLog(s)}, ${Math.round(performance.now() - at)} ms`) })
  }
  lookNow = (source, then) => {
    if (gate || !ds) { window.helper.looked(false); return }
    void readGem(ds, source).catch(() => null).then((name) => { if (name) showText(gemText(name), true, calm(then) as Go); window.helper.looked(!!name) })
  }
  /** While the update screen is up a press only gets the item ready: closing that screen must not send a search. */
  const calm = <A,>(a: A): A | 'market' => (a === 'search' && held.current ? 'market' : a)
  useEffect(() => {
    window.helper.onShoot((source, h, what, again) => shootNow(source, h, what, again))
    window.helper.onLook((source, then) => lookNow(source, then))
    window.helper.onLabelsGone(() => setAbove(null))
    window.helper.onLabelTaken((at) => { moved.current = true; setTaken((t) => new Set([...t, ...at])) })
    window.helper.onItemText((t, asked, then) => showText(t, asked, calm(then)))
    window.helper.onAction((a) => doAction(calm(a)))
    const keys = () => { void window.helper.keys().then(setKeyState); void window.helper.options().then(setOptions) }
    keys(); window.helper.onKeys(keys)
    let fade = 0
    window.helper.onMissed((why) => { if (why === 'same' && !last.current) return; const text = MISSED[why]; setMessage(text); clearTimeout(fade); if (why === 'same' || why === 'none' || why === 'unread' || why === 'ctrl' || why === 'alt' || why === 'click') fade = window.setTimeout(() => setMessage((m) => (m === text ? null : m)), why === 'none' || why === 'unread' ? 15_000 : 8000) })
    addEventListener('pointerdown', (e) => window.helper.typing(!!(e.target as Element).closest?.('select, textarea, input:not([type=checkbox], [type=range])')), true)
    window.helper.onDemo(() => setTimeout(() => showText(WAND_REAL, true), 400))
    manualRead = () => void window.helper.readClipboard().then((t) => showText(t, true))
  }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') window.helper.hide() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])

  const [league, setName] = useState(() => readSaved().league), [gone, setGone] = useState(false), pickLeague = (l: string) => { writeSaved({ league: l }); setName(l); setGone(false) }
  const [book, setBook] = useState<PriceBook | null>(null), [priceTick, setPriceTick] = useState(0)
  useEffect(() => window.helper.onPrices(() => setPriceTick((n) => n + 1)), [])
  useEffect(() => {
    let live = true // a late old answer must not replace a newer one
    void window.helper.prices(league).then((b) => { if (!live) return; setBook(b); setGone(!!b && isGone(league, b)); const l = b ? leagueFor(league, hasLeague(), b) : league; if (l !== league) pickLeague(l) })
    void window.helper.marketPrices(league).then((b) => { if (live) setScout(b) })
    return () => { live = false }
  }, [league, priceTick])
  const prices = useMemo(() => makePrices(ds, book), [ds, book]), where: League = { name: league, set: pickLeague, all: book?.leagues ?? [], gone, toSettings: () => { setPage('prices'); setPanel('settings') } }
  const [scout, setScout] = useState<ScoutBook | null>(null)
  // The item pictures are fetched as soon as the stash key is picked, so the first press in the game doesn't have to wait for them
  useEffect(() => { if (panel === 'settings' && keyState.keys.stash && ds) void readyIcons(ds, scout, book).then(() => readyGear(ds, scout, book)) }, [keyState.keys.stash])

  const actions = useMemo(() => (ds ? buildActions(ds) : []), [ds])
  const rating = useMemo(() => (ds && item ? rateItem(ds, item, wantTheme ?? undefined) : null), [ds, item, wantTheme])
  const toggleTarget = (m: ModDef) => setTargets((t) => (t.includes(m) ? t.filter((x) => x !== m) : [...t.filter((x) => !(x.t === m.t && x.g.join() === m.g.join() && x.s.map((s) => s[0]).join() === m.s.map((s) => s[0]).join())), m]))

  /** A mod added to the target by hand puts your own target first in the Advice tab. */
  const pickTarget = (m: ModDef) => { toggleTarget(m); setChoice('own') }

  const scroll = useRef<HTMLDivElement>(null), tabs = useRef<HTMLElement>(null)
  /** A new tab starts at the top of its list; if the item card is on screen, it stays in place. The tabs themselves are always at the top; the price has a screen of its own, without them. */
  const go = (t: Tab, at: Partial<Jump> = {}) => {
    const s = scroll.current, main = s?.querySelector('main')
    if (s && (t === 'market' || tab === 'market' || !main)) s.scrollTop = 0
    else if (s && main) s.scrollTop = Math.min(s.scrollTop, Math.max(0, main.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - (tabs.current?.offsetHeight ?? 0)))
    setJump((j) => ({ ...at, tab: t, n: j.n + 1 }))
  }

  /** One of the last items, from the row on the price page: it comes back with its listings and its filters, and nothing is searched. */
  const recall = ({ of }: Shown) => {
    const text = textOf(of)
    if (text) seen.current = text // read as an item or a thing before
    if ('names' in of) { setPanel(null); setMessage(null); setAsked(of as Thing); scroll.current?.scrollTo(0, 0); return }
    if (!text) return
    place(of as Item, text, of === current.current)
    go('market', { ...wayBack(of), back: true })
  }
  /** Opens the price page for something the player named. Nothing is searched yet. */
  const seek = (w: Wanted) => { const i = typedItem(ds!, w); if (!i) return; place(i, w.name, false); last.current = null; go('market') }
  /** Leaves what was named in the market search: the item copied last is back, with its filters and listings, or none if there was none. */
  const own = () => {
    if (thing.current?.sought || thing.current?.from?.sought) setAsked(null)
    if (!current.current?.typed) return
    const k = kept.current, was = tab
    if (!k) { current.current = null; last.current = null; setTrials([]); setReal(null); return }
    place(k.item, k.text, false)
    if (was === 'market') { const at = wayBack(k.item); go('market', Object.keys(at).length ? { ...at, back: true } : {}) }
  }
  /** The listings found for this item are still here: pressing the key on it again shows them and uses no search. */
  const found = (of: object): boolean => keptFor(of)?.league === readSaved().league
  /** A shortcut was pressed (if an item was read, it is on screen already). */
  doAction = (a, same = true) => {
    if (a === 'toggle' || a === 'home' || (a !== 'settings' && a !== 'temple' && takesPicture(a))) return
    if (a === 'find') { setSeekNo((n) => n + 1); setSeekText('') } // a new press starts with an empty box that has the keyboard
    if (a === 'settings' || a === 'prices' || a === 'find' || a === 'temple') { setPanel(a); return }
    if (a === 'guide') { setPage('general'); setPanel('settings'); return } // the key of the guide while it is off: this is where it is turned on
    setPanel(null)
    if ((a === 'search' || a === 'market') && thing.current) { if (a === 'search' && !found(thing.current)) setAsked({ ...thing.current, auto: ++nth.current }); return } // the orb or other item on screen
    if (a === 'affixes' && thing.current) { setMessage(NO_AFFIX); return }
    setAsked(null)
    if (!current.current) { setMessage(T('Hover an item in the game, then press the key again.', 'Oyunda fareyi bir itemin üstüne getir, sonra tuşa yeniden bas.')); return }
    if (a === 'search' && same && found(current.current)) a = 'market'
    if ((a === 'market' || a === 'search') && same && tab === 'market' && !trials.length && (jump.back || (!jump.preset && !jump.mod && !jump.mods))) { // already there, with the filters the player has set
      if (a === 'search' && !(unknown && jump.search)) setJump((j) => ({ ...j, search: true, press: -++nth.current - 0.5 /* never the number of a click on a candidate (which.tsx) */ }))
      return
    }
    if (a === 'affixes') { if (!same || tab !== 'mods' || !jump.split || trials.length) { setTrials([]); go('mods', { split: true }) } return }
    if (a === 'search') go('market', { search: true }); else go(a)
  }

  /** Well of Souls options: the same three as long as the item's other mods don't change, rerolled once with Echoes. */
  const wells = useRef(new Map<ItemMod, { key: string; options: ModDef[]; used: boolean }>())
  const [, redraw] = useState(0)
  const push = (t: Trial | string) => { if (typeof t === 'string') setMessage(T(`Couldn't try it: ${t}.`, `Denenemedi: ${t}.`)); else { setMessage(null); setTrials((l) => [...l, t]) } }
  const well = (m: ItemMod, again = false) => {
    const key = affixes(item!).map((x) => x.def?.id ?? '').join(), old = wells.current.get(m)
    if (old?.key === key && !again) return old
    const w = { key, options: revealOptions(ds!, item!, m, Math.random), used: again || !!old?.used }
    wells.current.set(m, w)
    return w
  }
  const lab: Lab = {
    run: (a, omens = new Set()) => push(tryAction(ds!, item!, a, omens, Math.random)),
    vaal: (o: VaalOutcome | null) => push(o ? tryVaal(ds!, item!, o, Math.random) : tryAction(ds!, item!, actions.find((a) => a.name === 'Vaal Orb')!, new Set(), Math.random)),
    options: (m) => well(m).options,
    choose: (m, def) => push(reveal(item!, m, def, Math.random, well(m).used)),
    reroll: (m) => { well(m, true); redraw((n) => n + 1) },
    rerolled: (m) => well(m).used,
  }

  const startUpdate = () => {
    const version = gate!.version
    setUpdate({ version, waiting: true, bad: false })
    void window.helper.upgrade().then((r) => setUpdate({ version, waiting: false, bad: r !== 'ok' }), () => setUpdate({ version, waiting: false, bad: true }))
  }
  /** What is on the page was named in the market search: it is still that tool, not the price of the player's own item. */
  const seeking = !panel && (asked ? !!(asked.sought || asked.from?.sought) : !!item?.typed && tab === 'market')
  /** Is the page of this tool open? */
  const shows = (t: Tool): boolean => (t === 'find' ? panel === 'find' || seeking : t === 'craft' ? !!item && !panel && !asked && tab !== 'market' : t === 'market' ? !panel && !seeking && !!(asked || (item && tab === 'market')) : panel === t)
  /** The tools at the top. Pressing the one that is open closes its page. */
  const openTool = (t: Tool) => {
    if (t === 'read') manualRead()
    else if (t === 'craft') { if (item?.typed?.what === 'class') own(); setPanel(null); setAsked(null); if (tab === 'market') go(craft.current) }
    else if (t === 'market') { const back = !!current.current?.typed && !!kept.current; own(); if (back && tab === 'market') return; if (thing.current) setPanel(null); else doAction('market') }
    else if (t === 'find' && panel === 'find') { own(); setPanel(null) }
    else setPanel(panel === t ? null : t)
  }
  /** An unidentified Unique: it could be any of its base. */
  const unknown = item?.rarity === 'Unique' && item.unidentified
  /** Nothing is ever crafted on it: there is only the item and the way to its price, no tabs. */
  const closed = !!item && (!canCraft(item) || item.typed?.what === 'class'), craftTab = closed && tab !== 'market' ? null : tab
  return (
    <ScaleContext.Provider value={scaleOf(options?.textSize ?? 'normal')}><RecentContext.Provider value={recall}><PriceContext.Provider value={prices}><div class={`shell k-${item?.rarity ?? 'None'} ${item?.corrupted ? 'g-corrupted' : item?.mods.some((m) => m.desecrated) ? 'g-desecrated' : item?.mods.some((m) => m.fractured) ? 'g-fractured' : ''}`}>
      <header class="plate">
        <div class="title" lang="en"><Badge /></div>
        {!gate && <>
        <ToolBar on={shows} go={openTool} />
        <button class={`icon gear ${panel === 'settings' ? 'on' : ''}`} title={T('Settings', 'Ayarlar')} aria-label={T('Settings', 'Ayarlar')} aria-pressed={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.1" /><path d="M8 1.8v1.7M8 12.5v1.7M1.8 8h1.7M12.5 8h1.7M3.6 3.6l1.2 1.2M11.2 11.2l1.2 1.2M3.6 12.4l1.2-1.2M11.2 4.8l1.2-1.2" /><circle cx="8" cy="8" r="4.6" /></svg>{hasNews() && <i class="dot" />}</button>
        </>}
        <button class="icon close" title={T('Hide', 'Gizle')} aria-label={T('Hide', 'Gizle')} onClick={() => window.helper.hide()}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button>
      </header>
      {panel === 'report' ? <div class="scroll"><main><ReportPanel item={seen.current} data={ds?.gameVersion ?? ''} back={() => setPanel(null)} /></main></div> : gate ? <UpdateScreen gate={gate} own={LATEST} percent={upgrade!.percent} pressed={mine} failed={failed} go={startUpdate} page={() => window.helper.openRepo('releases')} skip={() => setSkipped(gate.version)} /> : <>
      {ds && data?.news && <News ds={ds} news={data.news} actions={actions} />}
      {!!options?.moved.length && <div class="banner moved"><p>{T('Your price check key changed, because the game only copies an item with Ctrl. If you would rather have one with Alt, pick it under Settings > Shortcuts.', "Fiyat tuşun değişti, çünkü oyun itemi yalnızca Ctrl ile kopyalıyor. Alt'lı bir tuş istersen Ayarlar > Tuşlar'dan seçebilirsin.")}</p>
        {options.moved.map(([a, from, to]) => <p><span>{KEY_ACTIONS().find(([id]) => id === a)?.[1]}</span><Caps keys={from} /> → {to ? <Caps keys={to} /> : <b>{T('no key', 'tuş yok')}</b>}</p>)}
        <button class="chip" onClick={() => window.helper.setOption('moved', false)}>{T('Got it', 'Anladım')}</button></div>}
      {!panel && <FilterNews open={() => setPanel('loot')} />}
      {message && <div class="banner">{message}{message === MISSED.none && options && !options.gemLook && <p class="ask"><span>{T("Was it a support gem in the Skills window? The game doesn't copy those, but the app can read the name: if a press copies nothing, it takes one picture of the game and throws it away right after.", "Skills penceresindeki bir support gem miydi? Oyun onları kopyalamıyor ama uygulama adını okuyabilir: basışta bir şey kopyalanmazsa oyunun tek bir resmini alır, okuyunca atar.")}</span>
        <button class="chip" onClick={() => { const said = T('Support gems are read from the screen now. Hover the gem and press your price key again. You can switch it off in Settings > Shortcuts.', "Support gem'ler artık ekrandan okunuyor. Gem'in üstüne gel, fiyat tuşuna yeniden bas. Ayarlar > Tuşlar'dan kapatabilirsin."); window.helper.setOption('gemLook', true); setMessage(said); setTimeout(() => setMessage((m) => (m === said ? null : m)), 15_000) }}>{T('Read support gems', "Support gem'leri oku")}</button></p>}</div>}
      {!ds ? <p class="empty">{T('Loading data…', 'Veri yükleniyor…')}</p> : panel ? <div class="scroll"><main>{panel === 'settings' ? <SettingsPanel ds={ds} page={page} setPage={setPage} keys={keyState} options={options} league={where} back={() => setPanel(null)} /> : panel === 'loot' ? <LootFilter ds={ds} scout={scout} league={where} at={asked?.names[0] ?? null} back={() => setPanel(null)} /> : panel === 'find' ? <FindPage key={seekNo} ds={ds} scout={scout} q={seekText} setQ={setSeekText} pick={seek} open={(t) => { setPanel(null); setMessage(null); setAsked(t); scroll.current?.scrollTo(0, 0) }} back={() => { own(); setPanel(null) }} /> : panel === 'stash' ? <StashSearch ds={ds} item={item} back={() => setPanel(null)} /> : panel === 'army' ? <ArmyPanel ds={ds} keys={keyState.keys} scan={army} set={setArmy} back={() => setPanel(null)} toKeys={() => { setPage('keys'); setPanel('settings') }} /> : panel === 'temple' ? <TemplePanel key={temple.n} told={temple} ds={ds} keys={keyState.keys} back={() => setPanel(null)} toKeys={() => { setPage('keys'); setPanel('settings') }} /> : panel === 'runes' ? <RunesPanel ds={ds} scout={scout} league={where} keys={keyState.keys} scan={scan} back={() => setPanel('prices')} toKeys={() => { setPage('keys'); setPanel('settings') }} open={(n, stack) => { setPanel(null); setAsked({ names: [n], stack, level: null, auto: 0 }) }} /> : <Listed ds={ds} scout={scout} league={where} back={() => setPanel(null)} toRunes={() => setPanel('runes')} open={(r) => { setPanel(null); setAsked({ names: [r.n], stack: 1, level: null, auto: 0 }) }} />}</main></div>
        : asked ? <div class="scroll"><main>{asked.sought ? <SeekBar back={() => setPanel('find')} /> : asked.from ? <Back to={shown(asked.from.names[0]!)} on={() => setAsked(asked.from!)} /> : item && <Back to={item.name} rarity={item.rarity} on={() => setAsked(null)} />}{boss && <Drops ds={ds} scout={scout} of={boss} at={keyed === asked ? undefined : asked.names[0]} open={(n) => { if (n !== asked.names[0]) setAsked({ names: [n], stack: 1, level: null, auto: 0, from: keyed! }) }} />}{asked.unknown ? <Which of={asked} ds={ds} scout={scout} base={asked.unknown} auto={asked.auto} league={where} /> : <ThingView key={JSON.stringify([asked.names, asked.level, asked.area, asked.gem])} ds={ds} scout={scout} thing={asked} league={where} />}</main></div>
        : !item ? <Empty keys={keyState} copies={options?.pressCopy !== false} more={() => { setPage('keys'); setPanel('settings') }} account={() => { setPage('account'); setPanel('settings') }} plus={() => { setPage('plus'); setPanel('settings') }} /> : <div class="scroll" ref={scroll}>
        {tab !== 'market' && !closed && <nav ref={tabs}>
          {TABS.map(([t, label]) => <button class={tab === t ? 'on' : ''} onClick={() => go(t)}>{label}</button>)}
        </nav>}
        {tab !== 'market' && item.typed?.what !== 'class' && (closed || tab !== 'make') && <ItemCard ds={ds} item={item} rating={rating} trial={trials.length > 0} targets={targets} toggle={pickTarget} go={go} scout={scout} onSite={() => go('market', { search: true })} />}
        <main class={tab === 'market' && !unknown ? 'flush' : ''}>
          {!craftTab && <Notice locked title={T(`${item.name || item.base}: no crafting help`, `${item.name || item.base}: craft yardımı yok`)}><p>{item.typed ? T('That depends on the base. Name one in the market search, or copy an item in the game.', 'Bu, base\'e göre değişir. Pazarda ara sayfasında bir base adı yaz ya da oyunda bir item kopyala.') : T("These come Corrupted, so normal crafting doesn't work on them. You can still check the price.", 'Bunlar Corrupted gelir, normal craft işlemez. Fiyatına yine bakabilirsin.')}</p>
            <button class="chip" onClick={() => go('market')}>{T('Check its price', 'Fiyatına bak')}</button></Notice>}
          {craftTab === 'advice' && <AdviceTab ds={ds} item={item} actions={actions} rating={rating} theme={rating?.theme ?? null} setTheme={setTheme} choice={choice} setChoice={setChoice} targets={targets} toggle={toggleTarget} setTargets={setTargets} lab={lab} toMods={() => go('mods')} toHow={() => go('how')} toItems={() => go('ways', { view: 'items' })} toBuilds={() => window.helper.openBuilds(league)} toMarket={(mods) => go('market', mods ? { preset: 'goal', mods } : {})} />}
          {craftTab === 'how' && <HowTo ds={ds} item={item} rating={rating} lab={lab} aim={ADVICE ? (mods) => { setTargets(mods); setChoice('own'); go('advice') } : null} toMarket={(mods) => go('market', { preset: 'goal', mods })} />}
          {craftTab === 'mods' && <ReachTab key={jump.n} ds={ds} item={item} actions={actions} rating={rating} theme={rating?.theme ?? null} targets={targets} toggle={pickTarget} start={jump} lab={lab} toAdvice={ADVICE ? () => { setChoice('own'); go('advice') } : null} toMarket={() => go('market', { preset: 'goal' })} />}
          {craftTab === 'ways' && <MethodsTab key={jump.n} ds={ds} item={item} actions={actions} lab={lab} view={jump.view ?? 'ways'} setView={(view, group) => setJump((j) => ({ tab: 'ways', n: j.n, view, ...(group ? { group } : {}) }))} group={jump.group} toMarket={(sockets) => go('market', { preset: 'base', sockets })} />}
          {craftTab === 'make' && <MakeTab key={jump.n} ds={ds} item={item} actions={actions} lab={lab} trial={trials.length > 0} edit={edit} setEdit={setEdit} toMarket={(mods) => go('market', mods ? { preset: 'goal', mods } : {})} toSockets={() => go('ways', { view: 'socket' })} toItems={(group) => go('ways', { view: 'items', group })} />}
          {seeking && <SeekBar back={() => setPanel('find')} />}
          {tab === 'market' && unknown && <Which of={item} ds={ds} scout={scout} base={item.base} auto={jump.search ? jump.press ?? jump.n + 0.5 : 0 /* never the number of another press */} league={where} />}
          {tab === 'market' && !unknown && <MarketTab key={jump.n} ds={ds} item={item} rating={rating} targets={jump.mods ?? targets} start={jump.preset ?? null} only={jump.mod ?? null} sockets={jump.sockets ?? 0} auto={jump.search ? jump.press ?? jump.n : 0} back={!!jump.back} league={where} before={<Known ds={ds} scout={scout} item={item} trend={<Weekly scout={scout} item={item} league={where.name} />} />} trend={<Weekly scout={scout} item={item} league={where.name} />} />}
        </main>
      </div>}
      {trials.length > 0 && <div class="trial"><span class="text"><b>{T(`Trial, step ${trials.length}`, `Deneme, ${trials.length}. adım`)} <Price names={trials.flatMap((t) => t.used)} /></b><small>{trials.at(-1)!.text}</small></span><button class="chip" onClick={() => { setMessage(null); setTrials((l) => l.slice(0, -1)) }}>{T('Undo', 'Geri al')}</button><button class="chip" onClick={() => { setMessage(null); setTrials([]) }}>{T('Reset', 'Sıfırla')}</button></div>}
      </>}
      <footer>
        {ds && <DataLine ds={ds} state={data} upgrade={gate ? null : upgrade} latest={gate ? null : data?.latest ?? null} />}
        <button class="repo" title={`${NAME} ${LATEST}. ${T('Source code and downloads', 'Kaynak kodu ve indirme')}`} onClick={() => window.helper.openRepo()}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .2a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.4c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.6 7.6 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.7 4 .3.2.6.7.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 .2z" /></svg>GitHub <small>v{LATEST}</small></button>
        <div class="last"><span class="legal" lang="en">This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</span>
          <button class="repo" aria-pressed={panel === 'report'} title={T('A price, a craft or a key that is wrong? Tell me about it', 'Yanlış bir fiyat, craft ya da çalışmayan bir tuş mu var? Haber ver')} onClick={() => setPanel(panel === 'report' ? null : 'report')}>{T('Report a problem', 'Sorun bildir')}</button></div>
      </footer>
      {ds?.guide && options?.guide && <GuideWindow guide={ds.guide} />}
      {above?.what === 'runes' && scan && ds && <RuneLabels ds={ds} scout={scout} scan={scan} h={above.h} />}{above?.what === 'stash' && stash && ds && <StashLabels ds={ds} scout={scout} scan={stash} taken={taken} priceKey={keyState.keys.search && options?.pressCopy !== false && canCopy('search', keyState.keys) ? caps(keyState.keys.search).join('+') : null} h={above.h} />}{above?.what === 'army' && army && ds && <ArmyLabels ds={ds} scan={army} taken={taken} windowKey={keyState.keys.toggle ? caps(keyState.keys.toggle).join('+') : null} h={above.h} />}
    </div></PriceContext.Provider></RecentContext.Provider></ScaleContext.Provider>
  )
}
/** Above what was picked in the market search: which tool this is, and the way back to its list. */
const SeekBar = ({ back }: { back: () => void }) => <div class="seek-bar"><Back on={back} /><h2>{T('Market search', 'Pazarda ara')}</h2></div>
let manualRead: () => void = () => {}
let showText: (text: string, asked: boolean, then?: Go | null) => void = () => {}
/** same: the item on screen is the one from before. */
let doAction: (a: Go | 'settings', same?: boolean) => void = () => {}
let lookNow: (source: string, then: Go) => void = () => {}
let shootNow: (source: string, h: number, what: PictureKey, again: boolean) => void = () => {}
/** An item linked in chat needs Alt down before the rest of the copy key, one that lies under its description needs it up. The second press goes the other way (copy-listener.ts). */
const LINKED = T(' An item linked in chat can need a second press.', ' Sohbette gösterilen item ikinci basışta gelebilir.')
const NO_AFFIX = T('This has no prefixes or suffixes, so here is its price.', 'Bunun prefix\'i ya da suffix\'i olmaz, fiyatı aşağıda.')
const MISSED = {
  self: T("The keyboard was still in a text box of this window. It's free now, so hover the item and press again. If that doesn't work, click the game once.", 'Klavye bu pencerenin yazı kutusundaydı, bırakıldı. Itemin üstündeyken yeniden bas; olmazsa oyuna bir kez tıkla.'),
  away: T("No new item was read because the game wasn't in front. Click the game once, then press again.", 'Yeni item okunmadı, çünkü oyun önde değildi. Oyuna bir kez tıkla, sonra yeniden bas.'),
  same: T('This is the last item you copied. For another one, hover it and press Ctrl+Alt+C. The price check key can copy it for you: Settings > Shortcuts.', 'Bu, son kopyaladığın item. Başka bir item için üstündeyken Ctrl+Alt+C bas. Fiyat tuşu itemi senin için kopyalayabilir: Ayarlar > Tuşlar.'),
  ctrl: T('Nothing was copied, because Ctrl was let go too early. Hover the item, hold Ctrl and press again.', 'Ctrl erken bırakıldığı için item kopyalanmadı. Itemin üstündeyken Ctrl basılı kalsın, öyle yeniden bas.'),
  alt: T('Nothing was copied, because Alt was let go too early. Hover the item, hold Alt and press again.', 'Alt erken bırakıldığı için item kopyalanmadı. Itemin üstündeyken Alt basılı kalsın, öyle yeniden bas.'),
  late: T("Nothing was copied, because your PC was busy for a moment. Press again.", 'Bilgisayar bir an takıldığı için item kopyalanmadı. Yeniden bas.'),
  click: T('Nothing was copied, because a mouse button was down. Let go of it and press again.', 'Fare tuşu basılı olduğu için item kopyalanmadı. Bırakıp yeniden bas.'),
  none: T('No item under the mouse. Put the mouse on the item itself, not on its description, and press again.', 'Farenin altında item yok. Fareyi açıklama kutusuna değil, itemin kendisine getirip yeniden bas.') + LINKED,
  unread: T("Nothing was copied, and there was no support gem's name to read on the screen. Hover the item or the gem and press again.", "Oyun bir şey kopyalamadı, ekranda okunacak bir support gem adı da yoktu. Itemin ya da gem'in üstüne gelip yeniden bas.") + LINKED,
  empty: T("The game didn't copy a new item, so you're still looking at the previous one. Hover the item and press again.", 'Oyun yeni bir item kopyalamadı, ekrandaki önceki item. Fareyi itemin üstüne getirip yeniden bas.'),
}
const Listed = (p: { ds: Dataset; scout: ScoutBook | null; league: League; back: () => void; toRunes: () => void; open: (r: Row) => void }) => <PricesPanel {...p} rows={usePriceList(p.ds, p.scout)} />
const uniqueRow = (rows: Row[], item: Item) => (item.rarity === 'Unique' ? uniqueOf(rows, item.name, item.base) : undefined)
/** Before a search: the cheapest known listing of a unique. The price of a crafted item is only known after a search, so nothing is said about it. */
function Known({ ds, scout, item, trend }: { ds: Dataset; scout: ScoutBook | null; item: Item; trend: ComponentChildren }) {
  const row = uniqueRow(usePriceList(ds, scout), item)
  return row ? <Tag title={T('Cheapest known listing, from poe2scout. One that has good rolls or is corrupted sells for a different price.', 'Bilinen en ucuz ilan, poe2scout ölçümü. Zarı iyi veya corrupted olanı farklı fiyata satılır.')} under={<>{row.t ? <small>{T(`cheapest, ${since(row.t)} ago`, `en ucuz, ${since(row.t)} önce`)}</small> : null}{trend}</>}><Money ex={row.p} /></Tag> : null
}
/** The last seven days of a unique. */
function Weekly({ scout, item, league }: { scout: ScoutBook | null; item: Item; league: string }) {
  const days = useDays(league, item.rarity === 'Unique' ? scout?.refs[item.name]?.[0] : undefined)
  return <Trend days={days} />
}
/** The price line of a unique; not shown at all if the price is unknown. */
function Worth({ ds, scout, item, onSite }: { ds: Dataset; scout: ScoutBook | null; item: Item; onSite: () => void }) {
  const row = uniqueRow(usePriceList(ds, scout), item)
  return row ? <UniquePrice row={row} live={onSite} /> : null
}

/** Is the craft data current: one light, one sentence, one button. */
function DataLine({ ds, state, upgrade, latest }: { ds: Dataset; state: DataState | null; upgrade: UpgradeState | null; latest: string | null }) {
  const busy = state?.checking, failed = !!state?.error && !busy
  return <span class="data" title={`${T('Game version', 'Oyun sürümü')} ${ds.gameVersion}${state?.news ? `. ${T('Last change', 'Son değişiklik')} ${clock(state.news.at)}: ${summaryOf(state.news)}` : ''}`}>
    <i class={`light ${busy ? 'busy' : failed ? 'bad' : ''}`} />
    {busy ? T('Checking game data…', 'Oyun verisi denetleniyor…') : failed ? T("Couldn't update, using saved data", 'Güncellenemedi, eldeki veri kullanılıyor') : state?.checkedAt ? <>{T('Game data checked', 'Oyun verisi denetlendi:')} <b>{clock(state.checkedAt)}</b></> : T('Game data ready', 'Oyun verisi hazır')}
    <button class="link" disabled={busy} title={T('On its own it looks for a new version every 15 minutes, and for new craft data every hour', 'Kendiliğinden 15 dakikada bir yeni sürüme, saatte bir yeni craft verisine bakar')} onClick={() => window.helper.checkData()}>{T('Check now', 'Denetle')}</button>
    <Upgrade state={upgrade} latest={latest} />
  </span>
}

/** A new version of the app: it installs itself, and the button does it right away. A copy that can't do that gets a link to the download page. */
function Upgrade({ state, latest }: { state: UpgradeState | null; latest: string | null }) {
  const [failed, setFailed] = useState(false)
  const v = state?.version ?? (latest && newer(latest, LATEST) ? latest : null), step = state?.step
  if (!v) return null
  if (step === 'starting') return <em>{T(`Installing ${v}, the app will reopen`, `${v} kuruluyor, uygulama yeniden açılacak`)}</em>
  if (step === 'getting') return <button class="link new" title={T('Installs as soon as it has arrived', 'İner inmez kurulur')} onClick={() => void window.helper.upgrade()}>{T(`Downloading ${v}`, `${v} iniyor`)} <span class="num">{state!.percent}%</span></button>
  if (!state?.self || failed) return <button class="link new" onClick={() => window.helper.openRepo('releases')}>{failed ? T(`Couldn't get ${v}. Open the download page`, `${v} alınamadı. İndirme sayfasını aç`) : T(`Version ${v} is out`, `${v} sürümü çıktı`)}</button>
  return <button class="link new" title={T('Takes about 15 seconds, then the app opens again. If you leave it, it installs itself while the game is closed.', 'Yaklaşık 15 saniye sürer, sonra uygulama yeniden açılır. Basmazsan oyun kapalıyken kendiliğinden kurulur.')}
    onClick={() => void window.helper.upgrade().then((r) => { if (r === 'page') window.helper.openRepo('releases'); setFailed(r === 'failed') })}>{T(`Update to ${v}`, `${v} sürümüne güncelle`)}</button>
}

/** Says what changed after the data updated itself; stays until you press "OK". */
function News({ ds, news, actions }: { ds: Dataset; news: NonNullable<DataState['news']>; actions: Action[] }) {
  const [seen, setSeen] = useState(() => localStorage.getItem('news')), [open, setOpen] = useState(false)
  const unknown = useMemo(() => unknownItems(ds, actions), [ds, actions])
  if (seen === news.at) return null
  return <div class="news">
    <div class="news-top"><p><b>{T('New data is in', 'Yeni veri geldi')}</b> <small>{clock(news.at)}</small><br />{summaryOf(news)}</p>
      {news.lines.length > 0 && <button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? T('Close', 'Kapat') : T('What changed?', 'Neler değişti?')}</button>}
      <button class="chip" onClick={() => { localStorage.setItem('news', news.at); setSeen(news.at) }}>{T('OK', 'Tamam')}</button></div>
    {unknown.length > 0 && <p class="warn">{T(<>New items the app doesn't know yet: <span lang="en">{unknown.slice(0, 5).join(', ')}</span>{unknown.length > 5 ? ` and ${unknown.length - 5} more` : ''}. They can't be recommended until the app itself is updated.</>, <>Uygulamanın henüz tanımadığı yeni eşya: <span lang="en">{unknown.slice(0, 5).join(', ')}</span>{unknown.length > 5 ? ` ve ${unknown.length - 5} tane daha` : ''}. Önerilere katılmaz; kullanılması için uygulamanın güncellenmesi gerekir.</>)}</p>}
    {open && <div class="news-list">{news.lines.map((l) => <><h4>{changeName(l.what)} ({l.total})</h4>{l.names.map((n) => <p lang="en">{n}</p>)}{l.total > l.names.length && <p class="hint">{T(`and ${l.total - l.names.length} more`, `ve ${l.total - l.names.length} tane daha`)}</p>}</>)}</div>}
  </div>
}

const Empty = ({ keys, copies, more, account, plus }: { account: () => void; plus: () => void; keys: KeyState; /** The price key copies the item itself. */ copies: boolean; more: () => void }) => (
  <div class="empty start">
    <PickView />
    <LoginNote more={account} />
    <PlusOffer more={plus} />
    <p class="lead">{T('Your shortcuts', 'Tuşların')}<small>{T('Click a box to pick or change a key.', 'Seçmek ya da değiştirmek için kutuya tıkla.')}</small></p>
    <StartKeys state={keys} copies={copies} more={more} />
    <button class="primary" onClick={() => manualRead()}>{T('Read the copied item', 'Panodaki itemi oku')}</button>
    <aside class="beta"><b>{T('About the crafting help', 'Craft yardımı hakkında')}</b><p>{T("It's for beginners, not a professional crafting tool. Something may be missing or wrong, and chances and costs are estimates. You use it at your own risk: check each step in the game before you spend anything valuable. For expensive or complicated crafts, ask players who know the game very well.", 'Başlangıç seviyesi için hazırlandı, profesyonel bir craft aracı değildir. Eksiği veya yanlışı olabilir; şanslar ve masraflar tahminidir. Sorumluluk sana ait: değerli bir şey harcamadan önce adımı oyunda kontrol et. Pahalı veya karmaşık craftlar için oyunu çok iyi bilen oyunculardan yardım al.')}</p></aside>
  </div>
)

function ItemCard({ ds, item, rating, trial, targets, toggle, go, scout, onSite }: { scout: ScoutBook | null; onSite: () => void; ds: Dataset; item: Item; rating: Rating | null; trial: boolean; targets: Target[]; toggle: (m: ModDef) => void; go: (t: Tab, at?: Partial<Jump>) => void }) {
  const [openMod, setOpenMod] = useState<ItemMod | null>(null), [closed, setClosed] = useState(() => readSaved().itemFolded)
  const s = slots(item), mods = affixes(item), later = item.rarity === 'Magic' && canBeRare(item) ? maxSlots(item, 'Rare') : null
  const famOf = useMemo(() => new Map(families(ds, item, ds.mods.filter((m) => mods.some((x) => x.def?.t === m.t && x.def?.g.join() === m.g.join()) && poolOf(ds, item).normal.some(([i]) => ds.mods[i] === m))).flatMap((f) => f.tiers.map((t) => [t.mod, f] as const))), [item, ds])
  const sk = useMemo(() => resolveSockets(ds, item), [item, ds])
  const flags = flagsOf(item)
  const implicits = item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines)
  const unique = item.mods.filter((m) => !m.affix && m.kind !== 'implicit').flatMap((m) => m.lines)
  const worn = (sk.options[0] ?? []).map((a) => a.n), on: On = { base: item.base, corrupted: item.corrupted, runes: worn }
  /** The copied text names no runes, only their effects; some effects fit more than one rune. */
  const unclear = runeNote(sk)
  const plain = (kind: string, l: string) => { const [label, tip] = tagOf(kind, item.corrupted); return <Line kind={kind} lines={[l]} label={label || (kind === 'unique' || kind === 'implicit' ? spanLabel([l], kind === 'unique' && sureOf(item)) : '')} tip={label ? tip : spanTip([l], tip)} roll={kind === 'rune' || kind === 'enchant' ? [] : rollOf([l])} came={<Came ds={ds} on={on} note={unclear} line={{ kind, text: clean(l) }} />} /> }
  return <section class="card">
    <Card title={item.name} rarity={item.name === item.base ? '' : item.rarity} sub={item.base} tall={item.baseDef!.z[1]} kinds={mods.map(auraOf)} flags={flags} fold={{ closed, set: (c) => { writeSaved({ itemFolded: c }); setClosed(c) }, brief: `${item.rarity} · ${item.base}` }}
      figure={<Figure ds={ds} def={item.baseDef} base={item.base} name={item.name} rarity={item.rarity} sockets={sk.total} worn={worn} unsure={item.runes.length > 0 && !worn.length} needs={item.props.find((l) => l.startsWith('Requires'))} onEmpty={() => go('ways', { view: 'items', group: 'Runes and sockets' })} />}
      facts={<><Facts a={aboutOf(item, sk.total)} />{trial && <Stale item={item} />}</>}>
      {implicits.length + item.extras.length + item.runes.length > 0 && <Block>
        {implicits.map((l) => plain('implicit', l))}
        {item.extras.filter(isSkill).map((l) => <Skill ds={ds} line={clean(l)} sockets={atLeast(l)} />)}
        {item.extras.filter((l) => !isSkill(l)).map((l) => plain('enchant', l))}
        {item.runes.map((l) => plain('rune', l))}</Block>}
      <Block head={mods.length ? TIER_HEAD(mods.some((m) => rating?.mods.some((j) => j.mod === m && j.verdict !== 'unknown'))) : unique.length && item.detailed && !item.corrupted ? RANGE_HEAD : undefined}>
        {item.rarity === 'Unique' && !item.corrupted && <Rolls of={rollOf(unique)} />}
        {s.p.max + s.s.max > 0 && <div class="slots"><Pips s={s.p} label="Prefix" later={later ? later.p - s.p.max : 0} onClick={canCraft(item) ? () => go('mods', { only: 'p' }) : undefined} /><Rule /><Pips s={s.s} label="Suffix" later={later ? later.s - s.s.max : 0} onClick={canCraft(item) ? () => go('mods', { only: 's' }) : undefined} /></div>}
        {unique.map((l) => plain('unique', l))}
        {mods.map((m) => <CardMod ds={ds} on={on} mod={m} judged={rating?.mods.find((j) => j.mod === m)} fam={m.def ? famOf.get(m.def) : undefined} closed={!canCraft(item)} open={openMod === m} onOpen={() => setOpenMod(openMod === m ? null : m)} wanted={!!m.def && targets.includes(m.def)} toggle={toggle} go={go} />)}
        {!mods.length && !unique.length && <p class="hint">{T('No mods on it yet.', 'Üzerinde henüz mod yok.')}</p>}
      </Block>
    </Card>
    {item.rarity === 'Unique' && !item.unidentified && <Worth ds={ds} scout={scout} item={item} onSite={onSite} />}
    {!item.detailed && mods.length > 0 && <p class="warn mid">{T('This is a short copy, so the mods were guessed from the text. The game gives no more for an item linked in chat. For your own items, press Ctrl+Alt+C for a more exact result.', 'Kısa kopya, modlar metinden tahmin edildi. Oyun sohbette gösterilen item için daha fazlasını vermiyor. Kendi itemlerinde daha kesin sonuç için Ctrl+Alt+C bas.')}</p>}
    {mods.some((m) => !m.def && !m.pending) && <p class="warn mid">{T("Mods marked “★” with no value bar weren't found in the data, so the percentages can be a little off.", 'Veride bulunamayan modlar var; yüzdeler biraz sapabilir.')}</p>}
  </section>
}
const VERDICT = { good: T('Useful: ', 'İşe yarar: '), low: T('Weak: ', 'Zayıf: '), filler: T('Adds no value: ', 'Değer katmaz: '), unknown: '' }
/** A mod line on the card: tier and demand on the left, its text in the middle, what added it on the right. A click opens its tiers and quick links. */
function CardMod({ ds, on, mod, judged, fam, closed, open, onOpen, wanted, toggle, go }: { /** Nothing is crafted on this item, so there is no list of mods to go to. */ closed: boolean; ds: Dataset; on: On; mod: ItemMod; judged: Judged | undefined; fam: Family | undefined; open: boolean; onOpen: () => void; wanted: boolean; toggle: (m: ModDef) => void; go: (t: Tab, at?: Partial<Jump>) => void }) {
  const tier = fam?.tiers.find((t) => t.mod === mod.def)
  return <>
    <Line kind={mod.pending ? 'unrevealed' : auraOf(mod) || 'explicit'} lines={hiddenMod(mod)} affix={mod.affix} label={levelOf(mod, tier?.tier)} tip={tipOf(mod, tier && { tier: tier.tier, of: fam!.tiers.length })} roll={rollOf(mod.lines)}
      stars={judged && judged.verdict !== 'unknown' ? { n: judged.worth.stars, why: judged.why || judged.worth.why } : null}
      came={mod.pending ? <span class="came act">{T('open', 'aç')}</span> : <Came ds={ds} on={on} line={{ kind: mod.fractured ? 'fractured' : mod.desecrated ? 'desecrated' : mod.crafted ? 'crafted' : 'explicit', text: mod.lines.map(clean).join('\n'), league: isLeague(mod), def: mod.def }} />}
      x={{ open, press: () => (mod.pending ? go('ways', { view: 'abyss' }) : onOpen()) }} />
    {open && <div class="detail">
      {fam && fam.tiers.length > 1 && <div class="ladder">{[...fam.tiers].reverse().map((t) => <i class={`${t === tier ? 'here' : ''} ${t.locked ? 'locked' : ''}`} title={`T${t.tier}: ${flat(t.mod)}${t.locked ? T(` (needs item level ${t.mod.l})`, ` (item level ${t.mod.l} ister)`) : ''}`} />)}</div>}
      {judged?.why && <p class={`why2 mid v-${judged.verdict}`}>{VERDICT[judged.verdict]}{judged.why}.</p>}
      {mod.def && <p class="hint mid">{tier ? T(`Range of this tier: ${flat(mod.def)}`, `Bu kademenin aralığı: ${flat(mod.def)}`) : flat(mod.def)}{mod.fractured ? T(". Fractured: can't be removed.", '. Fractured: silinemez.') : ''}</p>}
      <div class="chips mid">
        {ADVICE && mod.def && <button class={`chip ${wanted ? 'on' : ''}`} onClick={() => toggle(mod.def!)}>{wanted ? T('In target', 'Hedefte') : T('Keep in target', 'Hedefte koru')}</button>}
        {fam && fam.tiers.length > 1 && !closed && <button class="chip" onClick={() => go('mods', { q: fam.label.replace(/[#+%()]|\s\/\s/g, ' ').trim().replace(/\s+/g, ' ') })}>{T('All tiers', 'Tüm kademeler')}</button>}
        <button class="chip" onClick={() => go('market', { mod })}>{T('Check price', 'Fiyatına bak')}</button>
      </div></div>}
  </>
}
/** [Iron, Iron, Vision] -> "2× Iron Rune + Vision Rune" */

document.documentElement.lang = language()
render(<App />, document.getElementById('app')!)
