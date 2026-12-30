/**
 * The totals of the trade site: what all lines of an item add up to, whatever kind of mod they come from. A buyer who needs 30 of any attribute, or
 * Life from wherever it comes, looks for these. The ids are the site's own, from trade-stats.json of Sidekick (MIT), 2026-12-30; what counts for
 * what is how Exiled Exchange 2 (MIT) adds them up. Every point of Strength is 2 Life and every point of Intelligence 2 Mana, and the site counts those too.
 */
export interface Total {
  /** The row's id on the price page. */ id: string
  /** The site's name for it, after "pseudo.pseudo_". */ site: string
  label: string
  /** The values are percentages. */ percent?: true
  /** What a line adds to it; 0: nothing. */
  of: (line: string) => number
  /** One mod alone is a total of its own: any attribute will do. The others only say something new once several lines add up. */ alone?: true
  /** Without a line like each of these there is no such total: Strength alone is no reason to look for Life. */ needs?: RegExp[]
  /** On armour these are the item's own defences, which have a row already. */ worn?: true
}
const shown = (line: string): string => line.replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, '$1')
const RESIST = /^([+-]?\d+)% to (?:(all Elemental)|((?:Fire|Cold|Lightning|Chaos)(?: and (?:Fire|Cold|Lightning|Chaos))?)) Resistances?$/
const ATTRIBUTE = /^([+-]?\d+) to (?:(all Attributes)|((?:Strength|Dexterity|Intelligence)(?: and (?:Strength|Dexterity|Intelligence))?))$/
const ELEMENTS = ['Fire', 'Cold', 'Lightning'], ATTRIBUTES = ['Strength', 'Dexterity', 'Intelligence']
/** How often a line counts for a total over these names: "all Elemental" is three of Fire, Cold and Lightning. */
const among = (re: RegExp, all: string[], names: string[]) => (line: string): number => { const m = re.exec(shown(line)); return m ? Number(m[1]) * (m[2] ? all : m[3]!.split(' and ')).filter((n) => names.includes(n)).length : 0 }
const resist = (...names: string[]) => among(RESIST, ELEMENTS, names), attribute = (...names: string[]) => among(ATTRIBUTE, ATTRIBUTES, names)
const plain = (re: RegExp) => (line: string): number => Number(re.exec(shown(line))?.[1] ?? 0)
const more = (name: string) => { const re = new RegExp(`^(-?\\d+)% (increased|reduced) ${name}$`); return (line: string): number => { const m = re.exec(shown(line)); return m ? Number(m[1]) * (m[2] === 'reduced' ? -1 : 1) : 0 } }
const LIFE = /^([+-]?\d+) to maximum Life$/, MANA = /^([+-]?\d+) to maximum Mana$/
const both = (a: (l: string) => number, b: (l: string) => number) => (l: string): number => a(l) + 2 * b(l)

export const TOTALS: readonly Total[] = [
  { id: 'attributes', site: 'total_attributes', label: 'total Attributes', of: attribute(...ATTRIBUTES), alone: true },
  ...ATTRIBUTES.map((n): Total => ({ id: n.toLowerCase(), site: `total_${n.toLowerCase()}`, label: `total ${n}`, of: attribute(n) })),
  { id: 'life', site: 'total_life', label: 'total maximum Life', of: both(plain(LIFE), attribute('Strength')), needs: [LIFE] },
  { id: 'mana', site: 'total_mana', label: 'total maximum Mana', of: both(plain(MANA), attribute('Intelligence')), needs: [MANA] },
  { id: 'flat_es', site: 'total_energy_shield', label: 'total maximum Energy Shield', of: plain(/^([+-]?\d+) to maximum Energy Shield$/), worn: true },
  { id: 'more_es', site: 'increased_energy_shield', label: 'total increased maximum Energy Shield', percent: true, of: more('maximum Energy Shield'), worn: true },
  { id: 'speed', site: 'increased_movement_speed', label: 'total increased Movement Speed', percent: true, of: more('Movement Speed') },
  ...ELEMENTS.concat('Chaos').map((n): Total => ({ id: `${n.toLowerCase()}_res`, site: `total_${n.toLowerCase()}_resistance`, label: `total ${n} Resistance`, percent: true, of: resist(n) })),
  { id: 'all_res', site: 'total_resistance', label: 'total Resistance with Chaos', percent: true, of: resist(...ELEMENTS, 'Chaos'), needs: [/\bChaos\b/, /\b(?:Fire|Cold|Lightning|Elemental)\b/] },
  { id: 'res', site: 'total_elemental_resistance', label: 'total Elemental Resistance', percent: true, of: resist(...ELEMENTS), alone: true },
]
export const siteId = (t: Total): string => `pseudo.pseudo_${t.site}`
const BY_ID = new Map(TOTALS.map((t) => [siteId(t), t]))
/** The total a row asks for; undefined: it isn't one. */
export const totalFor = (r: { kind: string; ids: string[] }): Total | undefined => (r.kind === 'sum' ? BY_ID.get(r.ids[0]!) : undefined)
