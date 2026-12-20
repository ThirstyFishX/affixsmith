import { T } from './lang.ts'
import type { Affix, ModDef } from './types.ts'

/**
 * Which mods find a buyer? The game doesn't say. This list is a hand-written guide based on what players generally want,
 * it is not a price. Every rule matches at least one mod in the data (tested). For a selling price always check the market.
 */
export type Theme = 'any' | 'phys' | 'ele' | 'attack' | 'spell' | 'minion'
export interface Worth { /** 3 in high demand, 2 good, 1 filler, 0 wasted slot. */ stars: 0 | 1 | 2 | 3; theme: Theme; why: string }
export const THEME_NAME: Record<Theme, string> = { any: T('General', 'Genel'), phys: T('Physical', 'Fiziksel'), ele: 'Elemental', attack: T('Attack', 'Saldırı'), spell: T('Spell', 'Büyü'), minion: 'Minion' }

/** "+(80-89) to maximum Life" -> "+# to maximum Life"; all tiers end up with the same text. */
export const plainText = (m: ModDef): string => m.x.replace(/\(-?[\d.]+--?[\d.]+\)/g, '#').replace(/\d+(?:\.\d+)?/g, '#').replace(/\n/g, ' / ')

const MARTIAL = ['Claw', 'Dagger', 'One Hand Sword', 'One Hand Axe', 'One Hand Mace', 'Spear', 'Flail', 'Bow', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Warstaff', 'Crossbow', 'TrapTool', 'Talisman']
const CASTER = ['Wand', 'Staff'], SHIELD = ['TowerShield', 'Targe', 'Buckler', 'CrestShield'], WORN = ['Body Armour', 'Helmet', 'Gloves', 'Boots', ...SHIELD, 'Focus']
/** Item types with a value list. There is no reliable one for flasks, charms, waystones, tablets and relics. */
export const VALUED: ReadonlySet<string> = new Set([...MARTIAL, ...CASTER, ...WORN, 'Sceptre', 'Quiver', 'Belt', 'Ring', 'Amulet', 'Jewel'])

export const themesOf = (k: string): Theme[] => MARTIAL.includes(k) ? ['phys', 'ele'] : CASTER.includes(k) ? ['spell'] : k === 'Sceptre' ? ['minion'] : k === 'Focus' ? ['spell', 'minion'] : k === 'Quiver' ? ['attack']
  : k === 'Ring' || k === 'Gloves' ? ['attack', 'spell'] : k === 'Amulet' || k === 'Jewel' ? ['attack', 'spell', 'minion'] : k === 'Helmet' ? ['any', 'minion'] : ['any']
export const fitsTheme = (mod: Theme, want: Theme): boolean => mod === 'any' || mod === want || (mod === 'attack' && (want === 'phys' || want === 'ele'))

interface Rule { k: string[] | null; re: RegExp; stars: Worth['stars']; theme: Theme; why: string; t?: Affix }
const rule = (k: string[] | null, re: RegExp, stars: Worth['stars'], theme: Theme, why: string, t?: Affix): Rule => ({ k, re, stars, theme, why, ...(t ? { t } : {}) })
/** Order matters: the first rule that matches wins, from specific to general. */
export const RULES: Rule[] = [
  // --- a wasted slot on any item
  rule(null, /^#% reduced Attribute Requirements$/, 0, 'any', T('nobody pays for this', 'kimse bunun için para vermez')),
  rule(null, /Light Radius/, 0, 'any', T("light radius doesn't sell", 'ışık yarıçapı değer katmaz')),
  rule(null, /^Gain # (Life|Mana) per enemy killed$/, 0, 'any', T('the effect is tiny', 'etkisi çok küçük')),
  rule(null, /Thorns/, 0, 'any', T('very few builds use it', 'çok az build kullanır')),
  rule(null, /^Bears the Mark/, 0, 'any', T('only there for the Abyss step', 'yalnızca Abyss adımı için')),
  rule(null, /missing Runic Ward$/, 1, 'any', T("only works while you're missing Runic Ward", 'yalnızca Runic Ward\'ın eksikken çalışır')),
  // --- weapons
  rule(MARTIAL, /^#% increased Physical Damage$/, 3, 'phys', T('the core of weapon damage', 'silah hasarının temeli')),
  rule(MARTIAL, /^Adds # to # Physical Damage$/, 3, 'phys', T('flat physical damage, scaled by the % mod', 'düz fiziksel hasar, yüzdeyle çarpılır')),
  rule(MARTIAL, /^#% increased Physical Damage \/ \+# to Accuracy/, 2, 'phys', T('a second line of physical damage', 'ikinci bir fiziksel hasar satırı')),
  rule(MARTIAL, /as Extra Physical Damage$/, 3, 'phys', T('directly raises your total damage', 'toplam hasarı doğrudan artırır')),
  rule(MARTIAL, /all Attributes \/ #% increased Physical/, 2, 'phys', T('physical damage from a suffix', 'suffix\'ten fiziksel hasar')),
  rule(MARTIAL, /^Adds # to # (Fire|Cold|Lightning) Damage$/, 3, 'ele', T('the core of an elemental weapon', 'elemental silahın temeli')),
  rule(MARTIAL, /^Gain #% of Damage as Extra (Fire|Cold|Lightning) Damage$/, 3, 'ele', T('directly raises your total damage', 'toplam hasarı doğrudan artırır')),
  rule(MARTIAL, /^#% increased Elemental Damage with Attacks$/, 2, 'ele', T('boosts elemental attacks', 'elemental saldırıyı güçlendirir')),
  rule(MARTIAL, /Penetrate #% (Fire|Cold|Lightning) Resistance$/, 2, 'ele', T('penetrates resistances', 'resistance deler')),
  rule(MARTIAL, /^#% increased Attack Speed$/, 3, 'attack', T('every attack build wants it', 'her saldırı build\'i ister')),
  rule(MARTIAL, /^#% increased Attack Speed/, 2, 'attack', T('attack speed, but with a condition', 'saldırı hızı, ek koşullu')),
  rule(null, /Level of all Trap Skills$/, 2, 'attack', T('only Trap builds use it', 'yalnızca Trap build\'leri')),
  rule(MARTIAL, /Level of all (Attack|Melee|Projectile) Skills$/, 3, 'attack', T('skill levels, the most wanted suffix', 'skill level\'ı, en çok aranan suffix')),
  rule(MARTIAL, /^#% increased Critical Hit Chance$|^\+#% to Critical Damage Bonus$/, 3, 'attack', T('a must for crit builds', 'kritik build\'lerin olmazsa olmazı')),
  rule(MARTIAL, /Accuracy Rating \/ #% increased Critical Hit Chance$/, 2, 'attack', T('crit chance from a prefix', 'prefix\'ten kritik şansı')),
  rule(MARTIAL, /additional (Projectile|bolt)s?$|Loads # additional bolts/, 3, 'attack', T('extra projectiles multiply your damage', 'ek mermi, hasarı katlar')),
  rule(MARTIAL, /Onslaught/, 2, 'attack', T('gives attack and movement speed', 'saldırı ve hareket hızı verir')),
  rule(MARTIAL, /^Leeches #% of Physical Damage as|Grants # Life per Enemy Hit/, 1, 'attack', T('nice to have, barely affects the price', 'rahatlık, fiyatı az etkiler')),
  // --- caster weapons
  rule(CASTER, /^#% more Spell Damage$/, 3, 'spell', T('the core of spell damage', 'büyü hasarının temeli')),
  rule(CASTER, /^#% more Spell Damage \/ \+# to maximum Mana$/, 2, 'spell', T('a second line of spell damage', 'ikinci bir büyü hasarı satırı')),
  rule([...CASTER, 'Focus'], /Level of all (\w+ )?Spell Skills/, 3, 'spell', T('skill levels, the most wanted mod', 'skill level\'ı, en çok aranan mod')),
  rule(CASTER, /as Extra (Fire|Cold|Lightning|Chaos) Damage/, 2, 'spell', T('raises your total damage', 'toplam hasarı artırır')),
  rule([...CASTER, 'Focus'], /^#% increased Cast Speed($| \/ Gain)/, 3, 'spell', T('every spell build wants it', 'her büyü build\'i ister')),
  rule([...CASTER, 'Focus'], /^#% increased Cast Speed/, 2, 'spell', T('cast speed, but with a condition', 'cast speed, ama koşullu')),
  rule([...CASTER, 'Focus'], /^#% increased Critical (Hit Chance for Spells|Spell Damage Bonus)$/, 3, 'spell', T('the core of crit spell builds', 'kritik büyü build\'lerinin temeli')),
  rule([...CASTER, 'Focus'], /Spell Skills to fire # additional Projectiles/, 3, 'spell', T('extra projectiles multiply your damage', 'ek mermi, hasarı katlar')),
  rule([...CASTER, 'Focus'], /Mana Regeneration Rate$|Mana Cost Efficiency$|\+# to maximum Mana$/, 1, 'spell', T('nice to have, barely affects the price', 'rahatlık, fiyatı az etkiler')),
  rule(['Focus'], /^#% more Spell Damage$/, 3, 'spell', T('spell damage', 'büyü hasarı')),
  // --- sceptres and minions
  rule(['Sceptre'], /^#% increased Spirit$/, 3, 'minion', T('means more minions and auras', 'daha çok minion ve aura demek')),
  rule(['Sceptre'], /^#% increased Spirit \/|\+# to Spirit$/, 2, 'minion', T('extra Spirit', 'ek Spirit')),
  rule(['Sceptre', 'Focus', 'Helmet', 'Amulet'], /Level of all Minion Skills$/, 3, 'minion', T('what minion builds want most', 'minion build\'lerinin en çok aradığı mod')),
  rule(['Sceptre'], /^Aura Skills have/, 3, 'minion', T('stronger auras', 'aura gücü')),
  rule(['Sceptre'], /^Allies in your Presence (deal|have #% increased (Attack|Cast) Speed|have #% increased Critical)/, 2, 'minion', T('raises minion damage', 'minion hasarını artırır')),
  rule(['Sceptre'], /^(Minions have #% increased maximum Life|Allies in your Presence)/, 1, 'minion', T('survivability, barely affects the price', 'dayanıklılık, fiyatı az etkiler')),
  rule(['Jewel'], /^Minions (deal|have #% increased (Attack and Cast|Critical|Area))/, 3, 'minion', T('minion damage', 'minion hasarı')),
  rule(null, /Minion|Allies|Companion|Offering|Spectre/, 1, 'minion', T('only some minion builds use it', 'yalnızca bazı minion build\'leri')),
  // --- quivers
  rule(['Quiver'], /Level of all Projectile Skills$/, 3, 'attack', T('skill levels, the most wanted suffix', 'skill level\'ı, en çok aranan suffix')),
  rule(['Quiver'], /^#% increased (Damage with Bow Skills|Attack Speed|Critical (Hit Chance|Damage Bonus) for)/, 3, 'attack', T('every bow build wants it', 'her yay build\'i ister')),
  rule(['Quiver'], /additional Projectile|two additional/, 3, 'attack', T('extra projectiles multiply your damage', 'ek mermi, hasarı katlar')),
  rule(['Quiver'], /^Adds # to # |Projectiles (deal|have) #% increased|bonuses|Chain/, 2, 'attack', T('damage', 'hasar')),
  // --- gloves
  rule(['Gloves'], /^#% increased Attack Speed$|Level of all Melee Skills$/, 3, 'attack', T('the most wanted mod on attack gloves', 'saldırı eldiveninin en çok aranan modu')),
  rule(['Gloves'], /^#% increased Critical Damage Bonus$/, 3, 'any', T('crit damage, hard to find on gloves', 'kritik hasar, eldivende az bulunur')),
  rule(['Gloves'], /^#% increased Critical Hit Chance$/, 2, 'any', T('crit chance', 'kritik şansı')),
  rule(['Gloves'], /^#% increased Cast Speed/, 2, 'spell', T('for spell gloves', 'büyü eldiveni')),
  rule(['Gloves'], /^Adds # to # /, 2, 'attack', T('flat damage for attacks', 'saldırılara düz hasar')),
  // --- boots
  rule(['Boots'], /^#% increased Movement Speed$/, 3, 'any', T('a must on boots, buyers look for 30% and up', 'botun olmazsa olmazı; %30 ve üstü aranır')),
  // --- rings, amulets
  rule(['Ring'], /^Adds # to # .*Attacks$/, 3, 'attack', T('the core of an attack ring', 'saldırı ring\'inin temeli')),
  rule(['Ring'], /with Spells$|Spells Gain/, 3, 'spell', T('extra damage for spells', 'büyülere ek hasar')),
  rule(['Ring', 'Amulet'], /^#% increased Cast Speed$/, 3, 'spell', T('in high demand on spell rings and amulets', 'büyü takısında çok aranır')),
  rule(['Ring'], /^#% increased (Attack|Skill) Speed$/, 2, 'attack', T('speed, hard to find on rings', 'hız, ring\'de az bulunur')),
  rule(['Ring'], /^#% increased (Fire|Cold|Lightning|Chaos) Damage$/, 2, 'spell', T('for builds that use one element', 'tek element build\'leri için')),
  rule(['Ring', 'Amulet'], /maximum Mana$/, 2, 'spell', T('mana, for spell builds', 'mana, büyü build\'leri için')),
  rule(['Amulet'], /Level of all Skills$|Quality of all Skills$/, 3, 'any', T('fits every build', 'her build\'e uyar')),
  rule(['Amulet'], /Level of all Spell Skills$/, 3, 'spell', T('the most wanted mod on spell amulets', 'büyü amuletinin en çok aranan modu')),
  rule(['Amulet'], /Level of all (Melee|Projectile) Skills$/, 3, 'attack', T('the most wanted mod on attack amulets', 'saldırı amuletinin en çok aranan modu')),
  rule(['Amulet'], /^#% increased Spell Damage$/, 2, 'spell', T('spell damage', 'büyü hasarı')),
  rule(['Amulet', 'Helmet'], /^#% increased Critical (Hit Chance|Damage Bonus)$/, 2, 'any', T('for crit builds', 'kritik build\'ler için')),
  rule(['Amulet'], /^#% increased (maximum Life|maximum Energy Shield|Global Armour)/, 2, 'any', T('a % boost to your defenses', 'yüzdelik savunma')),
  rule(['Ring', 'Amulet'], /all Elemental Resistances$/, 3, 'any', T('three resistances in one mod', 'tek satırda üç resistance')),
  // --- defenses
  rule(null, /^\+# to Spirit$/, 3, 'any', T('Spirit is scarce and every build wants it', 'Spirit her build\'in aradığı az bulunan kaynak')),
  rule(['Body Armour', 'Helmet', 'Amulet', 'Sceptre'], /Reservation Efficiency of Skills/, 3, 'any', T('more auras and minions', 'daha çok aura ve minion')),
  rule(null, /Reservation Efficiency of Skills/, 2, 'any', T('more auras and minions', 'daha çok aura ve minion')),
  rule(['Body Armour'], /Deflection|Prevent \+#% of Damage from Deflected/, 3, 'any', T('what Evasion builds want most', 'Evasion build\'lerinin en çok aradığı mod')),
  rule(WORN, /Deflection/, 2, 'any', T('for Evasion builds', 'Evasion build\'leri için')),
  rule(SHIELD, /Block chance|all maximum Resistances|all Maximum Elemental/i, 3, 'any', T('the most wanted mod on shields', 'kalkanın en çok aranan modu')),
  rule(null, /to Maximum (Fire|Cold|Lightning|Chaos) Resistance$/, 3, 'any', T('raises your resistance cap', 'en yüksek resistance sınırını artırır')),
  rule(['Body Armour', 'Jewel'], /^#% increased maximum Life$/, 3, 'any', T('a % boost to your life', 'yüzdelik can')),
  rule(null, /to (Fire|Cold|Lightning) and Chaos Resistances$/, 3, 'any', T('two resistances in one mod', 'tek satırda iki resistance')),
  rule(WORN, /Energy Shield/, 2, 'any', T('defense for Energy Shield builds', 'Energy Shield build\'leri için savunma')),
  rule(WORN, /increased (Armour|Evasion)|to (Armour|Evasion Rating)( \/|$)/, 2, 'any', T('basic defense', 'temel savunma')),
  rule(['Body Armour', 'Helmet'], /of Damage is taken from Mana|Recouped as Life$/, 1, 'any', T('some builds use it', 'bazı build\'ler')),
  rule(null, /^\+# to maximum Life/, 2, 'any', T('every build wants it', 'her build ister')),
  rule(null, /^#% increased Rarity of Items found$/, 2, 'any', T('wanted for better drops', 'eşya düşürmek için aranır')),
  // --- jewels
  rule(['Jewel'], /^#% increased (Critical Damage Bonus|Critical Hit Chance)/, 3, 'any', T('one of the most wanted jewel mods', 'jewel\'de en çok aranan modlardan')),
  rule(['Jewel'], /^#% increased Attack Speed( with|$)/, 3, 'attack', T('speed, in high demand on jewels', 'hız, jewel\'de çok aranır')),
  rule(['Jewel'], /^#% increased Cast Speed$/, 3, 'spell', T('speed, in high demand on jewels', 'hız, jewel\'de çok aranır')),
  rule(['Jewel'], /^#% increased maximum Energy Shield$|^#% increased Movement Speed$/, 3, 'any', T('in high demand on jewels', 'jewel\'de çok aranır')),
  rule(['Jewel'], /^#% increased (Spell|Elemental) Damage$|^Damage Penetrates/, 2, 'spell', T('damage', 'hasar')),
  rule(['Jewel'], /^#% increased (Attack|Projectile|Melee|Global Physical) Damage$|^#% increased Damage with /, 2, 'attack', T('damage', 'hasar')),
  rule(['Jewel'], /^#% increased (Magnitude of|Area of Effect$|Cooldown Recovery Rate$)|against Rare and Unique/, 2, 'any', T('fits most builds', 'çoğu build\'e uyar')),
  // --- resistances and filler
  rule(['Jewel'], /Resistance/, 1, 'any', T('buyers prefer damage on jewels', 'jewel\'de hasar daha çok aranır')),
  rule(null, /^\+#% to (Fire|Cold|Lightning|Chaos) Resistance$/, 2, 'any', T('every build needs to cap its resistances', 'her build resistance tamamlamak ister')),
  rule(null, /^\+# to (Strength|Dexterity|Intelligence|all Attributes)/, 1, 'any', T('filler, only sells to someone who needs it', 'dolgu; ihtiyaç duyan alır')),
  rule(null, /Accuracy Rating$/, 1, 'attack', T('filler', 'dolgu')),
  rule(null, /Attack/, 1, 'attack', T('only some builds use it', 'yalnızca bazı build\'ler')),
  rule(null, /Spell|Cast|Curse/, 1, 'spell', T('only some builds use it', 'yalnızca bazı build\'ler')),
]
const OTHER: Worth = { stars: 1, theme: 'any', why: T('only some builds want it', 'yalnızca bazı build\'ler arar') }

/** On a Time-Lost jewel the mod is the same, it is only added to the passives in the radius; the rules look at the mod itself. */
const RADIUS = /(^| \/ )(?:Small|Notable) Passive Skills in Radius also grant /g

const cache = new WeakMap<ModDef, Map<string, Worth>>()
/** The stars of one line of a mod by itself: of "increased Armour / + to Stun Threshold" buyers only want the first. */
export const starsOf = (k: string, line: string): Worth['stars'] => { const x = plainText({ x: line } as ModDef); return (RULES.find((r) => (!r.k || r.k.includes(k)) && !r.t && r.re.test(x)) ?? OTHER).stars }
export function worthOf(k: string, m: ModDef): Worth {
  let by = cache.get(m)
  if (!by) cache.set(m, (by = new Map()))
  let w = by.get(k)
  if (!w) { const x = plainText(m).replace(RADIUS, '$1'); by.set(k, (w = RULES.find((r) => (!r.k || r.k.includes(k)) && (!r.t || r.t === m.t) && r.re.test(x)) ?? OTHER)) }
  return w
}
