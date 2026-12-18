import type { KeyAction } from '../core/keys.ts'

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
  /** Asks for a single picture of the game window; the window opens once it is taken. */
  onShoot: () => void
  /** The keyboard was left in our window: give it back. */
  release: () => void
  /** Ctrl+Alt+C brought no new item; the old one stays on screen, so the reason is shown. */
  onMissed: (why: Missed) => void
  open: () => void
  hide: () => void
  /** Only writes what happened, never the contents of the clipboard. */
  log: (what: string) => void
}

/** self: our window had the keyboard when the key was pressed; away: another program had it; empty: the game copied nothing; same: the window opened but there is no new copy. */
export type Missed = 'self' | 'away' | 'empty' | 'same'

const STEP_MS = 15
const MAX_WAIT_MS = 400
/** The same press of Alt+C can arrive in two ways (passive listener + Windows shortcut); a second one within this time doesn't count. */
const SAME_PRESS_MS = 300
/** While a key is held down, the Windows shortcut can repeat after about half a second. */
const REPEAT_MS = 600

/**
 * Listens to the keys the player presses:
 *  - Alt+C: opens the window with the item on the clipboard; says so if there is no new copy. It never hides the window,
 *  - Ctrl+Alt+C: the game copies the item, the window opens with the same press,
 *  - Ctrl+C: updates the item if the window is already open (or the setting is on),
 *  - the other keys the user picked (core/keys.ts): open the window on that tab; only "toggle" hides it.
 * GGG's rule: the clipboard may be read at most once for every key press made by hand. That's why
 *  - repeats from holding a key down are ignored,
 *  - until the game has written the text only the change counter is watched, not the contents, and then it is read once,
 *  - the clipboard is never read while neither the game nor this window is in front.
 */
export function createCopyListener(d: Deps) {
  let held = false
  let busy = false
  /** Counter at the last read: if it hasn't changed, there is nothing new on the clipboard. */
  let seen = -1
  const lastAt = new Map<KeyAction, number>()
  const samePress = (within: number, a: KeyAction = 'open'): boolean => { const t = d.now(), same = t - (lastAt.get(a) ?? -Infinity) < within; lastAt.set(a, t); return same }

  async function readOnce(asked: boolean, then: KeyAction | null = null, tell = asked): Promise<string> {
    if (d.counter() === seen) { if (then) d.onAction(then); if (tell && (!then || then === 'search' || then === 'market')) d.onMissed('same'); return 'nothing new on the clipboard' }
    seen = d.counter()
    d.onItemText(await d.readText(), asked, then)
    return 'clipboard read once'
  }

  /** Runeshape key: the clipboard isn't read; with the game in front, one press is one picture. */
  function shoot(): void {
    if (!d.isGameFront()) { d.log('key runes: ignored (the game is not in front)'); return }
    d.log('key runes: asked for one picture of the game window')
    d.onShoot()
  }

  /** A key the user picked: at most one read of the clipboard, then the window. Only "toggle" hides it: pressing a key twice because nothing seemed to happen must not close anything. */
  async function act(a: KeyAction): Promise<void> {
    if (busy || !(d.isGameFront() || d.isSelfFront())) return
    busy = true
    try {
      if (a === 'toggle' && d.isVisible()) { d.hide(); d.log(`key ${a}: hidden`); return }
      d.log(`key ${a}: ${a === 'toggle' || a === 'prices' ? 'clipboard not read' : await readOnce(true, a)}`)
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
      if (e.ctrlKey) {
        const before = d.counter()
        for (let t = 0; t < MAX_WAIT_MS && d.counter() === before; t += STEP_MS) await d.wait(STEP_MS)
        // The game writes the clipboard in a few steps; don't read half a text
        for (let n = d.counter(), i = 0; n !== before && i < 4; i++) { await d.wait(STEP_MS); if (d.counter() === n) break; n = d.counter() }
        missed = e.altKey && d.counter() === before
      }
      d.log(`${keys}: ${await readOnce(e.altKey, e.ctrlKey && e.altKey && !missed ? d.copyThen() : null, e.altKey && !missed)}`)
      if (missed) d.onMissed('empty') // after the read: even if an old item still on the clipboard comes on screen, the warning shouldn't be cleared
      if (e.altKey) d.open()
    } finally {
      busy = false
    }
  }

  return {
    async keydown(e: KeyEvent): Promise<void> {
      if (e.keycode !== d.keyC || held) return
      held = true
      if (e.shiftKey || !(e.ctrlKey || e.altKey)) return
      if (!e.ctrlKey && (!d.altCOpens() || samePress(SAME_PRESS_MS))) return
      await pressed(e)
    },
    /** The shortcut registered in Windows reported it. For "open" the same press can also come from the listener; repeats from holding a key down don't count. */
    async press(a: KeyAction): Promise<void> {
      if ((a === 'open' && held) || samePress(REPEAT_MS, a)) return
      if (a === 'runes') { shoot(); return }
      await (a === 'open' ? pressed({ ctrlKey: false, altKey: true }) : act(a))
    },
    /** The app itself wrote to the clipboard (a message to a seller): the next press shouldn't take that for an item and read it. */
    skip(): void { seen = d.counter() },
    keyup(e: KeyEvent): void {
      if (e.keycode === d.keyC) held = false
    },
  }
}
