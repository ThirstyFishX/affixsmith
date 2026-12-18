/** Windows key codes. Nothing else is ever pressed for the player. */
export const VK = { shift: 0x10, ctrl: 0x11, alt: 0x12, c: 0x43 } as const
export type CopyVk = (typeof VK)[keyof typeof VK]
export interface CopyPress { vk: CopyVk; up: boolean }

/**
 * The game's own copy key, Ctrl+Alt+C, pressed once. Keys the player is holding for the shortcut stay as they are; only what is
 * missing is added and let go again. Shift isn't part of the copy key, so it's let go first. If the shortcut itself uses C,
 * that one is let go too, or the game would take ours for a repeat.
 */
export function copyPresses(held: ReadonlySet<CopyVk>): CopyPress[] {
  const add = [VK.ctrl, VK.alt].filter((k) => !held.has(k)), let_go = [VK.shift, VK.c].filter((k) => held.has(k))
  return [...let_go.map((vk) => ({ vk, up: true })), ...add.map((vk) => ({ vk, up: false })), { vk: VK.c, up: false }, { vk: VK.c, up: true }, ...add.reverse().map((vk) => ({ vk, up: true }))]
}
