/**
 * The one thing the app can write in the game's chat: the game's own command that takes the player home. Nothing else is ever typed, and
 * nothing the player or anybody else wrote gets in here.
 */
export const HOME = '/hideout'
export const ENTER = 0x0d
/** Either Enter or one letter of the command. */
export interface ChatPress { vk: typeof ENTER | 0; /** Character code; 0 for Enter. */ char: number; up: boolean }

/**
 * Enter opens the chat, the command goes in, Enter sends it. The letters go in as text, not as keys: that way the layout of the keyboard
 * doesn't matter, Ctrl+V isn't needed, the clipboard stays as it is, and if the chat doesn't open they can't set off a skill or open a panel.
 */
export const homePresses = (): ChatPress[] => {
  const tap = (vk: typeof ENTER | 0, char = 0): ChatPress[] => [{ vk, char, up: false }, { vk, char, up: true }]
  return [...tap(ENTER), ...[...HOME].flatMap((c) => tap(0, c.charCodeAt(0))), ...tap(ENTER)]
}
