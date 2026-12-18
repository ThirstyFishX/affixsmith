import type { Affix, ModDef } from './types.ts'

/**
 * Hangi modlar alıcı bulur? Oyun bunu söylemez; bu liste genel oyuncu talebine dayanan elle yazılmış bir rehberdir,
 * fiyat değildir. Her kural veride en az bir moda uyar (testli). Satış fiyatı için her zaman pazara bakılır.
 */
export type Theme = 'any' | 'phys' | 'ele' | 'attack' | 'spell' | 'minion'
export interface Worth { /** 3 çok aranır, 2 iyi, 1 dolgu, 0 boşa yer. */ stars: 0 | 1 | 2 | 3; theme: Theme; why: string }
export const THEME_NAME: Record<Theme, string> = { any: 'Genel', phys: 'Fiziksel', ele: 'Elemental', attack: 'Saldırı', spell: 'Büyü', minion: 'Minion' }

/** "+(80-89) to maximum Life" -> "+# to maximum Life"; bütün kademeler aynı metne iner. */
export const plainText = (m: ModDef): string => m.x.replace(/\(-?[\d.]+--?[\d.]+\)/g, '#').replace(/\d+(?:\.\d+)?/g, '#').replace(/\n/g, ' / ')

const MARTIAL = ['Claw', 'Dagger', 'One Hand Sword', 'One Hand Axe', 'One Hand Mace', 'Spear', 'Flail', 'Bow', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Warstaff', 'Crossbow', 'TrapTool', 'Talisman']
const CASTER = ['Wand', 'Staff'], SHIELD = ['TowerShield', 'Targe', 'Buckler', 'CrestShield'], WORN = ['Body Armour', 'Helmet', 'Gloves', 'Boots', ...SHIELD, 'Focus']
/** Değer listesi olan item türleri. Flask, charm, waystone, tablet ve relic için güvenilir bir liste yok. */
export const VALUED: ReadonlySet<string> = new Set([...MARTIAL, ...CASTER, ...WORN, 'Sceptre', 'Quiver', 'Belt', 'Ring', 'Amulet', 'Jewel'])

export const themesOf = (k: string): Theme[] => MARTIAL.includes(k) ? ['phys', 'ele'] : CASTER.includes(k) ? ['spell'] : k === 'Sceptre' ? ['minion'] : k === 'Focus' ? ['spell', 'minion'] : k === 'Quiver' ? ['attack']
  : k === 'Ring' || k === 'Gloves' ? ['attack', 'spell'] : k === 'Amulet' || k === 'Jewel' ? ['attack', 'spell', 'minion'] : k === 'Helmet' ? ['any', 'minion'] : ['any']
export const fitsTheme = (mod: Theme, want: Theme): boolean => mod === 'any' || mod === want || (mod === 'attack' && (want === 'phys' || want === 'ele'))

interface Rule { k: string[] | null; re: RegExp; stars: Worth['stars']; theme: Theme; why: string; t?: Affix }
const rule = (k: string[] | null, re: RegExp, stars: Worth['stars'], theme: Theme, why: string, t?: Affix): Rule => ({ k, re, stars, theme, why, ...(t ? { t } : {}) })
/** Sıra önemli: ilk uyan kural geçerli, özelden genele. */
export const RULES: Rule[] = [
  // --- her yerde boşa yer tutanlar
  rule(null, /^#% reduced Attribute Requirements$/, 0, 'any', 'kimse bunun için para vermez'),
  rule(null, /Light Radius/, 0, 'any', 'ışık yarıçapı değer katmaz'),
  rule(null, /^Gain # (Life|Mana) per enemy killed$/, 0, 'any', 'etkisi çok küçük'),
  rule(null, /Thorns/, 0, 'any', 'çok az build kullanır'),
  rule(null, /^Bears the Mark/, 0, 'any', 'yalnızca Abyss adımı için'),
  rule(null, /missing Runic Ward$/, 1, 'any', 'yalnızca Runic Ward\'ın eksikken çalışır'),
  // --- silah
  rule(MARTIAL, /^#% increased Physical Damage$/, 3, 'phys', 'silah hasarının temeli'),
  rule(MARTIAL, /^Adds # to # Physical Damage$/, 3, 'phys', 'düz fiziksel hasar, yüzdeyle çarpılır'),
  rule(MARTIAL, /^#% increased Physical Damage \/ \+# to Accuracy/, 2, 'phys', 'ikinci bir fiziksel hasar satırı'),
  rule(MARTIAL, /as Extra Physical Damage$/, 3, 'phys', 'toplam hasarı doğrudan artırır'),
  rule(MARTIAL, /all Attributes \/ #% increased Physical/, 2, 'phys', 'suffix\'ten fiziksel hasar'),
  rule(MARTIAL, /^Adds # to # (Fire|Cold|Lightning) Damage$/, 3, 'ele', 'elemental silahın temeli'),
  rule(MARTIAL, /^Gain #% of Damage as Extra (Fire|Cold|Lightning) Damage$/, 3, 'ele', 'toplam hasarı doğrudan artırır'),
  rule(MARTIAL, /^#% increased Elemental Damage with Attacks$/, 2, 'ele', 'elemental saldırıyı güçlendirir'),
  rule(MARTIAL, /Penetrate #% (Fire|Cold|Lightning) Resistance$/, 2, 'ele', 'direnç deler'),
  rule(MARTIAL, /^#% increased Attack Speed$/, 3, 'attack', 'her saldırı build\'i ister'),
  rule(MARTIAL, /^#% increased Attack Speed/, 2, 'attack', 'saldırı hızı, ek koşullu'),
  rule(null, /Level of all Trap Skills$/, 2, 'attack', 'yalnızca Trap build\'leri'),
  rule(MARTIAL, /Level of all (Attack|Melee|Projectile) Skills$/, 3, 'attack', 'yetenek seviyesi, en çok aranan suffix'),
  rule(MARTIAL, /^#% increased Critical Hit Chance$|^\+#% to Critical Damage Bonus$/, 3, 'attack', 'kritik build\'lerin olmazsa olmazı'),
  rule(MARTIAL, /Accuracy Rating \/ #% increased Critical Hit Chance$/, 2, 'attack', 'prefix\'ten kritik şansı'),
  rule(MARTIAL, /additional (Projectile|bolt)s?$|Loads # additional bolts/, 3, 'attack', 'ek mermi, hasarı katlar'),
  rule(MARTIAL, /Onslaught/, 2, 'attack', 'saldırı ve hareket hızı verir'),
  rule(MARTIAL, /^Leeches #% of Physical Damage as|Grants # Life per Enemy Hit/, 1, 'attack', 'rahatlık, fiyatı az etkiler'),
  // --- büyü silahı
  rule(CASTER, /^#% more Spell Damage$/, 3, 'spell', 'büyü hasarının temeli'),
  rule(CASTER, /^#% more Spell Damage \/ \+# to maximum Mana$/, 2, 'spell', 'ikinci bir büyü hasarı satırı'),
  rule([...CASTER, 'Focus'], /Level of all (\w+ )?Spell Skills/, 3, 'spell', 'yetenek seviyesi, en çok aranan mod'),
  rule(CASTER, /as Extra (Fire|Cold|Lightning|Chaos) Damage/, 2, 'spell', 'toplam hasarı artırır'),
  rule([...CASTER, 'Focus'], /^#% increased Cast Speed($| \/ Gain)/, 3, 'spell', 'her büyü build\'i ister'),
  rule([...CASTER, 'Focus'], /^#% increased Cast Speed/, 2, 'spell', 'cast speed, ama koşullu'),
  rule([...CASTER, 'Focus'], /^#% increased Critical (Hit Chance for Spells|Spell Damage Bonus)$/, 3, 'spell', 'kritik büyü build\'lerinin temeli'),
  rule([...CASTER, 'Focus'], /Spell Skills to fire # additional Projectiles/, 3, 'spell', 'ek mermi, hasarı katlar'),
  rule([...CASTER, 'Focus'], /Mana Regeneration Rate$|Mana Cost Efficiency$|\+# to maximum Mana$/, 1, 'spell', 'rahatlık, fiyatı az etkiler'),
  rule(['Focus'], /^#% more Spell Damage$/, 3, 'spell', 'büyü hasarı'),
  // --- sceptre ve minion
  rule(['Sceptre'], /^#% increased Spirit$/, 3, 'minion', 'daha çok minion ve aura demek'),
  rule(['Sceptre'], /^#% increased Spirit \/|\+# to Spirit$/, 2, 'minion', 'ek Spirit'),
  rule(['Sceptre', 'Focus', 'Helmet', 'Amulet'], /Level of all Minion Skills$/, 3, 'minion', 'minion build\'lerinin en çok aradığı mod'),
  rule(['Sceptre'], /^Aura Skills have/, 3, 'minion', 'aura gücü'),
  rule(['Sceptre'], /^Allies in your Presence (deal|have #% increased (Attack|Cast) Speed|have #% increased Critical)/, 2, 'minion', 'minion hasarını artırır'),
  rule(['Sceptre'], /^(Minions have #% increased maximum Life|Allies in your Presence)/, 1, 'minion', 'dayanıklılık, fiyatı az etkiler'),
  rule(['Jewel'], /^Minions (deal|have #% increased (Attack and Cast|Critical|Area))/, 3, 'minion', 'minion hasarı'),
  rule(null, /Minion|Allies|Companion|Offering|Spectre/, 1, 'minion', 'yalnızca bazı minion build\'leri'),
  // --- quiver
  rule(['Quiver'], /Level of all Projectile Skills$/, 3, 'attack', 'yetenek seviyesi, en çok aranan suffix'),
  rule(['Quiver'], /^#% increased (Damage with Bow Skills|Attack Speed|Critical (Hit Chance|Damage Bonus) for)/, 3, 'attack', 'her yay build\'i ister'),
  rule(['Quiver'], /additional Projectile|two additional/, 3, 'attack', 'ek mermi, hasarı katlar'),
  rule(['Quiver'], /^Adds # to # |Projectiles (deal|have) #% increased|bonuses|Chain/, 2, 'attack', 'hasar'),
  // --- eldiven
  rule(['Gloves'], /^#% increased Attack Speed$|Level of all Melee Skills$/, 3, 'attack', 'saldırı eldiveninin en çok aranan modu'),
  rule(['Gloves'], /^#% increased Critical Damage Bonus$/, 3, 'any', 'kritik hasar, eldivende az bulunur'),
  rule(['Gloves'], /^#% increased Critical Hit Chance$/, 2, 'any', 'kritik şansı'),
  rule(['Gloves'], /^#% increased Cast Speed/, 2, 'spell', 'büyü eldiveni'),
  rule(['Gloves'], /^Adds # to # /, 2, 'attack', 'saldırılara düz hasar'),
  // --- bot
  rule(['Boots'], /^#% increased Movement Speed$/, 3, 'any', 'botun olmazsa olmazı; %30 ve üstü aranır'),
  // --- yüzük, amulet
  rule(['Ring'], /^Adds # to # .*Attacks$/, 3, 'attack', 'saldırı yüzüğünün temeli'),
  rule(['Ring'], /with Spells$|Spells Gain/, 3, 'spell', 'büyülere ek hasar'),
  rule(['Ring', 'Amulet'], /^#% increased Cast Speed$/, 3, 'spell', 'büyü takısında çok aranır'),
  rule(['Ring'], /^#% increased (Attack|Skill) Speed$/, 2, 'attack', 'hız, yüzükte az bulunur'),
  rule(['Ring'], /^#% increased (Fire|Cold|Lightning|Chaos) Damage$/, 2, 'spell', 'tek element build\'leri için'),
  rule(['Ring', 'Amulet'], /maximum Mana$/, 2, 'spell', 'mana, büyü build\'leri için'),
  rule(['Amulet'], /Level of all Skills$|Quality of all Skills$/, 3, 'any', 'her build\'e uyar'),
  rule(['Amulet'], /Level of all Spell Skills$/, 3, 'spell', 'büyü amuletinin en çok aranan modu'),
  rule(['Amulet'], /Level of all (Melee|Projectile) Skills$/, 3, 'attack', 'saldırı amuletinin en çok aranan modu'),
  rule(['Amulet'], /^#% increased Spell Damage$/, 2, 'spell', 'büyü hasarı'),
  rule(['Amulet', 'Helmet'], /^#% increased Critical (Hit Chance|Damage Bonus)$/, 2, 'any', 'kritik build\'ler için'),
  rule(['Amulet'], /^#% increased (maximum Life|maximum Energy Shield|Global Armour)/, 2, 'any', 'yüzdelik savunma'),
  rule(['Ring', 'Amulet'], /all Elemental Resistances$/, 3, 'any', 'tek satırda üç direnç'),
  // --- savunma
  rule(null, /^\+# to Spirit$/, 3, 'any', 'Spirit her build\'in aradığı az bulunan kaynak'),
  rule(['Body Armour', 'Helmet', 'Amulet', 'Sceptre'], /Reservation Efficiency of Skills/, 3, 'any', 'daha çok aura ve minion'),
  rule(null, /Reservation Efficiency of Skills/, 2, 'any', 'daha çok aura ve minion'),
  rule(['Body Armour'], /Deflection|Prevent \+#% of Damage from Deflected/, 3, 'any', 'Evasion build\'lerinin en çok aradığı mod'),
  rule(WORN, /Deflection/, 2, 'any', 'Evasion build\'leri için'),
  rule(SHIELD, /Block chance|all maximum Resistances|all Maximum Elemental/i, 3, 'any', 'kalkanın en çok aranan modu'),
  rule(null, /to Maximum (Fire|Cold|Lightning|Chaos) Resistance$/, 3, 'any', 'en yüksek direnç sınırını artırır'),
  rule(['Body Armour', 'Jewel'], /^#% increased maximum Life$/, 3, 'any', 'yüzdelik can'),
  rule(null, /to (Fire|Cold|Lightning) and Chaos Resistances$/, 3, 'any', 'tek satırda iki direnç'),
  rule(WORN, /Energy Shield/, 2, 'any', 'Energy Shield build\'leri için savunma'),
  rule(WORN, /increased (Armour|Evasion)|to (Armour|Evasion Rating)( \/|$)/, 2, 'any', 'temel savunma'),
  rule(['Body Armour', 'Helmet'], /of Damage is taken from Mana|Recouped as Life$/, 1, 'any', 'bazı build\'ler'),
  rule(null, /^\+# to maximum Life/, 2, 'any', 'her build ister'),
  rule(null, /^#% increased Rarity of Items found$/, 2, 'any', 'eşya düşürmek için aranır'),
  // --- jewel
  rule(['Jewel'], /^#% increased (Critical Damage Bonus|Critical Hit Chance)/, 3, 'any', 'jewel\'de en çok aranan modlardan'),
  rule(['Jewel'], /^#% increased Attack Speed( with|$)/, 3, 'attack', 'hız, jewel\'de çok aranır'),
  rule(['Jewel'], /^#% increased Cast Speed$/, 3, 'spell', 'hız, jewel\'de çok aranır'),
  rule(['Jewel'], /^#% increased maximum Energy Shield$|^#% increased Movement Speed$/, 3, 'any', 'jewel\'de çok aranır'),
  rule(['Jewel'], /^#% increased (Spell|Elemental) Damage$|^Damage Penetrates/, 2, 'spell', 'hasar'),
  rule(['Jewel'], /^#% increased (Attack|Projectile|Melee|Global Physical) Damage$|^#% increased Damage with /, 2, 'attack', 'hasar'),
  rule(['Jewel'], /^#% increased (Magnitude of|Area of Effect$|Cooldown Recovery Rate$)|against Rare and Unique/, 2, 'any', 'çoğu build\'e uyar'),
  // --- dirençler ve dolgu
  rule(['Jewel'], /Resistance/, 1, 'any', 'jewel\'de hasar daha çok aranır'),
  rule(null, /^\+#% to (Fire|Cold|Lightning|Chaos) Resistance$/, 2, 'any', 'her build direnç tamamlamak ister'),
  rule(null, /^\+# to (Strength|Dexterity|Intelligence|all Attributes)/, 1, 'any', 'dolgu; ihtiyaç duyan alır'),
  rule(null, /Accuracy Rating$/, 1, 'attack', 'dolgu'),
  rule(null, /Attack/, 1, 'attack', 'yalnızca bazı build\'ler'),
  rule(null, /Spell|Cast|Curse/, 1, 'spell', 'yalnızca bazı build\'ler'),
]
const OTHER: Worth = { stars: 1, theme: 'any', why: 'yalnızca bazı build\'ler arar' }

/** Time-Lost jewel'da mod aynı, yalnızca yarıçaptaki pasiflere eklenir; kurallar modun kendisine bakar. */
const RADIUS = /(^| \/ )(?:Small|Notable) Passive Skills in Radius also grant /g

const cache = new WeakMap<ModDef, Map<string, Worth>>()
export function worthOf(k: string, m: ModDef): Worth {
  let by = cache.get(m)
  if (!by) cache.set(m, (by = new Map()))
  let w = by.get(k)
  if (!w) { const x = plainText(m).replace(RADIUS, '$1'); by.set(k, (w = RULES.find((r) => (!r.k || r.k.includes(k)) && (!r.t || r.t === m.t) && r.re.test(x)) ?? OTHER)) }
  return w
}
