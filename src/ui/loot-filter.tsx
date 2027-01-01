import { useEffect, useMemo, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { T, locale } from '../core/lang.ts'
import { FILE, blocksOf, canHide, currencyOf, edited, isChange, isLook, lookOf, opsOf, planOf, safeName, type Change, type Look, type Order } from '../core/loot-filter.ts'
import type { ScoutBook } from '../core/scout.ts'
import { typed } from '../core/scrub.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset } from '../core/types.ts'
import type { FilterState } from '../main/loot-file.ts'
import { FilterGroups } from './filter-groups.tsx'
import { LeagueGone, type League } from './league.tsx'
import { Label, LookEditor, Shown, SoundName } from './look-editor.tsx'
import { NumberField } from './number-field.tsx'
import { Art, Back, Money, iconByName, shown } from './parts.tsx'
import { usePriceList } from './prices.tsx'

/** The two limits in Exalted, what was taken out of the lists, the look of everything that stands out (null: like a Divine Orb in the player's filter), and single items with a look of their own. A null there hides the item. groups: what was changed on groups of the player's filter. tab: the side that was open last. */
interface Kept { hide: string; raise: string; off: string[]; look: Look | null; own: Record<string, Look | null>; groups: Record<string, Change>; tab: 'price' | 'groups' }
const KEY = 'loot-filter', START: Kept = { hide: '0.3', raise: '50', off: [], look: null, own: {}, groups: {}, tab: 'price' }, OLD = 2 * 86_400_000
function read(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>, text = (x: unknown, or: string) => (typeof x === 'string' ? x : or)
    return { hide: text(k.hide, START.hide), raise: text(k.raise, START.raise), off: Array.isArray(k.off) ? k.off.filter((x) => typeof x === 'string') : [], look: isLook(k.look) ? k.look : null, own: Object.fromEntries(Object.entries(k.own ?? {}).filter(([n, l]) => safeName(n) && (l === null || isLook(l)))), groups: Object.fromEntries(Object.entries(k.groups ?? {}).filter(([, c]) => isChange(c)).slice(0, 2000)), tab: k.tab === 'groups' ? 'groups' : 'price' }
  } catch { return START }
}
const amount = (s: string): number => Math.max(0, typed(s) ?? 0)

/** The player's filter was updated, by the game or by hand, and ours still has the old one in it. Asked once a minute; writing it takes a press on the page. */
export function FilterNews({ open }: { open: () => void }) {
  const [on, setOn] = useState(false)
  useEffect(() => { const ask = () => void window.helper.lootFilter.changed().then(setOn), t = setInterval(ask, 60_000); ask(); return () => clearInterval(t) }, [])
  return on ? <div class="banner"><span>{T('Your loot filter has a new version.', 'Loot filter\'ının yeni sürümü var.')}</span> <button class="chip" onClick={open}>{T('Update it', 'Güncelle')}</button></div> : null
}

