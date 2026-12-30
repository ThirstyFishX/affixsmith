import type { Holds } from '../core/copy-presses.ts'
import { takesPicture, type Go, type KeyAction, type PictureKey } from '../core/keys.ts'
import type { Sent } from './game-keys.ts'

export interface KeyEvent { keycode: number; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }
export interface Deps {
  keyC: number
  isGameFront: () => boolean
  isSelfFront: () => boolean
  isVisible: () => boolean
  /** The "Open the window with Ctrl+C" setting. */
  openOnCopy: () => boolean
  counter: () => number
  readText: () => Promise<string>
  wait: (ms: number) => Promise<void>
  now: () => number
  /** The setting "The price key searches right away". Off: the key only opens the item. */
  keySearch: () => boolean
  /** What to do when Ctrl+Alt+C brings in a new item; null: just show it. */
  copyThen: () => Go | null
  /** asked: the player wanted the window; if there is no item, the reason has to be shown too. then: what to do after the item is read. */
  onItemText: (text: string, asked: boolean, then: Go | null) => void
  /** Nothing new on the clipboard; use the item at hand. */
  onAction: (a: Go) => void
  /** The key copies the item under the mouse itself: the setting is on. Says what the player holds for it, Ctrl or Alt; null: it doesn't copy. */
  copies: (a: KeyAction) => Holds | null
  /** The first half of the game's copy key: makes the keyboard ready. altFirst: Alt is down from here on, or it is let go until C comes. */
  startCopy: (a: KeyAction, altFirst: boolean) => Sent
  /** The second half: taps C once, for the item under the mouse, and adds what is missing of Ctrl and Alt. */
  tapCopy: (a: KeyAction) => Sent
  /** The app has let go of the player's Alt, and its own listener hasn't noticed yet. */
  unheard: () => boolean
  /** The player still holds their Ctrl or Alt. */
  holding: (a: KeyAction) => boolean
  /** Lets go of the Alt or Ctrl that was added. again: only to be sure that the game has seen it. */
  letGo: (again?: boolean) => void
  /** The mouse is on our own window: the item at hand is meant, not one in the game. */
  mouseOnSelf: () => boolean
  /** Code of the key that belongs to the shortcut (without Ctrl, Alt, Shift); null if it isn't known. */
  codeOf: (a: KeyAction) => number | null
  /** Asks for a single picture of the game window. */
  onShoot: (a: PictureKey) => void
  /** The game copied nothing, and the player has switched on that support gems are read from the screen then. */
  looks: () => boolean
  /** Asks for a single picture of the game window and opens the support gem that is described on it. false: there was none, or it could not be read. */
  onLook: (then: Go) => Promise<boolean>
  /** Shows or hides the campaign guide. */
  onGuide: () => void
  /** The player has let go of every key of the shortcut. */
  letGoOf: (a: KeyAction) => boolean
  /** Sends the game's own chat command for the hideout, once. false: nothing was sent. */
  goHome: (a: KeyAction) => boolean
  /** Prices stand on top of the game. */
  closes: (a: PictureKey, inGame: boolean) => boolean
  unlabel: () => void
  /** The keyboard was left in our window: give it back. */
  release: () => void
  /** Ctrl+Alt+C brought no new item; the old one stays on screen, so the reason is shown. */
  onMissed: (why: Missed) => void
  open: () => void
  hide: () => void
  /** Only writes what happened, never the contents of the clipboard. */
  log: (what: string) => void
}

/** self: our window had the keyboard when the key was pressed; away: another program had it; empty: the game copied nothing; same: the window opened but there is no new copy; alt, click: no C was sent, because Alt was let go or a mouse button was down; none: the app pressed the copy key, but there was no item under the mouse; unread: the same, and no support gem was found on the screen either; ctrl: Ctrl was let go before the app could copy; late: the app's own listener didn't notice in time that Alt was let go. */
export type Missed = 'late' | 'self' | 'away' | 'empty' | 'same' | 'none' | 'unread' | 'ctrl' | 'alt' | 'click'

const STEP_MS = 15
const MAX_WAIT_MS = 600
/**
 * How long Alt is up before C: the game has to draw a frame or two without it, so that the description of the item is gone from under the mouse.
 * The other way round it is down for as long, also when the player holds it: they may have pressed it just now. An item linked in chat only becomes the one that gets copied once
 * the game has drawn a frame or two with Alt down: with both keys at the same instant it copied nothing or the item before it (19 December 2026).
 */
