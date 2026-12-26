import { Fragment, type ComponentChildren } from 'preact'
import { useContext, useMemo, useState } from 'preact/hooks'
import icons from '../../data/temple-icons.json'
import { caps, type Keys } from '../core/keys.ts'
import { T, s as plural } from '../core/lang.ts'
import { ALL, FRESH, IN, NEAR, OUT, SIDES, colOf, fits, gap, linked, moreOf, placeName, read, rowOf, type Board, type Exits, type More, type View } from '../core/temple/board.ts'
import { bonuses, shifts, type Bonus, type Shift } from '../core/temple/bonus.ts'
import type { Card } from '../core/temple/look.ts'
import { aims, places, plan, type Aim, type Effect, type Goal, type Point, type Step } from '../core/temple/plan.ts'
import { TIERS, isVault, nameOf, roomsOf, saysOf, shortOf, type RoomId, type Rooms } from '../core/temple/rooms.ts'
import type { Dataset } from '../core/types.ts'
import { Back, Money, PriceContext } from './parts.tsx'
import type { TempleSaid } from './temple-worker.ts'

/** Everything about the temple on the page. Only in memory: gone when the app closes. */
interface Temple {
  board: Board; more: More; exits: Exits; /** The cards, and which of them lie in the temple already: place -> card. */ hand: readonly Card[]; put: ReadonlyMap<number, number>
  /** The Architect was killed in this run: his console gives the Royal Access Chamber. */ dead: boolean; goal: Goal; /** The places the game lit up for the rooms from that console, if they were seen. */ open: View['open']
}
const NEW: Temple = { board: FRESH, more: {}, exits: {}, hand: [], put: new Map(), dead: false, goal: 'rush', open: null }, HAND = 6, UNDO = 40
let kept = NEW, past: Temple[] = []
/** The Temple key was pressed so many times, and what came of the last picture. */
export interface Told { n: number; text?: string; bad?: boolean }
/** Puts what was read on the page. A picture without the temple changes nothing, and one that was read wrong is taken back with Undo. */
export function takeIn(ds: Dataset, { seen, error }: TempleSaid & { error?: string }, n: number): Told {
  if (!seen) return { n, bad: true, text: error ? T(`Your temple couldn't be read: ${error}.`, `Tapınağın okunamadı: ${error}.`) : T("The Temple Console wasn't on the screen, so nothing changed here. Open it and press the key again, or build your temple by hand.", 'Ekranda Temple Console yoktu, burada bir şey değişmedi. Konsolu açıp tuşa yeniden bas ya da tapınağını elle kur.') }
  const rooms = roomsOf(ds.temple), { exits, hand, unclear, unsure } = seen, count = seen.board.filter((k) => k && k !== 'path').length, dead = hand.some((c) => !!rooms[c.k].free), open = dead && seen.lit.length ? seen.lit : null
  // Something stands there, so no card goes there; which room it is, the player can say
  const board = seen.board.map((k, i) => (unclear.includes(i) ? 'reward' as const : k)), holes = [unclear.length ? T(`places ${unclear.map(placeName).join(', ')}`, `${unclear.map(placeName).join(', ')} yerleri`) : '', unsure ? T(`${unsure} card${plural(unsure)}`, `${unsure} kart`) : ''].filter(Boolean)
  past = [...past, kept].slice(-UNDO)
  kept = { ...kept, board, exits, more: moreOf(rooms, board, seen.tier, exits), hand, put: new Map(), dead, open }
  mode = 'cards'
  return { n, bad: holes.length > 0, text: `${T(`Read from your game: ${count} room${plural(count)} and ${hand.length} card${plural(hand.length)}.`, `Oyundan okundu: ${count} oda, ${hand.length} kart.`)} ${holes.length ? T(`Couldn't tell: ${holes.join(' and ')}. ${unclear.length ? 'Such a place counts as taken; if you know the room, put it there yourself.' : 'If you know the card, add it yourself.'}`, `Tanınamadı: ${holes.join(' ve ')}. ${unclear.length ? 'Böyle bir yer dolu sayılır; hangi oda olduğunu biliyorsan kendin koy.' : 'Kartı biliyorsan kendin ekle.'}`) : open ? T(`Lit up for these rooms: ${open.map(placeName).join(', ')}. If the game shows another place, click that one.`, `Bu odalar için yeşil yanan yerler: ${open.map(placeName).join(', ')}. Oyunda başka bir yer de yeşilse ona tıkla.`) : ''}`.trim() }
}
type Mode = 'build' | 'cards'
let mode: Mode = 'build', bonusOpen = false

const COLOR: Record<RoomId, string> = {
  path: '#8d8271', garrison: '#7fa36b', commander: '#7fa36b', armoury: '#7fa36b', spymaster: '#7fa36b', legion: '#7fa36b', transcendent: '#7fa36b', smithy: '#e8a24a', golem: '#e8a24a', generator: '#6fc3e8', thaumaturge: '#b58be0', alchemy: '#b58be0',
  corruption: '#d65f5f', sacrificial: '#d65f5f', synthflesh: '#d98fa0', surgeon: '#d98fa0', vault: '#e3c179', architect: '#e3c179', key: '#e3c179', currency: '#d9b45f', gem: '#d9b45f', augment: '#d9b45f', tablet: '#d9b45f', unique: '#d9b45f', extract: '#d9b45f', water: '#9a927f', mountain: '#9a927f', grass: '#9a927f', forest: '#9a927f', swamp: '#9a927f', desert: '#9a927f', reward: '#9a927f',
}
const picture = (k: RoomId | 'atziri'): string | undefined => { const b = (icons as Record<string, string>)[k]; return b && `data:image/webp;base64,${b}` }
/** Half a place on the board, in units of the drawing: the board stands on its corner, as in the game. */
const HALF = 35
const spot = (i: number): readonly [number, number] => [320 + (colOf(i) - rowOf(i)) * HALF, 40 + (colOf(i) + rowOf(i)) * HALF]
const diamond = ([x, y]: readonly [number, number], r: number) => `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`

/** Which way a side of a place lies on the drawing, in the order of SIDES. */
const WAY = [[1, -1], [1, 1], [-1, 1], [-1, -1]] as const
const armsOf = (exits: number | undefined): readonly (readonly [number, number])[] => WAY.filter((_, n) => exits === undefined || exits >> n & 1)
/** A room as a small picture: the game's own icon, a piece of road for a Path, a wheel for a room nobody has opened. */
const Icon = ({ k, size = 36, exits }: { k: RoomId; size?: number; exits?: number | undefined }) => (picture(k) ? <img src={picture(k)} width={size} height={size} alt="" /> : k === 'path' ? <svg class="tm-road" viewBox="-20 -20 40 40" width={size} height={size} aria-hidden="true"><polygon points={diamond([0, 0], 18)} />{armsOf(exits).map(([x, y]) => <line x2={x * 8.5} y2={y * 8.5} />)}</svg> : <svg class="tm-wheel" viewBox="-20 -20 40 40" width={size} height={size} aria-hidden="true"><Wheel /></svg>)
const Wheel = () => <g fill="none" stroke="#8d8778"><circle r="9.5" stroke-width="4" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path d="M0 -12.5V-17" stroke-width="3" transform={`rotate(${a})`} />)}</g>

