/**
 * Windows key codes of everything the app may press in the game. Ctrl isn't here on purpose: Ctrl+click buys in a shop and moves an item
 * in the stash, so a Ctrl of ours that the game sees for a moment too long could turn the player's next click into that.
 */
export const VK = { shift: 0x10, alt: 0x12, c: 0x43 } as const
export type CopyVk = (typeof VK)[keyof typeof VK]
export interface CopyPress { vk: CopyVk; up: boolean }

/**
 * Together these two complete the game's own copy key, Ctrl+Alt+C, once. The player holds Ctrl; the app adds Alt if it isn't down, and taps C.
 * Shift isn't part of the copy key, so it's let go first. If the shortcut itself uses C, that one is let go too, or the game would take
 * ours for a repeat. An Alt pressed here is let go by the caller right after.
 */
export function altPresses(held: ReadonlySet<CopyVk>): CopyPress[] {
  const letGo = [VK.shift, VK.c].filter((k) => held.has(k))
  return [...letGo.map((vk) => ({ vk, up: true })), ...(held.has(VK.alt) ? [] : [{ vk: VK.alt, up: false }])]
}
export const C_TAP: readonly CopyPress[] = [{ vk: VK.c, up: false }, { vk: VK.c, up: true }]
