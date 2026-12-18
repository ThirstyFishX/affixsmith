import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { Rating } from '../core/advice.ts'
import { paperOf, type Paper } from '../core/compare.ts'
import { families, normalPool, poolOf } from '../core/engine.ts'
import type { Answer, Found, Problem } from '../core/listings.ts'
import { MAX_URL, buildQuery, hasCategory, lowered, marketRows, presetEdits, targetRows, tradeUrl, type Edit, type Form, type Preset, type Row } from '../core/market.ts'
import { rollOf, type On } from '../core/origin.ts'
import { resolveSockets } from '../core/sockets.ts'
import type { Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { VALUED, worthOf } from '../core/value.ts'
import { LeagueBar, type League } from './league.tsx'
import { Listings, LockCard, Notice, Searching, Source, isLocked, TradeNote, Value, clockLeft, keep, keptFor, useLeft, useTrade, type Shown } from './listings.tsx'
import { Came, Figure, Legend, Level, Menu, Stars, aura, auraOf, isLeague, clean, flat } from './parts.tsx'

export type Saved = Pick<Form, 'league' | 'status' | 'currency' | 'listed' | 'anyKind'> & { tolerance: number; /** Son seçilen hazır arama. */ way: 'quick' | 'wide'; /** İlanın yanında kendi itemi de dursun. */ compare: boolean }
interface Recent { at: number; label: string; league: string; query: string }
const DEFAULTS: Saved = { league: 'Conquerors of Wraeclast', status: 'securable', currency: '', listed: '', anyKind: false, tolerance: 10, way: 'wide', compare: true }
export const readSaved = (): Saved => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('market') ?? '{}') } } catch { return DEFAULTS } }
export const writeSaved = (x: Partial<Saved>): Saved => { const n = { ...readSaved(), ...x }; localStorage.setItem('market', JSON.stringify(n)); return n }
/** Tablonun üstündeki üç liste; item ve eşya aramasında ortak. */
const CURRENCIES = [['', 'Her para birimi'], ['exalted_divine', 'Exalted ve Divine'], ['exalted', 'Exalted Orb'], ['divine', 'Divine Orb'], ['chaos', 'Chaos Orb'], ['annul', 'Orb of Annulment'], ['mirror', 'Mirror of Kalandra']] as const
const STATUS = [['securable', 'Anında satın al'], ['available', 'Anında + yüz yüze'], ['online', 'Yüz yüze, çevrimiçi'], ['any', 'Hepsi']] as const
const LISTED = [['', 'Tüm tarihler'], ['1day', 'Son 1 gün'], ['3days', 'Son 3 gün'], ['1week', 'Son 1 hafta']] as const
export const Where = ({ saved, save }: { saved: Saved; save: (x: Partial<Saved>) => void }) => <div class="where">
  <Menu name="Fiyat birimi" value={saved.currency} list={CURRENCIES} on={(currency) => save({ currency })} /><Menu name="Satış şekli" value={saved.status} list={STATUS} on={(status) => save({ status })} /><Menu name="İlan tarihi" value={saved.listed} list={LISTED} on={(listed) => save({ listed })} /></div>

const kindOf = (r: Row): string | undefined => (r.mod && isLeague(r.mod) ? 'cow' : r.mark ?? (r.mod && auraOf(r.mod)))
/** Son aramalar yalnızca bellekte durur; uygulama kapanınca silinir. */
let recentSearches: Recent[] = []
localStorage.removeItem('recent') // 0.8.0 ve öncesi diske yazıyordu
let lastAuto = 0
const isGoal = (r: Row) => r.id.startsWith('t'), OFF: Edit = { on: false, min: '', max: '' }
/** Her zaman görünen satırlar; kalanı "gizli mod" düğmesinin ardındadır. */
const MAIN = new Set(['ilvl', 'quality', 'dps', 'pdps', 'edps', 'ar', 'ev', 'es', 'spirit'])