const TO: Record<Exclude<Aim['what'], 'vault'>, [string, string]> = { architect: ['the Architect', "Architect'e"], key: ['the Royal Access Chamber', "Royal Access Chamber'a"], atziri: ['Atziri', "Atziri'ye"] }
function wordsOf(p: Point, rooms: Rooms): string {
  /** A vault goes by its name, which takes no Turkish endings. */
  const vault = 'to' in p && p.to.what === 'vault' ? `${nameOf(rooms[p.to.k ?? 'reward'])} (${placeName(p.to.cell)})` : null, to = 'to' in p && p.to.what !== 'vault' ? TO[p.to.what] : ['', ''] as const
  switch (p.t) {
    case 'closer': return T(`Gets you closer to ${vault ?? to[0]}, ${p.left} place${plural(p.left)} to go`, vault ? `${vault}: yaklaştırır, ${p.left} yer kalır` : `${to[1]} yaklaştırır, ${p.left} yer kalır`)
    case 'reached': return T(`Opens the way to ${vault ?? to[0]}`, vault ? `${vault}: yolunu açar` : `${to[1]} ulaştırır`)
    case 'longer': return T(`Makes the way to ${vault ?? to[0]} longer`, vault ? `${vault}: yolunu uzatır` : `${to[1]} giden yolu uzatır`)
    case 'bait': return T('A decoy: when the temple loses rooms, this one may go before your road does', 'Yem olur: tapınak oda silerken yoldan önce burası gidebilir')
    case 'keyroad': return T('It hangs on the road, so you can walk in', 'Yola bağlı, doğrudan girilir')
    case 'keynear': return T('Right beside Atziri, the way stays short', "Atziri'nin hemen yanında, yol kısa kalır")
    case 'clear': return T('You have to clear this room to get past', 'Bu oda temizlenmeden öteye geçilmez')
    case 'onroad': return T('Stands beside the road and does nothing for the boss', "Yolun yanında durur, boss'a katkısı yok")
    case 'waste': return T("Spends a Path that doesn't lead to the boss", "Path'i boss yolundan başka yere harcar")
    case 'stays': return T("Not connected, so it's still there when the temple closes: open it in a later run", 'Yola bağlı değil, tapınak kapansa da kalır: sonraki bir turda açarsın')
    case 'used': return T('Connected: it is gone after this run, so open it before you leave', 'Yola bağlı: tur bitince silinir, çıkmadan önce içini aç')
    case 'away': return T("Its open sides don't point towards the goal", 'Açık tarafları hedefe bakmıyor')
    case 'keyfar': return p.left < 99 ? T(`Not on your road yet, ${p.left} place${plural(p.left)} between them`, `Henüz yola bağlı değil, arada ${p.left} yer var`) : T('No way leads there', 'Buraya yol çıkmıyor')
    case 'ends': return T('Stands at an end, so it may go when the temple closes', 'Uçta kalır, tapınak kapanınca gidebilir')
    case 'power': return T(`Uses a place with power, ${p.left} left`, `Elektrik alan bir yeri kullanır, geriye ${p.left} tane kalır`)
    case 'lost': return T(`No place is left for your ${nameOf(rooms[p.k])}`, `Elindeki ${nameOf(rooms[p.k])} için yer kalmaz`)
  }
}
const BONUS = (): Record<Bonus, string> => ({
  packs: T('Monster packs', 'Monster pack'), rarePower: 'Rare monster effectiveness', humanoid: 'Humanoid monster effectiveness', construct: 'Construct effectiveness', uniquePower: 'Unique monster effectiveness', chestRarity: T('Rarity from chests', 'Sandıklardan rarity'),
  experience: 'Experience', rares: T('Rare packs', 'Rare pack'), magic: T('Magic packs', 'Magic pack'), rarity: T('Rarity from monsters', "Monster'lardan rarity"), rareMods: T('Extra mods on rare monsters', "Rare monster'larda ek mod"), rareChests: T('Rare chests', 'Rare sandık'),
})
const percent = (n: number) => T(`${n}%`, `%${n}`)
type Line = [kind: 'g' | 'l' | 'n', text: ComponentChildren]
/** What the card brings, costs, and what is good to know. */
function linesOf(e: Effect, goal: Goal, one: (name: string) => number | null, moved: readonly Shift[]): Line[] {
  const { rooms } = e.after, out: Line[] = e.gains.map((p) => ['g', wordsOf(p, rooms)]), k = e.after.kind[e.i]!, r = rooms[k], tier = (t: number) => <b>{TIERS[t]}</b>, names = BONUS()
  for (const s of moved) if (s.to > s.from) out.push(['g', <>{names[s.b]} {percent(s.from)} → <b>{percent(s.to)}</b></>])
  const same = (a: Effect['ups'][number], b: Effect['ups'][number]) => a.was === b.was && a.k === b.k && a.from === b.from && a.to === b.to
  for (const u of e.ups.filter((x, n) => e.ups.findIndex((y) => same(x, y)) === n)) out.push(['g', <>{e.ups.filter((x) => same(x, u)).length > 1 && `${e.ups.filter((x) => same(x, u)).length} × `}<b>{nameOf(rooms[u.was])}</b> {TIERS[u.from]} → {u.k !== u.was && <b>{nameOf(rooms[u.k])} </b>}{tier(u.to)}</>])
  if (k !== e.k) out.push(['g', <>{T('Turns into', 'Şuna dönüşür:')} <b>{nameOf(r)}</b> {tier(e.own)}</>])
  // What it adds to the temple stands above; here is what else it does
  if (isVault(r) || r.id === 'vault' || r.id === 'generator' || r.id === 'golem' || r.id === 'spymaster' || r.id === 'thaumaturge') out.push(['n', r.id === 'vault' ? T('Chests inside', 'İçinde sandıklar var') : saysOf(r, e.own)])
  if (r.biome) out.push(['n', T('Nobody has written down what that brings, so it goes last', 'Bunun ne kazandırdığı bir yerde yazmıyor, o yüzden en sona kalır')])
  if (k === 'path' && goal !== 'rush') out.push(['g', T('Any room fits next to it', 'Yanına her oda konabilir')])
  if (r.like) { const p = one(r.like); out.push([e.own >= 3 ? 'g' : 'n', <>{e.own >= 3 ? T('Its device works like', 'İçindeki cihaz şunun işini yapar:') : T('From tier III its device works like', "III'ten sonra içindeki cihaz şunun işini yapar:")} <b lang="en">{r.like}</b> {p !== null && <Money ex={p} />}</>]) }
  for (const s of moved) if (s.to < s.from) out.push(['l', <>{names[s.b]} {percent(s.from)} → <b>{percent(s.to)}</b></>])
  for (const p of e.costs) out.push(['l', wordsOf(p, rooms)])
  return out
}
const Lines = ({ of, kind, head }: { of: Line[]; kind: Line[0]; head: string }) => { const l = of.filter(([k]) => k === kind); return l.length ? <div class={`tm-l-${kind}`}><h4 class={`tm-${kind}`}>{head}</h4>{l.map(([, x]) => <p>{x}</p>)}</div> : null }

