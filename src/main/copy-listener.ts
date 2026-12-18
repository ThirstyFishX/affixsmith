import { takesPicture, type KeyAction, type PictureKey } from '../core/keys.ts'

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
  /** Should this listener treat Alt+C as "show the item" too; no if the user picked another key. */
  altCOpens: () => boolean
  /** What to do when Ctrl+Alt+C brings in a new item; null: just show it. */
  copyThen: () => KeyAction | null
  /** asked: the player wanted the window; if there is no item, the reason has to be shown too. then: what to do after the item is read. */
  onItemText: (text: string, asked: boolean, then: KeyAction | null) => void
  /** Nothing new on the clipboard; use the item at hand. */
  onAction: (a: KeyAction) => void
  /** The key copies the item under the mouse itself: the setting is on and the key has Ctrl in it. */
  copies: (a: KeyAction) => boolean
  /** Completes the game's copy key once, for the item under the mouse. Returns what that did to the C key; 'ctrl': the player had let go of Ctrl already, so nothing was sent; null: it couldn't be sent. */
  pressCopy: (a: KeyAction) => ('down' | 'up')[] | 'ctrl' | null
  /** Lets go of the Alt that pressCopy added. */
  letGo: () => void
  /** The mouse is on our own window: the item at hand is meant, not one in the game. */
  mouseOnSelf: () => boolean
  /** Code of the key that belongs to the shortcut (without Ctrl, Alt, Shift); null if it isn't known. */
  codeOf: (a: KeyAction) => number | null
  /** Asks for a single picture of the game window. */
  onShoot: (a: PictureKey) => void
  /** Shows or hides the campaign guide. */
  onGuide: () => void
  /** Prices stand on top of the game. */
  labelled: () => boolean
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

/** self: our window had the keyboard when the key was pressed; away: another program had it; empty: the game copied nothing; same: the window opened but there is no new copy; none: the app pressed the copy key, but there was no item under the mouse; ctrl: Ctrl was let go before the app could copy. */
export type Missed = 'self' | 'away' | 'empty' | 'same' | 'none' | 'ctrl'

const STEP_MS = 15
const MAX_WAIT_MS = 400
/** The same press of Alt+C can arrive in two ways (passive listener + Windows shortcut); a second one within this time doesn't count. */
const SAME_PRESS_MS = 300
/** While a key is held down, the Windows shortcut repeats; the first time after one second at the latest. Until the key was let go, that isn't a new press. */
const HOLD_MS = 1100
/** After the key was let go, the next press counts almost at once: the player goes from item to item. */
const AGAIN_MS = 120
/** How long to wait for the game to come back to the front after a text box of ours had the keyboard. */
const FRONT_MS = 240
/** Key presses sent by the app itself come back through the listener within this time. */
const OWN_MS = 500

/**
 * Listens to the keys the player presses:
 *  - Alt+C: opens the window with the item on the clipboard; says so if there is no new copy. It never hides the window,
 *  - Ctrl+Alt+C: the game copies the item, the window opens with the same press,
 *  - Ctrl+C: updates the item if the window is already open (or the setting is on),
 *  - the other keys the user picked (core/keys.ts): open the window on that tab; only "toggle" hides it.
 * With the setting on, the keys with Ctrl in them copy the item under the mouse first: the app adds Alt+C to the player's Ctrl, once (copy-key.ts).
 * A key without Ctrl uses the item that was copied last. The app never presses Ctrl itself: Ctrl+click buys and moves items.
 * GGG's rules: a key press sent to the game must come from a press made by hand and do one thing, and the clipboard may be read
 * at most once for every press made by hand. That's why
 *  - one press sends one copy key; it is never sent again if the game didn't copy anything, and never by a timer,
 *  - repeats from holding a key down are ignored,
 *  - until the game has written the text only the change counter is watched, not the contents, and then it is read once,
 *  - the clipboard is never read while neither the game nor this window is in front.
 */