/** Aramayı yürütür: bir basış bir arama. Item ve craftlanmayan eşya ekranları ortak kullanır. */
export function useSearch(of: object, league: League) {
  const [problem, setProblem] = useState<Problem | null>(null), [busy, setBusy] = useState(false), [last, setLast] = useState<Shown | null>(() => keptFor(of)), state = useTrade(), left = useLeft(state?.until ?? 0)
  useEffect(() => { setLast(keptFor(of)); setProblem(null) }, [of])
  const shown = last?.of === of && last.league === league.name && 'left' in last.found ? (last as Shown & { found: Found }) : null // başka ligin ilanı bu ligin fiyatı değildir
  const run = (ask: Promise<Answer>, done: (f: Found) => void) => { setBusy(true); setProblem(null); void ask.then((a) => { if (!a.ok) { setProblem(a); return } done(a); setProblem(a.problem ?? null) }).finally(() => setBusy(false)) }
  const put = (s: Shown) => { keep(s); setLast(s) }
  return {
    shown, problem, setProblem, busy, left, state,
    search(query: string, on: string, then: () => void) { if (!busy) run(window.helper.tradeSearch(on, query), (found) => { put({ of, league: on, query, found }); then() }) },
    more() { if (!busy && shown) run(window.helper.tradeMore(shown.found.no), (f) => put({ ...shown, found: { ...f, list: [...shown.found.list, ...f.list] } })) },
    /** query: sitede açılacak arama; uygulamadakinden geniş olabilir. */
    onSite(query: string) { if (shown?.query === query) window.helper.tradeOpen(shown.found.no); else void window.helper.openTrade(league.name, query).then((bad) => setProblem(bad ? { why: 'error', text: bad } : null)) },
  }
}
export type Search = ReturnType<typeof useSearch>
/** Ara düğmesi, değer kutusu, kaynak satırı, üç liste ve tablo. */
export function Results({ ds, s, text, site = text, count, wanted, mine, onSearch, long, saved, save, before, children, gated = false, ease }: { /** Sonuç çıkmayınca filtreleri gevşetir; arama yine basışla başlar. */ ease?: () => void; /** Kilidi üstteki kart gösteriyor. */ gated?: boolean; ds: Dataset; s: Search; text: string; /** Sitede açılacak arama; verilmezse aynısı. */ site?: string; count: string; wanted: Set<string>; /** Açılan ilanın yanında gösterilecek kendi itemin. */ mine?: Paper; onSearch: () => void; /** Adres tarayıcı için fazla uzun. */ long: boolean; saved: Saved; save: (x: Partial<Saved>) => void; before: ComponentChildren; children?: ComponentChildren }) {
  const { shown } = s, fresh = shown?.query === text, off = s.busy || s.left > 0, locked = isLocked(s.state)
  return <>
    {locked && (shown ? <p class="warn mid">Arama kapalı, {clockLeft(s.left)} sonra açılır. Son sonuçların aşağıda.</p> : !gated && <LockCard state={s.state} onSite={() => s.onSite(site)} />)}
    {!fresh && !locked && <div class="go"><button class="primary" disabled={off} onClick={onSearch}>{s.busy ? 'Aranıyor…' : s.left > 0 ? `${clockLeft(s.left)} bekle` : <>{shown ? 'Filtreler değişti, yeniden ara' : 'Fiyatına bak'} <small>{count}</small></>}</button></div>}
    {s.busy ? <Searching /> : shown && fresh && !shown.found.total && <Notice title="İlan bulunamadı"><p>Arama bitti: {shown.league} liginde bu filtrelere uyan satılık item yok.</p>
      {ease ? <><button class="chip" onClick={ease}>Filtreleri gevşet</button><p class="hint">Ya da kartta birkaç modu kapat, “en az” değerlerini düşür.</p></> : <p class="hint">Satış şeklini “Hepsi” yapıp yeniden dene.</p>}</Notice>}
    <TradeNote state={s.state} problem={s.problem} left={s.left} />
    <div class={shown && !fresh ? 'stale' : ''}>
      {!(shown && fresh && !shown.found.total) && <Value list={shown?.found.list ?? null} total={shown?.found.total ?? 0} before={before}>{children}</Value>}
      {shown && <Source seen={shown.found.list.length} total={shown.found.total} at={shown.found.at} off={off} again={onSearch} onSite={() => s.onSite(site)} />}
    </div>
    <Where saved={saved} save={save} />
    {shown && mine && shown.found.total > 0 && <label class="tick"><input type="checkbox" checked={saved.compare} onChange={(e) => save({ compare: e.currentTarget.checked })} /><span>İlana bakarken kendi itemimle karşılaştır</span></label>}
    {shown && shown.found.total > 0 && <div class={fresh ? '' : 'stale'}><Listings ds={ds} found={shown.found} wanted={wanted} mine={saved.compare ? mine : undefined} busy={off} onMore={s.more} /></div>}
    {!shown && <p class="mid"><button class="link" disabled={long} title={long ? 'Adres tarayıcı için fazla uzun; birkaç filtreyi kapat' : ''} onClick={() => s.onSite(site)}>Aramayı resmi sitede aç</button></p>}
  </>
}

