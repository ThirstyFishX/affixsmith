import koffi from 'koffi'
import { homePresses, type ChatPress } from '../core/chat-presses.ts'
import { VK, beforeTap, tap, type CopyPress, type CopyVk, type Holds } from '../core/copy-presses.ts'
import { SIGN_CODES, codeOfKey } from '../core/keys.ts'
import { GAME_TITLE, foregroundTitle } from './foreground.ts'

/**
 * The only place where the app sends something to the game. There are two such things, each once per press of the player:
 *  - what is missing of the game's copy key, Ctrl+Alt+C, right after the price key: Alt+C if the player holds Ctrl, Ctrl+C if they hold Alt.
 *    It can be switched off.
 *  - "/hideout" in the chat, for the hideout key. That key is empty until the player picks one.
 * Ctrl+click buys and moves items. So the app presses Ctrl only for a price key with Alt that the player has picked in the settings, only while
 * they hold that Alt and no mouse button, and lets go of it as soon as the game has copied (copy-presses.ts, copy-listener.ts). Their Alt is let go for a moment before that, so that the
 * game puts the description of the item away.
 * GGG's rule for that (pathofexile.com/developer/docs, "macros"): started by hand, one function, one action in the game, and a chat command
 * counts as one. So there is no timer, no repeat, no second command and no mouse click (copy-listener.ts calls both).
 */
const user32 = koffi.load('user32.dll')
const SendInput = user32.func('uint32_t __stdcall SendInput(uint32_t count, const void* inputs, int size)')
const GetAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int key)')
const MapVirtualKeyW = user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t type)')

/** What this keyboard writes with the keys for signs, by key code. Asked from Windows; nothing is pressed. 'tr': only a Turkish keyboard has an i there, and its capital has a dot. */
export const signsOf = (): Record<number, string> => Object.fromEntries(SIGN_CODES.flatMap((code) => { const c = MapVirtualKeyW(code, 2) & 0xffff; return c > 32 ? [[code, String.fromCharCode(c).toLocaleUpperCase('tr')]] : [] }))

const SIZE = 40, KEYBOARD = 1, KEYUP = 2, UNICODE = 4
/** Mouse buttons: left, right, middle. Only asked about, never pressed. */
const BUTTONS = [1, 2, 4]
/** With one of these down, Enter and the letters mean something else: Ctrl+Enter answers the last whisper, Alt+Enter changes the window. The last two are the Windows keys. */
const MODIFIERS = [VK.ctrl, VK.alt, VK.shift, 0x5b, 0x5c]
/** The Alt key on the right. Only asked about: what the app sends is the one on the left, so it can't let go of this one. */
const RIGHT_ALT = 0xa5
/** Is the key down at this moment. Only asked for Ctrl, Alt, Shift, the Windows keys, C, the key of the shortcut and the mouse buttons, right after the player's press. */
const down = (vk: number): boolean => GetAsyncKeyState(vk) < 0

function send(list: readonly (CopyPress | ChatPress)[]): number {
  const inputs = Buffer.alloc(SIZE * list.length)
  list.forEach((p, i) => {
    inputs.writeUInt32LE(KEYBOARD, SIZE * i)
    inputs.writeUInt16LE(p.vk, SIZE * i + 8)
    const char = 'char' in p ? p.char : 0
    inputs.writeUInt16LE(char || MapVirtualKeyW(p.vk, 0), SIZE * i + 10)
    inputs.writeUInt32LE((p.up ? KEYUP : 0) | (char ? UNICODE : 0), SIZE * i + 12)
  })
  return SendInput(list.length, inputs, SIZE)
}
/** The key that is down because of us. */
let ours: CopyVk | null = null
/** The player's own Alt: up because of us, and back again. Windows only knows what it was told last, so whether they still hold it is seen from how often the key went up since: once was us, a second time was them. */
let lifted = false, back = false, ups = 0
/** The left Alt key went up, by us or by the player. */
export const altWentUp = (): void => { ups++ }
/** The app has let go of Alt, and the keyboard listener hasn't told about it yet: until then nobody knows whether the player still holds it. */
export const unheard = (): boolean => lifted && ups === 0
const holdsKey = (vk: CopyVk): boolean => (vk === VK.alt && lifted ? ups === 1 && (!back || down(vk)) : down(vk))

