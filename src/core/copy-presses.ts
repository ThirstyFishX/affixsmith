/** Windows key codes of everything the app may press in the game, apart from the chat command (chat-presses.ts). */
export const VK = { shift: 0x10, ctrl: 0x11, alt: 0x12, c: 0x43 } as const
export type CopyVk = (typeof VK)[keyof typeof VK]
export interface CopyPress { vk: CopyVk; up: boolean }

/** What the player holds for the price key: Ctrl, then the app adds Alt; or Alt, then the app adds Ctrl. */
export type Holds = 'ctrl' | 'alt'
/**
 * Together these two complete the game's own copy key, Ctrl+Alt+C, once. The caller lets go of the added key a moment later.
 * First: Shift isn't part of the copy key, so it's let go. If the shortcut itself uses C, that one is let go too, or the game would take
 * ours for a repeat.
 * Alt is let go as well: while it is down the game keeps the description of the item on the screen, and with the mouse on that description there is no
 * item to copy (a player found that on 26 December 2026). It comes back together with C. Only an item linked in chat needs it the other way round, with Alt
 * down for a frame or two before C: that is altFirst.
 */
export function beforeTap(held: ReadonlySet<CopyVk>, altFirst: boolean): CopyPress[] {
  const letGo = [VK.shift, VK.c, ...(altFirst ? [] : [VK.alt])].filter((k) => held.has(k))
  return [...letGo.map((vk) => ({ vk, up: true })), ...(altFirst && !held.has(VK.alt) ? [{ vk: VK.alt, up: false }] : [])]
}
/**
 * Second: Alt if it isn't down, and C. Ctrl+click buys in a shop and moves an item in the stash, so Ctrl goes down only here, at the last moment, and only for a price
 * key with Alt that the player has picked, never without Alt. What Ctrl+Alt+click does in a shop isn't known for sure, so nothing is sent while a mouse button is down.
 */
export const tap = (held: ReadonlySet<CopyVk>, holds: Holds): CopyPress[] =>
  [...(held.has(VK.alt) ? [] : [{ vk: VK.alt, up: false }]), ...(holds === 'alt' && !held.has(VK.ctrl) ? [{ vk: VK.ctrl, up: false }] : []), { vk: VK.c, up: false }, { vk: VK.c, up: true }]
