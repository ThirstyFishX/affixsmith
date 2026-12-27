import { TRAITS, type Element, type Kind, type Trait, type Troop } from '../core/army/troops.ts'

const plain = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
/**
 * The troops on poe2db's page of the league. Each is listed again for every rank it can have; the first one counts, the ranks only change the Power.
 * A troop is told by its picture. On 27 December 2026 the page showed one picture for all of them: a picture that several names share says nothing,
 * so these troops are told by their name, from the ones known before.
 */
export function readTroops(page: string, known: readonly Pick<Troop, 'id' | 'n'>[] = []): Troop[] {
  const out = new Map<string, Troop>(), cards = page.split('<div class="col">').slice(1).flatMap((c) => {
    const at = /Conquerors\/Portraits\/([A-Za-z]+)\/SmallPortrait([A-Za-z0-9_]+)\.webp/.exec(c), n = /<span [^>]*data-hover="[^"]*">([^<]+)<\/span>/.exec(c)?.[1]
    return at && n ? [{ c, n, pic: `${at[1]}/${at[2]}` }] : []
  }).filter(({ c }) => /Power: </.test(c)), names = new Map<string, Set<string>>(), ids = new Map(known.map((t) => [t.n, t.id]))
  for (const { n, pic } of cards) names.set(pic, (names.get(pic) ?? new Set()).add(plain(n)))
  for (const { c, n, pic } of cards) {
    const id = names.get(pic)!.size > 1 ? ids.get(plain(n)) : pic
    if (!id) continue
    const value = (what: string) => plain(new RegExp(`${what}: <span class='colourDefault'>(.*?)</span>`).exec(c)?.[1] ?? ''), num = (what: string) => Number(value(what).replace(/[^\d.]/g, ''))
    if (out.has(id)) continue
    const tags = new Set([...c.matchAll(/alt="IconTag(\w+)"/g)].map((m) => m[1]!)), body = (how: string) => [...c.matchAll(new RegExp(`alt="IconEnemyResistance(Fire|Cold|Lightning)${how}"`, 'g'))].map((m) => m[1]!.toLowerCase() as Element)
    const lines = [...c.matchAll(/alt="FeatureIcon\w+"[^>]*\/><div>([\s\S]*?)<\/div>/g)].map((m) => plain(m[1]!)), has: Trait[] = [], odd: string[] = []
    for (const l of lines) {
      const own = /^Resistant to (?:Fire|Cold|Lightning)$/.test(l); if (own) continue // the picture next to its kind says so too
      const t = (Object.keys(TRAITS) as Trait[]).find((k) => TRAITS[k].test(l)); if (!t) odd.push(l); else if (!has.includes(t)) has.push(t)
    }
    if (/alt="IconEnemyArmourStrong"/.test(c) && !has.includes('sturdy') && !has.includes('intangible')) has.push('sturdy')
    const t: Troop = { id, n: plain(n), f: value('Faction').replace(/^None$/, ''), p: num('Power'), l: num('Life'), d: num('Damage'), kinds: (['Human', 'Beast', 'Undead', 'Gargantuan', 'Lightweight'] as Kind[]).filter((k) => tags.has(k)), has }
    if (tags.has('Ranged')) t.ranged = 1
    const weak = body('Weak'), strong = body('Strong')
    if (weak.length) t.weak = weak
    if (strong.length) t.strong = strong
    if (odd.length) t.odd = odd
    if (t.p > 0 && t.l > 0 && t.d >= 0) out.set(id, t)
  }
  return [...out.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'))
}