/** Where two rooms hang together: a short bar with a knob at both ends. */
const Joint = ({ a, b, hot }: { a: readonly [number, number]; b: readonly [number, number]; hot: boolean }) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, u = Math.sign(b[0] - a[0]) * 5, w = Math.sign(b[1] - a[1]) * 5; return <g class={`tm-joint ${hot ? 'hot' : ''}`}><line x1={x - u} y1={y - w} x2={x + u} y2={y + w} /><circle cx={x - u} cy={y - w} r="2.6" /><circle cx={x + u} cy={y + w} r="2.6" /></g> }

interface BoardProps { v: View; /** The places for the card in hand, best first. */ list: readonly Effect[]; show: Effect | null; mine: ReadonlyMap<number, number>; /** What a click lays, for its shadow under the mouse. */ tool: RoomId | null; /** The open sides of the Path in hand. */ exits: number | undefined; over: (i: number) => void; left: (i: number) => void; right: (i: number) => void }
function BoardView({ v, list, show, mine, tool, exits, over, left, right }: BoardProps) {
  const w = show ? show.after : v, { rooms } = v, /** Which places the game offers isn't known: every one has its number, to tell which of them is the best. */ all = !!list[0] && !!rooms[list[0].k].free && !v.open, ups = new Map(show?.ups.map((u) => [u.i, u])), rank = new Map(list.map((e, n) => [e.i, n])), key = v.board.indexOf('key'), open = v.inside.has(OUT) && key >= 0 && v.inside.has(key)
  const top: readonly [number, number] = [spot(OUT)[0] + HALF, spot(OUT)[1] - HALF], door: readonly [number, number] = [spot(IN)[0] - HALF, spot(IN)[1] + HALF]
  return <svg class="tm-board" viewBox="0 4 640 634" role="group" aria-label={T('The temple', 'Tapınak')} onContextMenu={(e) => e.preventDefault()}>
    <defs>
      <radialGradient id="tm-gold"><stop stop-color="#7a6330" /><stop offset="1" stop-color="#2b2413" /></radialGradient><radialGradient id="tm-in"><stop stop-color="#4d8a3f" /><stop offset="1" stop-color="#1f3a1a" /></radialGradient>
      {(Object.keys(COLOR) as RoomId[]).map((k) => <radialGradient id={`tm-${k}`}><stop stop-color={COLOR[k]} stop-opacity=".42" /><stop offset="1" stop-color={COLOR[k]} stop-opacity=".13" /></radialGradient>)}
    </defs>
    {ALL.map((i) => {
      const at = spot(i), [x, y] = at, base = v.board[i], k = v.kind[i], n = rank.get(i), here = show?.i === i && !base, u = ups.get(i), out = !!base && !v.inside.has(i)
      const art = (id: RoomId, size: number, dx = 0) => (picture(id) ? <image href={picture(id)} x={x - size / 2 - dx} y={y - size / 2} width={size} height={size} /> : id === 'path' ? <circle class="tm-step" cx={x} cy={y} r="5.5" /> : <g transform={`translate(${x} ${y})`}><Wheel /></g>)
      const name = k ? `${nameOf(rooms[k])}${rooms[k].one || k === 'path' ? '' : ` ${TIERS[v.tier[i]!]}`} (${placeName(i)})` : placeName(i), does = k ? saysOf(rooms[k], v.tier[i]!) : ''
      return <g key={i} class={`tm-cell ${base ? 'full' : n !== undefined ? 'can' : ''} ${n === 0 ? 'best' : ''} ${here ? 'now' : ''} ${u ? 'up' : ''} ${mine.has(i) ? 'mine' : ''} ${out ? 'out' : ''}`} role="button" aria-label={name} tabIndex={n !== undefined ? 0 : -1}
        onMouseEnter={() => over(i)} onFocus={() => over(i)} onClick={() => left(i)} onContextMenu={(e) => { e.preventDefault(); right(i) }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); left(i) } }}>
        <title>{[name, does, out && T('Not connected to the way in', 'Girişe bağlı değil')].filter(Boolean).join('\n')}</title>
        <polygon class="tm-tile" points={diamond(at, 32)} {...(k ? { fill: `url(#tm-${k})`, stroke: COLOR[k] } : {})} />
        {(k === 'path' ? (v.exits[i] === undefined ? WAY.filter((_, n) => v.adj[i]!.some((j) => j - i === SIDES[n] && v.board[j] === 'path')) : armsOf(v.exits[i])) : here && show.k === 'path' && exits !== undefined ? armsOf(exits) : []).map(([a, b]) => <line class="tm-way" x1={x} y1={y} x2={x + a * HALF * 0.36} y2={y + b * HALF * 0.36} />)}
        {k ? art(u ? u.k : k, 40, rooms[k].one || k === 'path' ? 0 : 2) : here ? art(show.k, 38) : n !== undefined ? <text class={`tm-rank ${all ? 'small' : ''}`} x={x} y={y + (all ? 4 : 6)}>{n < 3 || all ? n + 1 : '·'}</text> : tool && <g class="tm-shadow">{art(tool, 34)}</g>}
        {k && !rooms[k].one && k !== 'path' && <text class="tm-tier" x={x + 13} y={y + 5}>{TIERS[v.tier[i]!]}</text>}
        <polygon class="tm-hit" points={diamond(at, 34)} />
      </g>
    })}
    <g class="tm-over">
      {ALL.flatMap((i) => NEAR[i]!.filter((j) => j > i && w.board[i] && w.board[j] && (linked(rooms, w.board[i]!, w.board[j]!) || linked(rooms, w.kind[i]!, w.kind[j]!)) && !(w.board[i] === 'path' && w.board[j] === 'path')).map((j) => <Joint key={`${i} ${j}`} a={spot(i)} b={spot(j)} hot={!!show && (i === show.i || j === show.i)} />))}
      <g class={`tm-queen ${open ? 'open' : ''}`}><title>{T("Atziri's Chamber", "Atziri's Chamber")}</title><polygon points={diamond(top, 33)} fill="url(#tm-gold)" stroke="#e3c179" stroke-width="2" /><image href={picture('atziri')} x={top[0] - 22} y={top[1] - 22} width="44" height="44" /></g>
      <circle cx={door[0]} cy={door[1]} r="17" fill="url(#tm-in)" stroke="#7fd07a" /><circle cx={door[0]} cy={door[1]} r="5" fill="#d9e8c8" />
      {v.board[OUT] && <Joint a={spot(OUT)} b={top} hot={false} />}{v.board[IN] && <Joint a={spot(IN)} b={door} hot={false} />}
      {[...ups.values()].filter((u) => u.from !== u.to).map((u) => { const [x, y] = spot(u.i); return <g class="tm-badge"><rect x={x - 25} y={y - 41} width="50" height="18" rx="9" /><text x={x} y={y - 28}>{TIERS[u.from]} → {TIERS[u.to]}</text></g> })}
    </g>
  </svg>
}

