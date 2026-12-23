import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { EMPTY, changesOf, isSameArmy, isSameBattle, isSameEnemy, join, powerOf, steps, taskOf, type Board, type Cell, type Change, type Task, type Troops } from '../core/army/board.ts'
import type { Ends } from '../core/army/ends.ts'
import { COLUMNS, PLACES } from '../core/army/fight.ts'
import type { Plan } from '../core/army/plan.ts'
import type { Face, Screen } from '../core/army/screen.ts'
import { siegePlace, type Siege } from '../core/army/siege.ts'
import { caps, type Keys } from '../core/keys.ts'
import { T, s as plural } from '../core/lang.ts'
import type { Picture } from '../core/plates.ts'
import type { Spot } from '../core/stash/taken.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset } from '../core/types.ts'
import type { ArmyAsk, ArmySaid } from './army-worker.ts'
import { Labels, PlanBox, notice, type Tag } from './labels.tsx'
import { NumberField } from './number-field.tsx'
import { Back } from './parts.tsx'
import { shoot } from './shoot.ts'

/** What was planned: the army as it should stand, and what it was planned from. */
export interface Planned { task: Task; plan: Plan }
/** Where the things of the last picture are, for the labels. */
interface Where {
  kind: Screen['kind']
  /** The own cards, and which stack of the board each of them is. */ cards: { at: number; spot: Spot }[]
  /** The eight places the troops belong to. */ places: Spot[]
  marks: (Spot | null)[]
  /** The card of a mission: its middle and where it starts. */ card: { x: number; y: number } | null
  /** Own troops in sight, as they were read: another press looks whether they are still the same. */ mine: number
  /** How wide the game is, in game heights. */ wide: number
  /** What closes this screen of the game. */ ends?: Ends
  /** The card of the siege weapon. */ siege?: Spot
}
/** late: some troops stood on the field before the first press, so the army isn't known as a whole. */
export type ArmyScan = { busy: string } | { error: string; /** None of the three screens; what was found instead. */ why?: string } | { where: Where | null; board: Board; planned: Planned | null; late?: boolean }

export const troopsOf = (ds: Dataset): Troops => new Map((ds.troops ?? []).map((t) => [t.id, t]))
/** Only in memory: gone when the app closes. */
let board: Board = EMPTY, planned: Planned | null = null, /** The plan was made on the battlefield itself, with exactly the troops that are there. */ onField = false
/** The name of the mission the enemy belongs to, as the game writes it: a small piece of the picture. Only in memory, like the faces. */
let title: ImageData | null = null
const pixels = ({ width, height, data }: Picture): ImageData => new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height)
const Title = () => (title ? <canvas class="title" width={title.width} height={title.height} aria-hidden="true" ref={(c) => c?.getContext('2d')?.putImageData(title!, 0, 0)} /> : null)
/** What the troops look like, cut out of the pictures of the game that were read since the app started. Only in memory too, as plain pixels. */
const faces = new Map<string, ImageData>()
const keepFaces = (all: readonly Face[]): void => { for (const { id, round, picture } of all) faces.set(`${round ? 'round' : 'card'} ${id}`, pixels(picture)) }
/** The picture of a troop as the game draws it: its card if one was on the screen, else its round mark. Nothing if it was never seen. */
const Portrait = ({ id, first = 'card' }: { id: string | null; first?: 'card' | 'round' }) => {
  const kind = ([first, first === 'card' ? 'round' : 'card'] as const).find((k) => faces.has(`${k} ${id}`)), face = kind && faces.get(`${kind} ${id}`)
  return face ? <canvas class={`look ${kind}`} width={face.width} height={face.height} aria-hidden="true" ref={(c) => c?.getContext('2d')?.putImageData(face, 0, 0)} /> : null
}
const WAIT_MS = 15_000
const ask = (w: Worker, m: ArmyAsk, hand: Transferable[] = []): Promise<ArmySaid> => new Promise((done, no) => {
  const timer = setTimeout(() => no(new Error(T('it took too long', 'okuma uzun sürdü'))), WAIT_MS)
  w.onmessage = ({ data }: MessageEvent<ArmySaid>) => { clearTimeout(timer); done(data) }
  w.onerror = () => { clearTimeout(timer); no(new Error(T('it stopped halfway', 'okuma yarıda kaldı'))) }
  w.postMessage(m, hand)
})
async function plan(w: Worker, b: Board, by: Troops): Promise<Planned | null> {
  const task = taskOf(b, by), said = task && await ask(w, { stacks: task.stacks, enemy: task.enemy, there: task.there, closed: task.closed })
  return said && 'plan' in said ? { task: task!, plan: said.plan } : null
}
/** The player put something right in the window: a new plan, without a picture. */
async function planAgain(b: Board, by: Troops): Promise<Planned | null> {
  board = b; planned = null; onField = false
  if (!taskOf(b, by)) return null
  const w = new Worker('army-worker.js')
  try { return planned = await plan(w, b, by) } finally { w.terminate() }
}