/** Hides currency that isn't worth the click and makes valuable drops stand out. Nothing is written before the button is pressed. */
export function LootFilter({ ds, scout, league, at, back }: { ds: Dataset; scout: ScoutBook | null; league: League; /** The item that is open in the window. */ at: string | null; back: () => void }) {
  const [state, setState] = useState<FilterState | null>(null), [bad, setBad] = useState<string | null>(null), [done, setDone] = useState<'saved' | 'gone' | null>(null), look = () => void window.helper.lootFilter.state().then(setState)
  useEffect(look, [])
  const [kept, setKept] = useState(read), save = (x: Partial<Kept>) => { const k = { ...kept, ...x }; setKept(k); setDone(null); localStorage.setItem(KEY, JSON.stringify(k)) }
  const rows = usePriceList(ds, scout), names = useMemo(() => currencyOf(ds), [ds]), hide = amount(kept.hide), raise = amount(kept.raise)
  const prices = useMemo(() => rows.filter((r) => r.k !== 'Unique' && r.k !== 'Gem' && (r.own || r.q >= 10)).map((r) => ({ n: r.n, p: r.p, sure: r.own && !!r.t && Date.now() - r.t < OLD })), [rows])
  const own = Object.keys(kept.own).filter((n) => names.has(n)), before = state?.base?.text ?? '', ops = useMemo(() => opsOf(blocksOf(before), kept.groups), [before, kept.groups]), text = useMemo(() => edited(before, ops), [before, ops]), look0 = useMemo(() => lookOf(blocksOf(text)), [text]), look1 = kept.look ?? look0
  const plan = useMemo(() => planOf(names, prices, text, hide, raise, new Set(own)), [names, prices, text, hide, raise, own.join()]), off = new Set(kept.off), left = <X extends { n: string }>(l: X[]): X[] => l.filter((x) => !off.has(x.n))
  const order: Order = { league: league.name, own: own.map((n) => ({ n, look: kept.own[n]! ?? null })), hide: left(plan.hide).map((x) => [x.n, x.below]), raise: left(plan.raise).map((x) => x.n), look: look1, groups: ops.size ? kept.groups : {} }, count = order.own.length + order.hide.length + order.raise.length + ops.size
  const tell = (p: Promise<string | null>, then: 'saved' | 'gone' | null) => { setBad(null); setDone(null); void p.then((no) => { setBad(no); if (!no) setDone(then); look() }) }
  const flip = (n: string) => save({ off: off.has(n) ? kept.off.filter((x) => x !== n) : [...kept.off, n] })

  const limit = (name: string, hint: string, k: 'hide' | 'raise', own: number, size: number) => <label class="opt" title={hint}><span>{name}</span><span class="lf-limit"><NumberField label={name} empty="–" value={kept[k]} own={own} size={size} min="0" set={(v) => save({ [k]: v })} enter={() => {}} /><small lang="en">Exalted Orb</small></span></label>
  /** The item whose look is open, '' for the look of everything that stands out. */
  const [open, setOpen] = useState<string | null>(null), [q, setQ] = useState(''), price = useMemo(() => new Map(prices.map((p) => [p.n, p.p])), [prices])
  const decide = (n: string, l: Look | null) => save({ own: { ...kept.own, [n]: l } }), leave = (n: string) => { const { [n]: _, ...rest } = kept.own; save({ own: rest }); setOpen(null) }
  const take = (n: string) => { decide(n, look1); setOpen(n); setQ(''); requestAnimationFrame(() => document.getElementById('lf-own')?.scrollIntoView({ block: 'start' })) }
  const find = useMemo(() => finder(q), [q]), found = find.empty ? (at && names.has(at) && !(at in kept.own) ? [at] : []) : [...names.keys()].filter((n) => find(shown(n))).slice(0, 6)
  const body = (n: string, small: ComponentChildren) => <><Art class="ico" a={iconByName(ds, n)} /><span class="text"><span lang="en">{shown(n)}</span><small>{small}</small></span>{price.has(n) ? <Money ex={price.get(n)!} /> : <span />}</>
  const pen = (n: string) => <button class="icon" title={T('Give it a look and a sound of its own', 'Kendi görünümünü ve sesini ver')} aria-label={T(`Change ${n}`, `${n} ayarla`)} onClick={() => take(n)}><svg viewBox="0 0 16 16"><path d="M3 13l.7-2.8 7-7a1 1 0 0 1 1.4 0l.7.7a1 1 0 0 1 0 1.4l-7 7z" /></svg></button>
  const list = <X extends { n: string; p: number }>(title: string, all: X[], none: string, say: (x: X) => ComponentChildren, head?: ComponentChildren) => <>
    <h3>{title} <small>{left(all).length}{left(all).length < all.length && ` / ${all.length}`}</small></h3>
    <div class="lf-list">{all.length > 0 && head}{all.map((x) => <div key={x.n} class={`lf-row ${off.has(x.n) ? '' : 'on'}`}><button class="lf-main" role="checkbox" aria-checked={!off.has(x.n)} onClick={() => flip(x.n)}><i class="tickbox" />{body(x.n, say(x))}</button>{pen(x.n)}</div>)}
      {!all.length && <p class="hint">{none}</p>}</div></>
  const editor = (name: string, l: Look, set: (l: Look) => void) => <LookEditor name={name} look={l} sounds={state?.sounds ?? []} set={set} more={look} />

  const looks = <div class={`lf-item ${open === '' ? 'open' : ''}`}><div class="lf-row on"><button class="lf-main lf-wide" aria-expanded={open === ''} onClick={() => setOpen(open === '' ? null : '')}><i class="chev" /><span class="text"><span>{T('How they look and sound', 'Nasıl görünüp ses çıkaracakları')}</span><small>{kept.look ? <SoundName of={look1.sound} /> : state?.base ? T('like a Divine Orb in your filter', 'filtrendeki Divine Orb gibi') : T('gold plate', 'altın levha')}</small></span><Label name="Divine Orb" look={{ ...look1, size: 32 }} /></button>{kept.look ? <button class="icon" title={T('Back to how it was', 'Eski haline dön')} aria-label={T('Back to how it was', 'Eski haline dön')} onClick={() => save({ look: null })}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button> : <span class="icon" />}</div>{open === '' && editor('Divine Orb', look1, (l) => save({ look: l }))}</div>
  return <div class="ss lf">
    <Back on={back} />
    <h2>Loot filter</h2>
    <p>{T('Hides currency that isn\'t worth picking up and makes valuable drops stand out, by the prices of your league. Or change your filter yourself, group by group. Your own file stays as it is, the app saves a copy.', 'Almaya değmeyen currency\'yi gizler, değerli düşenleri öne çıkarır; fiyatlar oynadığın ligden gelir. İstersen filtreni grup grup kendin de değiştirirsin. Kendi dosyan olduğu gibi kalır, uygulama bir kopyasını kaydeder.')}</p>
    <LeagueGone league={league} />
    <div class="opt" title={T('A copy of your filter goes into the new one, so everything else on the ground looks the way you know it', 'Filtrenin bir kopyası yenisinin içine girer; yerdeki öbür her şey alıştığın gibi görünür')}><span>{T('Your filter', 'Senin filtren')}</span><span class="lf-own">
      <button class="chip" onClick={() => tell(window.helper.lootFilter.pick(), null)}><span translate={!state?.base} class={state?.base ? '' : 'dim'}>{state?.base?.name ?? T('None picked', 'Seçilmedi')}</span></button>
      {state?.base || state?.lost ? <button class="chip" onClick={() => tell(window.helper.lootFilter.none().then(() => null), null)}>{T('Without', 'Filtresiz')}</button> : <button class="chip" onClick={() => tell(window.helper.lootFilter.pick(), null)}>{T('Pick', 'Seç')}</button>}</span></div>
    {!!state?.online.length && <div class="opt" title={T('Filters you follow on the site of the game, like those from FilterBlade. The game keeps them up to date, and the app tells you when there is a new version.', 'Oyunun sitesinde takip ettiğin filtreler, FilterBlade\'dekiler gibi. Oyun onları güncel tutar, yeni sürüm gelince uygulama haber verir.')}><span>{T('Synced with the game', 'Oyunla eşitlenenler')}</span><span class="lf-sync">{state.online.map((o) => <button class={`chip ${o.on ? 'on' : ''}`} aria-pressed={o.on} onClick={() => tell(window.helper.lootFilter.follow(o.id).then(() => null), null)}><span translate={false}>{o.name}</span></button>)}</span></div>}
    {state?.changed && <p class="warn">{T('Your filter has a new version. Save once more to take it over, your changes stay. Then reload it in the game.', 'Filtrenin yeni sürümü var. Onu da almak için yeniden kaydet, yaptığın değişiklikler kalır. Sonra oyunda yenile.')}</p>}
    {kept.tab === 'price' && limit(T('Hide below', 'Şundan ucuzu gizle'), T('Stacks worth less than this are hidden, in maps only', 'Bundan az eden yığınlar gizlenir, yalnızca maplerde'), 'hide', 0, 2)}
    {kept.tab === 'price' && limit(T('Highlight above', 'Şundan pahalısı parlasın'), T('Anything worth this much, if your filter hides it or shows it like something cheaper', 'Bu kadar eden her şey, filtren onu gizliyorsa ya da ucuz bir şey gibi gösteriyorsa'), 'raise', 0, 200)}
    {state?.lost && <p class="warn">{T("Your filter isn't where it was. Pick it again.", 'Filtren yerinde yok. Yeniden seç.')}</p>}
    <div class="lf-tabs opt"><div class="seg even" role="tablist">{([['price', T('By price', 'Fiyata göre')], ['groups', T('Edit your filter', 'Filtreni düzenle')]] as const).map(([k, t]) => <button role="tab" aria-selected={kept.tab === k} class={kept.tab === k ? 'on' : ''} onClick={() => save({ tab: k })}>{t}</button>)}</div></div>
    {kept.tab === 'groups' ? (state?.base ? <FilterGroups text={before} changes={kept.groups} set={(groups) => save({ groups })} sounds={state.sounds} more={look} alone={(n) => (names.has(n) ? () => { save({ tab: 'price', own: { ...kept.own, [n]: kept.own[n] ?? look1 } }); setOpen(n); setQ(''); requestAnimationFrame(() => document.getElementById('lf-own')?.scrollIntoView({ block: 'start' })) } : null)} />
      : <p class="hint">{T('Pick the filter you play with, then you can change every group in it here: its sound, its colors, or whether it shows at all.', 'Oynadığın filtreyi seç; sonra içindeki her grubu buradan değiştirebilirsin: sesi, renkleri, hiç görünüp görünmeyeceği.')}</p>) : <>
    <h3 id="lf-own">{T('Your own choices', 'Kendi seçtiklerin')} {own.length > 0 && <small>{own.length}</small>}</h3>
    <input class="find" type="search" placeholder={T('Add an orb, rune, omen or essence', 'Orb, rune, omen ya da essence ekle')} aria-label={T('Add an item', 'Item ekle')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
    {(own.length > 0 || found.length > 0 || !find.empty) && <div class="lf-list">
      {found.map((n) => <div key={`+${n}`} class="lf-row lf-new"><button class="lf-main" onClick={() => (n in kept.own ? (setOpen(n), setQ('')) : take(n))}><i class="plus">+</i>{body(n, n in kept.own ? T('already in your list', 'listende zaten var') : T('give it a look and a sound of its own', 'kendi görünümünü ve sesini ver'))}</button></div>)}
      {!find.empty && !found.length && <p class="hint">{T('Nothing like that. Only orbs, runes, omens, essences and the like can be added.', 'Böyle bir şey yok. Yalnızca orb, rune, omen, essence ve benzerleri eklenebilir.')}</p>}
      {find.empty && own.map((n) => { const l = kept.own[n] ?? null; return <div key={n} class={`lf-item ${open === n ? 'open' : ''}`}>
        <div class="lf-row on"><button class="lf-main" aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)}><i class="chev" />{body(n, l ? <SoundName of={l.sound} /> : T('hidden in maps', 'maplerde gizli'))}</button><button class="icon" title={T('Back to the lists below', 'Aşağıdaki listelere geri bırak')} aria-label={T(`Take ${n} out`, `${n} çıkar`)} onClick={() => leave(n)}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></div>
        {open === n && <><div class="lf-edit top"><Shown name={n} on={!!l} set={(on) => decide(n, on ? look1 : null)} locked={!canHide(n)} /></div>{l && editor(n, l, (x) => decide(n, x))}</>}</div> })}</div>}
    {!rows.length ? <p class="warn">{T('There are no prices yet, so there is nothing to sort by.', 'Fiyatlar henüz gelmedi, neye göre ayıracağı belli değil.')}</p> : <>
      {list(T('Made to stand out', 'Öne çıkanlar'), plan.raise, T('Your filter already shows everything this valuable well.', 'Filtren bu kadar değerli her şeyi zaten iyi gösteriyor.'), (x) => (x.was === 'hidden' ? T('your filter hides it', 'filtren gizliyor') : state?.base ? T('looks cheap in your filter', 'filtrende ucuz gibi duruyor') : T('looks like anything else', 'sıradan bir şey gibi duruyor')), looks)}
      {list(T('Hidden', 'Gizlenenler'), plan.hide, !prices.some((p) => p.sure) ? T('No fresh prices from real trades yet. Without them nothing is hidden.', 'Gerçek alışverişlerin taze fiyatları henüz gelmedi. Onlar olmadan hiçbir şey gizlenmez.') : T('Nothing is that cheap. Whatever has no price is never hidden.', 'O kadar ucuz bir şey yok. Fiyatı bilinmeyen hiçbir şey gizlenmez.'), (x) => (x.below > 2 ? T(`stacks under ${x.below}`, `${x.below} taneden az olan yığınlar`) : T('single ones', 'tek başına düşenler')))}</>}
    </>}
    <div class="go ss-out">
      {done === 'saved' ? <p class="lf-say good">{T(<>Saved. In the game, open <b>Options</b> and pick <b>Affixsmith</b> as the item filter. If it's already picked, reload it there.</>, <>Kaydedildi. Oyunda <b>Options</b>'ı aç, item filter olarak <b>Affixsmith</b>'i seç. Zaten seçiliyse oradan yenile.</>)}</p>
        : bad ? <p class="lf-say warn">{bad}</p>
        : <p class="lf-say">{done === 'gone' ? T('The filter is in the Recycle Bin. Pick your own one again in the game.', 'Filtre Geri Dönüşüm Kutusu\'nda. Oyunda yeniden kendi filtreni seç.') : state?.saved ? T(`${FILE} was saved ${new Date(state.saved).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. Save it again for new prices or after a patch.`, `${FILE} ${new Date(state.saved).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} tarihinde kaydedildi. Yeni fiyatlar için ya da yamadan sonra yeniden kaydet.`) : state && !state.folder ? T("The game's folder for filters wasn't found. Start the game once, then come back.", 'Oyunun filtre klasörü bulunamadı. Oyunu bir kere aç, sonra buraya dön.') : T(`Writes ${FILE} into the game's folder for filters.`, `Oyunun filtre klasörüne ${FILE} dosyasını yazar.`)}</p>}
      <div class="lf-acts"><button class="primary" disabled={(!count && !state?.changed) || !state?.folder || state.lost} onClick={() => tell(window.helper.lootFilter.save(order), 'saved')}>{T('Save the filter', 'Filtreyi kaydet')}</button>
        <button class="chip" disabled={!state?.saved} title={T('Moves the app\'s filter to the Recycle Bin. Yours stays.', 'Uygulamanın filtresini Geri Dönüşüm Kutusu\'na taşır. Seninki kalır.')} onClick={() => tell(window.helper.lootFilter.remove(), 'gone')}>{T('Remove', 'Kaldır')}</button></div>
    </div>
  </div>
}