const ALT_MS = 40
/** Which of the two a press uses: with a price key with Alt the player's own Alt has long pinned the description, so it is let go first. With Ctrl the first press brings Alt first. After a press that copied nothing, the next one within this time goes the other way. */
const OTHER_MS = 10_000
/** The longest the app waits for its own listener if the computer is stuck for a moment. */
const HEAR_MS = 90
/**
 * The Ctrl or Alt of the app stays down until the game has copied: then it has seen the key, and won't miss that it is let go. This is
 * the longest it waits for that. If the player lets go of their key before, it goes at once.
 */
const HELD_MS = 60
/** While a key is held down, the Windows shortcut repeats; the first time after one second at the latest. Until the key was let go, that isn't a new press. */
const HOLD_MS = 1100
/** After the key was let go, the next press counts almost at once: the player goes from item to item. */
const AGAIN_MS = 120
/** How long to wait for the game to come back to the front after a text box of ours had the keyboard. */
const FRONT_MS = 240
/** How long the hideout key waits for its keys to be let go. Held longer, nothing is sent. */
const LET_GO_MS = 1000
/** After a trip home the key does nothing for this long: pressing it again while the game is loading would only send the command twice. */
const HOME_MS = 2000
/** Key presses sent by the app itself come back through the listener within this time. */
const OWN_MS = 500

/**
 * Listens to the keys the player presses:
 *  - Ctrl+Alt+C: the game copies the item, the window opens with the same press,
 *  - Ctrl+C: updates the item if the window is already open (or the setting is on),
 *  - the keys the user picked (core/keys.ts): price check, what an item can roll, price list, pictures, guide; only "toggle" hides the window.
 * With the setting on, the two keys for an item copy the one under the mouse first: the app adds what is missing of Ctrl+Alt+C, once (game-keys.ts).
 * Ctrl+click buys and moves items, so a Ctrl of the app is down as short as possible, and only together with the player's own Alt.
 * The hideout key sends the game's own chat command /hideout, once, after the player has let go of the shortcut.
 * GGG's rules: a key press sent to the game must come from a press made by hand and do one thing, and the clipboard may be read
 * at most once for every press made by hand. That's why
 *  - one press sends one copy key or one chat command; it is never sent again if nothing came of it, and never by a timer,
 *  - repeats from holding a key down are ignored,
 *  - until the game has written the text only the change counter is watched, not the contents, and then it is read once,
 *  - the clipboard is never read while neither the game nor this window is in front.
 */