/** The ground places are slanted; this box around the middle is what a click on them hits. */
const GROUND = { w: 0.2, h: 0.15 }
/** was: the troops the plan was made with, if some of them have left the corner since. */
function whereOf(s: Screen, was: Board | null, wide: number): Where {
  const free = was?.own.map((c, at) => ({ c, at })).filter((x) => x.c) ?? [], cards: Where['cards'] = [];
  [...s.own ?? [], ...s.own ? s.reserve : []].forEach((c, i) => {
    if (!c) return
    const spot = { x: c.x, y: c.y, w: c.w, h: c.h }
    if (!was) { cards.push({ at: i, spot }); return }
    const k = free.findIndex((x) => x.c!.id === c.id && x.c!.n === c.n)
    if (k >= 0) cards.push({ at: free.splice(k, 1)[0]!.at, spot })
  })
  // The labels on the ground stand on the middle of a place
  return { kind: s.kind, cards, places: s.places?.map((p) => ({ x: p.x - GROUND.w / 2, y: p.y - GROUND.h / 2, ...GROUND })) ?? s.slots ?? [], marks: s.enemy?.map((c) => c && { x: c.x, y: c.y, w: c.w, h: c.h }) ?? [], card: s.card ? { x: s.card.x, y: s.card.y } : null, mine: s.own?.filter(Boolean).length ?? 0, wide, ...(s.ends ? { ends: s.ends } : {}), ...(s.siege?.card ? { siege: s.siege.card } : {}) }
}
/** The key was pressed: one picture of the game is taken and read on this computer, then it is dropped; only the faces of the troops are kept, in memory. shown: the plan that was on the screen until this press. If the game still shows the same, the player only wanted it away: null. */
export async function scanArmy(ds: Dataset, source: string, show: (s: ArmyScan) => void, shown: ArmyScan | null = null): Promise<ArmyScan | null> {
  const by = troopsOf(ds)
  if (!by.size) return { error: T('the troops are not in the data yet', 'asker bilgileri henüz gelmedi') }
  const [picture] = await shoot(source, 1600, (w) => [{ x: 0, w }]).catch(() => [])
  if (!picture) return { error: T('no picture of the game window', 'resim alınamadı') }
  const w = new Worker('army-worker.js'), wide = picture.width / picture.height
  try {
    const said = await ask(w, { picture }, [picture.data.buffer as ArrayBuffer]), s = 'screen' in said ? said.screen : null
    if ('faces' in said) keepFaces(said.faces)
    if (!s) return { error: T('no battlefield, mission, map or army window on the screen', 'ekranda savaş alanı, görev, harita ya da ordu penceresi yok'), why: 'why' in said ? said.why : '' }
    const before = board, now = join(board, s, by), field = s.kind === 'field'
    // Another mission, or troops that moved since: the player wants to see the new plan, not an empty screen
    const last = shown && 'where' in shown && shown.where?.kind === s.kind ? shown : null
    if (last && (s.kind === 'mission' ? isSameEnemy(last.board, now) : s.kind === 'field' ? last.where!.mine === (s.own?.filter(Boolean).length ?? 0) && (last.board.siege?.at ?? null) === (now.siege?.at ?? null) : isSameArmy(last.board, now))) return null
    if (s.card) title = s.card.title && pixels(s.card.title)
    else if (!now.enemy || (field && !isSameEnemy(before, now))) title = null
    // Troops that stand on the field already are missing in the corner: the plan from before still holds
    if (field && planned && onField && isSameBattle(board, now)) {
      const where = whereOf(s, board, wide), closed = siegePlace(now.siege)
      if (now.siege) board = { ...board, siege: now.siege }
      // The siege weapon stands somewhere else than the plan took for granted
      if (closed !== planned.task.closed) { show({ busy: T('Looking for the best places…', 'En iyi yerler aranıyor…') }); planned = await plan(w, board, by) }
      return { where, board, planned }
    }
    board = now; planned = null; onField = field
    const where = whereOf(s, null, wide)
    if (field && s.power.placed && !(s.stand === 0 && now.siege && now.siege.at !== null)) {
      onField = false
      // Who stands on the field already is missing here, so the army from before is the better one for the next mission
      if (before.own.some(Boolean)) board = { ...before, enemy: now.enemy, shown: { enemy: now.shown.enemy, own: null } }
      return { where, board, planned, late: true }
    }
    show({ busy: T('Looking for the best places…', 'En iyi yerler aranıyor…') })
    planned = await plan(w, board, by)
    return { where, board, planned }
  } catch (e) { return { error: (e as Error).message } } finally { w.terminate() }
}
/** A line for the log: how much was read, without saying what the player has. */
export const armyLog = (s: ArmyScan): string => ('error' in s ? `${s.error}${s.why ? ` (${s.why})` : ''}` : 'busy' in s ? s.busy : `${s.where?.kind}: ${s.board.enemy?.filter(Boolean).length ?? 0} enemy stacks (${s.board.enemy?.filter((c) => c && !c.sure).length ?? 0} not certain), ${s.board.own.filter(Boolean).length} own, ${s.board.reserve.length} in reserve, ${s.planned ? `planned with ${s.planned.plan.played} battles` : 'no plan'}`)

const percent = (n: number) => T(`${n}%`, `%${n}`)
/** Both armies' Power around the chance to win as a bar, and the three numbers everyone asks for. */
const Rates = ({ p, own, enemy }: { p: Planned; own: number; enemy: number }) => { const win = steps(p.plan.chance.win); return <div class="rates">
  <div class="powers"><span>{T('You', 'Sen')} <b>{number(own)}</b></span><small>{T('Power', 'Güç')}</small><span><b>{number(enemy)}</b> {T('Enemy', 'Rakip')}</span></div>
  <div class="bar"><i style={{ width: `${win}%` }} /></div>
  <div class="three"><span class="win"><b>~{percent(win)}</b>{T('win', 'kazanma')}</span><span><b>{p.plan.chance.win > 0.05 ? <>~{percent(steps(p.plan.chance.lost))}</> : '–'}</b>{T('troops lost', 'asker kaybı')}</span><span class="lose"><b>~{percent(100 - win)}</b>{T('lose', 'kaybetme')}</span></div></div> }
