import { T, locale, percent, s as plural } from '../core/lang.ts'
import { createContext } from 'preact'
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import { evenOdds, type Family, type Slots } from '../core/engine.ts'
import type { Sockets as Runes } from '../core/sockets.ts'
import { originOf, type Line, type On, type Origin } from '../core/origin.ts'
import { MOST_SOCKETS, skillOf, type Sockets } from '../core/skill.ts'
import { costOf, money, type Cost, type PriceBook, sameUnit } from '../core/price.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from '../core/types.ts'

/* Parts shared by the tabs. */
export const pct = (p: number) => { const v = p * 100; return v === 0 ? '—' : v >= 99.95 ? T('100%', '%100') : v < 0.1 ? T('<0.1%', '<%0,1') : T(`${v.toFixed(v < 10 ? 1 : 0)}%`, `%${v.toFixed(v < 10 ? 1 : 0).replace('.', ',')}`) }
export const side = (a: Affix | null) => (a === 'p' ? 'Prefix' : 'Suffix')
let renamed: Record<string, string> = {}
export const setNames = (ds: Dataset) => { renamed = ds.renamed ?? {} }
/** The item's current name in the game: if the game renamed it, the code knows the old name and the screen shows the new one. */
export const shown = (n: string): string => renamed[n] ?? n
/** The divider of the item window in the game. */
export const Rule = () => <div class="rule" />

/** Like a slot in the currency tab: picture, number in the corner, name below. */
export const Tile = ({ icon, label, count, on, off, title, onClick }: { icon: string | null | undefined; label: string; count: number; on: boolean; off?: boolean; title?: string; onClick: () => void }) => (
  <button class={`tile ${on ? 'on' : ''} ${off ? 'off' : ''}`} aria-pressed={on} title={title ?? label} onClick={onClick}><i class="count">{count}</i><Art class="ico" a={icon} /><span>{label}</span></button>
)
/**
 * Dropdown. The browser's own <select> wants keyboard focus and takes it from the game; this one is made of buttons only.
 */
