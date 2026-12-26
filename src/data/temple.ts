import { ASIDE, KINDS, roomsOf } from '../core/temple/rooms.ts'
import type { TempleKind } from '../core/types.ts'

const ONE = roomsOf(undefined), plain = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
/** The words of a line without its numbers: the same effect at another tier. */
const words = (s: string) => s.replace(/[\d.]+/g, '#')
/**
 * The rooms on poe2db's page of Atziri's Temple: every kind with its names and the number of its main effect at tier I to IV, what raises it, what it turns into
 * and how many Generators it takes. The main effect is the first one of the lowest tier; the higher ones may list others before it.
 */
export function readTemple(page: string): TempleKind[] {
  const out = new Map<string, TempleKind & { of?: string }>()
  for (const c of page.split('<div class="col">').slice(1)) {
    const at = /RoomIcons\/Icon\w+\.webp"[\s\S]*?<div class="flex-grow-1 ms-2">([^<]+)<div class="text-white-50">([^<]+) Tier ([1-4])<\/div>([\s\S]*)/.exec(c)
    if (!at) continue
    const n = plain(at[2]!), tier = Number(at[3]) - 1, body = at[4]!, k = out.get(n) ?? { n, names: [null, null, null, null], fx: [null, null, null, null] }
    if (k.names[tier]) continue // some are listed again further down, without what they do
    k.names[tier] = plain(at[1]!)
    const lines = [...body.matchAll(/<div class="explicitMod">([\s\S]*?)<\/div>/g)].map((m) => plain(m[1]!)), main = k.of === undefined ? lines[0] : lines.find((l) => words(l) === k.of), value = main && /\d+(?:\.\d+)?/.exec(main)?.[0]
    if (main && value) { k.of ??= words(main); k.fx[tier] = Number(value) }
    const gen = /Requires (\d+) <img[^>]*IconGenerator/.exec(body)?.[1], up = /Upgraded by: ([\s\S]*?)<\/div>/.exec(body)?.[1]
    if (gen) k.gen = Number(gen)
    if (up && !k.by && !k.turns) {
      const parts = plain(up).split(',').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean), by: [string, number][] = [], turns: [string, string][] = []
      for (const p of parts) { const t = /^\+ ?(.+?) ?= ?(.+)$/.exec(p); if (t) turns.push([t[1]!, t[2]!]); else { const m = /^(.+?) ?(?:x ?(\d))?$/.exec(p)!; by.push([m[1]!, Number(m[2] ?? 1)]) } }
      if (by.length) k.by = by
      if (turns.length) k.turns = turns
    }
    out.set(n, k)
  }
  return [...out.values()].map(({ of: _, ...k }) => k).sort((a, b) => a.n.localeCompare(b.n, 'en'))
}
/** Rooms with an effect whose number the page no longer says: the app keeps showing its own, which may be old. */
export const noNumbers = (list: readonly TempleKind[] | undefined): string[] => (list ?? []).filter((k) => { const id = KINDS.get(k.n); return !!id && ONE[id].fx.length > 0 && !ONE[id].one && k.fx.every((x) => x === null) }).map((k) => k.n)
/** Kinds the app doesn't know yet: it can't tell what they are next to or worth. */
export const newKinds = (list: readonly TempleKind[] | undefined): string[] => (list ?? []).map((k) => k.n).filter((n) => !KINDS.has(n) && !ASIDE.includes(n))
