import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren, RefObject } from 'preact'
import type { Rating } from '../core/advice.ts'
import { paperOf, type Paper } from '../core/compare.ts'
import { poolOf, slots, tiersOf } from '../core/engine.ts'
import { T, locale, percent, s as plural } from '../core/lang.ts'
import type { Answer, Found, Problem } from '../core/listings.ts'
import { WAYSTONE_FILTER, buildQuery, hasCategory, lowered, marketRows, presetEdits, targetRows, type Edit, type Form, type Preset, type Row } from '../core/market.ts'
import { rollOf, type On } from '../core/origin.ts'
import { atLeast, isSkill } from '../core/skill.ts'
import { resolveSockets } from '../core/sockets.ts'
import type { Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { VALUED, worthOf } from '../core/value.ts'
import { LeagueGone, type League } from './league.tsx'
import { Listings, LockCard, Notice, Searching, Strip, Total, isLocked, TradeNote, Value, clockLeft, keep, keptFor, useConsent, useLeft, useTrade, type Shown } from './listings.tsx'
import { Block, Card, Facts, Figure, Line, RANGE_HEAD, Rolls, SkillLine, TIER_HEAD, aboutOf, flagsOf, hiddenMod, levelOf, spanLabel, tagOf, tipOf, type Extra } from './card.tsx'
import { Came, Menu, Pips, Rule, auraOf, isLeague, clean } from './parts.tsx'

export type Saved = Pick<Form, 'league' | 'status' | 'currency' | 'listed' | 'anyKind'> & { tolerance: number; /** The preset picked last. */ way: 'quick' | 'wide'; /** Show your own item next to the listing. */ compare: boolean; /** The box with the search options is closed. */ folded: boolean; /** The item card on the price page is closed. */ cardFolded: boolean; /** The same on the crafting pages. */ itemFolded: boolean }
interface Recent { at: number; label: string; league: string; query: string }
const DEFAULTS: Saved = { league: 'Conquerors of Wraeclast', status: 'securable', currency: '', listed: '', anyKind: false, tolerance: 10, way: 'wide', compare: true, folded: false, cardFolded: false, itemFolded: false }
export const readSaved = (): Saved => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('market') ?? '{}') } } catch { return DEFAULTS } }
/** Is there a saved league? It's written together with the other choices. */
export const hasLeague = (): boolean => (localStorage.getItem('market') ?? '').includes('"league"')
export const writeSaved = (x: Partial<Saved>): Saved => { const n = { ...readSaved(), ...x }; localStorage.setItem('market', JSON.stringify(n)); return n }
/** The three dropdowns above the table, shared by all searches. */
const CURRENCIES = [['', T('Any currency', 'Her para birimi')], ['exalted_divine', T('Exalted and Divine', 'Exalted ve Divine')], ['exalted', 'Exalted Orb'], ['divine', 'Divine Orb'], ['chaos', 'Chaos Orb'], ['annul', 'Orb of Annulment'], ['mirror', 'Mirror of Kalandra']] as const
const STATUS = [['securable', T('Instant buyout', 'Anında satın al')], ['available', T('Instant + in person', 'Anında + yüz yüze')], ['online', T('In person, online', 'Yüz yüze, çevrimiçi')], ['any', T('Any', 'Hepsi')]] as const
const LISTED = [['', T('Any time', 'Tüm tarihler')], ['1day', T('Last day', 'Son 1 gün')], ['3days', T('Last 3 days', 'Son 3 gün')], ['1week', T('Last week', 'Son 1 hafta')]] as const
const Pick = <V extends string>({ name, value, list, on }: { name: string; value: V; list: readonly (readonly [V, string])[]; on: (v: V) => void }) => <div class="opt"><span>{name}</span><Menu name={name} value={value} list={list} on={on} /></div>
export const Where = ({ saved, save }: { saved: Saved; save: (x: Partial<Saved>) => void }) => <>
  <Pick name={T('Sale type', 'Satış şekli')} value={saved.status} list={STATUS} on={(status) => save({ status })} /><Pick name={T('Listed', 'İlan tarihi')} value={saved.listed} list={LISTED} on={(listed) => save({ listed })} /><Pick name={T('Currency', 'Para birimi')} value={saved.currency} list={CURRENCIES} on={(currency) => save({ currency })} /></>