export function createCopyListener(d: Deps) {
  let held = false
  let busy = false
  /** Counter at the last read: if it hasn't changed, there is nothing new on the clipboard. */
  let seen = -1
  /** The last text, only to tell in the log that the game gave the same item again. */
  let shown: string | null = null
  /** Last press of each shortcut and whether its key was let go since. */
  const last = new Map<KeyAction, { at: number; free: boolean }>()
  function repeated(a: KeyAction): boolean {
    const t = d.now(), p = last.get(a), same = !!p && t - p.at < (p.free ? AGAIN_MS : HOLD_MS)
    last.set(a, { at: t, free: same && p!.free })
    return same
  }
  /** What the app's own copy key did to C and what hasn't come back through the listener yet: those aren't presses of the player. */
  let own: ('down' | 'up')[] = [], ownAt = -Infinity
  const isOwn = (what: 'down' | 'up'): boolean => { if (d.now() - ownAt > OWN_MS) own = []; if (own[0] !== what) return false; own.shift(); return true }

  /** Waits until the game has written the clipboard. Only the change counter is watched. */
  async function written(before: number): Promise<boolean> {
    for (let t = 0; t < MAX_WAIT_MS && d.counter() === before; t += STEP_MS) await d.wait(STEP_MS)
    // The game writes the clipboard in a few steps; don't read half a text
    for (let n = d.counter(), i = 0; n !== before && i < 4; i++) { await d.wait(STEP_MS); if (d.counter() === n) break; n = d.counter() }
    return d.counter() !== before
  }
  /** Is the game in front? A text box of ours may still have the keyboard, while the mouse is back in the game: then the keyboard is given back. */
  async function gameInFront(): Promise<boolean> {
    if (d.isGameFront()) return true
    d.release()
    for (let t = 0; t < FRONT_MS && !d.isGameFront(); t += STEP_MS) await d.wait(STEP_MS)
    return d.isGameFront()
  }
  /** The price key opens the item on the price screen and searches. With the setting off it only opens it: what to search for, and when, is up to the player. */
  const goal = (a: KeyAction): Go => (a === 'search' && !d.keySearch() ? 'market' : a)
  /** Where the key leads when nothing was copied: the item at hand, without a search. */
  const page = (a: KeyAction): Go => (a === 'search' ? 'market' : a)
  /** When a press copied nothing the usual way. */
  let nothingAt = -Infinity
  /** The listener has missed once that Alt went up. Then the app leaves the player's Alt alone, or it could stay up. */
  let deaf = false
  /** Copies the item under the mouse and shows it. If nothing was copied it says so; the old item is never shown as if it were the new one. false: nothing was sent. */
  async function fromGame(a: KeyAction): Promise<boolean> {
    const holds = d.copies(a)
    if (!holds || d.mouseOnSelf()) return false
    if (!(await gameInFront())) return false
    const other = d.now() - nothingAt < OTHER_MS, altFirst = deaf || (holds === 'ctrl') !== other
    let sent = d.startCopy(a, altFirst), before = d.counter()
    nothingAt = -Infinity
    if (!sent) return false
    if (Array.isArray(sent)) {
      own = [...sent]; ownAt = d.now()
      try {
        await d.wait(ALT_MS)
        for (let t = 0; t < HEAR_MS && d.unheard(); t += STEP_MS) await d.wait(STEP_MS)
        if (d.unheard()) { deaf = true; d.onAction(page(a)); d.onMissed('late'); d.log(`key ${a}: no C sent, the listener didn't notice that Alt was let go`); return true }
        before = d.counter(); sent = d.tapCopy(a)
        if (Array.isArray(sent)) {
          own.push(...sent); ownAt = d.now()
          await d.wait(STEP_MS)
          while (d.counter() === before && d.holding(a) && d.now() - ownAt < HELD_MS) await d.wait(STEP_MS)
        }
      } finally { d.letGo() }
      await d.wait(STEP_MS); d.letGo(true)
    }
    if (!Array.isArray(sent)) {
      d.onAction(page(a))
      d.onMissed(sent ?? 'away')
      d.log(`key ${a}: no C sent, ${sent === 'click' ? 'a mouse button was down' : sent ? `${sent === 'ctrl' ? 'Ctrl' : 'Alt'} wasn't down anymore` : "the game wasn't in front anymore"}`)
      return true
    }
    const keys = holds === 'ctrl' ? 'Alt+C' : 'Ctrl+C'
    const copied = await written(before)
    // If the game was stuck for a moment, it got all of it at once and may have missed that the key was let go
    d.letGo(true)
    if (copied) {
      const ms = Math.round(d.now() - ownAt), again = await take(true, goal(a))
      d.log(`key ${a}: ${keys} sent once, clipboard read once, ${ms} ms, Alt ${altFirst ? 'was down first' : 'came with C'}${again ? ', the same item as before' : ''}`)
    } else {
      if (!other) nothingAt = d.now()
      // The picture comes first: once the window is open the game may take the description away
      const looks = a === 'search' && d.looks(), read = looks && (await d.onLook(goal(a)))
      if (!read) { d.onAction(page(a)); d.onMissed(looks ? 'unread' : 'none') }
      d.log(`key ${a}: ${keys} sent once, the game copied nothing, Alt ${altFirst ? 'was down first' : 'came with C'}${looks ? `; one picture of the game window, ${read ? 'a support gem was read' : 'no support gem on it'}` : ''}`)
    }
    return true
  }

  /** Reads the clipboard, once, and shows what is on it. true: the same text as the last time. */
  async function take(asked: boolean, then: Go | null): Promise<boolean> {
    seen = d.counter()
    const text = await d.readText(), again = text === shown
    shown = text
    d.onItemText(text, asked, then)
    return again
  }
  async function readOnce(asked: boolean, then: Go | null = null, tell = asked): Promise<string> {
    if (d.counter() === seen) { if (then) d.onAction(then); if (tell && !d.mouseOnSelf()) d.onMissed('same'); return 'nothing new on the clipboard' }
    return `clipboard read once${(await take(asked, then)) ? ', the same item as before' : ''}`
  }

  /** The picture keys: the clipboard isn't read; with the game in front, one press is one picture. While the prices are shown they take them away. */
  function shoot(a: PictureKey): void {
    const inGame = d.isGameFront()
    if (d.closes(a, inGame)) { d.unlabel(); d.log(`key ${a}: taken away`); return }
    if (!inGame) { d.log(`key ${a}: ignored (the game is not in front)`); return }
    d.log(`key ${a}: asked for one picture of the game window`)
    d.onShoot(a)
  }

  let homeAt = -Infinity
  /** The hideout key: the window, the clipboard and the searches have nothing to do with it. */
  async function home(a: KeyAction): Promise<void> {
    if (busy || d.now() - homeAt < HOME_MS) { d.log(`key ${a}: ignored (${busy ? 'the last press is still running' : 'only just sent'})`); return }
    busy = true
    try {
      if (!(await gameInFront())) { d.log(`key ${a}: nothing sent, the game is not in front`); return }
      for (let t = 0; t < LET_GO_MS && !d.letGoOf(a); t += STEP_MS) await d.wait(STEP_MS)
      if (!d.letGoOf(a)) { d.log(`key ${a}: nothing sent, the keys were still held`); return }
      const sent = d.goHome(a)
      if (sent) homeAt = d.now()
      d.log(`key ${a}: ${sent ? 'the chat command was sent once' : 'the chat command could not be sent'}`)
    } finally { busy = false }
  }

  /** A key the user picked: at most one read of the clipboard, then the window. Only "toggle" hides it: pressing a key twice because nothing seemed to happen must not close anything. */
  async function act(a: KeyAction): Promise<void> {
    if (busy || !(d.isGameFront() || d.isSelfFront())) return
    busy = true
    try {
      if (a === 'toggle' && d.isVisible()) { d.hide(); d.log(`key ${a}: hidden`); return }
      if (a === 'toggle' || a === 'prices' || a === 'find' || a === 'temple') d.log(`key ${a}: clipboard not read`)
      else if (!(await fromGame(a))) d.log(`key ${a}: ${await readOnce(true, goal(a))}`)
      if (a === 'prices' || a === 'find' || a === 'temple') d.onAction(a)
      d.open()
    } finally { busy = false }
  }

  /** The player pressed the game's own copy key: Ctrl+C, or Ctrl+Alt+C. */
  async function pressed(e: Pick<KeyEvent, 'altKey'>): Promise<void> {
    const keys = e.altKey ? 'Ctrl+Alt+C' : 'Ctrl+C'
    if (busy || !d.isGameFront()) {
      const self = !busy && d.isSelfFront()
      d.log(`${keys}: ignored (${busy ? 'the last press is still running' : self ? 'the keyboard was in this window' : 'the game is not in front'})`)
      if (!busy && e.altKey && d.isVisible()) { if (self) d.release(); d.onMissed(self ? 'self' : 'away') }
      return
    }
    if (!e.altKey && !d.isVisible() && !d.openOnCopy()) { d.log(`${keys}: window closed, clipboard not read`); return }
    busy = true
    let missed = false
    try {
      missed = !(await written(d.counter())) && e.altKey
      d.log(`${keys}: ${await readOnce(e.altKey, e.altKey && !missed ? d.copyThen() : null, e.altKey && !missed)}`)
      if (missed) d.onMissed('empty') // after the read: even if an old item still on the clipboard comes on screen, the warning shouldn't be cleared
      if (e.altKey) d.open()
    } finally {
      busy = false
    }
  }

  return {
    async keydown(e: KeyEvent): Promise<void> {
      if (e.keycode !== d.keyC || isOwn('down') || held) return
      held = true
      if (!e.shiftKey && e.ctrlKey) await pressed(e)
    },
    /** The shortcut registered in Windows reported it. Repeats from holding a key down don't count. */
    async press(a: KeyAction): Promise<void> {
      if (repeated(a)) return
      if (takesPicture(a) && (a !== 'temple' || d.isGameFront())) { shoot(a); return } // pressed in this window, the Temple key only opens its page
      if (a === 'home') { await home(a); return }
      if (a === 'guide') { d.log(`key ${a}: clipboard not read`); d.onGuide(); return } // only its own little window
      await act(a)
    },
    /** The app itself wrote to the clipboard (a message to a seller): the next press shouldn't take that for an item and read it. */
    keyup(e: KeyEvent): void {
      if (e.keycode === d.keyC && isOwn('up')) return
      if (e.keycode === d.keyC) held = false
      for (const [a, p] of last) if (d.codeOf(a) === e.keycode) p.free = true
    },
  }
}
