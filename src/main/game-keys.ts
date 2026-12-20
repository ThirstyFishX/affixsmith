import koffi from 'koffi'
import { homePresses, type ChatPress } from '../core/chat-presses.ts'
import { VK, beforeTap, tap, type CopyPress, type CopyVk, type Holds } from '../core/copy-presses.ts'
import { codeOfKey } from '../core/keys.ts'
import { GAME_TITLE, foregroundTitle } from './foreground.ts'

/**
 * The only place where the app sends something to the game. There are two such things, each once per press of the player:
 *  - what is missing of the game's copy key, Ctrl+Alt+C, right after the price key: Alt+C if the player holds Ctrl, Ctrl+C if they hold Alt.
 *    It can be switched off.
 *  - "/hideout" in the chat, for the hideout key. That key is empty until the player picks one.
 * Ctrl+click buys and moves items. So the app presses Ctrl only for a price key with Alt that the player has picked in the settings, only while
 * they hold that Alt and no mouse button, and lets go of it as soon as the game has copied (copy-presses.ts, copy-listener.ts).
 * GGG's rule for that (pathofexile.com/developer/docs, "macros"): started by hand, one function, one action in the game, and a chat command
 * counts as one. So there is no timer, no repeat, no second command and no mouse click (copy-listener.ts calls both).
 */
const user32 = koffi.load('user32.dll')
const SendInput = user32.func('uint32_t __stdcall SendInput(uint32_t count, const void* inputs, int size)')
const GetAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int key)')
const MapVirtualKeyW = user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t type)')

const SIZE = 40, KEYBOARD = 1, KEYUP = 2, UNICODE = 4
/** Mouse buttons: left, right, middle. Only asked about, never pressed. */
const BUTTONS = [1, 2, 4]
/** With one of these down, Enter and the letters mean something else: Ctrl+Enter answers the last whisper, Alt+Enter changes the window. The last two are the Windows keys. */
const MODIFIERS = [VK.ctrl, VK.alt, VK.shift, 0x5b, 0x5c]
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

/** What happened to the C key, so the listener doesn't take it for a press of the player. Nothing was sent: 'ctrl' or 'alt' if the player isn't holding that key (anymore), 'click' if a mouse button is down, null if the game isn't in front. */
export type Sent = ('down' | 'up')[] | 'ctrl' | 'alt' | 'click' | null
function sendCopy(make: typeof tap, holds: Holds, shortcutUsesC: boolean): Sent {
  if (foregroundTitle() !== GAME_TITLE) return null
  if (!down(holds === 'ctrl' ? VK.ctrl : VK.alt)) return holds
  if (holds === 'alt' && BUTTONS.some(down)) return 'click'
  const held = new Set(Object.values(VK).filter(down))
  if (shortcutUsesC) held.add(VK.c)
  const list = make(held, holds), sent = list.length && send(list), added = list.find((p) => !p.up && p.vk !== VK.c)
  if (sent && added) ours = added.vk
  if (sent === list.length) return list.filter((p) => p.vk === VK.c).map((p) => (p.up ? 'up' : 'down'))
  letGo()
  return null
}
/** The copy key in two halves, a moment apart. Both ask again whether the game is in front and the player holds their key. */
export const startCopy = (holds: Holds, shortcutUsesC: boolean): Sent => { ours = null; return sendCopy(beforeTap, holds, shortcutUsesC) }
export const tapCopy = (holds: Holds): Sent => sendCopy(tap, holds, false)
/**
 * Lets go of the key added above. The listener calls it a moment later: the game can miss a key that goes down and up at the same instant,
 * and would think it is still held. With Ctrl that would turn the next click into buying, so the listener calls this again a moment later and once
 * more when the game has shown that it is done. That changes nothing if the game saw the first. If the key is down by then, it's the player's own.
 */
export function letGo(again = false): void {
  if (ours && !(again && down(ours))) send([{ vk: ours, up: true }])
}
/** Is the player still holding their part of the shortcut. */
export const holding = (holds: Holds): boolean => down(holds === 'ctrl' ? VK.ctrl : VK.alt)

/** The player has let go of the shortcut: neither its key nor Ctrl, Alt, Shift or a Windows key is down. */
export const letGoOf = (keys: string): boolean => { const own = codeOfKey(keys); return own !== null && ![...MODIFIERS, own].some(down) }
/** Sends "/hideout" in the chat, in one piece, so that nothing the player presses gets in between. false: nothing was sent, because the game isn't in front or the shortcut is still held. */
export function goHome(keys: string): boolean {
  if (foregroundTitle() !== GAME_TITLE || !letGoOf(keys)) return false
  const list = homePresses()
  return send(list) === list.length
}