export function createCopyListener(d: Deps) {
  let held = false
  let busy = false
  /** Counter at the last read: if it hasn't changed, there is nothing new on the clipboard. */
  let seen = -1
  let openAt = -Infinity
  const samePress = (within: number): boolean => { const t = d.now(), same = t - openAt < within; openAt = t; return same }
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
  /** Copies the item under the mouse and shows it. If nothing was copied it says so; the old item is never searched instead. false: nothing was sent. */
  async function fromGame(a: KeyAction): Promise<boolean> {
    if (!d.copies(a) || d.mouseOnSelf()) return false
    if (!d.isGameFront()) { // a text box of ours still has the keyboard, but the mouse is back in the game
      d.release()
      for (let t = 0; t < FRONT_MS && !d.isGameFront(); t += STEP_MS) await d.wait(STEP_MS)
      if (!d.isGameFront()) return false
    }
    const before = d.counter(), sent = d.pressCopy(a)
    if (!sent) return false
    if (sent === 'ctrl') {
      if (a !== 'open') d.onAction(a === 'search' ? 'market' : a)
      d.onMissed('ctrl')
      d.log(`key ${a}: nothing sent, Ctrl wasn't down anymore`)
      return true
    }
    own = [...sent]; ownAt = d.now()
    try { await d.wait(STEP_MS) } finally { d.letGo() }
    if (await written(before)) {
      seen = d.counter()
      d.onItemText(await d.readText(), true, a === 'open' ? null : a)
      d.log(`key ${a}: Alt+C sent once, clipboard read once`)
    } else if (a === 'open' && before !== seen) d.log(`key ${a}: nothing under the mouse, ${await readOnce(true)}`) // copied by hand just before
    else {
      if (a !== 'open') d.onAction(a === 'search' ? 'market' : a)
      d.onMissed('none')
      d.log(`key ${a}: Alt+C sent once, the game copied nothing`)
    }
    return true
  }

  async function readOnce(asked: boolean, then: KeyAction | null = null, tell = asked): Promise<string> {
    if (d.counter() === seen) { if (then) d.onAction(then); if (tell && !d.mouseOnSelf() && (!then || then === 'search' || then === 'market')) d.onMissed('same'); return 'nothing new on the clipboard' }
    seen = d.counter()
    d.onItemText(await d.readText(), asked, then)
    return 'clipboard read once'
  }

  /** Runeshape and stash keys: the clipboard isn't read; with the game in front, one press is one picture. While the prices are shown they take them away. */
  function shoot(a: PictureKey): void {
    if (d.labelled()) { d.unlabel(); d.log(`key ${a}: prices hidden`); return }
    if (!d.isGameFront()) { d.log(`key ${a}: ignored (the game is not in front)`); return }
    d.log(`key ${a}: asked for one picture of the game window`)
    d.onShoot(a)
  }

  /** A key the user picked: at most one read of the clipboard, then the window. Only "toggle" hides it: pressing a key twice because nothing seemed to happen must not close anything. */
  async function act(a: KeyAction): Promise<void> {
    if (busy || !(d.isGameFront() || d.isSelfFront())) return
    busy = true
    try {
      if (a === 'toggle' && d.isVisible()) { d.hide(); d.log(`key ${a}: hidden`); return }
      if (a === 'toggle' || a === 'prices') d.log(`key ${a}: clipboard not read`)
      else if (!(await fromGame(a))) d.log(`key ${a}: ${await readOnce(true, a)}`)
      if (a === 'prices') d.onAction(a)
      d.open()
    } finally { busy = false }
  }

  async function pressed(e: Pick<KeyEvent, 'ctrlKey' | 'altKey'>): Promise<void> {
    const keys = `${e.ctrlKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}C`
    const game = d.isGameFront()
    if (busy || !(game || (d.isSelfFront() && !e.ctrlKey))) {
      const self = !busy && d.isSelfFront()
      d.log(`${keys}: ignored (${busy ? 'the last press is still running' : self ? 'the keyboard was in this window' : 'the game is not in front'})`)
      if (!busy && e.altKey && d.isVisible()) { if (self) d.release(); d.onMissed(self ? 'self' : 'away') }
      return
    }
    if (!e.altKey && !d.isVisible() && !d.openOnCopy()) { d.log(`${keys}: window closed, clipboard not read`); return }
    busy = true
    let missed = false
    try {
      if (!e.ctrlKey && (await fromGame('open'))) { d.open(); return }
      if (e.ctrlKey) missed = !(await written(d.counter())) && e.altKey
      d.log(`${keys}: ${await readOnce(e.altKey, e.ctrlKey && e.altKey && !missed ? d.copyThen() : null, e.altKey && !missed)}`)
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
      if (e.shiftKey || !(e.ctrlKey || e.altKey)) return
      if (!e.ctrlKey && (!d.altCOpens() || samePress(SAME_PRESS_MS))) return
      await pressed(e)
    },
    /** The shortcut registered in Windows reported it. For "open" the same press can also come from the listener; repeats from holding a key down don't count. */
    async press(a: KeyAction): Promise<void> {
      if (repeated(a) || (a === 'open' && (samePress(SAME_PRESS_MS) || held))) return
      if (takesPicture(a)) { shoot(a); return }
      if (a === 'guide') { d.log(`key ${a}: clipboard not read`); d.onGuide(); return } // only its own little window
      await (a === 'open' ? pressed({ ctrlKey: false, altKey: true }) : act(a))
    },
    /** The app itself wrote to the clipboard (a message to a seller): the next press shouldn't take that for an item and read it. */
    keyup(e: KeyEvent): void {
      if (e.keycode === d.keyC && isOwn('up')) return
      if (e.keycode === d.keyC) held = false
      for (const [a, p] of last) if (d.codeOf(a) === e.keycode) p.free = true
    },
  }
}
