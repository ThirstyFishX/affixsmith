import type { Group } from '../core/actions.ts'
import { T } from '../core/lang.ts'
import type { Rating } from '../core/advice.ts'
import type { Section } from '../core/recipes.ts'
import type { Kind } from '../core/scout.ts'

/* The core works with fixed ids; these are the words shown for them. */
export const gradeName = (l: Rating['label']): string => ({ great: T('Very good', 'Çok iyi'), good: T('Good', 'İyi'), ok: T('Average', 'Orta'), weak: T('Weak', 'Zayıf'), empty: T('Empty', 'Boş') })[l]
/** Short name for the tile, long name for its tooltip. */
export const groupName = (g: Group): [short: string, long: string] => ({
  'Basic orbs': [T('Orbs', "Orb'lar"), T('Basic orbs', "Temel orb'lar")], Essence: ['Essence', 'Essence'], Alloy: ['Alloy', 'Alloy'], 'Delirium (Emotion)': ['Liquid Emotion', 'Liquid Emotion (Delirium)'],
  'Abyss (Desecration)': ['Abyss', 'Abyss (Desecration)'], Forgemark: ['Forgemark', 'Forgemark'], 'Runes and sockets': [T('Runes, sockets', 'Rune, socket'), T('Runes and sockets', 'Rune ve socket')],
  'Breach and quality': [T('Quality', 'Quality'), T('Breach and quality', 'Breach ve quality')], 'Vaal (Corrupted)': ['Vaal', 'Vaal (Corrupted)'], 'Bench and Anvil': ['Bench', T('Bench and Anvil', 'Bench ve Anvil')], Other: [T('Other', 'Diğer'), T('Other', 'Diğer')],
} satisfies Record<Group, [string, string]>)[g] as [string, string]
export const sectionName = (s: Section): string => ({
  'Make it Magic': T('Give it two mods', 'İki mod ver'),
  'Make it Rare': T('Make it Rare', 'Rare yap'), 'Add a mod': T('Add a mod', 'Mod ekle'), 'Replace a bad mod': T('Replace a bad mod', 'Kötü modu değiştir'), Abyss: 'Abyss',
  'Guarantee and lock': T('Guarantee and lock', 'Garantile ve kilitle'), 'Sockets, runes, quality': T('Sockets, runes, quality', 'Socket, rune, quality'), 'Last step, risky': T('Last step, risky', 'En son, riskli'),
} satisfies Record<Section, string>)[s]
export const kindName = (k: Kind): string => (k === 'Rune' ? T('Rune', 'Rune') : k === 'Other' ? T('Other', 'Diğer') : k)