export function Menu<K extends string>({ name, value, list, on, own }: { /** For the screen reader and the tooltip. */ name: string; value: K; list: readonly (readonly [K, string])[]; on: (v: K) => void; /** The choices aren't words of the game, like the names of the player's files: they stay as they are. */ own?: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', away, true)
    return () => removeEventListener('pointerdown', away, true)
  }, [open])
  return <div class={`menu ${open ? 'open' : ''}`} ref={box}>
    <button class="menu-at" title={name} aria-label={`${name}: ${list.find(([v]) => v === value)?.[1] ?? value}`} aria-haspopup="listbox" aria-expanded={open} translate={!own} onClick={() => setOpen(!open)}><span translate={!own}>{list.find(([v]) => v === value)?.[1] ?? value}</span><i class="chev" /></button>
    {open && <div class="menu-list" role="listbox" aria-label={name}>{list.map(([v, t]) => <button role="option" aria-selected={v === value} translate={!own} class={v === value ? 'on' : ''} onClick={() => { on(v); setOpen(false) }}>{t}</button>)}</div>}
  </div>
}
/** "16 h", "2 days" */
export const since = (t: number | string | null): string => {
  const min = t === null ? NaN : (Date.now() - (typeof t === 'string' ? Date.parse(t) : t)) / 60_000
  return !Number.isFinite(min) ? '' : min < 1 ? T('<1 min', 'şimdi') : min < 60 ? T(`${Math.floor(min)} min`, `${Math.floor(min)} dk`) : min < 1440 ? T(`${Math.floor(min / 60)} h`, `${Math.floor(min / 60)} sa`) : T(`${Math.floor(min / 1440)} day${plural(Math.floor(min / 1440))}`, `${Math.floor(min / 1440)} gün`)
}
export const iconByName = (ds: Dataset, n: string) => ds.currencies[n]?.a ?? ds.augments.find((a) => a.n === n)?.a ?? ds.others?.[n]
/** The picture of anything that has one, by its English name. skill: it's a skill gem; a few support gems have the same name. */
export const pictureOf = (ds: Dataset, n: string, skill = false): string | undefined => (skill ? ds.skillArt[n] : undefined) ?? iconByName(ds, n) ?? ds.skillArt[n] ?? ds.bases[n]?.a ?? ds.uniqueArt[n] ?? (/ \(Level \d+\)$/.test(n) ? pictureOf(ds, n.replace(/ \(Level \d+\)$/, ''), skill) : undefined)
/** later: slots a Magic item gets once it is Rare; drawn dashed so they don't look filled. */
export const Pips = ({ s, label, later = 0, onClick }: { s: Slots; label: 'Prefix' | 'Suffix'; later?: number; onClick?: (() => void) | undefined }) => (
  <button class={`pips ${label}`} disabled={!onClick} title={T(`${s.used}/${s.max} ${label.toLowerCase()} slots filled${later ? `, ${later} more once the item is Rare` : ''}${onClick ? `. Click to see which ${label.toLowerCase()} mods it can get` : ''}`, `${s.used}/${s.max} ${label} dolu${later ? `; item Rare olunca ${later} yer daha açılır` : ''}${onClick ? `. Tıkla: gelebilecek ${label} modları` : ''}`)} onClick={onClick}><span lang="en">{label}</span>{Array.from({ length: s.max + later }, (_, i) => <i class={i < s.used ? 'full' : i >= s.max ? 'later' : ''} />)}</button>
)
export const artUrl = (a: string) => `art://i/${a.split('/').map(encodeURIComponent).join('/')}`
/** Leaves the space empty if there is no picture (offline, new item); the text is always enough. */
export function Art({ a, or, class: cls, title }: { a: string | null | undefined; /** Shown if the first one can't be had. */ or?: string | null | undefined; class: string; title?: string | undefined }) {
  const [bad, setBad] = useState<(string | null | undefined)[]>([]), now = [a, or].find((x) => x && !bad.includes(x))
  return now ? <img class={cls} src={artUrl(now)} alt="" title={title} loading="lazy" draggable={false} onError={() => setBad((l) => [...l, now])} /> : <span class={`${cls} none`} title={title} />
}
export const Stat = ({ label, value }: { label: string; value: string }) => <span class="stat">{label}: <b>{value}</b></span>
/** Background by kind of mod: desecrated is green like in the game, the others follow the same pattern in their own color. */
const AURA = { cow: T('CoW (league mod)', 'CoW (lig modu)'), desecrated: 'Desecrated', fractured: 'Fractured', crafted: 'Crafted', breach: 'Breach', enchant: 'Enchant', rune: T('Rune', 'Rune') } as const
/** A mod from a Forgemark or the Bloodmark pool. */
export const isLeague = (m: ItemMod): boolean => !!m.league || !!m.def?.id.startsWith('Conquerors')
export const auraOf = (m: ItemMod): string => (isLeague(m) ? 'cow' : m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : m.def?.id.startsWith('Genesis') ? 'breach' : '')
/** Every line has a thin frame at both ends; special kinds get colored smoke as well. */
export const aura = (kind: string | undefined) => `aura a-${kind && kind in AURA ? kind : 'plain'}`
/** What the backgrounds mean; only the ones on screen are listed. */
export const Legend = ({ kinds }: { kinds: (string | undefined)[] }) => { const on = Object.entries(AURA).filter(([k]) => kinds.includes(k)); return on.length ? <p class="legend" lang="en">{on.map(([k, name]) => <span class={`a-${k}`}><i />{name}</span>)}</p> : null }
const CAME: Record<Origin['by'], (many: boolean) => string> = {
  rune: () => T('In a socket', 'Socket\'e takılı'), anoint: () => T('Anointed with these', 'Bunlarla anoint edilmiş'), corrupt: () => T('Came from corrupting the item', 'Item corrupt edilirken geldi'), fracture: () => T('Locked: this mod can\'t be removed', 'Kilitli: bu mod silinemez'), craft: (many) => many ? T('Added with one of these', 'Bunlardan biriyle eklendi') : T('Added by crafting', 'Craft ile eklendi'),
  bone: () => T("Added with an Abyss bone. The item text doesn't say which one.", 'Abyss kemiğiyle eklendi. Hangi kemik olduğu item metninde yazmaz.'), forgemark: () => T("Came from a Forgemark. The item text doesn't say which one.", 'Forgemark ile geldi. Hangisi olduğu item metninde yazmaz.'), bloodmark: () => T('Came from a Bloodmark', 'Bloodmark ile geldi'),
}
/** On the right of the line, a picture of what added it to the item: rune, bone, essence, Vaal Orb. Empty for mods the item dropped with. */
export function Came({ ds, on, line, note }: { ds: Dataset; on: On; line: Line; /** For runes: what the item text leaves open. */ note?: string | undefined }) {
  const o = useMemo(() => originOf(ds, on, line), [ds, on.base, on.corrupted, on.runes.join(), line.kind, line.text, line.def])
  if (!o) return line.kind === 'rune' && note ? <span class="came tipped"><i class="ask">?</i><Tip how={note} /></span> : <span class="came" />
  const known = o.by !== 'bone' && o.by !== 'forgemark', how = CAME[o.by](o.names.length > 1)
  return <span class="came tipped" role="img" aria-label={known ? `${o.names.map(shown).join(', ')}: ${how}` : how}>{(o.by === 'craft' ? o.art.slice(0, 1) : o.art.slice(0, 3)).map((a) => <Art class="from" a={a} />)}
    <Tip items={known ? o.names.map((n, i) => [n, o.art[i]]) : []} how={o.by === 'rune' && note ? `${how}. ${note}` : how} /></span>
}
const countNames = (list: { n: string }[]) => [...new Set(list.map((a) => a.n))].map((n) => { const c = list.filter((a) => a.n === n).length; return c > 1 ? `${c}× ${n}` : n }).join(' + ')
/** What the text of an item leaves open about its runes. */
export const runeNote = (sk: Runes): string | undefined => sk.options.length > 1 ? T(`The text also fits ${sk.options.slice(1, 3).map(countNames).join(' or ')}`, `Metin şuna da uyuyor: ${sk.options.slice(1, 3).map(countNames).join(' ya da ')}`) : sk.options.length ? undefined : T("The text doesn't show which rune it is", 'Hangi rune olduğu metinden çıkarılamadı')
/** The small card that opens at once while the mouse is on a picture: what it is, with its name. Its parent needs the class "tipped". */
export const Tip = ({ items = [], how, right }: { items?: [name: string, art: string | null | undefined][]; how?: string | undefined; /** Opens to the right instead of above. */ right?: boolean }) => <span class={`tip ${right ? 'right' : ''}`} role="tooltip">
  {items.map(([n, a]) => <span class="tip-item"><Art class="ico" a={a} /><b lang="en">{shown(n)}</b></span>)}{how && <small lang={T('en', 'tr')}>{how}</small>}</span>