/** A troop as a small card, like the game's own: its number, its picture, how many there are and its name. */
const Card = ({ n, id, name, many }: { n?: number; id: string; name: string; many: string }) => <>{n !== undefined && <i>{n}</i>}<Portrait id={id} /><b>{many}</b><u>{name}</u></>
/** The enemy stack to take out first, if that makes a real difference. */
export const firstOf = ({ chance, first }: Plan) => { const f = first[0]; return f && (f.win >= chance.win + 0.1 || (f.win >= chance.win && f.lost <= chance.lost - 0.06)) ? f : null }
/** What killing them first brings: a better chance, or fewer losses if the chance is good already. */
const gain = (f: Plan['first'][number], { chance }: Plan) => (steps(f.win) > steps(chance.win) ? <>{T('win', 'kazanma')} <b>~{percent(steps(f.win))}</b></> : <>{T('troops lost', 'asker kaybı')} <b>~{percent(steps(f.lost))}</b></>)
/** What the numbers leave out. */
function doubts({ task: t, plan }: Planned, b: Board): string[] {
  const all = [...b.own, ...b.reserve]
  return [
    b.stale && T('your army has changed since: press the key in your army window', 'ordun değişmiş: ordu pencerende tuşa yeniden bas'),
    plan.from.some((i) => i !== null && !all[t.from[i]!]?.sure) || b.enemy?.some((c) => c?.near) ? T('a number with ? may be wrong: check it in the app', 'yanında ? olan sayı yanlış olabilir: uygulamada kontrol et') : null,
    t.left > 0 && T(`${t.left} of your troops not recognised, left out`, `${t.left} askerin tanınmadı, plana girmedi`),
    (t.foe === 'more' || t.own === 'more') && T('Veterans or Elites are in it: rough', 'Veteran ya da Elite var: kaba tahmin'),
    (t.foe === 'off' || t.own === 'off') && T("the Power shown doesn't match: check the numbers in the app", 'Güç toplamı tutmuyor: sayıları uygulamada kontrol et'),
    t.odd.length > 0 && T(`not counted yet: what ${t.odd.join(', ')} can do`, `henüz hesaba katılmayan özellik: ${t.odd.join(', ')}`),
  ].filter((x) => typeof x === 'string')
}
/** A number that wasn't read clearly says so. */
const count = (c: Cell | null | undefined): string => (c ? `×${c.n}${c.sure ? '' : '?'}` : '')
const nameOf = (id: string | null, by: Troops): string => (id && by.get(id)?.n) || T('Who is it?', 'Kim bu?')
const unsure = (b: Board): number => b.enemy?.filter((c) => c && (!c.id || !(c.sure || c.near))).length ?? 0
const number = (n: number) => Math.round(n).toLocaleString(T('en', 'tr'))

