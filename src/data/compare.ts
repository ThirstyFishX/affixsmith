import { T, s } from '../core/lang.ts'
import { oldAreas } from '../core/guide.ts'
import type { Dataset } from '../core/types.ts'

/** What there is a lot of, and how much of it new data must have at least. Data made before 0.17 has no guide, and the troops and the temple came later. */
const COUNTS: [what: string, of: (d: Dataset) => number | null, least: number][] = [
  ['mods', (d) => d.mods.length, 0.8], ['item bases', (d) => Object.keys(d.bases).length, 0.9], ['runes', (d) => d.augments.length, 0.8], ['currencies', (d) => Object.keys(d.currencies).length, 0.8],
  ['guaranteed mods', (d) => d.pools.reduce((n, p) => n + p.guaranteed.length, 0), 0.8], ['Verisium Anvil recipes', (d) => d.forge.length, 0.8], ['Reforging Bench recipes', (d) => d.bench.length, 0.8], ['anoints', (d) => d.notables.length, 0.8],
  ['Runeshape combinations', (d) => d.runeshapes?.length ?? 0, 0.8], ['areas of the campaign guide', (d) => d.guide?.areas.length ?? null, 0.8], ['troops', (d) => d.troops?.length ?? null, 0.8], ['temple rooms', (d) => d.temple?.length ?? null, 0.8],
]
/** What the new data has less of. least: only what fell below its limit. */
const lost = (prev: Dataset, next: Dataset, least: boolean): string[] => COUNTS.flatMap(([what, of, min]) => { const a = of(prev) ?? 0, b = of(next); return b !== null && b < (least ? a * min : a) ? [`${what}: ${b} instead of ${a}`] : [] })
const knownShare = (d: Dataset) => { let known = 0, all = 0; for (const p of d.pools) { known += p.wq[0] + p.wq[1]; all += p.wq[0] + p.wq[1] + p.wq[2] } return all ? known / all : 0 }

/**
 * May the new data replace the old? If a source site breaks or changes its layout, half a dataset must not overwrite a
 * working one. null: no problem. The text goes to the log and to the data workflow, not to the window.
 */
export function rejectReason(prev: Dataset, next: Dataset): string | null {
  return lost(prev, next, true)[0]
    ?? (next.pools.some((p) => !p.normal.length) ? 'empty mod pool' : null)
    ?? (knownShare(next) < knownShare(prev) - 0.15 ? `known weights: ${(knownShare(next) * 100).toFixed(0)}% instead of ${(knownShare(prev) * 100).toFixed(0)}%` : null)
}

/**
 * The same question when some pages could not be asked for again. Their copies on disk may be older than the data that is out, from before a
 * patch even, and then the new data goes a step back: nothing may get less with such pages.
 */
export const rejectStale = (prev: Dataset, next: Dataset): string | null => { const less = lessThan(prev, next); return less && `made from old pages, ${less}` }
/** What the new data has less of than the old; null: nothing. */
export const lessThan = (prev: Dataset, next: Dataset): string | null => lost(prev, next, false).join(', ') || null

/** The same apart from when and by which code it was built? */
export const sameData = (a: Dataset, b: Dataset): boolean => { const said = ({ builtAt: _, made: __, ...d }: Dataset) => JSON.stringify(d); return said(a) === said(b) }