/** The tier on the left of the line; the bar below shows where the roll sits in its range. */
export const Level = ({ label, of, roll = [], title }: { label: string; of: string; roll?: number[] | undefined; title?: string | undefined }) => <span class={`lv ${of}`} title={[title, roll.length && T(`Roll: ${roll.map((r) => percent(Math.round(r * 100))).join(', ')}`, `Zar: ${roll.map((r) => percent(Math.round(r * 100))).join(', ')}`)].filter(Boolean).join('\n') || undefined}>
  <b>{label}</b>{roll.length > 0 && <span class="roll">{roll.map((r) => <i class={r > 0.995 ? 'max' : ''}><u style={{ width: `${Math.max(8, r * 100)}%` }} /></i>)}</span>}</span>
/** The number of sockets, drawn as that many socket icons. */
export const Holes = ({ n, title, more }: { n: number; title: string; /** There may be more of them than drawn: a "+" behind. */ more?: boolean }) => <span class="links" role="img" aria-label={title} title={title}>{Array.from({ length: n }, () => <i />)}{more && <b>+</b>}</span>
/** Support gem sockets of a skill gem; it can have up to 5. */
export const GemHoles = ({ n }: { n: number }) => <Holes n={n} title={T(`${n} support gem socket${plural(n)}`, `${n} support gem socket'i`)} />
/** Support gem sockets of the skill. */
export function Links({ s }: { s: Sockets | null | undefined }) {
  if (!s) return null
  const tip = s.sure ? T(`This skill has ${s.n} support gem sockets`, `Bu skill'de ${s.n} support gem socket'i var`) : T(`This skill has at least ${s.n} support gem sockets. The game doesn't include the number when it copies an item, so this is worked out from the skill's level. A Jeweller's Orb may have added more. For the exact number, press Alt over the skill's name in the game.`, `Bu skill'de en az ${s.n} support gem socket'i var. Oyun kopyalanan metne sayıyı yazmaz; bu, skill'in level'ından hesaplandı. Jeweller's Orb ile artırılmış olabilir. Kesin sayı için oyunda skill'in adının üstünde Alt'a bas.`)
  return <Holes n={s.n} title={tip} more={!s.sure} />
}
/** The same on the price screen, to click on: how many the skill really has. The same number again takes it back. */
export function TellSockets({ s, told, on }: { s: Sockets; told: number | null; on: (n: number | null) => void }) {
  const known = told ? T(`Only listings with ${told} support gem sockets on this skill are shown. Click ${told} again if it doesn't matter.`, `Yalnızca bu skill'de ${told} support gem socket'i olan ilanlar gösteriliyor. Fark etmiyorsa ${told}. daireye yeniden tıkla.`)
    : T(`At least ${s.n} support gem sockets: the game doesn't copy the number, so it is worked out from the skill's level. Click how many it really has, and only listings with as many are shown. In the game, Alt over the skill's name shows it.`, `En az ${s.n} support gem socket'i var: oyun sayıyı kopyalamıyor, skill'in level'ından hesaplandı. Gerçekte kaç tane olduğuna tıkla, yalnızca o kadar socket'i olan ilanlar kalsın. Oyunda skill'in adının üstünde Alt'a basınca görünür.`)
  return <span class={`links tell ${told ? 'told' : ''}`} role="group" aria-label={T('Support gem sockets of the skill', "Skill'in support gem socket'leri")} title={known} onClick={(e) => e.stopPropagation()}>
    {Array.from({ length: MOST_SOCKETS }, (_, i) => <button class={i < (told ?? s.n) ? 'full' : ''} aria-pressed={told === i + 1} aria-label={String(i + 1)} onClick={() => on(told === i + 1 ? null : i + 1)}><i /></button>)}</span>
}
/** The "Grants Skill" line: the skill's picture, name and support gem sockets. */
export function Skill({ ds, line, sockets }: { ds: Dataset; line: string; sockets: Sockets | null | undefined }) {
  const [level, name] = skillOf(line) ?? [null, line]
  return <div class="skill"><Art class="ico" a={ds.skillArt[name]} /><span class="what"><small>Grants Skill</small><b lang="en">{level && <i>Level {level}</i>} {name}</b></span><Links s={sockets} /></div>
}
export const Back = ({ to, rarity, on }: { /** Where it leads; "Back" if not given. */ to?: string; /** If it leads to an item. */ rarity?: string; on: () => void }) => <button class="back" onClick={on}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14 8H3M7.5 3.5 3 8l4.5 4.5" /></svg><span {...(rarity === 'Rare' ? { translate: false } : {})}>{to ?? T('Back', 'Geri')}</span></button>
export const Stars = ({ n, why }: { n: number; why: string }) => <span class="fl-worth" title={why} aria-label={T(`Demand ${n}/3`, `Talep ${n}/3`)}>{[1, 2, 3].map((i) => <i class={i <= n ? 'full' : ''} />)}</span>
export const marks = (mod: ItemMod) => <>{mod.fractured && <em class="flag fractured">Fractured</em>}{mod.desecrated && <em class="flag desecrated">Desecrated</em>}{mod.crafted && <em class="flag crafted">Crafted</em>}</>
export const flat = (m: ModDef) => m.x.replace(/\n/g, ' / ')
/** "+(80-89) to maximum Mana" -> "80-89" */
export const values = (m: ModDef) => [...flat(m).matchAll(/\(?(-?\d[\d.]*(?:--?\d[\d.]*)?)\)?(%?)/g)].map((x) => x[1]! + x[2]!).join(' · ')
/** Values of the highest tier this item level allows. */
export function topTier(f: Family): string {
  const t = f.tiers.find((x) => !x.locked), v = t && f.label.includes('#') ? values(t.mod) : ''
  return !v ? '' : f.tiers.length > 1 ? T(`Best (T${t!.tier}): ${v}`, `En iyi T${t!.tier}: ${v}`) : T(`Value: ${v}`, `Değer: ${v}`)
}
export const clean = (l: string) => l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '')
export const ModLine = ({ mod, tier, right }: { mod: ItemMod; tier?: string | undefined; right?: string }) => (
  <div class={`mod ${mod.affix ?? ''}`}>
    <span class="tag">{mod.affix === 'p' ? 'P' : 'S'}</span>
    <span class="text" lang="en">{clean(mod.lines.join(' / '))}{marks(mod)}</span>
    <span class="num">{right ?? (mod.pending ? T('unrevealed', 'açılmamış') : mod.def ? tier ?? T('special', 'özel') : '?')}</span>
  </div>
)
export const iconOf = (ds: Dataset, a: Action) => a.icon !== undefined ? a.icon : (a.id.startsWith('rune:') ? ds.augments.find((x) => x.n === a.name)?.a : ds.currencies[a.name]?.a)
export function Options({ mods, title }: { mods: ModDef[]; title: string }) {
  const [all, setAll] = useState(false)
  return <><h4>{title}</h4>
    {(all ? mods : mods.slice(0, 8)).map((m) => <div class={`mod ${m.t ?? ''}`}>{m.t && <span class="tag">{m.t === 'p' ? 'P' : 'S'}</span>}<span class="text" lang="en">{flat(m)}</span></div>)}
    {mods.length > 8 && <button class="link" onClick={() => setAll(!all)}>{all ? T('Show less', 'Daha az göster') : T(`Show all (${mods.length})`, `Tümünü göster (${mods.length})`)}</button>}</>
}

