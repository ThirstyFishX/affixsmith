import koffi from 'koffi'
import { VK, copyPresses, type CopyVk } from '../core/copy-presses.ts'
import { GAME_TITLE, foregroundTitle } from './foreground.ts'

/**
 * The only place where the app sends something to the game: its copy key, once, right after the player pressed a shortcut.
 * GGG's rule for that (pathofexile.com/developer/docs, "macros"): started by hand, one function, one action in the game. So there is no
 * timer, no repeat, no second key and no mouse click, and the player can switch it off in the settings (copy-listener.ts calls it).
 */
const user32 = koffi.load('user32.dll')
const SendInput = user32.func('uint32_t __stdcall SendInput(uint32_t count, const void* inputs, int size)')
const GetAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int key)')
const MapVirtualKeyW = user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t type)')

const SIZE = 40, KEYBOARD = 1, KEYUP = 2
/** Is the key down at this moment. Only asked for Ctrl, Alt, Shift and C, right after the player's press. */
const down = (vk: CopyVk): boolean => GetAsyncKeyState(vk) < 0

/** Returns what happened to the C key, so the listener doesn't take it for a press of the player; null: nothing was sent. */
export function pressCopy(shortcutUsesC: boolean): ('down' | 'up')[] | null {
  if (foregroundTitle() !== GAME_TITLE) return null
  const held = new Set(Object.values(VK).filter(down))
  if (shortcutUsesC) held.add(VK.c)
  const list = copyPresses(held), inputs = Buffer.alloc(SIZE * list.length)
  list.forEach((p, i) => {
    inputs.writeUInt32LE(KEYBOARD, SIZE * i)
    inputs.writeUInt16LE(p.vk, SIZE * i + 8)
    inputs.writeUInt16LE(MapVirtualKeyW(p.vk, 0), SIZE * i + 10)
    inputs.writeUInt32LE(p.up ? KEYUP : 0, SIZE * i + 12)
  })
  return SendInput(list.length, inputs, SIZE) === list.length ? list.filter((p) => p.vk === VK.c).map((p) => (p.up ? 'up' : 'down')) : null
}