/** What happened to the C key, so the listener doesn't take it for a press of the player. Nothing was sent: 'ctrl' or 'alt' if the player isn't holding that key (anymore), 'click' if a mouse button is down, null if the game isn't in front. */
export type Sent = ('down' | 'up')[] | 'ctrl' | 'alt' | 'click' | null
function sendCopy(make: (held: ReadonlySet<CopyVk>) => CopyPress[], holds: Holds, shortcutUsesC: boolean): Sent {
  if (foregroundTitle() !== GAME_TITLE) return null
  if (!holdsKey(holds === 'ctrl' ? VK.ctrl : VK.alt)) return holds
  if (holds === 'alt' && BUTTONS.some(down)) return 'click'
  const held = new Set(Object.values(VK).filter(down))
  if (shortcutUsesC) held.add(VK.c)
  const list = make(held), sent = list.length && send(list), added = list.find((p) => !p.up && p.vk !== VK.c && !(p.vk === VK.alt && lifted))
  if (sent && added) ours = added.vk
  if (sent) { if (lifted) back = true; else lifted = list.some((p) => p.up && p.vk === VK.alt) }
  if (sent === list.length) return list.filter((p) => p.vk === VK.c).map((p) => (p.up ? 'up' : 'down'))
  letGo()
  return null
}
/** The copy key in two halves, a moment apart. Both ask again whether the game is in front and the player holds their key. altFirst: Alt is down in between (copy-presses.ts). */
export const startCopy = (holds: Holds, shortcutUsesC: boolean, altFirst: boolean): Sent => { ours = null; lifted = back = false; ups = 0; return sendCopy((held) => beforeTap(held, altFirst || down(RIGHT_ALT)), holds, shortcutUsesC) }
export const tapCopy = (holds: Holds): Sent => sendCopy((held) => tap(held, holds), holds, false)
/**
 * Lets go of the key added above. The listener calls it a moment later: the game can miss a key that goes down and up at the same instant,
 * and would think it is still held. With Ctrl that would turn the next click into buying, so the listener calls this again a moment later and once
 * more when the game has shown that it is done. That changes nothing if the game saw the first. If the key is down by then, it's the player's own.
 * Their own Alt ends up the way they hold it: down again if no C was sent, and up if they let go of it just before it came back.
 */
export function letGo(again = false): void {
  const list: CopyPress[] = ours && !(again && down(ours)) ? [{ vk: ours, up: true }] : []
  if (lifted && !back && ups === 1 && foregroundTitle() === GAME_TITLE) { list.push({ vk: VK.alt, up: false }); back = true }
  else if (back && ups > 1 && down(VK.alt)) list.push({ vk: VK.alt, up: true })
  if (list.length) send(list)
}
/** Is the player still holding their part of the shortcut. */
export const holding = (holds: Holds): boolean => holdsKey(holds === 'ctrl' ? VK.ctrl : VK.alt)

/** The player has let go of the shortcut: neither its key nor Ctrl, Alt, Shift or a Windows key is down. */
export const letGoOf = (keys: string): boolean => { const own = codeOfKey(keys); return own !== null && ![...MODIFIERS, own].some(down) }
/** Sends "/hideout" in the chat, in one piece, so that nothing the player presses gets in between. false: nothing was sent, because the game isn't in front or the shortcut is still held. */
export function goHome(keys: string): boolean {
  if (foregroundTitle() !== GAME_TITLE || !letGoOf(keys)) return false
  const list = homePresses()
  return send(list) === list.length
}
