import { foldTurkish, type GameTurkish } from './from-turkish.ts'

export type GameNames = Pick<GameTurkish, 'names' | 'uniques' | 'classes'>
const ONE: Record<string, string> = { Ring: 'yüzük', Belt: 'kemer', Amulet: 'kolye', Jewellery: 'takı', Sword: 'kılıç', Shield: 'kalkan', Weapon: 'silah', Armour: 'zırh' }
/**
 * What a Turkish game calls the things a Runeshape can give. The random rewards ("Unique Ring", "Random Currency") have no name of their own
 * in the table; they are put together from the game's words, and if the game writes one differently that row is shown as not read.
 */
export function namesInGame(t: GameNames): (name: string) => readonly string[] {
  const by = new Map<string, string[]>(), add = (en: string, tr: string) => void (by.get(en)?.push(tr) ?? by.set(en, [tr]))
  for (const o of [t.names, t.uniques]) for (const [tr, en] of Object.entries(o)) add(en, tr)
  const kind = new Map(Object.entries(t.classes).map(([tr, en]) => [en, tr])), put = (en: string, ...tr: string[]) => { if (!by.has(en)) by.set(en, tr) }
  put('Random Currency', 'rastgele para birimi'); put('Rare Unique Item', 'nadir eşsiz eşya'); put('Very Rare Unique item', 'çok nadir eşsiz eşya')
  return (name) => {
    const known = by.get(name), bare = /^\d+x (.+)$/.exec(name)?.[1], one = /^Unique (.+)$/.exec(name)?.[1]
    if (known) return known
    if (bare) return (by.get(bare) ?? [bare]).map(foldTurkish)
    const of = one && (ONE[one] ?? kind.get(one) ?? kind.get(`${one}s`) ?? kind.get(one.replace(/f$/, 'ves')) ?? kind.get(one.replace(/us$/, 'i')))
    return of ? [`eşsiz ${of}`] : [name]
  }
}