const Pick = ({ k, rooms, on, click, small }: { k: RoomId; rooms: Rooms; on?: boolean; click: () => void; small?: string }) => <button class={`tm-pick ${on ? 'on' : ''}`} aria-pressed={!!on} title={rooms[k].names[0] && rooms[k].names[0] !== rooms[k].n ? `${rooms[k].n}: ${[...new Set(rooms[k].names)].join(', ')}` : nameOf(rooms[k])} onClick={click}><Icon k={k} size={30} /><small lang="en">{small ?? nameOf(rooms[k])}</small></button>

export function TemplePanel({ ds, told, keys, back, toKeys }: { ds: Dataset; told: Told; keys: Keys; back: () => void; toKeys: () => void }) {
  const rooms = useMemo(() => roomsOf(ds.temple), [ds]), { one } = useContext(PriceContext), [s, setS] = useState(kept), [how, setHow] = useState<Mode>(mode)
  const [card, setCard] = useState<number | null>(null), [over, setOver] = useState<number | null>(null), [tool, setTool] = useState<RoomId>('architect'), [adding, setAdding] = useState(false), [note, setNote] = useState('')
  /** What came of the picture, until the player goes on. */
  const [heard, setHeard] = useState(told.text ? told : null)
  const set = (n: Partial<Temple>) => { setHeard(null); past = [...past, kept].slice(-UNDO); kept = { ...kept, ...n }; setS(kept); setNote('') }, turn = (m: Mode) => { mode = m; setHow(m); setCard(null); setOver(null); setNote('') }
  const undo = () => { const was = past.at(-1); if (!was) return; setHeard(null); past = past.slice(0, -1); kept = was; setS(was); setCard(null); setNote('') }
  const v = useMemo(() => read(rooms, s.board, s.more, s.exits, s.open), [rooms, s.board, s.more, s.exits, s.open]), used = new Set(s.put.values()), left = s.hand.map((c, n) => ({ ...c, n })).filter(({ n }) => !used.has(n))
  /** The console of the Architect gives rooms of its own. If they weren't read from the game, it is the Royal Access Chamber that is laid next. */
  const atConsole = s.goal === 'rush' && s.dead && !s.board.includes('key') && !left.some((c) => rooms[c.k].free), cards = how === 'cards'
  const order = useMemo(() => (cards && !atConsole && left.length ? plan(v, left, s.goal, one) : []) as Step[], [cards, atConsole, v, s.hand, s.put, s.goal, one])
  const n = card !== null && !used.has(card) && card < s.hand.length ? card : order[0]?.n ?? left[0]?.n ?? null, k: RoomId | null = !cards ? null : atConsole ? 'key' : n === null ? null : s.hand[n]!.k, exits = atConsole || n === null ? undefined : s.hand[n]!.exits, rest = left.filter((c) => c.n !== n).map((c) => c.k)
  const list = useMemo(() => (k ? places(v, k, rest, s.goal, one, exits) : []), [v, k, exits, rest.join(), s.goal, one])
  const planned = k && !atConsole && order.find((o) => o.n === n), first = (planned && planned === order[0] && list.find((e) => e.i === planned.i)) || list[0] || null
  const show = (over !== null && list.find((e) => e.i === over)) || first, sorted = useMemo(() => (first && list[0] !== first ? [first, ...list.filter((e) => e !== first)] : list), [list, first])
  const goals = aims(v, s.goal), moved = useMemo(() => (show ? shifts(v, show.after) : []), [v, show]), total = useMemo(() => bonuses(v), [v]), boss = s.board.indexOf('architect'), key = s.board.indexOf('key'), ready = boss >= 0 && gap(v, boss) === 0, done = key >= 0 && v.inside.has(key) && v.inside.has(OUT)

  const lay = (i: number) => {
    if (!cards) { paint(i); return }
    if (!k || s.board[i]) return
    // The game doesn't take it there either. To copy a temple that breaks this rule there is the first step, where every room can stand anywhere
    if (!fits(v, i, k, exits)) {
      const why = k === 'path' ? T("It can't go there: a Path goes next to a Path of your road, and one of its open sides has to face it.", "Oraya konamaz: Path, yolundaki bir Path'in yanına konur ve açık taraflarından biri ona bakmalı.") : T("It can't go there: a card needs a Path that is part of your way next to it, or a room it connects to.", 'Oraya konamaz: kartın yanında yola bağlı bir Path ya da uyumlu bir oda olmalı.')
      setNote(`${why} ${T('The places with a dashed frame are open.', 'Konabileceği yerler kesik çizgili.')}`); return
    }
    const board = [...s.board]; board[i] = k
    set({ board, ...(exits === undefined ? {} : { exits: { ...s.exits, [i]: exits } }), ...(atConsole ? {} : { put: new Map([...s.put, [i, n!]]) }) }); setCard(null); setOver(null)
  }
  const without = (i: number): Pick<Temple, 'board' | 'more' | 'exits'> => { const board = [...s.board], more = { ...s.more }, exits = { ...s.exits }; board[i] = null; delete more[i]; delete exits[i]; return { board, more, exits } }
  /** A card goes back to the hand, and with it the cards that no longer hang on anything. A room from before is simply gone, as in the game. */
  const take = (i: number) => {
    if (!s.board[i]) return
    const back = s.put.get(i), { board, more, exits } = without(i), put = new Map(s.put); put.delete(i)
    if (back !== undefined) for (let x = read(rooms, board, more, exits), c; (c = [...put.keys()].find((j) => v.inside.has(j) && !x.inside.has(j))) !== undefined; x = read(rooms, board, more, exits)) { put.delete(c); (board as (RoomId | null)[])[c] = null }
    set({ board, more, exits, put }); setCard(back ?? null); setOver(back === undefined ? null : i)
  }
  /** Lays what is picked; on a room of the same kind the next tier. */
  const paint = (i: number) => {
    const r = rooms[tool]
    if (s.board[i] === tool && !r.one && tool !== 'path') { const { more } = without(i), plain = read(rooms, s.board, more, s.exits).tier[i]!, want = v.tier[i]! % 4 + 1; set({ more: want === plain ? more : { ...more, [i]: want - plain } }); return }
    const { board, more, exits } = without(i), next = board.map((x) => (x === tool && (tool === 'architect' || tool === 'key') ? null : x)), put = new Map(s.put); next[i] = tool; put.delete(i)
    set({ board: next, more, exits, put })
  }
  const add = (id: RoomId) => { if (s.hand.length >= HAND) return; set({ hand: [...s.hand, { k: id }] }); setAdding(s.hand.length + 1 < HAND) }
  const drop = (x: number) => { if (used.has(x)) return; set({ hand: s.hand.filter((_, j) => j !== x), put: new Map([...s.put].map(([c, j]) => [c, j > x ? j - 1 : j])) }); setCard(null) }
  const again = () => { set({ hand: [], put: new Map(), dead: false, open: null }); setAdding(true); turn('cards'); setNote(keys.temple ? T('With the Temple Console open, press your key: it reads the new temple and your new cards.', 'Temple Console açıkken tuşuna bas: yeni tapınağı ve yeni kartlarını okur.') : T('First take away the rooms the temple lost: right click each of them.', 'Önce tapınağın sildiği odaları kaldır: her birine sağ tıkla.')) }

  const pool = (Object.keys(rooms) as RoomId[]).filter((id) => rooms[id].card || (s.dead && isVault(rooms[id]) && id !== 'reward')), step = key >= 0 ? 3 : s.dead ? 2 : 1, chosen = adding || !s.hand.length
  const GOALS: [Goal, string][] = [['rush', 'Boss rush'], ['money', T('Money rooms', 'Para odaları')], ['smithy', 'Smithy'], ['vaults', T('Vaults', 'Kasalar')]], place = (i: number) => (show === first ? (rooms[show!.k].biome ? T('Out of the way', 'Yoldan uzakta') : T('Best place', 'En iyi yer')) : T(`Place ${sorted.findIndex((e) => e.i === i) + 1}`, `${sorted.findIndex((e) => e.i === i) + 1}. yer`))
  const lines = show && linesOf(show, s.goal, one, moved), way = (to: number, locked = false) => { const g = gap(v, to); return g === 0 ? (locked ? T('way open, door locked', 'yol hazır, kapı kilitli') : T('way open', 'yol hazır')) : g === Infinity ? T('blocked', 'kapalı') : T(`${g} to go`, `${g} yer kaldı`) }
  const three = [...v.inside].reduce((m, i) => { const x = v.kind[i]!; return rooms[x].fx.length && !rooms[x].one && v.tier[i]! >= 3 ? m.set(x, (m.get(x) ?? 0) + 1) : m }, new Map<RoomId, number>())
  const names = BONUS(), opened = goals.filter((g) => gap(v, g.cell) === 0).length, next = goals.find((g) => gap(v, g.cell) > 0)
  return <div class="tm">
    <div class="tm-head"><Back on={back} /><h2>Temple boss rush</h2><details class="tm-proto"><summary>{T('Prototype, still being tested', 'Prototip, deneme aşamasında')}</summary><p>{T("This page is new and hasn't been tried through a whole run in the game yet, so it can be wrong. Take it as advice and check it against your screen. The names and numbers of the rooms come from the game's data. Where a room may stand and what is worth it come from guides and from looking at the game. It can't promise profit. If the game does something else than this page says, press Report a problem at the bottom.", 'Bu sayfa yeni ve oyunda henüz baştan sona bir turda denenmedi, yani yanılabilir. Tavsiye olarak al, ekranındakiyle karşılaştır. Odaların adları ve sayıları oyunun verisinden gelir. Hangi odanın nereye konabildiği ve neyin değdiği ise rehberlerden ve oyuna bakılarak yazıldı. Kâr sözü vermez. Oyun burada yazandan farklı davranırsa alttaki Sorun bildir\'e bas.')}</p>
      <p>{T('Each press of the key takes a single picture of the game window, reads it on this computer and drops it. Nothing is sent to the game: you lay the cards yourself. The temple on this page is forgotten when the app closes.', 'Tuşa her basışta oyun penceresinin tek bir resmi alınır, bu bilgisayarda okunur ve atılır. Oyuna hiçbir şey gönderilmez: kartları sen koyarsın. Bu sayfadaki tapınak, uygulama kapanınca unutulur.')}</p></details></div>
    <div class="tm-tabs" role="tablist">{GOALS.map(([id, name]) => <button role="tab" aria-selected={id === s.goal} class={id === s.goal ? 'on' : ''} onClick={() => { set({ goal: id }); setCard(null); setOver(null) }}>{name}</button>)}</div>
    {heard && <p class={`tm-heard ${heard.bad ? 'bad' : ''}`} role="status">{heard.text}</p>}
    <div class="tm-both"><div class="tm-map">
      <BoardView v={v} list={sorted} show={show} mine={s.put} tool={cards ? null : tool} exits={exits} over={(i) => setOver(i)} left={lay} right={take} />
      <p class="tm-sum">{s.goal === 'vaults' ? <><span>{T('Vaults', 'Kasalar')}: <b>{T(`${opened} connected, ${goals.length - opened} waiting`, `${opened} yola bağlı, ${goals.length - opened} bekliyor`)}</b></span>{next && <span>{T('Nearest', 'En yakını')}: <b>{nameOf(rooms[next.k!])}, {way(next.cell)}</b></span>}</> : s.goal === 'rush' ? <>{goals.map((g) => <span>{g.what === 'architect' ? "Architect" : g.what === 'key' ? 'Royal Access Chamber' : 'Atziri'}: <b>{way(g.cell, g.what === 'atziri' && !done)}</b></span>)}{boss < 0 && key < 0 && <span class="tm-l">{T("The Architect isn't on the board yet", 'Architect henüz tahtada değil')}</span>}</> : <><span>{T('Tier III', 'III. kademe')}: <b>{three.size ? [...three].map(([x, c]) => `${nameOf(rooms[x])}${c > 1 ? ` ×${c}` : ''}`).join(', ') : T('none yet', 'henüz yok')}</b></span><span>{T('Free places with power', 'Elektrikli boş yer')}: <b>{[...v.lit].filter((i) => !v.board[i]).length}</b></span></>}</p>
      <details class="tm-bonus" open={bonusOpen} onToggle={(e) => { bonusOpen = (e.target as HTMLDetailsElement).open }}><summary>{T('Bonuses of the temple', 'Tapınağın bonusları')} <b>{total.size || T('none yet', 'henüz yok')}</b></summary>
        <ul>{[...new Set([...total.keys(), ...moved.map((m) => m.b)])].map((b) => { const m = moved.find((x) => x.b === b); return <li class={m ? (m.to > m.from ? 'tm-g' : 'tm-l') : ''}><span>{names[b]}</span><b>{m ? `${percent(m.from)} → ${percent(m.to)}` : percent(total.get(b)!)}</b></li> })}</ul>
        <p class="hint">{T('From the rooms you can reach. What the Atlas adds is not in it.', 'Yola bağlı odalardan gelir. Atlas\'taki artışlar hariç.')}</p></details>
    </div><div class="tm-side">
      <div class="tm-modes"><button class={cards ? '' : 'on'} aria-pressed={!cards} onClick={() => turn('build')}>{T('1. Your temple', '1. Tapınağın')}</button><button class={cards ? 'on' : ''} aria-pressed={cards} onClick={() => turn('cards')}>{T('2. Your cards', '2. Kartların')}</button><button class="tm-undo" disabled={!past.length} title={T('Undo', 'Geri al')} aria-label={T('Undo', 'Geri al')} onClick={undo}>↶</button></div>
      {!cards ? <>
        <p class="hint">{keys.temple ? T('With the Temple Console open, your key fills this in by itself. By hand: pick a room, click where it stands.', 'Temple Console açıkken tuşun burayı kendi doldurur. Elle: oda seç, durduğu yere tıkla.') : T('Copy the temple from your game: pick a room, click where it stands.', 'Oyundaki tapınağın aynısını kur: oda seç, durduğu yere tıkla.')} <b>{T('Click again', 'Yeniden tıkla')}</b>{T(': next tier.', ': kademe.')} <b>{T('Right click', 'Sağ tık')}</b>{T(': take away.', ': kaldır.')}</p>
        <div class="tm-pool tm-few">{(['architect', ...pool, 'legion', 'transcendent', 'key', ...(Object.keys(rooms) as RoomId[]).filter((id) => isVault(rooms[id]))] as RoomId[]).filter((id, n, all) => all.indexOf(id) === n).map((id) => <Pick key={id} k={id} rooms={rooms} on={tool === id} click={() => setTool(id)} {...(id === 'architect' ? { small: 'Architect' } : rooms[id].biome ? { small: shortOf(rooms[id]) } : {})} />)}</div>
        <p class="tm-now"><b>{nameOf(rooms[tool])}</b>{rooms[tool].names[0] && rooms[tool].names[0] !== nameOf(rooms[tool]) && <> <span lang="en">{[...new Set(rooms[tool].names.filter(Boolean))].join(', ')}</span></>}</p>
        <button class="chip tm-go" onClick={() => turn('cards')}>{T('Done, now the cards', 'Tamam, kartlara geç')}</button>
      </> : <>
        {atConsole ? <p class="hint">{T("From the Architect's console: lay the Royal Access Chamber.", "Architect'in konsolundan: Royal Access Chamber'ı koy.")}</p>
          : <>{s.hand.length > 0 && <div class="tm-hand">{s.hand.map(({ k: id, exits: e }, x) => { const o = order.findIndex((c) => c.n === x); return <button key={x} class={`${used.has(x) ? 'used' : ''} ${x === n ? 'on' : ''}`} disabled={used.has(x)} aria-pressed={x === n} title={`${nameOf(rooms[id])}${rooms[id].names[0] ? ` (${rooms[id].names[0]})` : ''}. ${T('Right click takes it out of the hand', 'Sağ tık elinden çıkarır')}`} onClick={() => { setCard(x); setOver(null); setNote('') }} onContextMenu={(e) => { e.preventDefault(); drop(x) }}>{o >= 0 && <b>{o + 1}</b>}<Icon k={id} exits={e} /></button> })}{s.hand.length < HAND && !chosen && <button class="tm-plus" title={T('Add a card', 'Kart ekle')} aria-label={T('Add a card', 'Kart ekle')} onClick={() => setAdding(true)}>+</button>}</div>}
          {chosen && <><p class="hint">{T(`Which cards do you have? Click each one, ${s.hand.length} of ${HAND} so far.`, `Elinde hangi kartlar var? Her birine tıkla, ${HAND} karttan ${s.hand.length} tanesi seçildi.`)}</p><div class="tm-pool">{pool.map((id) => <Pick key={id} k={id} rooms={rooms} click={() => add(id)} small={shortOf(rooms[id])} />)}</div>{s.hand.length > 0 && <button class="chip tm-go" onClick={() => setAdding(false)}>{T("That's all", 'Hepsi bu')}</button>}</>}</>}
        {k && rooms[k].free && !s.open && (atConsole || !chosen) && <p class="hint tm-lit">{T('The game lights up only a few places for this room, usually three. Of those take the one with the lowest number here.', 'Oyun bu oda için yalnız birkaç yeri yeşil yakar, çoğu zaman üç. Onların içinden burada numarası en küçük olanı seç.')} {keys.temple && T('Or let the app try to read them: pick the card in the game, keep the mouse off the board and press your key.', 'Ya da uygulama okumayı denesin: oyunda kartı seç, fareyi tahtanın üstünden çek ve tuşuna bas.')}</p>}
        {show && k && !chosen || (show && atConsole) ? <div class="tm-tell"><div class="tm-top"><Icon k={k!} size={42} exits={exits} /><h3>{nameOf(rooms[k!])}{rooms[k!].one || k === 'path' ? '' : ` ${TIERS[show.own]}`}<small class={show === first ? 'best' : ''}>{place(show.i)} · {placeName(show.i)}</small></h3></div>
            {note && <p class="warn">{note}</p>}<div class="tm-cols"><Lines of={lines!} kind="g" head={T('You gain', 'Kazanırsın')} /><Lines of={lines!} kind="l" head={T('You lose', 'Kaybedersin')} /><Lines of={lines!} kind="n" head={T('Good to know', 'Bil')} /></div></div>
          : done ? <div class="tm-tell"><div class="tm-top"><img src={picture('atziri')} width="42" height="42" alt="" /><h3>{T("It's Atziri's turn", "Sıra Atziri'de")}<small class="best">{T('In your next run', 'Sonraki turda')}</small></h3></div><p>{T('1. Finish the Royal Access Chamber: it opens her door.', "1. Royal Access Chamber'ı bitir, Atziri'nin kapısı açılır.")}</p><p>{T("2. Kill Atziri and take the medallion she drops.", "2. Atziri'yi kes, düşen medallion'u al.")}</p><p>{T("3. Don't leave before you opened the vault.", '3. Kasayı açmadan çıkma.')}</p></div>
          : !chosen && <div class="tm-tell"><h3>{left.length ? T('No place fits this card', 'Bu karta uygun yer yok') : T('All cards are laid', 'Kartlar bitti')}<small>{left.length ? T('Lay another one first.', 'Önce başka bir kart koy.') : s.goal === 'rush' && ready ? T('The way to the Architect is open.', "Architect'e yol hazır.") : T('You can go in.', 'Tapınağa girebilirsin.')}</small></h3></div>}
        {note && (chosen || !show) && <p class="warn tm-note">{note}</p>}
        {!chosen && !note && <p class="tm-keys"><b>{T('Left click', 'Sol tık')}</b> {T('lays,', 'koyar,')} <b>{T('right click', 'sağ tık')}</b> {T('takes back', 'geri alır')}</p>}
        <div class="tm-act">{s.goal === 'rush' && !s.dead && key < 0 && ready && <button class="chip on" onClick={() => { set({ dead: true }); setCard(null) }}>{T('I killed the Architect', "Architect'i kestim")}</button>}{(s.hand.length > 0 || s.dead || key >= 0) && <button class="chip" title={T('Empties the hand, the temple stays', 'Eli boşaltır, tapınak kalır')} onClick={again}>{T('New run', 'Yeni tur')}</button>}</div>
        {s.goal === 'rush' && ready && key < 0 && <p class="warn">{T("Don't kill Atziri in the same run: both together can take most of the temple with them.", "Atziri'yi aynı turda kesme: ikisi birden tapınağın çoğunu götürebilir.")}</p>}
      </>}
      {s.goal === 'vaults' && <div class="tm-why"><p>{T("Each time you kill the Architect, his console gives you rooms such as vaults. The game lights up a few places for them: take one that touches nothing, and the vault stays when the temple closes.", "Architect'i her kestiğinde konsolu sana kasa gibi odalar verir. Oyun onlar için birkaç yeri yeşil yakar: hiçbir şeye değmeyeni seç, tapınak kapansa da kasa kalır.")}</p><p>{T('When a few are waiting, lead your road to several of them in one run. A vault you reached is gone after the run, so open it before you leave.', 'Birkaçı birikince yolu tek turda birkaçına birden uzat. Ulaştığın kasa tur bitince silinir, çıkmadan önce aç.')}</p><p>{T('One opening costs 6 crystals. With 60 you can do 10 runs in a row for this without going back to maps.', "Tapınağı bir kez açmak 6 kristal. 60 kristalle bunu, map'e dönmeden art arda 10 turda yaparsın.")}</p></div>}
      {s.goal === 'rush' && <ol class="tm-steps">{[T('Build a way to the Architect with your cards', "Kartlarla Architect'e yol yap"), T('Kill him, then lay the Royal Access Chamber as close to your road as the game lets you', "Architect'i kes, Royal Access Chamber'ı oyunun izin verdiği yerlerden yola en yakınına koy"), T('Next run: that room first, then Atziri', 'Sonraki tur: önce o oda, sonra Atziri')].map((x, j) => <li class={step > j + 1 || (j === 0 && step === 1 && ready) ? 'ok' : step === j + 1 || (j === 1 && step === 1 && ready) ? 'now' : ''}>{x}</li>)}</ol>}
      {s.board.some((x, i) => x && i !== IN) && <button class="link" onClick={() => { set({ board: FRESH, more: {}, exits: {}, put: new Map(), dead: false, open: null }); turn('build') }}>{T('Empty the temple', 'Tapınağı boşalt')}</button>}
      {keys.temple ? <p class="hint">{T('Reads your temple from the game:', 'Tapınağını oyundan okur:')} {caps(keys.temple).map((x, i) => <Fragment key={x}>{i > 0 && ' + '}<kbd>{x}</kbd></Fragment>)}</p> : <p class="hint"><button class="link" onClick={toKeys}>{T('Pick a key that reads your temple from the game', 'Tapınağını oyundan okuyan bir tuş seç')}</button></p>}
    </div></div>
  </div>
}
