import { T } from '../core/lang.ts'
import { createContext } from 'preact'
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Action } from '../core/actions.ts'
import type { Family, Slots } from '../core/engine.ts'
import { resolveSockets } from '../core/sockets.ts'
import { originOf, type Line, type On, type Origin } from '../core/origin.ts'
import { skillOf, type Sockets } from '../core/skill.ts'
import { costOf, money, type Cost, type PriceBook, sameUnit } from '../core/price.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from '../core/types.ts'

/* Sekmelerin ortak parçaları. */
export const pct = (p: number) => { const v = p * 100; return v === 0 ? '—' : v >= 99.95 ? '%100' : v < 0.1 ? '<%0,1' : `%${v.toFixed(v < 10 ? 1 : 0).replace('.', ',')}` }
export const side = (a: Affix | null) => (a === 'p' ? 'Prefix' : 'Suffix')
let renamed: Record<string, string> = {}
export const setNames = (ds: Dataset) => { renamed = ds.renamed ?? {} }
/** Eşyanın oyundaki güncel adı: oyun adını değiştirdiyse kod eskisini bilir, ekranda yenisi yazar. */
export const shown = (n: string): string => renamed[n] ?? n
/** Oyundaki item penceresinin ayırıcı çizgisi. */
export const Rule = () => <div class="rule" />

/** Para birimi sekmesindeki hücreler gibi: resim, köşede sayı, altında ad. */
export const Tile = ({ icon, label, count, on, off, title, onClick }: { icon: string | null | undefined; label: string; count: number; on: boolean; off?: boolean; title?: string; onClick: () => void }) => (
  <button class={`tile ${on ? 'on' : ''} ${off ? 'off' : ''}`} aria-pressed={on} title={title ?? label} onClick={onClick}><i class="count">{count}</i><Art class="ico" a={icon} /><span>{label}</span></button>
)
/**
 * Açılır liste. Tarayıcının kendi <select>'i klavye odağı ister ve odağı oyundan alır; bu liste yalnızca düğmelerden oluşur.
 */
