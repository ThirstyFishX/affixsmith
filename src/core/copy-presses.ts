/** Windows key codes of everything the app may press in the game, apart from the chat command (chat-presses.ts). */
export const VK = { shift: 0x10, ctrl: 0x11, alt: 0x12, c: 0x43 } as const
export type CopyVk = (typeof VK)[keyof typeof VK]
export interface CopyPress { vk: CopyVk; up: boolean }

/** What the player holds for the price key: Ctrl, then the app adds Alt; or Alt, then the app adds Ctrl. */
export type Holds = 'ctrl' | 'alt'
/**
 * Together these two complete the game's own copy key, Ctrl+Alt+C, once. The caller lets go of the added key a moment later.
 * First: Shift isn't part of the copy key, so it's let go. If the shortcut itself uses C, that one is let go too, or the game would take
 * ours for a repeat. With Ctrl held by the player, Alt goes down here.
 */
export function beforeTap(held: ReadonlySet<CopyVk>, holds: Holds): CopyPress[] {
  const letGo = [VK.shift, VK.c].filter((k) => held.has(k))
  return [...letGo.map((vk) => ({ vk, up: true })), ...(holds === 'ctrl' && !held.has(VK.alt) ? [{ vk: VK.alt, up: false }] : [])]
}
/**
 * Second: C. Ctrl+click buys in a shop and moves an item in the stash, so Ctrl goes down only here, at the last moment, and only for a price
 * key with Alt that the player has picked. Their Alt is down then too. What Ctrl+Alt+click does in a shop isn't known for sure, so nothing is sent while a mouse button is down.
 */
export const tap = (held: ReadonlySet<CopyVk>, holds: Holds): CopyPress[] =>
  [...(holds === 'alt' && !held.has(VK.ctrl) ? [{ vk: VK.ctrl, up: false }] : []), { vk: VK.c, up: false }, { vk: VK.c, up: true }]
