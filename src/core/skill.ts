import type { Dataset } from './types.ts'

/** Support gem sockets of the skill an item grants. */
export interface Sockets { n: number; /** true: the number comes from the trade site; false: the minimum worked out from the level. */ sure: boolean }

/** Without the "(Max Level 20)" the game writes behind some of them. */
export const bareSkill = (line: string): string => line.replace(/^(Grants Skill: .+?) \([^()]*\d+\)$/, '$1')
export const isSkill = (line: string): boolean => line.startsWith('Grants Skill: ')
/** "Grants Skill: Level 18 Power Siphon" -> [18, "Power Siphon"]; the level is null if the line has none. */
export const skillOf = (line: string): [level: number | null, name: string] | null => { const m = /^Grants Skill: (?:Level (\d+) )?(.+)$/.exec(bareSkill(line)); return m ? [m[1] ? Number(m[1]) : null, m[2]!.trim()] : null }
/**
 * The copied text doesn't have the number of sockets. On a dropped item the 3rd socket opens at skill level 10 and the 4th at level 15;
 * a Jeweller's Orb can add more later, so this is a minimum. One source says 5 at level 20, but there are real level 20 listings with 4: counted as 4.
 */
export function atLeast(line: string): Sockets | null {
  const level = skillOf(line)?.[0]
  return level ? { n: level >= 15 ? 4 : level >= 10 ? 3 : 2, sure: false } : null
}

/** The most support gem sockets a skill can have. */
export const MOST_SOCKETS = 5
/** Support gem sockets by the name of the skill, as the player counted them in the game. */
export type Told = Record<string, number>

/** A listed gem, by what the site says about it or by the name of a skill. A base this version doesn't know yet is not a gem. */
export const gemOn = (ds: Pick<Dataset, 'bases' | 'skillArt'>, l: { gem?: boolean; base: string; rarity: string }): boolean => l.gem ?? (l.rarity !== 'Unique' && !ds.bases[l.base] && l.base in ds.skillArt)