/** How wide the boxes are, in game heights: next to a card or a window, and on the battlefield, where it must not reach the first place on the ground. */
const BOX = 0.385, NARROW = 0.305, BOX_END = 0.03 + NARROW + 0.006
/** How high the box is above the card of a mission: as it is, with the enemy to kill first, and for every change in the army. And how far that card reaches to both sides. */
const TALL = { box: 0.362, kill: 0.052, change: 0.04, hint: 0.024 }, CARD_HALF = 0.215
/** From the first card in the army window to the right end of that window. */
const WINDOW_END = 0.866
/** The slanted places on the ground: half of the long and half of the short side, in game heights. */
const ALONG = { x: 251 / 2880, y: 194 / 2880 }, ACROSS = { x: -93 / 2880, y: 70 / 2880 }
const middle = (s: Spot) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 })
/** A drawing on top of the game that covers these points; every shape is given in game heights. */
function drawing(points: readonly { x: number; y: number }[], body: (at: (p: { x: number; y: number }) => string) => ComponentChildren, cls = ''): Tag {
  const x = Math.min(...points.map((p) => p.x)) - 0.01, y = Math.min(...points.map((p) => p.y)) - 0.01, w = Math.max(...points.map((p) => p.x)) + 0.01 - x, h = Math.max(...points.map((p) => p.y)) + 0.01 - y
  return { x, y, size: { w, h }, cls: `draw ${cls}`, body: <svg viewBox={`0 0 ${w * 1000} ${h * 1000}`} aria-hidden="true">{body((p) => `${((p.x - x) * 1000).toFixed(1)} ${((p.y - y) * 1000).toFixed(1)}`)}</svg> }
}
/** What to do, on top of the game: a number on every own card, and the same number with the name on the place it belongs to. It all stays while the player follows it. taken: the cards and places they clicked since then; those count as done. */
export function ArmyLabels({ ds, scan, taken, windowKey, h }: { ds: Dataset; scan: ArmyScan; taken: ReadonlySet<number>; /** What opens the app's window. */ windowKey: string | null; h: number }) {
  const spots = useMemo(() => ('where' in scan && scan.where && scan.where.kind !== 'mission' && scan.where.kind !== 'map' ? [...scan.where.cards.map((c) => c.spot), ...scan.where.places] : undefined), [scan])
  const tags = useMemo((): Tag[] => {
    if ('busy' in scan) return notice(scan.busy, 'busy')
    if ('error' in scan && scan.why !== undefined) return notice(T('Nothing to read here. On the map, click a mission so that its enemies show, or open your army window or the battlefield. Then press the key.', 'Burada okunacak bir şey yok. Haritada bir göreve tıkla ki düşmanları görünsün, ya da ordu pencereni veya savaş alanını aç. Sonra tuşa bas.'), 'bad')
    if ('error' in scan) return notice(T(`Couldn't read it: ${scan.error}. Press the key again.`, `Okunamadı: ${scan.error}. Tuşa yeniden bas.`), 'bad')
    const { where, board: b, planned: p } = scan, by = troopsOf(ds), app = windowKey ? T(`in the app (${windowKey})`, `uygulamada (${windowKey})`) : T('in the app', 'uygulamada')
    if (!where) return []
    const { kind, card, wide } = where, foePower = b.enemy ? b.shown.enemy ?? powerOf(b.enemy, by) : 0
    /** Next to the card of the mission: above it if something as tall as this has room there, else on the side that has more. */
    const beside = (tall: number): Pick<Tag, 'x' | 'y' | 'cls'> => { if (!card) return { x: 0.03, y: 0.03 }; if (card.y - 0.01 >= tall) return { x: Math.max(BOX / 2 + 0.01, Math.min(wide - BOX / 2 - 0.01, card.x)), y: card.y - 0.006, cls: 'over' }; const right = card.x + CARD_HALF; return { x: right + BOX < wide - 0.005 ? right : Math.max(0.01, card.x - CARD_HALF - BOX), y: Math.max(0.02, Math.min(card.y, 0.98 - tall)) } }
    /** A message where the player looks. */
    const say = (text: string, cls = '') => notice(text, cls).map((t) => { const at = beside(0.12); return card ? { ...t, ...at, cls: `${t.cls} ${at.cls ?? ''} tell`, size: { w: BOX } } : t })
    if (scan.late) return notice(T('Some troops stand on the field already. Take them back, then press the key: I need to see the whole army.', 'Sahaya asker konmuş bile. Onları geri al, sonra tuşa bas: ordunun tamamını görmem gerek.'), 'bad')
    if (!p) {
      const n = unsure(b)
      if (!b.enemy) return kind === 'field' ? notice(T("Your army is read, but the enemy isn't. Press the key again, or press it on the mission's card first.", 'Ordun okundu ama düşman okunamadı. Tuşa yeniden bas ya da önce görev kartında bas.'), 'bad') : notice(T(`Your army is read: ${number(powerOf(b.own, by))} Power. Now click a mission on the map and press the key there.`, `Ordun okundu: ${number(powerOf(b.own, by))} Güç. Şimdi haritada bir göreve tıkla ve tuşa orada bas.`))
      if (n) return say(T(`${n} enemy stack${plural(n)} not read clearly. Move the mouse off the cards and press the key again. If it stays, put it right ${app}.`, `${n} düşman birliği net okunamadı. Fareyi kartların üzerinden çek ve tuşa yeniden bas. Değişmezse ${app} düzelt.`), 'bad')
      return say(T(`Enemy read: ${number(foePower)} Power. I don't know your army yet. Open your army window once and press the key there, then come back here.`, `Rakip okundu: ${number(foePower)} Güç. Ordunu henüz bilmiyorum. Bir kez ordu pencereni aç, tuşa orada bas, sonra buraya dön.`))
    }
    const { plan } = p, all = [...b.own, ...b.reserve], kill = firstOf(plan), mark = kill && where.marks[kill.at], weak = plan.chance.win < 0.5
    /** Which stack of the board stands on every place. */
    const from = plan.from.map((i) => (i === null ? null : p.task.from[i]!)), changes = changesOf(b, from), own = from.reduce<number>((a, i) => a + (i === null ? 0 : powerOf([all[i]!], by)), 0)
    /** The place of the siege weapon, whether that is only a guess, and who can't go to the battlefield because of it. */
    const closed = p.task.closed, guess = closed !== null && (b.siege?.at ?? null) === null, idle = closed === null ? [] : b.own.flatMap((c, i) => (c && p.task.from.includes(i) && !from.includes(i) && !changes.some((x) => x.out === i) ? [i] : [])), weapon = T('Siege weapon', 'Mancınık')
    /** Which cards were clicked. In the army window the cards and the places are the same eight, on the battlefield the places are the ground. */
    const hit = new Set([...taken].flatMap((i) => (i < where.cards.length ? [where.cards[i]!.at] : kind === 'army' ? [i - where.cards.length] : []))), done = (c: Change) => hit.has(c.in)
    const nameAt = (i: number | null) => (i === null ? '' : `${nameOf(all[i]?.id ?? null, by)} ${count(all[i])}`)
    const small = [kind === 'field' ? T('estimated', 'tahmini') : T('troops alone, estimated', 'yalnız askerler, tahmini'), ...doubts(p, b), ...(weak && plan.need ? [T(`about ${plan.need.toFixed(1)}x this army would do`, `bu ordunun yaklaşık ${plan.need.toFixed(1).replace('.', ',')} katı yeter`)] : [])]
    const Squad = ({ names }: { names: boolean }) => <div class={`plan ${names ? '' : 'bare'}`}>{plan.army.map((t, i) => <>{i % COLUMNS === 0 && <em>{i ? 'II' : 'I'}</em>}{i === closed ? <span class={`troop siege c${i + 1}`}><i>{i + 1}</i>{weapon}</span> : <span class={`troop c${i + 1} ${t ? '' : 'none'}`}>{t ? <Card n={i + 1} id={t.t.id} name={t.t.n} many={count(all[from[i]!])} /> : '–'}</span>}</>)}</div>
    const body = <>
      {kind === 'army' && <><h4>{T('Against', 'Rakip')} {b.met === 'mission' ? title ? <Title /> : T('the mission you last read', 'son baktığın görev') : T('your last battlefield', 'son savaş alanın')}</h4>
        <div class="plan foes">{[...b.enemy!.slice(COLUMNS), ...b.enemy!.slice(0, COLUMNS)].map((c, i) => <>{i % COLUMNS === 0 && <em>{i ? 'I' : 'II'}</em>}<span class={`troop ${c ? '' : 'none'} ${kill && c && c === b.enemy![kill.at] ? 'kill' : ''}`}>{c ? <Card id={c.id!} name={nameOf(c.id, by)} many={count(c)} /> : '–'}</span></>)}</div></>}
      <Rates p={p} own={own} enemy={foePower} />
      {kill && <div class="first"><Portrait id={b.enemy![kill.at]!.id} first={kind === 'field' ? 'round' : 'card'} /><p>{T('Kill first', 'Önce öldür')}: <small>{gain(kill, plan)}</small><br /><b class="foe">{nameOf(b.enemy![kill.at]!.id, by)} {count(b.enemy![kill.at])}</b></p></div>}
      {kind === 'army' && <h4>{T('On the battlefield, put them like this', 'Savaş alanında böyle diz')}</h4>}
      {kind === 'mission' && <h4>{title ? <>{T('Your army for', 'Bu görev için ordun:')} <Title /></> : T('Your army for this fight', 'Bu savaşa gidecek ordun')}</h4>}
      {closed !== null && kind === 'field' && guess && <div class="first siege"><p><b>{T('Put the siege weapon down first', 'Önce mancınığı koy')}</b><br />{T(`Place ${closed + 1} is a guess. Press the key again once it stands.`, `${closed + 1} numaralı yer tahmin. Koyunca tuşa yeniden bas.`)}</p></div>}
      <Squad names={kind !== 'field'} />
      {closed !== null && kind !== 'field' && <small>{T(`This fight needs a siege weapon. It takes one of the eight places${guess ? `, usually number ${closed + 1}` : ''}. `, `Bu savaşta mancınık gerekiyor, sekiz yerden birini o alır${guess ? ` (genelde ${closed + 1})` : ''}. `)}{idle.length > 0 && <>{T('Stays out of the fight:', 'Savaşa girmeyen:')} <b>{idle.map(nameAt).join(', ')}</b></>}</small>}
      {kind !== 'field' && (changes.length ? <div class="swaps"><h4>{T(`${changes.length} change${plural(changes.length)} in your army window`, `Ordu pencerende ${changes.length} değişiklik yap`)}</h4>{changes.map((c) => <p class={done(c) ? 'done' : ''}><span>{done(c) && '✓ '}<span class="in">{T('In', 'Al')}</span> {nameAt(c.in)}</span>{c.out !== null && b.own[c.out] && <span><span class="out">{T('Out', 'Çıkar')}</span> {nameAt(c.out)}</span>}</p>)}{kind === 'mission' && <small>{T('Press the key in that window: it shows them on the cards.', 'O pencerede tuşa bas: hepsini kartların üzerinde gösterir.')}</small>}</div> : <p class="ready">{T('✓ Your army is right as it is', '✓ Ordun hazır, kimseyi değiştirme')}</p>)}
      {kind === 'army' && b.met === 'field' && <small>{T('For another fight, click its mission on the map and press the key there first.', 'Başka bir savaş için önce haritada o göreve tıkla ve tuşa orada bas.')}</small>}
      <small><b class="proto">{T('Prototype, it can be wrong', 'Prototip, yanılabilir')}</b> · {small.join(' · ')}</small></>
    const box = (t: Pick<Tag, 'x' | 'y' | 'cls'>, w: number): Tag => ({ ...t, cls: `note army ${t.cls ?? ''}`, body, size: { w }, ...(kind === 'map' ? {} : { panel: { kind, keep: card && { x: card.x - CARD_HALF, y: card.y, w: 2 * CARD_HALF, h: 0.45 } } }) })
    /** The enemy to kill first, framed on the card of the mission. */
    const framed: Tag[] = mark && kind === 'mission' ? [{ x: mark.x, y: mark.y, size: { w: mark.w, h: mark.h }, cls: 'slot hunt', body: <span>{T('Kill first', 'Önce öldür')}</span> }] : []
    if (kind === 'mission') return [box(beside(TALL.box + (kill ? TALL.kill : 0) + changes.length * TALL.change + (changes.length ? TALL.hint : 0)), BOX), ...framed]

    const cardAt = (i: number) => where.cards.find((c) => c.at === i)?.spot
    if (kind === 'army') {
      const first = where.places[0]!, end = first.x + WINDOW_END, room = end + BOX <= wide - 0.004
      // Right of the window; on a narrow screen over the armies of the others, below the own one
      const out: Tag[] = [box(room ? { x: end, y: 0.03 } : { x: 0.01, y: first.y + 0.18 }, BOX)]
      for (const [i, c] of b.own.entries()) { const s = c && cardAt(i), n = from.indexOf(i); if (s && n >= 0) out.push({ x: s.x, y: s.y, size: { w: s.w, h: s.h }, cls: `slot stay c${n + 1}`, body: <i>{n + 1}</i> }) }
      const arrows: { a: Spot; z: Spot; n: number }[] = []
      for (const c of changes) {
        const z = c.out === null ? undefined : where.places[c.out], n = from.indexOf(c.in) + 1
        if (done(c)) { if (z) out.push({ x: z.x, y: z.y, size: { w: z.w, h: z.h }, cls: `slot stay c${n}`, body: <i>{n}</i> }); continue }
        // Somebody from the reserve went to an empty place: the ones behind them have moved up, and a frame would be around the wrong card
        const a = changes.some((o) => done(o) && o.in < c.in && o.out !== null && !b.own[o.out]) ? undefined : cardAt(c.in)
        if (a) out.push({ x: a.x, y: a.y, size: { w: a.w, h: a.h }, cls: `slot come c${n}`, body: <><i>{n}</i><b>{T('Bring in', 'Al')}</b></> })
        if (z) out.push({ x: z.x, y: z.y, size: { w: z.w, h: z.h }, cls: `slot leave c${n}`, body: <><i>{n}</i><b>{b.own[c.out!] && !hit.has(c.out!) ? T('Take out', 'Çıkar') : T('Put here', 'Buraya')}</b></> })
        if (a && z) arrows.push({ a, z, n })
      }
      for (const { a, z, n } of arrows) {
        const s = { x: a.x, y: a.y + a.h * 0.5 }, e = { x: z.x + z.w - 0.006, y: z.y + z.h * 0.5 }, m = { x: (s.x + e.x) / 2, y: Math.min(s.y, e.y) - 0.03 }
        out.splice(1, 0, drawing([s, e, m], (q) => <><path class="back" d={`M${q(s)}Q${q(m)} ${q({ x: e.x + 0.008, y: e.y })}`} /><path d={`M${q(s)}Q${q(m)} ${q({ x: e.x + 0.008, y: e.y })}`} /><path class="tip" d={`M${q(e)}L${q({ x: e.x + 0.016, y: e.y - 0.009 })}L${q({ x: e.x + 0.016, y: e.y + 0.007 })}Z`} /></>, `c${n}`))
      }
      return out
    }

    // The battlefield: the place on the ground is painted in the color of its number, and so is the frame of the card that belongs there
    const out: Tag[] = [], corners = (s: Spot) => { const m = middle(s), at = (u: number, v: number) => ({ x: m.x + u * ALONG.x + v * ACROSS.x, y: m.y + u * ALONG.y + v * ACROSS.y }); return [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)] }
    const used = where.places.flatMap((s, i) => (plan.army[i] || i === closed ? [{ s, i }] : []))
    if (used.length) out.push(drawing(used.flatMap(({ s }) => corners(s)), (q) => used.map(({ s, i }) => <path class={`ground c${i + 1}`} d={`M${corners(s).map(q).join('L')}Z`} />)))
    out.push(box({ x: 0.03, y: 0.015 }, NARROW))
    for (const c of where.cards) { const n = from.indexOf(c.at); if (n >= 0) out.push({ x: c.spot.x, y: c.spot.y, size: { w: c.spot.w, h: c.spot.h }, cls: `slot stay c${n + 1} ${hit.has(c.at) ? 'done' : ''}`, body: <i>{n + 1}</i> }); else if (idle.includes(c.at)) out.push({ x: c.spot.x, y: c.spot.y, size: { w: c.spot.w, h: c.spot.h }, cls: 'slot leave', body: <b>{T('Stays out', 'Girmiyor')}</b> }) }
    if (closed !== null && where.siege) out.push({ x: where.siege.x, y: where.siege.y, size: { w: where.siege.w, h: where.siege.h }, cls: `slot stay c${closed + 1}`, body: <i>{closed + 1}</i> })
    for (const { s, i } of used) {
      // The last place lies under the game's Power bar: its label starts where the bar ends. That of the first one behind starts where the box with the plan ends
      const t = plan.army[i], m = middle(s), left = i === COLUMNS && m.x < BOX_END + 0.1, aside = i === PLACES - 1 || left
      out.push({ x: left ? BOX_END : m.x + (aside ? 0.008 : 0), y: m.y, cls: `spot c${i + 1} ${aside ? 'aside' : ''}`, body: t ? <><i>{i + 1}</i><Portrait id={t.t.id} /><span>{t.t.n}<b>{count(all[from[i]!])}</b></span></> : <><i>{i + 1}</i><span>{weapon}<b>{guess ? T('usually here', 'genelde burada') : T('stands here', 'burada duruyor')}</b></span></> })
    }
    if (mark) out.push({ x: mark.x + mark.w / 2, y: mark.y + mark.h * 1.87, cls: 'spot kill', body: <span>{T('Kill these first:', 'Önce bunları öldür:')} {gain(kill, plan)}</span> })
    return out
  }, [scan, taken, ds, windowKey])
  const box = useMemo(() => tags.find((t) => t.panel), [tags]), rest = useMemo(() => tags.filter((t) => !t.panel), [tags])
  return <><Labels h={h} tags={rest} spots={spots} ends={'where' in scan ? scan.where?.ends : undefined} boxed={!!box} />{box && <PlanBox h={h} box={box} />}</>
}