/** Trade prices, asked by item name. If prices are off or the league is unknown, book is null and no price shows anywhere. */
export interface Prices { ds: Dataset | null; book: PriceBook | null; cost: (names: Iterable<string>) => Cost; /** Price of one item in Exalted. */ one: (name: string) => number | null }
export function makePrices(ds: Dataset | null, book: PriceBook | null): Prices {
  const by = new Map(Object.entries(book?.items ?? {}).flatMap(([id, p]) => { const n = ds?.priceIds[id]; return n ? [[n, p] as const] : [] }))
  return { ds, book: by.size ? book : null, cost: (names) => costOf((n) => by.get(n) ?? null, names), one: (n) => by.get(n)?.p ?? null }
}
export const PriceContext = createContext<Prices>({ ds: null, book: null, cost: (names) => costOf(() => null, names), one: () => null })
const exact = (ex: number) => `${ex.toLocaleString(locale(), { maximumFractionDigits: ex < 10 ? 2 : 0 })} Exalted`
export const Money = ({ ex, title, approx, of }: { /** What costs this much: an orb isn't priced in itself. */ of?: string; ex: number; title?: string; approx?: boolean }) => {
  const { ds, book, one } = useContext(PriceContext), m = money(ex, of === 'Divine Orb' ? null : book?.divine ?? null, of === 'Chaos Orb' ? null : one('Chaos Orb'))
  return <span class="cost" title={title ?? exact(ex)}>{approx ? '~' : ''}{m.amount}<Art class="coin" a={ds?.currencies[m.unit]?.a} /></span>
}
/** Prices read side by side: same currency, its name written out. */
export const Cash = ({ ex, among = [] }: { ex: number; among?: number[] }) => <span title={exact(ex)} class="cash">{sameUnit(ex, among, useContext(PriceContext).book?.divine ?? null)}</span>
/** Total price of the given items. Empty if none has a price; shows "+ ?" if some are missing. */
export function Price({ names }: { names: string[] }) {
  const { book, cost } = useContext(PriceContext), c = cost(names)
  if (!book || c.missing.length === names.length) return null
  const thin = c.thin < 10
  return <span class="price"><Money ex={c.ex} approx={thin} title={`${exact(c.ex)}${names.length > 1 ? T(' (total)', ' (toplam)') : ''}${thin ? T(` · only ${c.thin} sold in the last few hours, so this is a rough price`, ` · son saatlerde yalnızca ${c.thin} adet satılmış, fiyat kaba`) : ''}${c.missing.length ? T(` · no known price: ${c.missing.join(', ')}`, ` · fiyatı bilinmeyen: ${c.missing.join(', ')}`) : ''}`} />{c.missing.length > 0 && <small>+ ?</small>}</span>
}

/** Said wherever odds or average costs are shown for an item type without known weights. */
export const EvenOdds = ({ ds, item }: { ds: Dataset; item: Item }) => (evenOdds(ds, item) ? <p class="note unsure">{T('Rough odds: PoE2DB has no mod weights for this item type, so every mod counts as equally likely here.', "Kaba ihtimal: PoE2DB'de bu item türünün mod ağırlıkları yok, o yüzden burada her mod eşit olası sayılır.")}</p> : null)