/** What kind of thing was added, renamed or removed. */
export type Change = 'item' | 'works' | 'renamed' | 'rune' | 'runeWorks' | 'unique' | 'skill' | 'recipe' | 'base' | 'runeshape' | 'mod' | 'changed' | 'lostMod' | 'lostRuneshape' | 'lostItem' | 'guide' | 'guideOld' | 'troop' | 'troopWorks' | 'temple' | 'templeWorks'
/** What new data brings. Kept as numbers and names, not as a finished sentence, so it can be shown in either language. */
export interface Changes {
  /** New game version, if there was a patch. */
  version: string | null
  /** Mods added, changed and removed; items renamed. */
  added: number; changed: number; gone: number; renamed: number
  /** Listed by name: what kind, which ones (at most NAMED) and how many in all. */
  lines: { what: Change; names: string[]; total: number }[]
}
const NAMED = 12
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
export function changesOf(prev: Dataset, next: Dataset): Changes {
  const old = new Map(prev.mods.map((m) => [m.id, JSON.stringify(m)])), fresh = new Set(next.mods.map((m) => m.id))
  const added = next.mods.filter((m) => !old.has(m.id)), gone = prev.mods.filter((m) => !fresh.has(m.id))
  const changed = next.mods.filter((m) => old.has(m.id) && old.get(m.id) !== JSON.stringify(m))
  const line = (what: Change, names: string[]) => { const all = [...new Set(names)]; return all.length ? [{ what, names: all.slice(0, NAMED), total: all.length }] : [] }
  const only = (a: object, b: object) => Object.keys(a).filter((k) => !(k in b)), text = (l: Dataset['mods']) => l.map((m) => m.x.replace(/\n/g, ' / '))
  const was = new Map(Object.entries(prev.currencies).map(([n, c]) => [c.id, n])), moved = only(next.currencies, prev.currencies).filter((n) => was.has(next.currencies[n]!.id) && !(was.get(next.currencies[n]!.id)! in next.currencies))
  const oldName = (n: string) => was.get(next.currencies[n]!.id)!, left = new Set(moved.map(oldName))
  const shapes = (d: Dataset) => Object.fromEntries((d.runeshapes ?? []).map((x) => [`${x.q}x ${x.n} (${x.r.join(' + ')})`, 1]))
  /** Areas of the campaign guide: what it says about them now, bonuses included. Data without a guide has nothing to compare. */
  const troops = (d: Dataset) => Object.fromEntries((d.troops ?? []).map((t) => [t.n, JSON.stringify({ ...t, id: '' })])), armies = !!prev.troops && !!next.troops, troopsBefore = troops(prev), troopsNow = troops(next)
  const temple = (d: Dataset) => Object.fromEntries((d.temple ?? []).map((k) => [k.n, JSON.stringify(k)])), temples = !!prev.temple && !!next.temple, roomsBefore = temple(prev), roomsNow = temple(next)
  const both = !!prev.guide && !!next.guide, told = (d: Dataset) => new Map((both ? d.guide!.areas : []).map((a) => [`Act ${a.act}: ${a.n}`, JSON.stringify([a.s, a.x, a.s.map((s) => (s.b ? d.guide!.bonuses[s.b] : 0))])])), toldBefore = told(prev)
  const runes = (d: Dataset) => Object.fromEntries(d.augments.map((a) => [a.n, JSON.stringify([a.lim, a.fx])])), uniques = (d: Dataset) => Object.fromEntries(Object.values(d.uniques ?? {}).flat().map((n) => [n, 1]))
  /** The data has some the game doesn't use. */
  const skills = (d: Dataset) => Object.fromEntries(Object.keys(d.skillArt).filter((n) => !/DNT|UNUSED/.test(n)).map((n) => [n, 1])), now = new Map(moved.map((n) => [oldName(n), n])), called = (n: string) => now.get(n) ?? n, sum = (l: [string, number][]) => l.map(([n, k]) => `${k}x ${called(n)}`).join(' + ')
  const recipes = (d: Dataset) => Object.fromEntries([...d.forge.map((f) => `${f.u ?? f.r}: ${f.b} + ${sum(f.c)}`), ...d.bench.map((x) => `${called(x.r)}: ${sum(x.i)}`), ...d.notables.map((x) => `${x.n}: ${x.e.map(called).join(' + ')}`)].map((x) => [x, 1]))
  const same = (n: string) => was.get(next.currencies[n]!.id) ?? n, runesBefore = runes(prev), runesNow = runes(next)
  return {
    version: prev.gameVersion === next.gameVersion ? null : next.gameVersion, added: added.length, changed: changed.length, gone: gone.length, renamed: moved.length,
    lines: [
      ...line('item', only(next.currencies, prev.currencies).filter((n) => !moved.includes(n))), ...line('works', Object.keys(next.currencies).filter((n) => { const p = prev.currencies[same(n)]; return p && clean(p.d) !== clean(next.currencies[n]!.d) })), ...line('renamed', moved.map((n) => `${oldName(n)} → ${n}`)), ...line('rune', only(runesNow, runesBefore)), ...line('runeWorks', Object.keys(runesNow).filter((n) => n in runesBefore && runesBefore[n] !== runesNow[n])),
      ...(prev.uniques && next.uniques ? line('unique', only(uniques(next), uniques(prev))) : []), ...line('skill', only(skills(next), skills(prev))), ...line('recipe', only(recipes(next), recipes(prev))), ...line('base', only(next.bases, prev.bases)),
      ...line('runeshape', only(shapes(next), shapes(prev))), ...line('mod', text(added)), ...line('changed', text(changed)), ...line('lostMod', text(gone)), ...line('lostRuneshape', only(shapes(prev), shapes(next))), ...line('lostItem', [...only(prev.currencies, next.currencies).filter((n) => !left.has(n)), ...only(runesBefore, runesNow)]),
      ...line('guide', [...told(next)].filter(([a, x]) => toldBefore.get(a) !== x).map(([a]) => a)), ...line('guideOld', both ? oldAreas(next.guide!).filter((a) => !oldAreas(prev.guide!).includes(a)) : []),
      ...(armies ? [...line('troop', only(troopsNow, troopsBefore)), ...line('troopWorks', Object.keys(troopsNow).filter((n) => troopsBefore[n] && troopsBefore[n] !== troopsNow[n]))] : []),
      ...(temples ? [...line('temple', only(roomsNow, roomsBefore)), ...line('templeWorks', Object.keys(roomsNow).filter((n) => roomsBefore[n] && roomsBefore[n] !== roomsNow[n]))] : []),
    ],
  }
}