/** What differs from the usual choice, in words. */
const whereBrief = (x: Saved): string[] => [...(x.status === DEFAULTS.status ? [] : [STATUS.find(([v]) => v === x.status)?.[1] ?? '']), ...(x.listed ? [LISTED.find(([v]) => v === x.listed)?.[1] ?? ''] : []), ...(x.currency ? [CURRENCIES.find(([v]) => v === x.currency)?.[1] ?? ''] : [])]
/** The box with the search options. The arrow closes it; it stays the way it was left, also after a restart. Closed, it still says what the search is limited to. */
export const Options = ({ title, saved, save, brief = [], locked, children }: { title: string; saved: Saved; save: (x: Partial<Saved>) => void; brief?: string[]; locked?: boolean; children: ComponentChildren }) => <section class={`opts ${saved.folded ? 'folded' : ''}`} inert={locked}>
  <h3><button class="fold" aria-expanded={!saved.folded} title={saved.folded ? T('Open', 'Aç') : T('Close', 'Kapat')} onClick={() => save({ folded: !saved.folded })}><span class="text">{title}{saved.folded && <small>{[...brief, ...whereBrief(saved)].join(' · ')}</small>}</span><span class="fold-box"><i class="chev" /></span></button></h3>
  {!saved.folded && children}</section>

const kindOf = (r: Row): string | undefined => (r.mod && isLeague(r.mod) ? 'cow' : r.mark ?? (r.mod && auraOf(r.mod)))
/** Recent searches stay in memory only and are gone when the app closes. */
let recentSearches: Recent[] = []
localStorage.removeItem('recent') // 0.8.0 and older wrote them to disk
let lastAuto = 0
const isGoal = (r: Row) => r.id.startsWith('t'), OFF: Edit = { on: false, min: '', max: '' }
/** Plain names for the filters that look at the whole item instead of one mod. */
const WHOLE: Record<string, string> = { res: T('Total Elemental Resistance', 'Toplam elemental direnç'), empty_p: T('Free prefix slots', 'Boş prefix yeri'), empty_s: T('Free suffix slots', 'Boş suffix yeri'), rune_sockets: T('Sockets', 'Soket sayısı'), dps: T('Total DPS', 'Toplam DPS'), pdps: T('Physical DPS', 'Fiziksel DPS'), edps: T('Elemental DPS', 'Elemental DPS') }
/** The ways to search, with what each one does. */
const PRESETS: Record<Preset, [name: string, what: (tolerance: number) => string]> = {
  base: [T('Crafting base', 'Üretim tabanı'), () => T('Ignores the mods: a white item on the same base, with the same item level.', 'Modlar sayılmaz: aynı taban, aynı item level, beyaz item.')],
  quick: [T('Exact', 'Birebir'), () => T('The useful mods, with at least the values on your item.', 'İşe yarayan modlar, en az itemindeki değerlerle.')],
  wide: [T('Similar', 'Benzer'), (t) => T(`The useful mods, values up to ${t}% lower are fine too. Finds more listings.`, `İşe yarayan modlar, %${t} düşük değerler de olur. Daha çok ilan bulur.`)],
  goal: [T('My picks', 'Seçtiklerim'), () => T('The mods you picked yourself.', 'Kendi seçtiğin modlar.')],
}
/** One search option: its name on the left, the choices on the right. */
const Choice = <V extends string>({ name, value, list, on }: { name: string; value: V; list: (readonly [V, string])[]; on: (v: V) => void }) => <div class="opt"><span>{name}</span>
  <div class="seg" role="radiogroup" aria-label={name}>{list.map(([v, text]) => <button role="radio" aria-checked={v === value} class={v === value ? 'on' : ''} onClick={() => on(v)}>{text}</button>)}</div></div>
/** A property on the card -> its filter. */
const FILTER: Record<string, string> = { ilvl: 'ilvl', quality: 'quality', sockets: 'rune_sockets', Armour: 'ar', 'Evasion Rating': 'ev', 'Energy Shield': 'es', Spirit: 'spirit', 'Block chance': 'block', 'Block Chance': 'block', 'Critical Hit Chance': 'crit', 'Attacks per Second': 'aps', DPS: 'dps', 'Physical DPS': 'pdps', 'Elemental DPS': 'edps', ...WAYSTONE_FILTER }