export function Menu<K extends string>({ name, value, list, on }: { /** Ekran okuyucu ve ipucu için. */ name: string; value: K; list: readonly (readonly [K, string])[]; on: (v: K) => void }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', away, true)
    return () => removeEventListener('pointerdown', away, true)
  }, [open])
  return <div class={`menu ${open ? 'open' : ''}`} ref={box}>
    <button class="menu-at" title={name} aria-label={`${name}: ${list.find(([v]) => v === value)?.[1] ?? value}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}><span>{list.find(([v]) => v === value)?.[1] ?? value}</span><i class="chev" /></button>
    {open && <div class="menu-list" role="listbox" aria-label={name}>{list.map(([v, t]) => <button role="option" aria-selected={v === value} class={v === value ? 'on' : ''} onClick={() => { on(v); setOpen(false) }}>{t}</button>)}</div>}
  </div>
}
/** "16 sa", "2 gün" */
export const since = (t: number | string | null): string => {
  const min = t === null ? NaN : (Date.now() - (typeof t === 'string' ? Date.parse(t) : t)) / 60_000
  return !Number.isFinite(min) ? '' : min < 1 ? 'şimdi' : min < 60 ? `${Math.floor(min)} dk` : min < 1440 ? `${Math.floor(min / 60)} sa` : `${Math.floor(min / 1440)} gün`
}
export const iconByName = (ds: Dataset, n: string) => ds.currencies[n]?.a ?? ds.augments.find((a) => a.n === n)?.a
/** later: Magic item Rare olunca açılacak yerler; "dolu" sanılmasın diye kesik çizgiyle görünür. */
export const Pips = ({ s, label, later = 0, onClick }: { s: Slots; label: 'Prefix' | 'Suffix'; later?: number; onClick: () => void }) => (
  <button class={`pips ${label}`} title={`${s.used}/${s.max} ${label} dolu${later ? `; item Rare olunca ${later} yer daha açılır` : ''}. Tıkla: gelebilecek ${label} modları`} onClick={onClick}><span lang="en">{label}</span>{Array.from({ length: s.max + later }, (_, i) => <i class={i < s.used ? 'full' : i >= s.max ? 'later' : ''} />)}</button>
)
export const artUrl = (a: string) => `art://i/${a.split('/').map(encodeURIComponent).join('/')}`
/** Resim yoksa (internet kapalı, yeni item) yerini boş bırakır; metin her zaman yeterlidir. */
export function Art({ a, class: cls, title }: { a: string | null | undefined; class: string; title?: string | undefined }) {
  const [bad, setBad] = useState<string | null>(null)
  return a && bad !== a ? <img class={cls} src={artUrl(a)} alt="" title={title} loading="lazy" draggable={false} onError={() => setBad(a)} /> : <span class={`${cls} none`} title={title} />
}
/** Itemin resmi; soketler ve takılı rünler oyundaki gibi üstünde. onEmpty: boş sokete basılınca. */
export function Figure({ ds, item, onEmpty }: { ds: Dataset; item: Item; onEmpty?: () => void }) {
  const sk = useMemo(() => resolveSockets(ds, item), [item, ds]), worn = sk.options[0] ?? [], [w, h] = item.baseDef!.z, needs = item.props.find((l) => l.startsWith('Requires')), tip = 'Boş soket: takılabilen rünleri gör'
  return <div class={`frame h${Math.min(h, 3)}`} title={`${item.base} (${w}×${h})${needs ? `\n${needs}` : ''}`}>
    <Art class="art" a={(item.rarity === 'Unique' ? ds.uniqueArt[item.name] : null) ?? item.baseDef!.a} />
    {sk.total > 0 && <div class="sockets">{Array.from({ length: sk.total }, (_, i) => worn[i]
      ? <Art class="socket" a={worn[i]!.a} title={worn[i]!.n} />
      : item.runes.length && !worn.length ? <span class="socket unknown" title="Takılı, ama hangi rün olduğu metinden anlaşılmıyor" />
      : onEmpty ? <button class="socket" title={tip} aria-label={tip} onClick={onEmpty} /> : <span class="socket" title="Boş soket" />)}</div>}
  </div>
}
export const Stat = ({ label, value }: { label: string; value: string }) => <span class="stat">{label}: <b>{value}</b></span>
/** Mod türünün arka planı: Desecrated oyundaki gibi yeşil, diğerleri aynı düzende kendi rengiyle. */
const AURA = { cow: 'CoW (lig modu)', desecrated: 'Desecrated', fractured: 'Fractured', crafted: 'Crafted', breach: 'Breach', enchant: 'Enchant', rune: 'Rün' } as const
/** Forgemark'tan veya Bloodmark havuzundan gelen mod. */
export const isLeague = (m: ItemMod): boolean => !!m.league || !!m.def?.id.startsWith('Conquerors')
export const auraOf = (m: ItemMod): string => (isLeague(m) ? 'cow' : m.fractured ? 'fractured' : m.desecrated ? 'desecrated' : m.crafted ? 'crafted' : m.def?.id.startsWith('Genesis') ? 'breach' : '')
/** Her satırın iki ucunda ince çerçeve vardır; özel türlerde renkli duman eklenir. */
export const aura = (kind: string | undefined) => `aura a-${kind && kind in AURA ? kind : 'plain'}`
/** Arka planların ne demek olduğu; yalnızca ekranda olanlar yazılır. */
export const Legend = ({ kinds }: { kinds: (string | undefined)[] }) => { const on = Object.entries(AURA).filter(([k]) => kinds.includes(k)); return on.length ? <p class="legend" lang="en">{on.map(([k, name]) => <span class={`a-${k}`}><i />{name}</span>)}</p> : null }
const CAME: Record<Origin['by'], (n: string) => string> = {
  rune: (n) => `Takılı: ${n}`, anoint: (n) => `Anoint: ${n}`, corrupt: (n) => `${n} ile geldi`, fracture: (n) => `Kilitli (Fractured): ${n}`, craft: (n) => `${n} ile eklendi`,
  bone: () => 'Abyss kemiğiyle eklendi. Hangi kemik olduğu item metninde yazmaz.', forgemark: () => 'Forgemark ile geldi. Hangisi olduğu item metninde yazmaz.', bloodmark: (n) => `Bloodmark ile geldi: ${n}`,
}
/** Satırın sağında, onu iteme ekleyen eşyanın resmi: rün, kemik, essence, Vaal Orb. Kendiliğinden gelen modda boş kalır. */
export function Came({ ds, on, line }: { ds: Dataset; on: On; line: Line }) {
  const o = useMemo(() => originOf(ds, on, line), [ds, on.base, on.corrupted, on.runes.join(), line.kind, line.text, line.def])
  if (!o) return <span class="came" />
  const tip = CAME[o.by](o.names.map(shown).join(o.by === 'craft' ? ' ya da ' : ' + '))
  return <span class="came" role="img" aria-label={tip} title={tip}>{(o.by === 'craft' ? o.art.slice(0, 1) : o.art.slice(0, 3)).map((a) => <Art class="from" a={a} />)}</span>
}
/** Satırın solundaki kademe; altındaki çubuk zarın kendi aralığındaki yeridir. */
export const Level = ({ label, of, roll = [], title }: { label: string; of: string; roll?: number[] | undefined; title?: string | undefined }) => <span class={`lv ${of}`} title={[title, roll.length && `Zar: ${roll.map((r) => `%${Math.round(r * 100)}`).join(', ')}`].filter(Boolean).join('\n') || undefined}>
  <b>{label}</b>{roll.length > 0 && <span class="roll">{roll.map((r) => <i class={r > 0.995 ? 'max' : ''}><u style={{ width: `${Math.max(8, r * 100)}%` }} /></i>)}</span>}</span>
/** Soket sayısı yazıyla değil, o kadar soket simgesiyle. */
export const Holes = ({ n, title }: { n: number; title: string }) => <span class="links" role="img" aria-label={title} title={title}>{Array.from({ length: n }, () => <i />)}</span>
/** Yeteneğin destek taşı soketleri. */
export function Links({ s }: { s: Sockets | null | undefined }) {
  if (!s) return null
  const tip = s.sure ? `Bu yetenekte ${s.n} destek taşı soketi var` : `Bu yetenekte en az ${s.n} destek taşı soketi var. Oyun kopyalanan metne sayıyı yazmaz; bu, yeteneğin level'ından hesaplandı. Jeweller's Orb ile artırılmış olabilir. Kesin sayı için oyunda yeteneğin adının üstünde Alt'a bas.`
  return <Holes n={s.n} title={tip} />
}
/** "Grants Skill" satırı: yeteneğin resmi, adı ve destek taşı soketleri. */
export function Skill({ ds, line, sockets }: { ds: Dataset; line: string; sockets: Sockets | null | undefined }) {
  const [level, name] = skillOf(line) ?? [null, line]
  return <div class="skill"><Art class="ico" a={ds.skillArt[name]} /><span class="what"><small>Grants Skill</small><b lang="en">{level && <i>Level {level}</i>} {name}</b></span><Links s={sockets} /></div>
}
export const Back = ({ to, on }: { /** Where it leads; "Back" if not given. */ to?: string; on: () => void }) => <button class="back" onClick={on}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14 8H3M7.5 3.5 3 8l4.5 4.5" /></svg><span>{to ?? T('Back', 'Geri')}</span></button>
export const Stars = ({ n, why }: { n: number; why: string }) => <span class="fl-worth" title={why} aria-label={`Talep ${n}/3`}>{[1, 2, 3].map((i) => <i class={i <= n ? 'full' : ''} />)}</span>
export const marks = (mod: ItemMod) => <>{mod.fractured && <em class="flag fractured">Fractured</em>}{mod.desecrated && <em class="flag desecrated">Desecrated</em>}{mod.crafted && <em class="flag crafted">Crafted</em>}</>
export const flat = (m: ModDef) => m.x.replace(/\n/g, ' / ')
/** "+(80-89) to maximum Mana" -> "80-89" */
export const values = (m: ModDef) => [...flat(m).matchAll(/\(?(-?\d[\d.]*(?:--?\d[\d.]*)?)\)?(%?)/g)].map((x) => x[1]! + x[2]!).join(' · ')
/** Bu item level'da gelebilecek en yüksek kademenin değerleri. */
export function topTier(f: Family): string {
  const t = f.tiers.find((x) => !x.locked), v = t && f.label.includes('#') ? values(t.mod) : ''
  return !v ? '' : f.tiers.length > 1 ? `En iyi T${t!.tier}: ${v}` : `Değer: ${v}`
}
export const clean = (l: string) => l.replace(/\(-?[\d.]+--?[\d.]+\)/g, '')
export const ModLine = ({ mod, tier, right }: { mod: ItemMod; tier?: string | undefined; right?: string }) => (
  <div class={`mod ${mod.affix ?? ''}`}>
    <span class="tag">{mod.affix === 'p' ? 'P' : 'S'}</span>
    <span class="text" lang="en">{clean(mod.lines.join(' / '))}{marks(mod)}</span>
    <span class="num">{right ?? (mod.pending ? 'açılmamış' : mod.def ? tier ?? 'özel' : '?')}</span>
  </div>
)
export const iconOf = (ds: Dataset, a: Action) => a.icon !== undefined ? a.icon : (a.id.startsWith('rune:') ? ds.augments.find((x) => x.n === a.name)?.a : ds.currencies[a.name]?.a)
export function Options({ mods, title }: { mods: ModDef[]; title: string }) {
  const [all, setAll] = useState(false)
  return <><h4>{title}</h4>
    {(all ? mods : mods.slice(0, 8)).map((m) => <div class={`mod ${m.t ?? ''}`}>{m.t && <span class="tag">{m.t === 'p' ? 'P' : 'S'}</span>}<span class="text" lang="en">{flat(m)}</span></div>)}
    {mods.length > 8 && <button class="link" onClick={() => setAll(!all)}>{all ? 'Daha az göster' : `Tümünü göster (${mods.length})`}</button>}</>
}

/** Takas fiyatları: eşya adıyla sorulur. Fiyat kapalıysa veya lig bilinmiyorsa book null olur ve hiçbir yerde fiyat görünmez. */
export interface Prices { ds: Dataset | null; book: PriceBook | null; cost: (names: Iterable<string>) => Cost; /** Tek eşyanın fiyatı, Exalted. */ one: (name: string) => number | null }
export function makePrices(ds: Dataset | null, book: PriceBook | null): Prices {
  const by = new Map(Object.entries(book?.items ?? {}).flatMap(([id, p]) => { const n = ds?.priceIds[id]; return n ? [[n, p] as const] : [] }))
  return { ds, book: by.size ? book : null, cost: (names) => costOf((n) => by.get(n) ?? null, names), one: (n) => by.get(n)?.p ?? null }
}
export const PriceContext = createContext<Prices>({ ds: null, book: null, cost: (names) => costOf(() => null, names), one: () => null })
const exact = (ex: number) => `${ex.toLocaleString('tr-TR', { maximumFractionDigits: ex < 10 ? 2 : 0 })} Exalted`
export const Money = ({ ex, title, approx }: { ex: number; title?: string; approx?: boolean }) => {
  const { ds, book } = useContext(PriceContext), m = money(ex, book?.divine ?? null)
  return <span class="cost" title={title ?? exact(ex)}>{approx ? '~' : ''}{m.amount}<Art class="coin" a={ds?.currencies[m.unit]?.a} /></span>
}
/** Yan yana okunan fiyatlar: aynı birim, birimi yazıyla. */
export const Cash = ({ ex, among = [] }: { ex: number; among?: number[] }) => <span title={exact(ex)} class="cash">{sameUnit(ex, among, useContext(PriceContext).book?.divine ?? null)}</span>
/** Verilen eşyaların toplam fiyatı. Hiçbirinin fiyatı yoksa boş kalır; bir kısmı eksikse "+ ?" ile belli eder. */
export function Price({ names }: { names: string[] }) {
  const { book, cost } = useContext(PriceContext), c = cost(names)
  if (!book || c.missing.length === names.length) return null
  const thin = c.thin < 10
  return <span class="price"><Money ex={c.ex} approx={thin} title={`${exact(c.ex)}${names.length > 1 ? ' (toplam)' : ''}${thin ? ` · son saatlerde yalnızca ${c.thin} adet satılmış, fiyat kaba` : ''}${c.missing.length ? ` · fiyatı bilinmeyen: ${c.missing.join(', ')}` : ''}`} />{c.missing.length > 0 && <small>+ ?</small>}</span>
}
