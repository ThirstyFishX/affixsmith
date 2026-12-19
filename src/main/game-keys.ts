import koffi from 'koffi'
import { homePresses, type ChatPress } from '../core/chat-presses.ts'
import { C_TAP, VK, altPresses, type CopyPress } from '../core/copy-presses.ts'
import { codeOfKey } from '../core/keys.ts'
import { GAME_TITLE, foregroundTitle } from './foreground.ts'

/**
 * The only place where the app sends something to the game. There are two such things, each once per press of the player:
 *  - Alt+C, right after the price key, which has Ctrl in it. With the player's own Ctrl that is the game's copy key. It can be switched off.
 *  - "/hideout" in the chat, for the hideout key. That key is empty until the player picks one.
 * The app itself never presses Ctrl: Ctrl+click buys and moves items.
 * GGG's rule for that (pathofexile.com/developer/docs, "macros"): started by hand, one function, one action in the game, and a chat command
 * counts as one. So there is no timer, no repeat, no second command and no mouse click (copy-listener.ts calls both).
 */
const user32 = koffi.load('user32.dll')
const SendInput = user32.func('uint32_t __stdcall SendInput(uint32_t count, const void* inputs, int size)')
const GetAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int key)')
const MapVirtualKeyW = user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t type)')

const SIZE = 40, KEYBOARD = 1, KEYUP = 2, UNICODE = 4
/** Only asked about, never pressed. */
const CTRL = 0x11
/** With one of these down, Enter and the letters mean something else: Ctrl+Enter answers the last whisper, Alt+Enter changes the window. The last two are the Windows keys. */
const MODIFIERS = [CTRL, VK.alt, VK.shift, 0x5b, 0x5c]
/** Is the key down at this moment. Only asked for Ctrl, Alt, Shift, the Windows keys, C and the key of the shortcut, right after the player's press. */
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
/** Alt is down because of us. */
let ours = false

/** Returns what happened to the C key, so the listener doesn't take it for a press of the player. Nothing was sent: 'ctrl' if the player isn't holding Ctrl (anymore), null if the game isn't in front. */
type Sent = ('down' | 'up')[] | 'ctrl' | null
function sendCopy(list: readonly CopyPress[]): Sent {
  if (foregroundTitle() !== GAME_TITLE) return null
  if (!down(CTRL)) return 'ctrl'
  const sent = list.length && send(list)
  if (sent) ours ||= list.some((p) => p.vk === VK.alt)
  if (sent === list.length) return list.filter((p) => p.vk === VK.c).map((p) => (p.up ? 'up' : 'down'))
  letAltGo()
  return null
}
/** The copy key in two halves: first Alt, then, a moment later, C. Both ask again whether the game is in front and the player holds Ctrl. */
export function pressAlt(shortcutUsesC: boolean): Sent {
  const held = new Set(Object.values(VK).filter(down))
  if (shortcutUsesC) held.add(VK.c)
  return sendCopy(altPresses(held))
}
export const pressCopy = (): Sent => sendCopy(C_TAP)
/** Lets go of the Alt pressed above. The listener calls it a moment later: the game can miss a key that goes down and up at the same instant, and would think it is still held. */
export function letAltGo(): void {
  if (!ours) return
  ours = false
  send([{ vk: VK.alt, up: true }])
}

/** The player has let go of the shortcut: neither its key nor Ctrl, Alt, Shift or a Windows key is down. */
export const letGoOf = (keys: string): boolean => { const own = codeOfKey(keys); return own !== null && ![...MODIFIERS, own].some(down) }
/** Sends "/hideout" in the chat, in one piece, so that nothing the player presses gets in between. false: nothing was sent, because the game isn't in front or the shortcut is still held. */
export function goHome(keys: string): boolean {
  if (foregroundTitle() !== GAME_TITLE || !letGoOf(keys)) return false
  const list = homePresses()
  return send(list) === list.length
}
