/**
 * A value that isn't what it is on every other copy, changed by a Vaal Orb for example, has the usual one behind it alone: "39(50)% reduced Spirit".
 * Written as a range without any room, "39(50-50)%", it's read like every other value.
 */
export const asRange = (copy: string): string => copy.replace(/(\d)\(([+-]?\d+(?:[.,]\d+)?)\)/g, '$1($2-$2)')

const SEP = /^\s*-{4,}\s*$/, LABEL = /^\s*[^:]{2,30}: ?\S/, SENTENCE = /[.!](?:\s|$)/

/**
 * If your character can't use an item, because its level or attributes are too low, the copy starts with a note where the name belongs: "You cannot
 * use this item. Its stats will be ignored", a line of dashes, and only then the name. Without the note it is a copy like any other.
 * No item has a sentence for a name, so the note is known by being one, whatever language the game runs in.
 */
export function withoutNote(copy: string): string {
  const lines = copy.replace(/\r/g, '').split('\n'), end = lines.findIndex((l) => SEP.test(l)), head = lines.slice(0, Math.max(0, end)), left = head.filter((l) => LABEL.test(l) || !SENTENCE.test(l.trim()))
  if (left.length === head.length || !LABEL.test(left.find((l) => l.trim()) ?? '')) return copy
  return [...left, ...lines.slice(left.some((l) => l.trim() && !LABEL.test(l)) ? end : end + 1)].join('\n')
}