/** Headings of the list. */
export const changeName = (c: Change): string => ({
  item: T('New items', 'Yeni eşya'), works: T('Items that work differently now', 'İşlevi değişen eşya'), runeWorks: T('Runes with a different effect', 'Etkisi değişen rune'), unique: T('New Uniques', 'Yeni unique'), skill: T('New skills', 'Yeni skill'), recipe: T('New or changed recipes', 'Yeni veya değişen tarif'),
  renamed: T('Renamed items', 'Adı değişen eşya'), rune: T('New runes', 'Yeni rune'), base: T('New item bases', 'Yeni item tabanı'), runeshape: T('New Runeshapes', 'Yeni Runeshape'),
  mod: T('New mods', 'Yeni mod'), changed: T('Changed mods', 'Değişen mod'), lostMod: T('Removed mods', 'Kalkan mod'), lostRuneshape: T('Removed Runeshapes', 'Kalkan Runeshape'), lostItem: T('Removed items', 'Kalkan eşya'),
  guide: T('Updated in the campaign guide', 'Yenilenen rehber bölgesi'), guideOld: T('Changed by the patch, steps not rewritten yet', 'Yamayla değişen, adımları henüz yazılmamış rehber bölgesi'),
  troop: T('New troops', 'Yeni birlik'), troopWorks: T('Troops with new numbers', 'Değerleri değişen birlik'), temple: T('New temple rooms', 'Yeni temple odası'), templeWorks: T('Temple rooms that work differently now', 'Etkisi değişen temple odası'),
})[c]
/** "Game version 1.0.1, 3 new mods, 12 mods changed" */
export function summaryOf(c: Changes): string {
  const n = (k: number, one: string, many: string, tr: string) => (k ? [`${k} ${T(k === 1 ? one : many, tr)}`] : [])
  const parts = [...(c.version ? [`${T('game version', 'oyun sürümü')} ${c.version}`] : []), ...n(c.added, 'new mod', 'new mods', 'yeni mod'), ...n(c.changed, 'mod changed', 'mods changed', 'mod değişti'), ...n(c.gone, 'mod removed', 'mods removed', 'mod kalktı'), ...n(c.renamed, 'item renamed', 'items renamed', 'eşyanın adı değişti')]
  const named = (list: Changes['lines']) => list.map((l) => T(`${l.total} ${ONE[l.what]}${s(l.total)}`, `${l.total} ${changeName(l.what).toLocaleLowerCase('tr')}`))
  if (parts.length) return [...parts, ...named(c.lines.filter((l) => l.what === 'guide' || l.what === 'guideOld'))].join(', ')
  return named(c.lines).join(', ') || T('mod odds or descriptions were updated', 'mod şansları veya açıklamalar güncellendi')
}
const ONE: Record<Change, string> = { troop: 'new troop', troopWorks: 'changed troop', temple: 'new temple room', templeWorks: 'changed temple room', item: 'new item', works: 'changed item', renamed: 'renamed item', rune: 'new rune', runeWorks: 'changed rune', unique: 'new Unique', skill: 'new skill', recipe: 'new recipe', base: 'new item base', runeshape: 'new Runeshape', mod: 'new mod', changed: 'changed mod', lostMod: 'removed mod', lostRuneshape: 'removed Runeshape', lostItem: 'removed item', guide: 'updated guide area', guideOld: 'guide area changed by the patch' }