/** Fiyat kontrolü: itemin kartı aynı zamanda filtredir; modlara basarak aranacaklar seçilir. */
export function MarketTab({ ds, item, rating, targets, start, only, sockets, auto, league, before, children }: { /** Tuşla istenen arama: 0 değilse ve daha önce yapılmadıysa sekme açılınca bir kez aranır. */ auto: number; ds: Dataset; item: Item; rating: Rating | null; targets: ModDef[]; start: Preset | null; /** Kartta seçilen mod: yalnızca o açık gelir. */ only: ItemMod | null; /** Craft tabanında istenen en az soket; 0 ise itemdekine bakılır. */ sockets: number; league: League; /** Aramadan önce değer kutusunda yazan. */ before: ComponentChildren; children?: ComponentChildren }) {
  const [saved, setSaved] = useState<Saved>(readSaved), save = (x: Partial<Saved>) => setSaved(writeSaved(x))
  const [preset, setPreset] = useState<Preset>(start ?? saved.way), [all, setAll] = useState(false)
  const [local, setLocal] = useState<Pick<Form, 'scope' | 'rarity' | 'corrupted' | 'priceMin' | 'priceMax'>>({ scope: 'class', rarity: 'any', corrupted: 'any', priceMin: '', priceMax: '' })
  const [recent, setRecent] = useState<Recent[]>(recentSearches), s = useSearch(item, league)
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const rows = useMemo(() => [...targetRows(targets), ...marketRows(ds, item)], [ds, item, targets])
  const tiers = useMemo(() => new Map(families(ds, item, normalPool(ds, item).map(([i]) => ds.mods[i]!)).flatMap((f) => f.tiers.map((t) => [t.mod, { tier: t.tier, of: f.tiers.length }] as const))), [ds, item])
  /** Öneri sekmesinin hükmü; hükmü olmayan modda T1, T2 ve kademesiz özel modlar "iyi" sayılır. */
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
  /** Önce geniş aramaya geçer; zaten genişse payı büyütür. */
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

  const form: Form = { ...saved, ...local, league: league.name }, full = buildQuery(item, rows, edits, form), site = JSON.stringify(full), text = JSON.stringify(buildQuery(item, rows, edits, form, true)), long = tradeUrl(form.league, full).length > MAX_URL
  const count = rows.filter((r) => edits[r.id]?.on).length, unique = item.rarity === 'Unique', k = item.baseDef!.k
  const label = `${unique ? item.name : local.scope === 'type' ? item.base : item.cls} · ${count} filtre`, box = useRef<HTMLDivElement>(null)
  /** Bir basış, bir arama. */
  const search = (q: string, name: string, on: string) => s.search(q, on, () => {
    recentSearches = [{ at: Date.now(), label: name, league: on, query: q }, ...recent.filter((r) => r.query !== q || r.league !== on)].slice(0, 8)
    setRecent(recentSearches)
    if (on !== league.name) league.set(on)
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'start' }))
  })
  const locked = isLocked(s.state), wanted = new Set(rows.filter((r) => r.kind === 'mod' && edits[r.id]?.on).flatMap((r) => r.ids.map((i) => i.replace(/^\w+\./, ''))))

  const tierOf = (m: ItemMod): string => { if (isLeague(m)) return 'CoW'; const t = m.def && tiers.get(m.def); return `${m.affix === 'p' ? 'P' : 'S'}${t ? t.tier : '★'}` }
  const mine = useMemo(() => paperOf(item, rows, tierOf, (resolveSockets(ds, item).options[0] ?? []).map((a) => a.n)), [ds, item, rows, tiers])
  const tip = (m: ItemMod): string => { const t = m.def && tiers.get(m.def); return `${m.affix === 'p' ? 'Prefix' : 'Suffix'}, ${t ? `${t.of} kademeden ${t.tier}. (1 en iyisi)` : 'kademesi yok'}${m.def ? `: ${flat(m.def)}` : ''}` }
  const on: On = useMemo(() => ({ base: item.base, corrupted: item.corrupted, runes: (resolveSockets(ds, item).options[0] ?? []).map((a) => a.n) }), [ds, item])
  const line = (r: Row) => {
    const e = edits[r.id] ?? OFF, mods = isGoal(r) ? [] : r.mod?.affix ? [r.mod] : r.parts?.filter((m) => m.affix) ?? [], w = r.mod?.def && VALUED.has(k) ? worthOf(k, r.mod.def) : null
    return <div class={`fl is-${r.kind} ${e.on ? 'on' : ''} ${r.kind === 'mod' ? aura(kindOf(r)) : ''} ${r.mod?.fractured ? 'is-fractured' : ''}`}>
      <span class="fl-left">{mods.length === 1 ? <Level label={tierOf(mods[0]!)} of={mods[0]!.affix ?? ''} title={tip(mods[0]!)} roll={r.mod ? rollOf(r.mod.lines.filter((l) => clean(l) === r.label)) : []} /> : <span class="fl-tier" title={mods.map(tip).join('\n')}>{mods.map((m, i) => <>{i > 0 && <>+<wbr /></>}<i class={m.affix ?? ''}>{tierOf(m)}</i></>)}</span>}
        {w && <Stars n={w.stars} why={w.why} />}</span>
      <button class="fl-text" role="checkbox" aria-checked={e.on} lang="en" onClick={() => set(r.id, { on: !e.on })}><span>{r.value === null || r.kind === 'mod' ? r.label : r.kind === 'sum' ? `${r.value}% ${r.label}` : `${r.label}: ${r.value.toLocaleString('tr-TR')}`}</span></button>
      {r.kind === 'mod' && !isGoal(r) ? <Came ds={ds} on={on} line={{ kind: r.mark ?? (r.mod?.affix ? 'explicit' : 'implicit'), text: r.label, league: !!r.mod && isLeague(r.mod), ...(r.mod?.def ? { def: r.mod.def } : {}) }} /> : <span class="came" />}
      <span class="fl-range">{r.value !== null && <><input inputMode="decimal" aria-label={`En az: ${r.label}`} placeholder="min" value={e.min} onInput={(x) => set(r.id, { min: x.currentTarget.value, on: true })} /><input inputMode="decimal" aria-label={`En çok: ${r.label}`} placeholder="max" value={e.max} onInput={(x) => set(r.id, { max: x.currentTarget.value, on: true })} /></>}</span>
    </div>
  }
  /** Değeri olmayan seçim: nadirlik, taban, corrupted. */
  const fact = (on: boolean, text: ComponentChildren, title: string, press: () => void, lang = 'en') => <div class={`fl ${on ? 'on' : ''}`}><span /><button class="fl-text" role="checkbox" aria-checked={on} title={title} lang={lang} onClick={press}><span>{text}</span></button></div>
  const merged = new Set(edits.res?.on ? rows.find((r) => r.id === 'res')?.parts : []), rarity = local.rarity === 'any' ? item.rarity : local.rarity[0]!.toUpperCase() + local.rarity.slice(1)
  const hidden = (r: Row) => !edits[r.id]?.on && (r.kind === 'mod' ? !!r.mod && !r.mark && merged.has(r.mod) : r.id === 'rune_sockets' ? (r.value ?? 0) < 2 : r.id !== 'res' && !MAIN.has(r.id))
  const show = (list: Row[]) => list.filter((r) => all || !hidden(r)).map(line), many = rows.filter(hidden).length
  const goals = rows.filter(isGoal), own = rows.filter((r) => r.kind === 'mod' && !isGoal(r)), enchants = own.filter((r) => r.mark === 'enchant'), mods = own.filter((r) => r.mark !== 'enchant')
  const implicits = item.mods.filter((m) => m.kind === 'implicit').flatMap((m) => m.lines), tops = rows.filter((r) => r.kind === 'base'), sums = rows.filter((r) => r.kind === 'sum' || r.kind === 'stat')
  const unknown = item.mods.filter((m) => !m.pending && m.kind !== 'implicit' && m.lines.length && !own.some((r) => r.mod === m) && !(unique && m.kind === 'unique')).length
  const way = (p: Preset, name: string, title: string) => <button class={preset === p ? 'on' : ''} role="radio" aria-checked={preset === p} title={title} onClick={() => choose(p)}><i />{name}</button>

  return <div class="pricing">
    <LeagueBar league={league} />
    <div class={`gate ${locked ? 'locked' : ''}`}><LockCard state={s.state} onSite={long ? null : () => s.onSite(site)} /><section class="price-card" inert={locked}>
      <p class="heads end">En az – en çok</p>
      <div class={`top h${Math.min(item.baseDef!.z[1], 3)}`}><Figure ds={ds} item={item} /><div>
      {unique && <p class="plain" lang="en">Item Rarity: <b class="r-Unique">Unique</b></p>}
      {!unique && fact(local.rarity !== 'any', <>Item Rarity: <b class={`r-${rarity}`}>{rarity}</b></>, 'Açıkken yalnızca bu nadirlik aranır', () => setLocal({ ...local, rarity: local.rarity === 'any' ? (item.rarity.toLowerCase() as Form['rarity']) : 'any' }))}
      {!unique && hasCategory(item) && fact(local.scope === 'type', item.base, local.scope === 'type' ? `Yalnızca ${item.base} aranır` : `Bütün ${item.cls} aranır`, () => setLocal({ ...local, scope: local.scope === 'type' ? 'class' : 'type' }))}
      {show(tops)}</div></div>
      {implicits.length + enchants.length > 0 && <hr />}
      {implicits.map((l) => <p class="plain" lang="en">{clean(l)}</p>)}{show(enchants)}
      {goals.length > 0 && <><hr /><p class="plain dim">Hedefindeki modlar</p>{goals.map(line)}</>}
      {mods.length + sums.length > 0 && <>{mods.some((r) => r.mod?.affix) && <p class="heads">{VALUED.has(k) ? 'Kademe, talep' : 'Kademe'}</p>}<hr /></>}
      {show(mods)}{show(sums)}
      <Legend kinds={own.filter((r) => all || !hidden(r)).map(kindOf)} />
      {(many > 0 || all) && <button class="hidden-mods" onClick={() => setAll(!all)}>{all ? 'Gizli modları daralt' : `${many} gizli modu göster`}</button>}
      <hr />
      {fact(local.corrupted !== 'any', local.corrupted === 'true' ? 'Corrupted' : 'Değiştirilebilir', 'Tıkladıkça değişir: fark etmez, corrupted olmasın, corrupted olsun', () => setLocal({ ...local, corrupted: local.corrupted === 'any' ? 'false' : local.corrupted === 'false' ? 'true' : 'any' }), local.corrupted === 'true' ? 'en' : 'tr')}
      <div class="ways" role="radiogroup" aria-label="Hazır aramalar">
        {!unique && way('base', 'Üretim Tabanı', 'Üstündeki modlar sayılmaz: aynı taban, aynı item level, boş item')}
        {way('quick', 'Hızlı Fiyat', 'İşe yarayan modlar, itemindeki değerlerle')}
        {way('wide', `Geniş (−%${saved.tolerance})`, 'Aynı modlar, biraz düşük değerler de olur; daha çok ilan bulur')}
        {goals.length > 0 && way('goal', 'Hedefim', 'Öneri sekmesinde seçtiğin modlar')}
      </div>
    </section></div>
    {unknown > 0 && <p class="hint">{unknown} modun pazar karşılığı bulunamadı; aramaya eklenemiyor.</p>}
    <div ref={box}><Results gated ease={ease} ds={ds} s={s} text={text} site={site} count={count ? `${count} filtre` : 'filtresiz'} wanted={wanted} mine={mine} onSearch={() => search(text, label, form.league)} long={long} saved={saved} save={save} before={before}>{children}</Results></div>

    <details class="more"><summary>Arama ayarları</summary>
      <label class="slider"><span>Geniş aramada değer payı <b>%{saved.tolerance}</b></span><input type="range" min="0" max="50" step="5" value={saved.tolerance} onInput={(e) => { const t = Number(e.currentTarget.value); save({ tolerance: t }); if (preset === 'wide') for (const r of rows) if (r.value !== null && !isGoal(r) && r.kind !== 'base') set(r.id, { min: lowered(r.value, t) }) }} /></label>
      {own.length > 0 && !unique && <label class="tick"><input type="checkbox" checked={saved.anyKind} onChange={(e) => save({ anyKind: e.currentTarget.checked })} /><span>Sitede açarken fractured ve desecrated halleri de ara <small class="dim">(site bunu girişsiz aramada kabul etmiyor)</small></span></label>}
      <div class="field"><small>Fiyat aralığı (seçili para biriminde)</small><span class="pair"><input inputMode="decimal" aria-label="En az fiyat" placeholder="en az" value={local.priceMin} onInput={(e) => setLocal({ ...local, priceMin: e.currentTarget.value })} /><input inputMode="decimal" aria-label="En çok fiyat" placeholder="en çok" value={local.priceMax} onInput={(e) => setLocal({ ...local, priceMax: e.currentTarget.value })} /></span></div>
    </details>
    {recent.length > 0 && <details class="more"><summary>Son aramalar ({recent.length})</summary>{recent.map((r) => <button class="line again" title={`Aynı aramayı yeniden aç (${r.league})`} disabled={s.busy || s.left > 0} onClick={() => search(r.query, r.label, r.league)}><span class="text" lang="en">{r.label}</span><span class="why">{new Date(r.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span></button>)}</details>}
  </div>
}
