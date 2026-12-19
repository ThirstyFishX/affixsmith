import koffi from 'koffi'
import { VK, copyPresses, type CopyPress, type CopyVk } from '../core/copy-presses.ts'
import { GAME_TITLE, foregroundTitle } from './foreground.ts'

/**
 * The only place where the app sends something to the game: Alt+C, once, right after the player pressed the price key, which has Ctrl in it. With the
 * player's own Ctrl that is the game's copy key. The app itself never presses Ctrl: without the player's, nothing is sent.
 * GGG's rule for that (pathofexile.com/developer/docs, "macros"): started by hand, one function, one action in the game. So there is no
 * timer, no repeat, no second key and no mouse click, and the player can switch it off in the settings (copy-listener.ts calls it).
 */
const user32 = koffi.load('user32.dll')
const SendInput = user32.func('uint32_t __stdcall SendInput(uint32_t count, const void* inputs, int size)')
const GetAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int key)')
const MapVirtualKeyW = user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t type)')

const SIZE = 40, KEYBOARD = 1, KEYUP = 2
/** Only asked about, never pressed. */
const CTRL = 0x11
/** Is the key down at this moment. Only asked for Ctrl, Alt, Shift and C, right after the player's press. */
const down = (vk: CopyVk | typeof CTRL): boolean => GetAsyncKeyState(vk) < 0

function send(list: CopyPress[]): number {
  const inputs = Buffer.alloc(SIZE * list.length)
  list.forEach((p, i) => {
    inputs.writeUInt32LE(KEYBOARD, SIZE * i)
    inputs.writeUInt16LE(p.vk, SIZE * i + 8)
    inputs.writeUInt16LE(MapVirtualKeyW(p.vk, 0), SIZE * i + 10)
    inputs.writeUInt32LE(p.up ? KEYUP : 0, SIZE * i + 12)
  })
  return SendInput(list.length, inputs, SIZE)
}
/** Alt is down because of us. */
let ours = false

/** Returns what happened to the C key, so the listener doesn't take it for a press of the player. Nothing was sent: 'ctrl' if the player isn't holding Ctrl (anymore), null if the game isn't in front. */
export function pressCopy(shortcutUsesC: boolean): ('down' | 'up')[] | 'ctrl' | null {
  if (foregroundTitle() !== GAME_TITLE) return null
  if (!down(CTRL)) return 'ctrl'
  const held = new Set(Object.values(VK).filter(down))
  if (shortcutUsesC) held.add(VK.c)
  const list = copyPresses(held), sent = send(list)
  ours = sent > 0 && !held.has(VK.alt)
  if (sent === list.length) return list.filter((p) => p.vk === VK.c).map((p) => (p.up ? 'up' : 'down'))
  letAltGo()
  return null
}
/** Lets go of the Alt pressed above. The listener calls it a moment later: the game can miss a key that goes down and up at the same instant, and would think it is still held. */
export function letAltGo(): void {
  if (!ours) return
  ours = false
  send([{ vk: VK.alt, up: true }])
}
