import koffi from 'koffi'

/**
 * Only a few things are asked from the window manager: the title and place of the window in front, the title of the window that was
 * clicked, whether there is a window with the game's title, and the change counter of the clipboard.
 * The game's process isn't touched (no OpenProcess, no memory reading). What the app can press in the game is in game-keys.ts.
 */
const user32 = koffi.load('user32.dll')
const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()')
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(uintptr_t hWnd, _Out_ uint16_t* text, int max)')
const FindWindowW = user32.func('uintptr_t __stdcall FindWindowW(str16 cls, str16 title)')
const GetClipboardSequenceNumber = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()')

export const GAME_TITLE = 'Path of Exile 2'

function titleOf(id: number | bigint): string {
  const buf = Buffer.alloc(512)
  const n = GetWindowTextW(id, buf, 256)
  return buf.toString('utf16le', 0, n * 2)
}
export const foregroundTitle = (): string => titleOf(GetForegroundWindow())
koffi.struct('POINT', { x: 'int32_t', y: 'int32_t' })
const WindowFromPoint = user32.func('uintptr_t __stdcall WindowFromPoint(POINT at)')
const GetAncestor = user32.func('uintptr_t __stdcall GetAncestor(uintptr_t hWnd, uint32_t flags)')
const GA_ROOT = 2
/** Title of the window at a place on the screen, in pixels; empty if there is none. Windows that let clicks through, like the labels over the game, don't count. */
export const titleAt = (x: number, y: number): string => { const w = WindowFromPoint({ x, y }); return Number(w) ? titleOf(GetAncestor(w, GA_ROOT)) : '' }
/** Is there a window with the game's title, in front or not? New versions of the app wait until there is none. Asked from the window manager, not from the game. */
export const gameOpen = (): boolean => Number(FindWindowW(null, GAME_TITLE)) !== 0
/** Number of the front window if it is the game. Nothing is sent to that window; the number is only used to ask Windows for a picture of it. */
export const gameWindow = (): string | null => (foregroundTitle() === GAME_TITLE ? String(GetForegroundWindow()) : null)
const DwmGetWindowAttribute = koffi.load('dwmapi.dll').func('int __stdcall DwmGetWindowAttribute(uintptr_t hWnd, uint32_t attribute, _Out_ int32_t* value, uint32_t size)')
const EXTENDED_FRAME_BOUNDS = 9
/** Where that window is on the screen, in pixels, so that prices can be written next to its rows. Asked from the window manager, not from the game. */
export function boundsOf(id: string): { x: number; y: number; width: number; height: number } | null {
  const r = Buffer.alloc(16)
  if (DwmGetWindowAttribute(BigInt(id), EXTENDED_FRAME_BOUNDS, r, 16) !== 0) return null
  const [x, y, right, bottom] = [0, 4, 8, 12].map((i) => r.readInt32LE(i)) as [number, number, number, number]
  return right - x > 200 && bottom - y > 200 ? { x, y, width: right - x, height: bottom - y } : null
}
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
