import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { EMPTY, isSameBattle, isSameEnemy, join, powerOf, steps, taskOf, type Board, type Cell, type Task, type Troops } from '../core/army/board.ts'
import { COLUMNS, PLACES } from '../core/army/fight.ts'
import type { Plan } from '../core/army/plan.ts'
import type { Face, Screen } from '../core/army/screen.ts'
import { caps, type Keys } from '../core/keys.ts'
import { T, s as plural } from '../core/lang.ts'
import type { Spot } from '../core/stash/taken.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset } from '../core/types.ts'
import type { ArmyAsk, ArmySaid } from './army-worker.ts'
import { Labels, notice, type Tag } from './labels.tsx'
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
}
/** late: some troops stood on the field before the first press, so the army isn't known as a whole. */
export type ArmyScan = { busy: string } | { error: string; /** None of the three screens; what was found instead. */ why?: string } | { where: Where | null; board: Board; planned: Planned | null; late?: boolean }

export const troopsOf = (ds: Dataset): Troops => new Map((ds.troops ?? []).map((t) => [t.id, t]))
/** Only in memory: gone when the app closes. */
let board: Board = EMPTY, planned: Planned | null = null, /** The plan was made on the battlefield itself, with exactly the troops that are there. */ onField = false
/** What the troops look like, cut out of the pictures of the game that were read since the app started. Only in memory too, as plain pixels. */
const faces = new Map<string, ImageData>()
const keepFaces = (all: readonly Face[]): void => { for (const { id, round, picture: { width, height, data } } of all) faces.set(`${round ? 'round' : 'card'} ${id}`, new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height)) }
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
  const task = taskOf(b, by), said = task && await ask(w, { stacks: task.stacks, enemy: task.enemy })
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
function whereOf(s: Screen, was: Board | null): Where {
  const free = was?.own.map((c, at) => ({ c, at })).filter((x) => x.c) ?? [], cards: Where['cards'] = [];
  [...s.own ?? [], ...s.own ? s.reserve : []].forEach((c, i) => {
    if (!c) return
    const spot = { x: c.x, y: c.y, w: c.w, h: c.h }
    if (!was) { cards.push({ at: i, spot }); return }
    const k = free.findIndex((x) => x.c!.id === c.id && x.c!.n === c.n)
    if (k >= 0) cards.push({ at: free.splice(k, 1)[0]!.at, spot })
  })
  return { kind: s.kind, cards, places: s.places?.map((p) => ({ x: p.x - GROUND.w / 2, y: p.y - GROUND.h / 2, ...GROUND })) ?? s.slots ?? [], marks: s.enemy?.map((c) => c && { x: c.x, y: c.y, w: c.w, h: c.h }) ?? [] }
}
/** The key was pressed: one picture of the game is taken and read on this computer, then it is dropped; only the faces of the troops are kept, in memory. shown: the plan that was on the screen until this press. If the game still shows the same, the player only wanted it away: null. */
export async function scanArmy(ds: Dataset, source: string, show: (s: ArmyScan) => void, shown: ArmyScan | null = null): Promise<ArmyScan | null> {
  const by = troopsOf(ds)
  if (!by.size) return { error: T('the troops are not in the data yet', 'asker bilgileri henüz gelmedi') }
  const [picture] = await shoot(source, 1600, (w) => [{ x: 0, w }]).catch(() => [])
  if (!picture) return { error: T('no picture of the game window', 'resim alınamadı') }
  const w = new Worker('army-worker.js')
  try {
    const said = await ask(w, { picture }, [picture.data.buffer as ArrayBuffer]), s = 'screen' in said ? said.screen : null
    if ('faces' in said) keepFaces(said.faces)
    if (!s) return { error: T('no battlefield, mission or army window on the screen', 'ekranda savaş alanı, görev ya da ordu penceresi yok'), why: 'why' in said ? said.why : '' }
    const now = join(board, s, by), field = s.kind === 'field', before = board
    if (shown && 'where' in shown && shown.where?.kind === s.kind && (s.kind !== 'mission' || isSameEnemy(shown.board, now))) return null
    // Troops that stand on the field already are missing in the corner: the plan from before still holds
    if (field && planned && onField && isSameBattle(board, now)) return { where: whereOf(s, board), board, planned }
    board = now; planned = null; onField = field
    const where = whereOf(s, null)
    if (field && s.power.placed) {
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
/** The three numbers everyone asks for, and the first of them as a bar. */
const Rates = ({ p }: { p: Planned }) => { const win = steps(p.plan.chance.win); return <div class="rates">
  <div class="bar"><i style={{ width: `${win}%` }} /></div>
  <div class="three"><span class="win">{T('Win', 'Kazanma')} <b>~{percent(win)}</b></span>{p.plan.chance.win > 0.05 && <span>{T('Troops lost', 'Asker kaybı')} <b>~{percent(steps(p.plan.chance.lost))}</b></span>}<span class="lose">{T('Lose', 'Kaybetme')} <b>~{percent(100 - win)}</b></span></div></div> }
/** A troop as a small card, like the game's own: its number, its picture, how many there are and its name. */
const Card = ({ n, id, name, many }: { n: number; id: string; name: string; many: string }) => <><i>{n}</i><Portrait id={id} /><b>{many}</b><u>{name}</u></>
/** The enemy stack to take out first, if that makes a real difference. */
export const firstOf = ({ chance, first }: Plan) => { const f = first[0]; return f && (f.win >= chance.win + 0.1 || (f.win >= chance.win && f.lost <= chance.lost - 0.06)) ? f : null }
/** What killing them first brings: a better chance, or fewer losses if the chance is good already. */
const gain = (f: Plan['first'][number], { chance }: Plan) => (steps(f.win) > steps(chance.win) ? <>{T('win', 'kazanma')} <b>~{percent(steps(f.win))}</b></> : <>{T('troops lost', 'asker kaybı')} <b>~{percent(steps(f.lost))}</b></>)
/** What the numbers leave out. */
function doubts({ task: t, plan }: Planned, b: Board): string[] {
  const all = [...b.own, ...b.reserve]
  return [
    plan.from.some((i) => i !== null && !all[t.from[i]!]?.sure) && T('a number with ? may be wrong: check it in the app', 'yanında ? olan sayı yanlış olabilir: uygulamada kontrol et'),
    t.left > 0 && T(`${t.left} of your troops not recognised, left out`, `${t.left} askerin tanınmadı, plana girmedi`),
    (t.foe === 'more' || t.own === 'more') && T('Veterans or Elites are in it: rough', 'Veteran ya da Elite var: kaba tahmin'),
    (t.foe === 'off' || t.own === 'off') && T("the Power shown doesn't match: check the numbers in the app", 'Güç toplamı tutmuyor: sayıları uygulamada kontrol et'),
    t.odd.length > 0 && T(`not counted yet: what ${t.odd.join(', ')} can do`, `henüz hesaba katılmayan özellik: ${t.odd.join(', ')}`),
  ].filter((x) => x !== false)
}
/** A number that wasn't read clearly says so. */
const count = (c: Cell | null | undefined): string => (c ? `×${c.n}${c.sure ? '' : '?'}` : '')
const nameOf = (id: string | null, by: Troops): string => (id && by.get(id)?.n) || T('Who is it?', 'Kim bu?')
const unsure = (b: Board): number => b.enemy?.filter((c) => c && (!c.id || !c.sure)).length ?? 0
const number = (n: number) => Math.round(n).toLocaleString(T('en', 'tr'))

/** How wide the box with the plan is, in game heights. */
const BOX = 0.385
/** What to do, on top of the game: a number on every own card, and the same number with the name on the place it belongs to. taken: the cards and places the player clicked since then. */
export function ArmyLabels({ ds, scan, taken, windowKey, h }: { ds: Dataset; scan: ArmyScan; taken: ReadonlySet<number>; /** What opens the app's window. */ windowKey: string | null; h: number }) {
  const spots = useMemo(() => ('where' in scan && scan.where && scan.where.kind !== 'mission' ? [...scan.where.cards.map((c) => c.spot), ...scan.where.places] : undefined), [scan])
  const tags = useMemo((): Tag[] => {
    if ('busy' in scan) return notice(scan.busy, 'busy')
    if ('error' in scan && scan.why !== undefined) return notice(T('Nothing to read here. On the map, click a mission so that its enemies show, or open your army window or the battlefield. Then press the key.', 'Burada okunacak bir şey yok. Haritada bir göreve tıkla ki düşmanları görünsün, ya da ordu pencereni veya savaş alanını aç. Sonra tuşa bas.'), 'bad')
    if ('error' in scan) return notice(T(`Couldn't read it: ${scan.error}. Press the key again.`, `Okunamadı: ${scan.error}. Tuşa yeniden bas.`), 'bad')
    const { where, board: b, planned: p } = scan, by = troopsOf(ds), app = windowKey ? T(`in the app (${windowKey})`, `uygulamada (${windowKey})`) : T('in the app', 'uygulamada')
    if (!where) return []
    if (scan.late) return notice(T('Some troops stand on the field already. Take them back, then press the key: I need to see the whole army.', 'Sahaya asker konmuş bile. Onları geri al, sonra tuşa bas: ordunun tamamını görmem gerek.'), 'bad')
    if (!p) {
      const n = unsure(b)
      if (!b.enemy) return where.kind === 'field' ? notice(T("Your army is read, but the enemy isn't. Press the key again, or press it on the mission's card first.", 'Ordun okundu ama düşman okunamadı. Tuşa yeniden bas ya da önce görev kartında bas.'), 'bad') : notice(T('Your army is read. Now open a mission on the map and press the key there.', 'Ordun okundu. Şimdi haritada bir görev aç ve tuşa orada bas.'))
      if (n) return notice(T(`${n} enemy stack${plural(n)} not certain. Pick who it is ${app}, then press again.`, `${n} düşman birliği kesin okunamadı. Kim olduğunu ${app} seç, sonra yeniden bas.`), 'bad')
      return notice(T(`Enemy read: ${number(b.shown.enemy ?? powerOf(b.enemy, by))} Power. Now open your army window and press the key there.`, `Düşman okundu: ${number(b.shown.enemy ?? powerOf(b.enemy, by))} Güç. Şimdi ordu pencereni aç ve tuşa orada bas.`))
    }
    const { plan } = p, moved = [...taken].some((i) => i < where.cards.length), best = where.kind === 'field' ? firstOf(plan) : null, mark = best && where.marks[best.at], weak = plan.chance.win < 0.5
    const small = [...(where.kind === 'mission' ? [T('your army as last read', 'ordun en son okunduğu hâliyle')] : []), ...(where.kind !== 'field' ? [T(`against ${number(b.shown.enemy ?? powerOf(b.enemy!, by))} Power`, `rakip ${number(b.shown.enemy ?? powerOf(b.enemy!, by))} Güç`)] : []), T('troops alone, estimated', 'yalnız askerler, tahmini'), ...doubts(p, b), ...(weak && plan.need ? [T(`about ${plan.need.toFixed(1)}x this army would do`, `bu ordunun yaklaşık ${plan.need.toFixed(1).replace('.', ',')} katı yeter`)] : [])]
    const kill = firstOf(plan), all = [...b.own, ...b.reserve], at = (i: number) => T(`row ${i < COLUMNS ? 'I' : 'II'}, column ${i % COLUMNS + 1}`, `${i < COLUMNS ? 'I' : 'II'}. sıra, ${i % COLUMNS + 1}. sütun`)
    /** Everything the player needs hangs under the rates, so nobody has to leave the game for it. */
    const out: Tag[] = [{ x: 0.03, y: 0.03, cls: 'note army', body: <>
      <Rates p={p} />
      {kill && <div class="first"><Portrait id={b.enemy![kill.at]!.id} first={where.kind === 'field' ? 'round' : 'card'} /><p>{T('Kill first:', 'Önce öldür:')} <b class="foe">{nameOf(b.enemy![kill.at]!.id, by)} ×{b.enemy![kill.at]!.n}</b><br /><small>{/* On the battlefield the enemy itself is marked */}{where.kind === 'field' ? '' : <>{at(kill.at)} · </>}{gain(kill, plan)}</small></p></div>}
      {/* In the army window the troops stand on the places themselves, and the box must not cover them */}
      {where.kind !== 'army' && <div class="plan">{plan.army.map((t, i) => <>{i % COLUMNS === 0 && <em>{i ? 'II' : 'I'}</em>}<span class={`troop ${t ? '' : 'none'}`}>{t ? <Card n={i + 1} id={t.t.id} name={t.t.n} many={count(all[p.task.from[plan.from[i]!]!])} /> : '–'}</span></>)}</div>}
      <small><b class="proto">{T('Prototype, it can be wrong', 'Prototip, yanılabilir')}</b> · {small.join(' · ')}</small></>, ...(where.kind === 'army' && where.places[0] ? { wide: Math.max(0.2, where.places[0].x - 0.045) } : { size: { w: BOX } }) }]
    if (where.kind === 'mission') return out
    /** Where the box ends: the label of the first place starts right of it if it would be under it. */
    const edge = 0.03 + BOX
    /** Which stack of the board stands on every place. */
    const from = plan.from.map((i) => (i === null ? null : p.task.from[i]!))
    if (!moved) for (const c of where.cards) { const at = from.indexOf(c.at); if (at >= 0) out.push({ x: c.spot.x + 0.004, y: c.spot.y + 0.004, cls: 'nth', body: at + 1 }) }
    where.places.forEach((s, i) => {
      const t = plan.army[i], on = from[i]
      // The last place lies under the game's Power bar: its label starts where the bar ends
      const under = where.kind === 'field' && i === 0 && s.x + s.w / 2 - 0.13 < edge, aside = under || (where.kind === 'field' && i === PLACES - 1)
      if (!t) return
      if (where.kind !== 'army') { out.push({ x: under ? edge + 0.008 : s.x + s.w / 2 + (aside ? 0.008 : 0), y: s.y + s.h / 2, cls: aside ? 'spot aside' : 'spot', body: <><i>{i + 1}</i><Portrait id={t.t.id} /><span>{t.t.n} <b>{count(all[on!])}</b></span></> }); return }
      // In the army window the place shows who belongs there, or that it's right already
      const right = on === i && !moved
      out.push({ x: s.x, y: s.y, size: { w: s.w, h: s.h }, cls: right ? 'slot right' : 'slot troop', body: right ? <b class="ok">✓</b> : <Card n={i + 1} id={t.t.id} name={t.t.n} many={count(all[on!])} /> })
    })
    if (mark) out.push({ x: mark.x + mark.w / 2, y: mark.y + mark.h * 1.87, cls: 'spot kill', body: <span>{T('Kill these first:', 'Önce bunları öldür:')} {gain(best, plan)}</span> })
    return out
  }, [scan, taken, ds, windowKey])
  return <Labels h={h} tags={tags} spots={spots} />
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
    set({ where: null, board: { enemy: enemy.some(Boolean) ? enemy : null, own, reserve, shown: b.shown }, planned: null }); setBusy(true)
  }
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
      {key ? <ol class="ar-how"><li>{T(<>Open a mission on the map and press {key}. The app remembers the enemy.</>, <>Haritada bir görev aç ve {key} bas. Uygulama düşmanı aklında tutar.</>)}</li><li>{T('Open your army window and press again: it says who should go.', 'Ordu pencereni aç ve yeniden bas: kimin gitmesi gerektiğini yazar.')}</li><li>{T('On the battlefield, before you place anyone, press again: every place gets the name of the troop that belongs there.', 'Savaş alanında, kimseyi koymadan önce yeniden bas: her yerin üstünde oraya koyacağın askerin adı çıkar.')}</li></ol>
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
      {rows.map((r, k) => <Row title={k ? 'II' : 'I'}>{r.map((i) => { const on = from ? from[i]! : i; return <Place a={{ side: 'own', i: on ?? firstFree(b) }} c={on === null ? null : all[on] ?? null} {...(p ? { n: i + 1, lost: p.plan.chance.each[i] } : {})} /> })}</Row>)}
    </section>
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