/** Runs the search: one press, one search. Shared by the screens for items and for things you don't craft. */
export function useSearch(of: object, league: League) {
  const [problem, setProblem] = useState<Problem | null>(null), [busy, setBusy] = useState(false), [last, setLast] = useState<Shown | null>(() => keptFor(of)), state = useTrade(), left = useLeft(state?.until ?? 0), consent = useConsent(of)
  useEffect(() => { setLast(keptFor(of)); setProblem(null) }, [of])
  const shown = last?.of === of && last.league === league.name && 'left' in last.found ? (last as Shown & { found: Found }) : null // a listing from another league is not a price in this one
  const run = (ask: Promise<Answer>, done: (f: Found) => void) => { setBusy(true); setProblem(null); void ask.then((a) => { if (!a.ok) { setProblem(a); return } done(a); setProblem(a.problem ?? null) }).finally(() => setBusy(false)) }
  const put = (s: Shown) => { keep(s); setLast(s) }
  const openSite = (query: string) => { if (shown?.query === query) window.helper.tradeOpen(shown.found.no); else void window.helper.openTrade(league.name, query).then((bad) => setProblem(bad ? { why: 'error', text: bad } : null)) }
  return {
    shown, problem, setProblem, busy, left, state, consent: consent.card,
    /** site: the search to open on the site, if the user would rather have it there. */
    search(query: string, on: string, then: () => void, site = query) { if (!busy) consent.first(() => run(window.helper.tradeSearch(on, query), (found) => { put({ of, league: on, query, found }); then() }), () => openSite(site)) },
    more() { if (!busy && shown) run(window.helper.tradeMore(shown.found.no), (f) => put({ ...shown, found: { ...f, list: [...shown.found.list, ...f.list] } })) },
    /** query: the search to open on the site; can be wider than the one in the app. */
    onSite: openSite,
  }
}
export type Search = ReturnType<typeof useSearch>
/** Search button with the searches left, value box, source line and the table. The button stays in sight at the bottom of the window. */
export function Results({ ds, s, text, site = text, count, wanted, mine, onSearch, options, note, anchor, saved, save, before, children, gated = false, ease }: { /** Loosens the filters when nothing was found; the search still needs a press. */ ease?: () => void; /** The card above already shows the lock. */ gated?: boolean; ds: Dataset; s: Search; text: string; /** The search to open on the site; the same one if not given. */ site?: string; count: string; wanted: Set<string>; /** Your own item, shown next to the open listing. */ mine?: Paper; onSearch: () => void; /** The choices that belong to the search. */ options: ComponentChildren; /** Shown above the results. */ note?: ComponentChildren; /** Where the window scrolls to when the listings are in. */ anchor?: RefObject<HTMLDivElement | null>; saved: Saved; save: (x: Partial<Saved>) => void; before: ComponentChildren; children?: ComponentChildren }) {
  const { shown } = s, fresh = shown?.query === text, off = s.busy || s.left > 0, locked = isLocked(s.state), bar = !fresh && !locked && !s.consent
  return <>
    {options}
    {locked && (shown ? <p class="warn mid">{T(`Searching is off for another ${clockLeft(s.left)}. Your last results are below.`, `Arama kapalı, ${clockLeft(s.left)} sonra açılır. Son sonuçların aşağıda.`)}</p> : !gated && <LockCard state={s.state} onSite={() => s.onSite(site)} />)}
    {s.consent}
    {bar && <div class="go"><button class="primary" disabled={off} onClick={onSearch}>{s.busy ? T('Searching…', 'Aranıyor…') : s.left > 0 ? T(`Wait ${clockLeft(s.left)}`, `${clockLeft(s.left)} bekle`) : <>{shown ? T('Filters changed, search again', 'Filtreler değişti, yeniden ara') : T('Check price', 'Fiyatına bak')} <small>{count}</small></>}</button></div>}
    {s.busy ? <Searching /> : shown && fresh && !shown.found.total && <Notice title={T('No listings found', 'İlan bulunamadı')}><p>{T(`The search is done: nothing for sale in ${shown.league} matches these filters.`, `Arama bitti: ${shown.league} liginde bu filtrelere uyan satılık item yok.`)}</p>
      {ease ? <><button class="chip" onClick={ease}>{T('Loosen the filters', 'Filtreleri gevşet')}</button><p class="hint">{T('Or turn off a few mods on the card and lower the “min” values.', 'Ya da kartta birkaç modu kapat, “en az” değerlerini düşür.')}</p></> : <p class="hint">{T('Set the sale type to “Any” and try again.', 'Satış şeklini “Hepsi” yapıp yeniden dene.')}</p>}</Notice>}
    <div ref={anchor} class="anchor" />
    {note}
    <TradeNote state={s.state} problem={s.problem} left={s.left} />
    <div class={shown && !fresh ? 'stale' : ''}>
      {!(shown && fresh && !shown.found.total) && <Value list={shown?.found.list ?? null} total={shown?.found.total ?? 0} before={before}>{children}</Value>}
      {shown && <Total seen={shown.found.list.length} total={shown.found.total} at={shown.found.at} />}
    </div>
    {shown && mine && shown.found.total > 0 && <button class={`versus ${saved.compare ? 'on' : ''}`} role="switch" aria-checked={saved.compare} onClick={() => save({ compare: !saved.compare })}><span class="text"><b>{T('Compare with my item', 'Kendi itemimle karşılaştır')}</b><small>{T('While a listing is open, your item stands next to it.', 'İlana bakarken kendi itemin yanında durur.')}</small></span><i class={`switch ${saved.compare ? 'on' : ''}`} /></button>}
    {shown && shown.found.total > 0 && <div class={fresh ? '' : 'stale'}><Listings ds={ds} found={shown.found} wanted={wanted} mine={saved.compare ? mine : undefined} busy={off} onMore={s.more} /></div>}
  </>
}

