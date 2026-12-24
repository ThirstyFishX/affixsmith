import type { ComponentChildren } from 'preact'
import { T, percent } from '../core/lang.ts'
import { takesSockets } from '../core/actions-more.ts'
import { needsOf } from '../core/compare.ts'
import { dpsLines } from '../core/market.ts'
import { rangeOf, usualOf } from '../core/origin.ts'
import type { BaseDef, Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { Art, Holes, Legend, Level, Stars, Tip, aura, clean, flat, isLeague, side } from './parts.tsx'

/**
 * The item card of the craft tabs and its pieces. The price screen draws your item with mine.tsx and listings with Peek (listings.tsx);
 * they share the picture, the facts and the labels below.
 */

/** What can be added to a line. press makes the whole line a button; with `on` given it's a checkbox. */
export interface Extra { on?: boolean; /** Not picked itself, but counted in a total that is. */ part?: boolean; /** The line has a panel below it, and whether that's open. */ open?: boolean; press?: () => void; title?: string | undefined; /** Min and max fields on the right. */ range?: ComponentChildren; /** Right after the text: the difference to the other item. */ after?: ComponentChildren }

const Say = ({ x, children }: { x: Extra; children: ComponentChildren }) => x.press
  ? <button class="ic-text" title={x.title} {...(x.on === undefined ? {} : { role: 'checkbox', 'aria-checked': x.on })} {...(x.open === undefined ? {} : { 'aria-expanded': x.open })}><span>{children}</span>{x.after}</button>
  : <span class="ic-text" title={x.title}><span>{children}</span>{x.after}</span>
const state = (x: Extra) => `${x.press ? 'act' : ''} ${x.press && x.on !== undefined ? 'can' : ''} ${x.on ? 'on' : ''} ${x.open ? 'open' : ''}`

/** The item's picture with its sockets and runes on top, like in the game. onEmpty: an empty socket was clicked. */
export function Figure({ ds, def, base, name, rarity, sockets, worn, unsure, needs, onEmpty }: { ds: Dataset; def: BaseDef | null | undefined; base: string; name: string; rarity: string; sockets: number; /** Names of the socketed runes. */ worn: string[]; /** There are runes, but it isn't known which. */ unsure?: boolean; needs?: string | undefined; onEmpty?: () => void }) {
  const [w, h] = def?.z ?? [1, 2], tip = T('Empty socket: see which runes fit', 'Boş socket: takılabilen rune\'ları gör'), gem = (n: string) => ds.augments.find((a) => a.n === n)
  return <div class={`frame h${Math.min(h, 3)} ${w === 1 && h > 2 ? 'thin' : ''}`}>
    <Art class="art" a={(rarity === 'Unique' ? ds.uniqueArt[name] : null) ?? def?.a} title={`${base} (${w}×${h})${needs ? `\n${needs}` : ''}`} />
    {sockets > 0 && <div class="sockets">{Array.from({ length: sockets }, (_, i) => worn[i]
      ? <span class="spot tipped"><Art class="socket" a={gem(worn[i]!)?.a} /><Tip right items={[[worn[i]!, gem(worn[i]!)?.a]]} how={T('In a socket', 'Socket\'e takılı')} /></span>
      : unsure ? <span class="spot tipped"><span class="socket unknown" /><Tip right how={T("Filled, but the text doesn't say with which rune", 'Takılı, ama hangi rune olduğu metinden anlaşılmıyor')} /></span>
      : onEmpty ? <button class="socket" title={tip} aria-label={tip} onClick={onEmpty} /> : <span class="socket" title={T('Empty socket', 'Boş socket')} />)}</div>}
  </div>
}

/** One line of the upper part: "Item Level: 82". */
const Fact = ({ children }: { children: ComponentChildren }) => <div class="ic-fact"><Say x={{}}>{children}</Say></div>

export interface About { rarity: string; /** Name on the card; a Normal item's is its base, which isn't said twice. */ name?: string; base: string; ilvl: number | null; sockets: number; /** Class of the base, if known: tells whether no sockets is worth saying. */ k?: string | undefined; quality?: { type?: string | null; value: number } | null | undefined; /** "Armour: 120" as the game writes them. */ props: string[]; /** "Level 65, 121 Int" */ needs?: string | undefined }
export const aboutOf = (item: Item, sockets: number): About => ({ rarity: item.rarity, name: item.name, base: item.base, ilvl: item.ilvl || null, sockets, k: item.baseDef?.k, quality: item.quality, props: [...item.props, ...dpsLines(item.props)], needs: needsOf(item) })
/** What closes an item off; the last line of the card. */
export const flagsOf = (item: Item): string[] => [item.corrupted && 'Corrupted', item.sanctified && 'Sanctified', item.mirrored && 'Mirrored', item.unidentified && 'Unidentified'].filter((x): x is string => !!x)
/** Classes whose name in the data isn't the one players know. */
const CLASS: Record<string, string> = { Warstaff: 'Quarterstaff', Map: 'Waystone', LifeFlask: 'Life Flask', ManaFlask: 'Mana Flask', UtilityFlask: 'Charm', TowerAugmentation: 'Tablet', TrapTool: 'Trap', TowerShield: 'Tower Shield', CrestShield: 'Crest Shield' }
const ATTRIBUTE = /^\d+ (Str|Dex|Int)/
/** The facts under an item's name, always in this order. */
/** Said in a trial, if the item has such numbers at all. */
export const Stale = ({ item }: { item: Item }) => (item.props.some((l) => /Damage|Armour|Evasion|Energy Shield|Runic Ward|Block|Attacks per Second|Critical/.test(l)) ? <small class="hint stale-facts">{T("Damage and defenses aren't recalculated in a trial", 'Hasar ve savunma denemede yeniden hesaplanmaz')}</small> : null)
export function Facts({ a }: { a: About }) {
  const props = a.props.filter((l) => !l.startsWith('Requires') && !(a.quality && l.startsWith('Quality'))).map((l) => l.replace(/ \((?:augmented|unmet)\)/g, ''))
  return <>
    <Fact><b class={`r-${a.rarity}`}>{a.rarity}</b>{a.k ? ` ${CLASS[a.k] ?? a.k}` : ''}</Fact>
    {a.needs && <Fact><span class="needs">Requires {a.needs.split(', ').map((n, i) => <>{i > 0 && ', '}<b class={ATTRIBUTE.exec(n)?.[1]}>{n}</b></>)}</span></Fact>}
    {!!a.ilvl && <Fact>Item Level: <b>{a.ilvl}</b></Fact>}
    {a.sockets > 0 && <Fact>Sockets: <Holes n={a.sockets} title={T(`${a.sockets} augment socket${a.sockets === 1 ? '' : 's'}`, `${a.sockets} Augment socket'i`)} /></Fact>}
    {a.sockets === 0 && !!a.k && takesSockets(a.k) && <Fact>Sockets: <span class="dim" lang={T('en', 'tr')}>{T('none', 'yok')}</span></Fact>}
    {a.quality && <Fact>Quality{a.quality.type ? ` (${a.quality.type})` : ''}: <b>+{a.quality.value}%</b></Fact>}
    {props.map((l) => { const at = l.indexOf(':'); return <Fact>{at < 0 ? l : <>{l.slice(0, at)}: <b>{l.slice(at + 1).trim()}</b></>}</Fact> })}
  </>
}

/** A line of the lower part: tier on the left, text in the middle, what added it on the right. */
export interface LineProps {
  /** Decides color and background: 'implicit', 'rune', 'enchant', 'explicit', 'fractured', 'cow'... */
  kind: string
  lines: string[]
  affix?: 'p' | 's' | null | undefined
  /** "P3", "S1", "R"; several if the line adds up more than one mod. */
  label?: string | undefined
  labels?: { label: string; affix: 'p' | 's' | null }[] | undefined
  tip?: string | undefined
  roll?: number[] | undefined
  stars?: { n: number; why: string } | null | undefined
  came?: ComponentChildren
  /** Asked for in the search that found this item. */
  hit?: boolean | undefined
  x?: Extra | undefined
}
/** How a line is tagged when it isn't a prefix or suffix. */
export const tagOf = (kind: string, corrupted: boolean): [label: string, tip: string] => kind === 'rune' ? ['R', T('Rune in a socket', 'Takılı rune')] : kind === 'enchant' ? (corrupted ? ['C', T('From a corruption', 'Corrupted itemde')] : ['E', 'Enchant']) : ['', kind === 'implicit' ? T('Implicit: the base always has this mod', 'Implicit: tabanın kendi modu') : kind === 'unique' ? T('Unique mod. The game gives these no tier; the range it can roll is shown instead.', 'Unique modu. Oyun bunlara tier vermez; onun yerine gelebileceği aralık yazar.') : '']
/** "P3": third best tier of a prefix. CoW mods and mods with a single tier have no number. */
export const levelOf = (m: ItemMod, tier: number | null | undefined): string => (m.pending ? '?' : isLeague(m) ? 'CoW' : `${m.affix === 'p' ? 'P' : 'S'}${tier ?? '★'}`)
export const tierTip = (affix: 'p' | 's' | null, def: ModDef | null | undefined, t: { tier: number; of: number } | null | undefined, league: boolean): string => `${side(affix)}, ${league ? T('CoW (league craft)', "CoW (lig craft'ı)") : t ? T(`tier ${t.tier} of ${t.of} (1 is the best)`, `${t.of} kademeden ${t.tier}. (1 en iyisi)`) : def ? T('only one tier', 'tek kademe') : T('not in the data', 'veride yok')}${def ? `\n${flat(def)}` : ''}`
export const tipOf = (m: ItemMod, t: { tier: number; of: number } | null | undefined): string => tierTip(m.affix, m.def, t, isLeague(m))
/** What an unrevealed mod is called until it is opened at the Well of Souls. */
export const hiddenMod = (m: ItemMod): string[] => (m.lines.length ? m.lines : [m.affix === 's' ? 'Unrevealed Suffix' : 'Unrevealed Prefix'])
export const Line = ({ kind, lines, affix, label, labels, tip, roll, stars, came, hit, x = {} }: LineProps) => <div class={`ic-row ${aura(kind)} k-${kind} ${hit ? 'hit' : ''} ${state(x)}`} onClick={x.press}>
  <span class="ic-left">{labels ? <span class="lv many" title={tip}>{labels.map((l, i) => <>{i > 0 && '+'}<b class={l.affix ?? ''}>{l.label}</b></>)}</span> : <Level label={label ?? ''} of={affix ?? 'other'} title={tip || undefined} roll={roll} />}{stars && <Stars n={stars.n} why={stars.why} />}</span>
  <Say x={x}>{lines.map((l) => <span class="ln">{clean(l)}</span>)}</Say>
  {came ?? <span class="came" />}
  {x.range}
</div>
/** Stands where a prefix or suffix has its tier. The game gives Unique and implicit mods none, so the range the value rolled in is shown, or the usual value if this one was changed. sure: the copied text has ranges and nothing changed the values since, so a number without a range is the same on every copy. */
export const spanLabel = (lines: string[], sure: boolean): string => (rangeOf(lines).length ? rangeOf(lines) : usualOf(lines)).slice(0, 2).join('\n') || (sure && lines.some((l) => /\d/.test(l)) ? T('fixed', 'sabit') : '')
/** What to say about that label: a value that was changed isn't a range. */
export const spanTip = (lines: string[], tip: string): string => { const was = usualOf(lines); return rangeOf(lines).length || !was.length ? tip : T(`This value was changed, by a Vaal Orb for example. Other copies have ${was.join(' and ')}.`, `Bu değer değişmiş, örneğin Vaal Orb ile. Öbür kopyalarda ${was.join(' ve ')}.`) }
/** A corruption can change the numbers of a Unique, also the ones that are the same on every other copy. */
export const sureOf = (item: Item): boolean => item.rarity === 'Unique' && item.detailed && !item.corrupted
export const RANGE_HEAD = T('Range', 'Aralık')
/** In place of the prefix and suffix dots on a Unique: how high its values rolled, all in all. */
export function Rolls({ of }: { of: number[] }) {
  if (!of.length) return null
  const all = of.reduce((a, b) => a + b, 0) / of.length
  return <div class="slots rolls" lang={T('en', 'tr')} title={T('How high its values are within their ranges, on average: 100% is a perfect roll. If a mod is a drawback, high is worse.', 'Değerlerinin kendi aralığında ortalama ne kadar yüksek olduğu: %100 kusursuz demek. Zararına olan modda yüksek değer daha kötüdür.')}><span>{T('Rolls', 'Zarlar')}</span><i><u style={{ width: `${all * 100}%` }} /></i><b>{percent(Math.round(all * 100))}</b></div>
}

/** Groups are separated by the game's thin line; empty ones disappear. */
export const Block = ({ head, children }: { /** Small label over the tier column. */ head?: string | undefined; children: ComponentChildren }) => <div class="ic-group">{head && <small class="ic-head">{head}</small>}{children}</div>
export const TIER_HEAD = (stars: boolean) => (stars ? T('Tier, demand', 'Kademe, talep') : T('Tier', 'Kademe'))

/** The name of an item. The name of a Rare is made up and means nothing, so it isn't translated. */
export const named = (n: string, rarity: string): ComponentChildren => (rarity === 'Rare' ? <span translate={false}>{n}</span> : n)

export function Card({ title, rarity, sub, who, figure, tall = 2, facts, kinds, flags, fold, children, under }: {
  /** Name of the item. */
  title: string
  rarity: string
  /** Its base, on a second line like in the game; left out if it's the name already. */
  sub?: string | undefined
  /** "Yours", "Listing" in the comparison. */
  who?: string | undefined
  figure: ComponentChildren
  /** Height of the item in the inventory, 1 to 3. */
  tall?: number
  facts: ComponentChildren
  kinds: (string | undefined)[]
  flags: string[]
  /** The arrow in the corner closes the card down to its name and this short line. */
  fold?: { closed: boolean; set: (closed: boolean) => void; brief: string }
  children?: ComponentChildren
  under?: ComponentChildren
}) {
  if (fold?.closed) return <section class={`ic closed`} lang="en"><h4><button class="fold" aria-expanded={false} title={T('Open', 'Aç')} onClick={() => fold.set(false)}><span class="text">{named(title, rarity)}<small lang={T('en', 'tr')}>{fold.brief}</small></span><span class="fold-box"><i class="chev" /></span></button></h4></section>
  return <section class={`ic ${fold ? 'folds' : ''}`} lang="en">
    {fold && <button class="fold ic-fold" aria-expanded={true} aria-label={T('Close the item card', 'Item kartını kapat')} title={T('Close', 'Kapat')} onClick={() => fold.set(true)}><span class="fold-box"><i class="chev" /></span></button>}
    {who && <small class="ic-who" lang={T('en', 'tr')}>{who}</small>}
    <h4>{named(title, rarity)}{sub && sub !== title && <small>{sub}</small>}</h4>
    <div class={`ic-top h${Math.min(tall, 3)}`}>{figure}<div class="ic-facts">{facts}</div></div>
    {children}
    <Legend kinds={kinds} />
    <div class="ic-group ic-state">{flags.length ? <p>{flags.map((f) => <b class={f}>{f}</b>)}</p> : <p lang={T('en', 'tr')}>{T('Not corrupted', 'Corrupted değil')}</p>}</div>
    {under}
  </section>
}
