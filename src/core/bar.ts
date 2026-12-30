/** What can have a button of its own at the top of the window. Nothing has one until the player adds it: the menu behind the + opens all of them. */
export const TOOLS = ['market', 'find', 'craft', 'prices', 'stash', 'army', 'temple', 'loot', 'read'] as const
export type Tool = (typeof TOOLS)[number]

/** The buttons the player has added, in the order they were added. Anything else in the text is left out. */
export function readBar(text: string | null): Tool[] {
  try { const l: unknown = JSON.parse(text ?? '[]'); return Array.isArray(l) ? [...new Set(l)].filter((x): x is Tool => (TOOLS as readonly unknown[]).includes(x)) : [] } catch { return [] }
}
/** Adds a button at the end, or takes it away. */
export const switchTool = (bar: readonly Tool[], t: Tool): Tool[] => (bar.includes(t) ? bar.filter((x) => x !== t) : [...bar, t])