/** Price check: the item's card is also the filter; you click mods to choose what to search for. */
export function MarketTab({ ds, item, rating, targets, start, only, sockets, auto, league, before, children }: { /** Search asked for by shortcut: if not 0 and not done before, it runs once when the tab opens. */ auto: number; ds: Dataset; item: Item; rating: Rating | null; targets: ModDef[]; start: Preset | null; /** The mod picked on the card: only that one starts switched on. */ only: ItemMod | null; /** Fewest sockets wanted on the crafting base; 0 means as many as the item has. */ sockets: number; league: League; /** What the value box says before the search. */ before: ComponentChildren; children?: ComponentChildren }) {
  const [saved, setSaved] = useState<Saved>(readSaved), save = (x: Partial<Saved>) => setSaved(writeSaved(x))
  const [preset, setPreset] = useState<Preset>(start ?? saved.way)
  const [local, setLocal] = useState<Pick<Form, 'scope' | 'rarity' | 'corrupted' | 'priceMin' | 'priceMax'>>({ scope: 'class', rarity: 'any', corrupted: 'any', priceMin: '', priceMax: '' })
  const [recent, setRecent] = useState<Recent[]>(recentSearches), s = useSearch(item, league)
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const rows = useMemo(() => [...targetRows(targets), ...marketRows(ds, item)], [ds, item, targets])
  const tiers = useMemo(() => tiersOf(ds, item), [ds, item])
  /** The verdict of the Advice tab; without one, T1, T2 and special mods without tiers count as "good". */
  const worth = useMemo(() => {
    const special = new Set([...poolOf(ds, item).desecrated, ...poolOf(ds, item).bloodmark].map((i) => ds.mods[i]!))
    return (r: Row): 0 | 1 | 2 => {
      const d = r.mod?.def, v = rating?.mods.find((j) => j.mod === r.mod)?.verdict
      return v === 'good' ? 2 : v === 'low' ? 1 : v === 'filler' ? 0 : d && (special.has(d) || (tiers.get(d)?.tier ?? 9) <= 2) ? 2 : 1
    }
  }, [ds, item, rating, tiers])
  const apply = (p: Preset) => {
    setPreset(p)
    const e = presetEdits(rows, p, saved.tolerance, worth)
    if (only && (p === 'quick' || p === 'wide')) for (const r of rows) e[r.id]!.on = r.mod === only
    if (sockets && p === 'base' && e.rune_sockets) e.rune_sockets = { on: true, min: String(sockets), max: '' }
    setEdits(e)
    setLocal((l) => ({ ...l, scope: p === 'base' || !hasCategory(item) ? 'type' : 'class', rarity: p === 'base' ? 'normal' : 'any', corrupted: p === 'quick' || p === 'wide' ? 'any' : 'false' }))
  }
  /** Switches to the wide search first; if it is wide already, widens the margin. */
  const ease = () => {
    if (preset !== 'wide') { choose('wide'); return }
    const t = Math.min(50, saved.tolerance + 15); save({ tolerance: t })
    for (const r of rows) if (r.value !== null && !isGoal(r) && r.kind !== 'base') set(r.id, { min: lowered(r.value, t) })
  }
  const choose = (p: Preset) => { apply(p); if (p === 'quick' || p === 'wide') save({ way: p }) }
  const [ready, setReady] = useState(false)
  useEffect(() => { apply(start === 'goal' && !targets.length ? saved.way : start ?? saved.way); setReady(true) }, [rows])
  useEffect(() => { if (auto && ready && auto !== lastAuto) { lastAuto = auto; if (!s.left) search(text, label, form.league) } }, [ready])
  const set = (id: string, x: Partial<Edit>) => setEdits((e) => ({ ...e, [id]: { ...(e[id] ?? OFF), ...x } }))

  const unique = item.rarity === 'Unique', k = item.baseDef!.k, form: Form = { ...saved, ...local, anyKind: saved.anyKind && !unique, league: league.name }, site = JSON.stringify(buildQuery(item, rows, edits, form)), text = JSON.stringify(buildQuery(item, rows, edits, form, true))
  const count = rows.filter((r) => edits[r.id]?.on).length
  /** The search with every kind of mod that the site refused without a login. It isn't sent again: the choice goes back, and the next press searches the plain way. */
  const [refused, setRefused] = useState<string | null>(null)
  useEffect(() => { if (s.problem?.complex && form.anyKind) { setRefused(site); save({ anyKind: false }); s.setProblem(null) } }, [s.problem])
  useEffect(() => setRefused(null), [item])
  const label = `${unique ? item.name : local.scope === 'type' ? item.base : item.cls} · ${T(`${count} filter${plural(count)}`, `${count} filtre`)}`, box = useRef<HTMLDivElement>(null)
  /** One press, one search. */
  const search = (q: string, name: string, on: string) => s.search(q, on, () => {
    recentSearches = [{ at: Date.now(), label: name, league: on, query: q }, ...recent.filter((r) => r.query !== q || r.league !== on)].slice(0, 8)
    setRecent(recentSearches)
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'start' }))
  }, q === text ? site : q)
  const locked = isLocked(s.state), wanted = new Set(rows.filter((r) => r.kind === 'mod' && edits[r.id]?.on).flatMap((r) => r.ids.map((i) => i.replace(/^\w+\./, ''))))

  const tierOf = (m: ItemMod): string => levelOf(m, m.def && tiers.get(m.def)?.tier), worn = useMemo(() => (resolveSockets(ds, item).options[0] ?? []).map((a) => a.n), [ds, item]), holes = useMemo(() => resolveSockets(ds, item).total, [ds, item])
  const mine = useMemo(() => ({ ...paperOf(item, rows, tierOf, worn), tiers }), [ds, item, rows, tiers])
  const tip = (m: ItemMod): string => tipOf(m, m.def ? tiers.get(m.def) : null)
  const on: On = useMemo(() => ({ base: item.base, corrupted: item.corrupted, runes: worn }), [item, worn])
  const field = (r: Row, end: 'min' | 'max') => <input inputMode="decimal" aria-label={end === 'min' ? T(`Min: ${r.label}`, `En az: ${r.label}`) : T(`Max: ${r.label}`, `En çok: ${r.label}`)} placeholder={end} value={edits[r.id]?.[end] ?? ''} onInput={(x) => set(r.id, { [end]: x.currentTarget.value, on: true })} />
  /** Lines of the mod the site has no filter for (what a Waystone mod pays for): they are still shown, under its first line. */
  const unmatched = (r: Row): string[] => { const list = r.mod ? rows.filter((x) => x.mod === r.mod && x.kind === 'mod') : []; return list[0] === r && r.mod!.affix ? r.mod!.lines.map(clean).filter((l) => !list.some((x) => x.label.includes(l))) : [] }
  /** Makes a line of the card a filter: the line switches it, the fields on the right narrow it. */
  const pick = (r: Row): Extra => ({ on: !!edits[r.id]?.on, press: () => set(r.id, { on: !edits[r.id]?.on }), range: r.value !== null && <span class="range" onClick={(e) => e.stopPropagation()}>{field(r, 'min')}{field(r, 'max')}</span> })
  const line = (r: Row) => {
    const mods = isGoal(r) ? [] : r.mod?.affix ? [r.mod] : r.parts?.filter((m) => m.affix) ?? [], w = r.mod?.def && VALUED.has(k) ? worthOf(k, r.mod.def) : null, one = mods.length === 1 ? mods[0]! : null, /** The part of a mod without tiers that this row is about. */ bare = r.mod && !r.mod.affix && r.mark !== 'enchant' ? r.mod.lines.filter((l) => clean(l) === r.label) : null
    return <Line key={r.id} kind={r.kind === 'mod' ? kindOf(r) || (r.mod?.affix || isGoal(r) ? 'explicit' : 'unique') : 'sum'} affix={one?.affix} label={one ? tierOf(one) : r.mark === 'enchant' ? tagOf('enchant', item.corrupted)[0] : bare ? spanLabel(bare, unique && item.detailed) : ''} labels={mods.length > 1 ? mods.map((m) => ({ label: tierOf(m), affix: m.affix })) : undefined}
      tip={r.mark === 'enchant' ? tagOf('enchant', item.corrupted)[1] : bare ? tagOf(r.mod!.kind, item.corrupted)[1] : mods.map(tip).join('\n')} roll={r.mod ? rollOf(r.mod.lines.filter((l) => clean(l) === r.label)) : []} stars={w && { n: w.stars, why: w.why }}
      lines={[r.id === 'uses' ? `${r.value} ${r.value === 1 ? 'use' : 'uses'} remaining` : r.value === null || r.kind === 'mod' ? r.label : r.kind === 'sum' ? `${r.value}% ${r.label}` : `${r.label}: ${r.value.toLocaleString(locale())}`, ...unmatched(r)]}
      came={r.kind === 'mod' && !isGoal(r) ? <Came ds={ds} on={on} line={{ kind: r.mark ?? (r.mod?.affix ? 'explicit' : 'implicit'), text: r.label, league: !!r.mod && isLeague(r.mod), ...(r.mod?.def ? { def: r.mod.def } : {}) }} /> : undefined}
      x={{ ...pick(r), title: r.mod && merged.has(r.mod) ? T('Already counted in the total resistance below', 'Aşağıdaki toplam dirence zaten sayılıyor') : undefined }} />
  }
  /** A line that can't be searched for, drawn like in the craft tabs. */
  const plain = (kind: string, l: string[], m?: ItemMod) => { const [label, t] = tagOf(kind, item.corrupted); return <Line kind={m?.pending ? 'unrevealed' : m ? auraOf(m) || kind : kind} lines={l} affix={m?.affix} label={m?.affix ? tierOf(m) : label || (kind === 'unique' || kind === 'implicit' ? spanLabel(l, kind === 'unique' && item.detailed) : '')} tip={m?.affix ? tip(m) : t} roll={kind === 'rune' || kind === 'enchant' ? [] : rollOf(l)} came={m?.pending ? undefined : <Came ds={ds} on={on} line={{ kind, text: l.map(clean).join('\n') }} />} /> }
  const merged = new Set(edits.res?.on ? rows.find((r) => r.id === 'res')?.parts : [])
  const about = aboutOf(item, holes), facts = new Set([...(about.ilvl ? ['ilvl'] : []), ...(about.sockets ? ['sockets'] : []), ...(about.quality ? ['quality'] : []), ...about.props.map((l) => l.slice(0, Math.max(0, l.indexOf(':'))))].map((x) => FILTER[x]))
  const goals = rows.filter(isGoal), own = rows.filter((r) => r.kind === 'mod' && !isGoal(r)), enchants = own.filter((r) => r.mark === 'enchant'), totals = rows.filter((r) => r.kind !== 'mod' && r.id !== 'uses' && !facts.has(r.id))

  const slot = slots(item), implicits = item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines), rest = item.mods.filter((m) => m.kind !== 'implicit'), loose = item.extras.filter((l) => !isSkill(l) && !enchants.some((r) => r.label === clean(l)))
  const more = (id: string): Extra | undefined => {
    const r = rows.find((x) => x.id === FILTER[id])
    return r && pick(r)
  }
  const unknown = item.mods.filter((m) => !m.pending && m.kind !== 'implicit' && m.lines.length && !own.some((r) => r.mod === m) && !(unique && m.kind === 'unique')).length
  /** A filter for the whole item, in the options box. */
  const whole = (r: Row) => { const x = pick(r); return <div class={`opt ${x.on ? 'on' : ''}`} key={r.id}><button class="check" role="checkbox" aria-checked={!!x.on} onClick={x.press}><i />{WHOLE[r.id] ?? r.label}</button>{x.range}</div> }
  const ways: Preset[] = [...(unique ? [] : ['base' as const]), 'quick', 'wide', ...(goals.length ? ['goal' as const] : [])]
  const low = item.rarity.toLowerCase() as Form['rarity'], rarities = [...new Set<Form['rarity']>(['any', low, local.rarity])]
  const widen = (t: number) => { save({ tolerance: t }); if (preset === 'wide') for (const r of rows) if (r.value !== null && !isGoal(r) && r.kind !== 'base') set(r.id, { min: lowered(r.value, t) }) }
  const price = [local.priceMin, local.priceMax].map((x) => x.trim())
  const brief = [preset === 'wide' ? T(`Similar, up to ${saved.tolerance}% lower`, `Benzer, en çok %${saved.tolerance} düşük`) : PRESETS[preset][0], ...(local.scope === 'type' && !unique ? [item.base] : []), ...(local.rarity === 'any' || unique ? [] : [local.rarity[0]!.toUpperCase() + local.rarity.slice(1)]), ...(local.corrupted === 'any' ? [] : [local.corrupted === 'true' ? 'Corrupted' : T('Not corrupted', 'Corrupted değil')]),
    ...(saved.anyKind && own.length > 0 && !unique ? [T('Fractured or desecrated too', 'Fractured, desecrated da olur')] : []), ...totals.filter((r) => edits[r.id]?.on).map((r) => WHOLE[r.id] ?? r.label), ...(price.some(Boolean) ? [`${T('Price', 'Fiyat')} ${price[0] || '0'}-${price[1] || '∞'}`] : [])]
  const options = <Options title={T('What to search for', 'Ne aransın?')} saved={saved} save={save} brief={brief} locked={locked}>
    <Choice name={T('How', 'Arama şekli')} value={preset} list={ways.map((p) => [p, PRESETS[p][0]] as const)} on={choose} />
    <p class="hint">{PRESETS[preset][1](saved.tolerance)}</p>
    {preset === 'wide' && <label class="slider"><span>{T('How much lower', 'Ne kadar düşük olabilir')}</span><input type="range" min="0" max="50" step="5" value={saved.tolerance} onInput={(e) => widen(Number(e.currentTarget.value))} /><b>{percent(saved.tolerance)}</b></label>}
    {!unique && hasCategory(item) && <Choice name={T('Base', 'Taban')} value={local.scope} list={[['class', T(`Any ${item.cls}`, `Bütün ${item.cls}`)], ['type', item.base]]} on={(scope) => setLocal({ ...local, scope })} />}
    {!unique && <Choice name={T('Rarity', 'Nadirlik')} value={local.rarity} list={rarities.map((v) => [v, v === 'any' ? T('Any', 'Fark etmez') : v[0]!.toUpperCase() + v.slice(1)] as const)} on={(rarity) => setLocal({ ...local, rarity })} />}
    <Choice name="Corrupted" value={local.corrupted} list={[['any', T('Any', 'Fark etmez')], ['false', T('No', 'Olmasın')], ['true', T('Yes', 'Olsun')]]} on={(corrupted) => setLocal({ ...local, corrupted })} />
    {own.length > 0 && !unique && <Choice name={T('Mods may be', 'Mod türü')} value={saved.anyKind ? 'any' : 'same'} list={[['same', T('The same kind', 'Itemdeki gibi')], ['any', T('Fractured or desecrated too', 'Fractured, desecrated da olur')]]} on={(v) => { setRefused(null); save({ anyKind: v === 'any' }) }} />}
    {totals.length > 0 && <><h3>{T('The item as a whole', 'Itemin tamamı')}</h3>{totals.map(whole)}</>}
    <h3>{T('The listing', 'İlan')}</h3>
    <Where saved={saved} save={save} />
    <div class="opt"><span>{T('Price', 'Fiyat')}</span><span class="pair"><input inputMode="decimal" aria-label={T('Lowest price', 'En az fiyat')} placeholder={T('min', 'en az')} value={local.priceMin} onInput={(e) => setLocal({ ...local, priceMin: e.currentTarget.value })} /><input inputMode="decimal" aria-label={T('Highest price', 'En çok fiyat')} placeholder={T('max', 'en çok')} value={local.priceMax} onInput={(e) => setLocal({ ...local, priceMax: e.currentTarget.value })} /></span></div>
  </Options>

  const note = refused && <Notice title={T('The site wants a login for that search', 'Site bu arama için giriş istiyor')}><p>{T('It didn\'t accept fractured and desecrated mods in a search without a login. “Mods may be” is back on “The same kind”, so you can search again right away.', 'Fractured ve desecrated modları girişsiz aramada kabul etmedi. “Mod türü” yeniden “Itemdeki gibi” oldu, hemen yeniden arayabilirsin.')}</p>
    <button class="chip" onClick={() => s.onSite(refused)}>{T('Open the wide search on the site', 'Geniş aramayı sitede aç')}</button></Notice>

  const again = recent.filter((r) => r.league === league.name)
  return <div class="pricing">
    <Strip state={s.state} off={s.busy || s.left > 0} onSite={() => s.onSite(site)} again={s.shown?.query === text ? () => search(text, label, form.league) : undefined} />
    <LeagueGone league={league} />
    <div class={`gate ${locked ? 'locked' : ''}`}><LockCard state={s.state} onSite={() => s.onSite(site)} /><div inert={locked}>
      <Card cls="pick" title={item.name} sub={item.base} corner={T('Min / max', 'En az – en çok')} tall={item.baseDef!.z[1]} flags={flagsOf(item)} kinds={rest.filter((m) => m.affix).map(auraOf)} fold={{ closed: saved.cardFolded && !locked, set: (cardFolded) => save({ cardFolded }), brief: [item.base, count ? T(`${count} filter${plural(count)}`, `${count} filtre`) : T('no filters', 'filtresiz')].join(' · ') }}
        figure={<Figure ds={ds} def={item.baseDef} base={item.base} name={item.name} rarity={item.rarity} sockets={holes} worn={worn} unsure={item.runes.length > 0 && !worn.length} needs={item.props.find((l) => l.startsWith('Requires'))} />}
        facts={<Facts a={about} more={more} />}>
        {implicits.length + item.extras.length + item.runes.length > 0 && <Block>
          {implicits.map((l) => { const r = /^\d+ uses? remaining/.test(l) && rows.find((x) => x.id === 'uses'); return r ? line(r) : plain('implicit', [l]) })}
          {item.extras.filter(isSkill).map((l) => <SkillLine ds={ds} line={l} sockets={atLeast(l)} />)}
          {enchants.map(line)}{loose.map((l) => plain('enchant', [l]))}
          {item.runes.map((l) => plain('rune', [l]))}</Block>}
        {goals.length > 0 && <Block><p class="hint">{T('Mods you picked', 'Seçtiğin modlar')}</p>{goals.map(line)}</Block>}
        <Block head={rest.some((m) => m.affix) ? TIER_HEAD(VALUED.has(k)) : unique && item.detailed && rest.length ? RANGE_HEAD : undefined}>
          {unique && <Rolls of={rollOf(rest.flatMap((m) => m.lines))} />}
          {slot.p.max + slot.s.max > 0 && <div class="slots"><Pips s={slot.p} label="Prefix" /><Rule /><Pips s={slot.s} label="Suffix" /></div>}
          {rest.flatMap((m) => { const list = own.filter((r) => r.mod === m && r.mark !== 'enchant'); return list.length ? list.map(line) : hiddenMod(m).map((l) => plain(m.affix ? 'explicit' : 'unique', [l], m)) })}
          {!rest.length && <p class="hint">{T('No mods on it yet.', 'Üzerinde henüz mod yok.')}</p>}
        </Block>
      </Card></div></div>
    {unknown > 0 && <p class="hint">{T(`${unknown} mod${plural(unknown)} couldn't be matched to the market, so ${unknown === 1 ? 'it' : 'they'} can't be added to the search.`, `${unknown} modun pazar karşılığı bulunamadı; aramaya eklenemiyor.`)}</p>}
    <Results anchor={box} gated ease={ease} ds={ds} s={s} text={text} site={site} count={count ? T(`${count} filter${plural(count)}`, `${count} filtre`) : T('no filters', 'filtresiz')} wanted={wanted} mine={mine} onSearch={() => search(text, label, form.league)} options={options} note={note} saved={saved} save={save} before={before}>{children}</Results>

    {again.length > 0 && <details class="more"><summary>{T('Recent searches', 'Son aramalar')} ({again.length})</summary>{again.map((r) => <button class="line again" title={T(`Run the same search again (${r.league})`, `Aynı aramayı yeniden aç (${r.league})`)} disabled={s.busy || s.left > 0} onClick={() => search(r.query, r.label, r.league)}><span class="text" lang="en">{r.label}</span><span class="why">{new Date(r.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}</span></button>)}</details>}
  </div>
}