/** A place of the picture in the window. */
type At = { side: 'enemy' | 'own'; i: number }
export function ArmyPanel({ ds, keys, scan, set, back, toKeys }: { ds: Dataset; keys: Keys; scan: ArmyScan | null; set: (s: ArmyScan) => void; back: () => void; toKeys: () => void }) {
  const by = useMemo(() => troopsOf(ds), [ds]), b = scan && 'board' in scan ? scan.board : board, p = scan && 'board' in scan ? scan.planned : planned
  const [at, setAt] = useState<At | null>(null), [q, setQ] = useState(''), [busy, setBusy] = useState(false)
  const all = [...b.own, ...b.reserve], cellAt = (a: At) => (a.side === 'enemy' ? b.enemy?.[a.i] : all[a.i]) ?? null
  /** A change by hand is certain. A moment later the plan is made again. */
  const change = (a: At, c: { id: string | null; n: number } | null) => {
    const old = cellAt(a), next = c && { ...c, sure: !!c.id && c.n > 0, hand: old ? old.hand !== undefined ? old.hand : { id: old.id, n: old.n } : null }
    const own = [...b.own], reserve = [...b.reserve], enemy = [...b.enemy ?? Array<null>(PLACES).fill(null)]
    if (a.side === 'enemy') enemy[a.i] = next; else if (a.i < PLACES) own[a.i] = next; else if (next) reserve[a.i - PLACES] = next; else reserve.splice(a.i - PLACES, 1)
    set({ where: null, board: { enemy: enemy.some(Boolean) ? enemy : null, own, reserve, shown: b.shown, ...(b.siege ? { siege: b.siege } : {}) }, planned: null }); setBusy(true)
  }
  /** Where the siege weapon goes; null: this fight needs none. */
  const closed = siegePlace(b.siege), weapon = T('Siege weapon', 'Mancınık'), siegeAt = (at: number | null) => { const { siege: _, ...rest } = b, siege: Siege | null = at === null ? null : { at, hand: true }; set({ where: null, board: { ...rest, ...(siege ? { siege } : {}) }, planned: null }); setBusy(true) }
  const read = !!scan && 'where' in scan && !!scan.where
  useEffect(() => {
    if (!busy) return
    if (read) { setBusy(false); return } // a new picture came in between
    let gone = false
    const t = setTimeout(() => { void planAgain(b, by).catch(() => null).then((planned) => { if (!gone) { setBusy(false); set({ where: null, board: b, planned }) } }) }, 350)
    return () => { gone = true; clearTimeout(t) }
  }, [busy, b, read])
  const twice = useMemo(() => { const n = new Map<string, number>(); for (const t of by.values()) n.set(t.n, (n.get(t.n) ?? 0) + 1); return n }, [by])
  const list = useMemo(() => [...by.values()].map((t) => ({ t, label: twice.get(t.n)! > 1 && t.f ? `${t.n} (${t.f})` : t.n })).sort((x, y) => x.label.localeCompare(y.label)), [by, twice])
  const find = useMemo(() => finder(q), [q]), cell = at && cellAt(at), hits = q.trim() ? list.filter((x) => find(x.label)).slice(0, 12) : []
  const edit = (a: At) => { setQ(''); setAt(at && at.side === a.side && at.i === a.i ? null : a) }
  const empty = !b.enemy && !all.some(Boolean), key = keys.army ? caps(keys.army).map((k, i) => <>{i > 0 && ' + '}<kbd>{k}</kbd></>) : null

  /** One place. at: what a click on it changes; n: the number that is on the label in the game. */
  const Place = ({ a, c, n, lost }: { a: At; c: Cell | null; n?: number; lost?: number | undefined }) => <button class={`ar-cell ${a.side} ${c && (!c.id || !c.sure) ? 'ask' : ''} ${c ? '' : 'none'} ${c && faces.has(`card ${c.id}`) ? 'seen' : c && faces.has(`round ${c.id}`) ? 'seen mark' : ''} ${at && at.side === a.side && at.i === a.i ? 'on' : ''}`}
    title={[c ? T('Click to change it', 'Değiştirmek için tıkla') : T('Nobody. Click to add someone', 'Boş. Birini eklemek için tıkla'), lost !== undefined && lost >= 0.03 && T(`About ${Math.round(lost * 100)}% of them fall`, `Yaklaşık %${Math.round(lost * 100)} kadarı ölür`)].filter(Boolean).join('. ')} onClick={() => edit(a)}>
    {n !== undefined && <i>{n}</i>}{c ? <><Portrait id={c.id} /><span>{nameOf(c.id, by)}</span><b>×{c.n || '?'}</b></> : <span>–</span>}</button>
  const Row = ({ title, children }: { title: string; children: ComponentChildren }) => <div class="ar-row"><em>{title}</em>{children}</div>
  const rows = [[0, 1, 2, 3], [4, 5, 6, 7]] as const, best = p && firstOf(p.plan), from = p?.plan.from.map((i) => (i === null ? null : p.task.from[i]!)), rest = p ? all.flatMap((c, i) => (c && !from!.includes(i) ? [i] : [])) : b.reserve.map((_, i) => i + PLACES)
  const win = p && steps(p.plan.chance.win)
  return <>
    <Back on={back} />
    <h2>{T('Conquerors: where to put your army', 'Conquerors: ordunu nereye koyacaksın')}</h2>
    <aside class="beta wide"><b>{T('This is a prototype', 'Bu bölüm henüz prototip')}</b><p>{T("It's new and doesn't work perfectly yet. The plan isn't always the best one, the chances are estimates, and a troop can be read wrong. Take it as advice and check it before you fight. If something is off, press Report a problem at the bottom.", 'Yeni bir özellik ve henüz tam verimli değil. Önerdiği diziliş her zaman en iyisi olmayabilir, oranlar tahmindir, bir asker yanlış okunabilir. Tavsiye olarak gör, savaşa girmeden kendin de kontrol et. Yanlış bir şey görürsen alttaki Sorun bildir\'e bas.')}</p></aside>
    {scan && 'busy' in scan && <p class="hint mid">{scan.busy}</p>}
    {scan && 'error' in scan && <p class="warn">{T(`Couldn't read it: ${scan.error}.`, `Okunamadı: ${scan.error}.`)}</p>}
    {!by.size ? <p class="warn">{T('The troops are not in the data yet. They come with the next data update.', 'Asker bilgileri henüz gelmedi. Bir sonraki veri güncellemesiyle gelir.')}</p> : <>
    {(empty || !keys.army) && <section class="scan"><p><b>{T('In the game', 'Oyunda')}</b></p>
      {key ? <ol class="ar-how"><li>{T(<>Open your army window once and press {key}, so that the app knows your troops.</>, <>Bir kez ordu pencereni aç ve {key} bas ki uygulama askerlerini tanısın.</>)}</li><li>{T('Click a mission on the map and press again: your army stands next to that enemy, with the chance to win and what to change.', 'Haritada bir göreve tıkla ve yeniden bas: ordun o rakiple karşılaştırılır, kazanma oranı ve neyi değiştireceğin yazar.')}</li><li>{T('In your army window, press again: it shows on the cards who comes in and who goes out for that mission.', 'Ordu pencerende yeniden bas: o görev için kimi alıp kimi çıkaracağın kartların üstünde görünür.')}</li><li>{T('On the battlefield, before you place anyone, press again: every place and the card that belongs there get the same number and color. It all stays while you click.', 'Savaş alanında, kimseyi koymadan önce yeniden bas: her yer ile oraya gidecek kart aynı numarayı ve rengi alır. Sen tıklarken hepsi yerinde kalır.')}</li></ol>
        : <><p>{T('Pick a key for this first.', 'Önce bu iş için bir tuş seç.')}</p><button class="chip" onClick={toKeys}>{T('Pick a key', 'Tuş seç')}</button></>}</section>}
    {win !== null && p && <section class="ar-odds"><div class="ar-bar" role="img" aria-label={T(`Win about ${win}%`, `Kazanma yaklaşık %${win}`)}><i style={{ width: `${win}%` }} /></div>
      <p><span class="win">{T('Win', 'Kazanma')} <b>~{percent(win)}</b></span>{p.plan.chance.win > 0.05 && <span>{T('Troops lost', 'Asker kaybı')} <b>~{percent(steps(p.plan.chance.lost))}</b></span>}<span class="lose">{T('Lose', 'Kaybetme')} <b>~{percent(100 - win)}</b></span></p>
      {best && <p class="ar-line">{T('Kill first:', 'Önce öldür:')} <b>{nameOf(b.enemy![best.at]!.id, by)} ×{b.enemy![best.at]!.n}</b> {T(`(row ${best.at < COLUMNS ? 'I' : 'II'}, column ${best.at % COLUMNS + 1}):`, `(${best.at < COLUMNS ? 'I' : 'II'}. sıra, ${best.at % COLUMNS + 1}. sütun):`)} {gain(best, p.plan)}</p>}
      {p.plan.need && <p class="ar-line">{T(`For about 90% you'd need ${p.plan.need.toFixed(1)}x this army.`, `Yaklaşık %90 için bu ordunun ${p.plan.need.toFixed(1).replace('.', ',')} katı gerekir.`)}</p>}
      {doubts(p, b).map((d) => <p class="note unsure">{d}</p>)}</section>}
    {busy && <p class="hint mid">{T('Looking for the best places…', 'En iyi yerler aranıyor…')}</p>}
    {!p && !busy && unsure(b) > 0 && <p class="note unsure">{T('Click the marked ones and pick who they are. There is no plan until the enemy is certain.', 'İşaretli olanlara tıklayıp kim olduklarını seç. Düşman kesinleşmeden plan yapılmaz.')}</p>}
    {!empty && <p class="hint">{T('The same stands in the game. If something was read wrong, click it here and put it right.', 'Aynısı oyunun üstünde de yazar. Yanlış okunan varsa burada üstüne tıklayıp düzelt.')}</p>}
    <section class="ar-field">
      <h3>{T('Enemy', 'Düşman')}{b.enemy && <small>{number(powerOf(b.enemy, by))} {T('Power', 'Güç')}</small>}</h3>
      {[rows[1], rows[0]].map((r, k) => <Row title={k ? 'I' : 'II'}>{r.map((i) => <Place a={{ side: 'enemy', i }} c={b.enemy?.[i] ?? null} />)}</Row>)}
      <h3>{p ? T('Put your army like this', 'Orduyu böyle diz') : T('Your army', 'Ordun')}<small>{number(p ? p.plan.from.reduce<number>((a, i) => a + (i === null ? 0 : powerOf([all[p.task.from[i]!]!], by)), 0) : powerOf(b.own, by))} {T('Power', 'Güç')}</small></h3>
      {rows.map((r, k) => <Row title={k ? 'II' : 'I'}>{r.map((i) => { const on = from ? from[i]! : i; if (p && i === closed) return <span class="ar-cell own none"><i>{i + 1}</i><span>{weapon}</span></span>; return <Place a={{ side: 'own', i: on ?? firstFree(b) }} c={on === null ? null : all[on] ?? null} {...(p ? { n: i + 1, lost: p.plan.chance.each[i] } : {})} /> })}</Row>)}
    </section>
    {b.enemy && <section class="ar-rest"><h3>{T('Siege weapon: which place does it take?', 'Mancınık: hangi yeri alıyor?')}</h3><div><button class={`chip ${closed === null ? 'on' : ''}`} onClick={() => siegeAt(null)}>{T('Not needed', 'Gerekmiyor')}</button>{rows[1].map((i) => <button class={`chip ${closed === i ? 'on' : ''}`} onClick={() => siegeAt(i)}>{T(`Place ${i + 1}`, `${i + 1}. yer`)}</button>)}</div>{b.siege && b.siege.at === null && <p class="hint">{T(`This fight needs one. Place ${closed! + 1} is a guess: if it stands somewhere else, pick it here, or put it down in the game and press the key again.`, `Bu savaşta gerekiyor. ${closed! + 1}. yer tahmin: başka yerdeyse buradan seç ya da oyunda koyup tuşa yeniden bas.`)}</p>}</section>}
    {rest.length > 0 && <section class="ar-rest"><h3>{T('Stay in reserve', 'Yedekte kalanlar')}</h3><div>{rest.map((i) => <button class={`chip ${all[i]!.id ? '' : 'ask'} ${at?.side === 'own' && at.i === i ? 'on' : ''}`} onClick={() => edit({ side: 'own', i })}>{nameOf(all[i]!.id, by)} ×{all[i]!.n || '?'}</button>)}</div></section>}
    {at && <section class="ar-edit">
      <p><b>{at.side === 'enemy' ? T('Enemy', 'Düşman') : T('Your troops', 'Askerin')}:</b> {cell ? nameOf(cell.id, by) : T('nobody', 'kimse yok')}</p>
      <div class="ar-tools"><input class="find" type="search" placeholder={T('Search a troop', 'Asker ara')} aria-label={T('Search a troop', 'Asker ara')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <NumberField label={T('How many', 'Kaç tane')} empty="0" value={cell?.n ? String(cell.n) : ''} own={cell?.n || 1} size={200} min="1" max="9999" set={(v) => change(at, { id: cell?.id ?? null, n: Math.max(0, Math.min(9999, Math.floor(Number(v) || 0))) })} enter={() => setAt(null)} />
        <button class="chip" disabled={!cell} onClick={() => { change(at, null); setAt(null) }}>{T('Nobody', 'Boşalt')}</button><button class="chip" onClick={() => setAt(null)}>{T('Done', 'Tamam')}</button></div>
      {hits.length > 0 && <div class="ar-hits">{hits.map(({ t, label }) => <button class={`chip ${cell?.id === t.id ? 'on' : ''}`} onClick={() => { change(at, { id: t.id, n: cell?.n ?? 0 }); setQ('') }}>{label}</button>)}</div>}
      {q.trim() && !hits.length && <p class="hint">{T('No troop has that name.', 'Bu adla bir asker yok.')}</p>}</section>}
    <p class="hint">{T(`The game doesn't say how fast troops strike or whom they go for. So the app plays the battle ${number(160)} times, each time with other plausible guesses, and the percentage is how many of them your troops win on their own. What you do in the battle comes on top. It is an estimate, not a promise.`, `Oyun, askerlerin ne hızda vurduğunu ve kime saldırdığını söylemiyor. Uygulama bu yüzden savaşı her seferinde başka makul tahminlerle ${number(160)} kez oynatır; yüzde, askerlerinin bunların kaçını tek başına kazandığıdır. Savaşta senin yaptıkların bunun üstüne eklenir. Bu bir tahmindir, söz değil.`)}</p>
    <p class="hint">{T('Each press takes a single picture of the game window, reads it on this computer and drops it. Only the small pictures of the troops stay in memory until you close the app. Nothing is sent to the game: you place the troops yourself.', 'Her basışta oyun penceresinin tek bir resmi alınır, bu bilgisayarda okunur ve silinir. Yalnızca askerlerin küçük resimleri uygulama kapanana kadar bellekte kalır. Oyuna hiçbir şey gönderilmez: askerleri sen koyarsın.')}</p></>}
  </>
}
/** Where a troop that is added by hand goes. */
const firstFree = (b: Board): number => { const i = b.own.indexOf(null); return i < 0 ? PLACES + b.reserve.length : i }
