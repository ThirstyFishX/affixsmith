import { UiohookKey } from 'uiohook-napi'

/** Names that differ between Electron's shortcuts and the key listener. The rest are the same in both. */
const OTHER: Record<string, keyof typeof UiohookKey> = {
  Left: 'ArrowLeft', Up: 'ArrowUp', Right: 'ArrowRight', Down: 'ArrowDown',
  nummult: 'NumpadMultiply', numadd: 'NumpadAdd', numsub: 'NumpadSubtract', numdec: 'NumpadDecimal', numdiv: 'NumpadDivide',
  ';': 'Semicolon', '=': 'Equal', ',': 'Comma', '-': 'Minus', '.': 'Period', '/': 'Slash', '`': 'Backquote', '[': 'BracketLeft', '\\': 'Backslash', ']': 'BracketRight', "'": 'Quote',
}
/** The code the key listener reports for a key name used in shortcuts; null if it doesn't know the key. */
export const hookCode = (key: string): number | null =>
  (UiohookKey as Record<string, number>)[OTHER[key] ?? (/^num\d$/.test(key) ? `Numpad${key[3]}` : key)] ?? null
