import koffi from 'koffi'

/**
 * Only two things are asked from the window manager: the title of the window in front and the change counter of the clipboard.
 * The game's process isn't touched (no OpenProcess, no memory reading), and no input is sent to the game (no SendInput).
 */
const user32 = koffi.load('user32.dll')
const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()')
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(uintptr_t hWnd, _Out_ uint16_t* text, int max)')
const GetClipboardSequenceNumber = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()')

export const GAME_TITLE = 'Path of Exile 2'

export function foregroundTitle(): string {
  const buf = Buffer.alloc(512)
  const n = GetWindowTextW(GetForegroundWindow(), buf, 256)
  return buf.toString('utf16le', 0, n * 2)
}
/** Number of the front window if it is the game. Nothing is sent to that window; the number is only used to ask Windows for a picture of it. */
export const gameWindow = (): string | null => (foregroundTitle() === GAME_TITLE ? String(GetForegroundWindow()) : null)
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(uintptr_t hWnd, int index)')
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(uintptr_t hWnd, int index, intptr_t value)')
const GWL_EXSTYLE = -20, WS_EX_NOACTIVATE = 0x08000000
/**
 * Only for the app's OWN window: it doesn't take the keyboard when clicked, so the game stays in front.
 * Electron's "focusable: false" isn't used; that also blocks dragging by the title bar and resizing.
 */
export function stayInactive(ownWindow: Buffer): void {
  const hwnd = ownWindow.readBigUInt64LE()
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, Number(GetWindowLongPtrW(hwnd, GWL_EXSTYLE)) | WS_EX_NOACTIVATE)
}
/** Is the app's own window really in front. Electron's isFocused can say yes while another program is in front. */
export const inFront = (ownWindow: Buffer): boolean => BigInt(GetForegroundWindow()) === ownWindow.readBigUInt64LE()
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(uintptr_t hWnd)')
let before: number | bigint = 0
/** The program that was in front before us; ones without a name (like the taskbar) aren't remembered. */
export function noteFront(own: (Buffer | undefined)[]): void {
  const h = GetForegroundWindow()
  if (foregroundTitle() && !own.some((o) => o && BigInt(h) === o.readBigUInt64LE())) before = h
}
/**
 * Gives the keyboard back to the previous program (most of the time the game) when a text box closes or the window is dropped after a drag.
 * Like Alt+Tab it only brings that window to the front and sends nothing to it. Electron's blur brings the taskbar to the front instead,
 * and then every shortcut was lost until the game was clicked.
 */
export const giveBack = (): boolean => !!before && SetForegroundWindow(before)
/** Doesn't read the clipboard; only says how many times it changed. */
export const clipboardCounter = (): number => GetClipboardSequenceNumber()
