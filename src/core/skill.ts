/** Itemin verdiği yeteneğin destek taşı soketleri. */
export interface Sockets { n: number; /** Sayı sitenin yanıtından; değilse seviyeden hesaplanan en az sayıdır. */ sure: boolean }

export const isSkill = (line: string): boolean => line.startsWith('Grants Skill: ')
/** "Grants Skill: Level 18 Power Siphon" -> [18, "Power Siphon"]; seviye yazmayan satırda null. */
export const skillOf = (line: string): [level: number | null, name: string] | null => { const m = /^Grants Skill: (?:Level (\d+) )?(.+)$/.exec(line); return m ? [m[1] ? Number(m[1]) : null, m[2]!.trim()] : null }
/**
 * Oyun, kopyalanan metne soket sayısını yazmaz. Düşen itemde 3. soket yetenek level 10'da, 4. soket level 15'te açılır; Jeweller's Orb
 * sonradan artırabildiği için bu en az sayıdır. Level 20'de 5 yazan kaynak var ama level 20 olup 4 soketli gerçek ilan da var: 4 sayılır.
 */
export function atLeast(line: string): Sockets | null {
  const level = skillOf(line)?.[0]
  return level ? { n: level >= 15 ? 4 : level >= 10 ? 3 : 2, sure: false } : null
}
