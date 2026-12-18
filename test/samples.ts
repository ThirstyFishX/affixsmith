// Oyunun gelişmiş kopya biçiminde, bu proje için elle yazılmış örnekler.
const item = (...l: string[]) => l.join('\r\n')
export const RING_RARE = item(
  'Item Class: Rings', 'Rarity: Rare', 'Dusk Loop', 'Gold Ring', '--------', 'Requires: Level 60', '--------', 'Item Level: 80', '--------',
  '{ Implicit Modifier }', '12(6-15)% increased Rarity of Items found (implicit)', '--------',
  '{ Prefix Modifier "Stalwart" (Tier: 5) — Life }', '+52(40-59) to maximum Life',
  '{ Fractured Suffix Modifier "of the Volcano" (Tier: 3) — Elemental, Fire, Resistance }', '+33(31-35)% to Fire Resistance (fractured)',
  '{ Suffix Modifier "of the Penguin" (Tier: 7) — Elemental, Cold, Resistance }', '+12(11-15)% to Cold Resistance')
export const RING_OPEN = RING_RARE.replace('Fractured Suffix', 'Suffix').replace(' (fractured)', '')
export const RING_NORMAL = item('Item Class: Rings', 'Rarity: Normal', 'Superior Gold Ring', '--------', 'Requires: Level 40', '--------', 'Item Level: 68', '--------', '{ Implicit Modifier }', '8(6-15)% increased Rarity of Items found (implicit)')
export const BOW_MAGIC = item('Item Class: Bows', 'Rarity: Magic', "Squire's Heavy Bow of Nimbleness", '--------', 'Requires: Level 10, 20 Dex', '--------', 'Item Level: 30', '--------',
  '{ Prefix Modifier "Squire\'s" (Tier: 8) — Damage, Physical, Attack }', '17(15-19)% increased Physical Damage', '+18(16-20) to Accuracy Rating')
export const RING_BASIC = item('Item Class: Rings', 'Rarity: Rare', 'Dusk Loop', 'Gold Ring', '--------', 'Item Level: 80', '--------', '12% increased Rarity of Items found (implicit)', '--------', '+52 to maximum Life', '+33% to Fire Resistance', '+12% to Cold Resistance')
/** Time-Lost jewel: modlar yarıçaptaki pasiflere eklenir, oyun bunu satırın başına yazar. */
export const TIME_LOST = item('Item Class: Jewels', 'Rarity: Rare', 'Grim Bliss', 'Time-Lost Ruby', '--------', 'Item Level: 80', '--------', 'Small Passive Skills in Radius also grant 3% increased Armour', 'Notable Passive Skills in Radius also grant 3% increased Area of Effect', 'Notable Passive Skills in Radius also grant 1% increased maximum Life')
export const JEWEL = item('Item Class: Jewels', 'Rarity: Rare', 'Grim Spark', 'Ruby', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Armoured" (Tier: 1) — Armour }', '15(10-20)% increased Armour')
export const UNIQUE = item('Item Class: Rings', 'Rarity: Unique', 'Test Unique', 'Gold Ring', '--------', 'Item Level: 80', '--------', '{ Implicit Modifier }', '10(6-15)% increased Rarity of Items found (implicit)', '--------', '{ Unique Modifier — Life }', '+40(30-50) to maximum Life', '--------', 'Bir hikâye metni')
export const TURKISH = item('Eşya Sınıfı: Yüzükler', 'Nadirlik: Nadir', 'X', '--------', 'Eşya Seviyesi: 80')
export const RING_MAGIC = item('Item Class: Rings', 'Rarity: Magic', 'Stalwart Gold Ring', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Stalwart" (Tier: 5) — Life }', '+52(40-59) to maximum Life')
export const RING_UNREVEALED = RING_OPEN + '\r\n{ Desecrated Suffix Modifier }\r\nUnrevealed Desecrated Modifier'
/** Gerçek oyundan kopyalandı (1.0.0, 2026-12-14); değiştirme. */
export const WAND_REAL = item(
  "Item Class: Wands",
  "Rarity: Rare",
  "Mind Charm",
  "Attuned Wand",
  "--------",
  "Requires: Level 48",
  "--------",
  "Sockets: S ",
  "--------",
  "Item Level: 81",
  "--------",
  "50% increased Spell Damage (rune)",
  "--------",
  "Grants Skill: Level 18 Mana Drain",
  "--------",
  "{ Prefix Modifier \"Professor's\" (Tier: 5) }\n32(32-36)% more Spell Damage",
  "{ Prefix Modifier \"Cataclysmic\" (Tier: 2) — Chaos, Caster, Gem }\n+3 to Level of all Chaos Spell Skills",
  "{ Suffix Modifier \"of the Proficient\" (Tier: 1) }\n35% reduced Attribute Requirements",
  "{ Suffix Modifier \"of Sortilege\" (Tier: 4) — Caster, Speed }\n20(19-21)% increased Cast Speed",
)
/** Kullanıcının tam Abyss (Putrefaction) ile yaptığı robe; iki soketi dolu. */
export const ROBE = item(
  'Item Class: Body Armours', 'Rarity: Rare', 'Horror Shell', 'Vile Robe', '--------', 'Quality: +20% (augmented)', 'Energy Shield: 683 (augmented)', '--------',
  'Requires: Level 65, 121 Int', '--------', 'Sockets: S S ', '--------', 'Item Level: 82', '--------',
  '36% increased Armour, Evasion and Energy Shield (rune)', '--------',
  '{ Desecrated Prefix Modifier "Exarch\'s" (Tier: 2) — Life, Defences, Energy Shield }', '37(33-38)% increased Energy Shield', '+33(33-41) to maximum Life',
  '{ Desecrated Prefix Modifier "Strong-Willed" (Tier: 7) — Defences, Energy Shield }', '41(27-42)% increased Energy Shield',
  '{ Desecrated Prefix Modifier "Resplendent" (Tier: 1) — Defences, Energy Shield }', '+95(91-96) to maximum Energy Shield',
  '{ Desecrated Suffix Modifier "of Iron Skin" (Tier: 7) }', '+69(50-72) to Stun Threshold',
  '{ Desecrated Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }', '+38(36-40)% to Cold Resistance',
  '{ Desecrated Suffix Modifier "of the Tempest" (Tier: 4) — Elemental, Lightning, Resistance }', '+30(26-30)% to Lightning Resistance', '--------',
  'Corrupted')
/** Gerçek oyundan kopyalandı (2026-12-18): rün, iki yetenek, sitede üç karşılığı olan satır. */
export const SCREAM = item(
  "Item Class: Staves",
  "Rarity: Unique",
  "Screamcatcher",
  "Roaring Staff",
  "--------",
  "Quality: +12% (augmented)",
  "--------",
  "Requires: Level 65, 121 Int",
  "--------",
  "Sockets: S S ",
  "--------",
  "Item Level: 82",
  "--------",
  "24% increased Critical Hit Chance for Spells (rune)",
  "+1 to Level of all Spell Skills (rune)",
  "--------",
  "Grants Skill: Level 19 Unleash",
  "--------",
  "Grants Skill: Level 19 Eternal Screams",
  "--------",
  "{ Unique Modifier — Damage, Caster }",
  "97(80-100)% more Spell Damage",
  "{ Unique Modifier — Attribute }",
  "+30 to Intelligence",
  "{ Unique Modifier — Physical, Caster, Gem }",
  "+3 to Level of all Physical Spell Skills",
  "{ Unique Modifier }",
  "Debuffs you inflict have 20(20-30)% increased Slow Magnitude",
  "{ Unique Modifier — Elemental }",
  "Deal no Elemental Damage — Unscalable Value",
  "{ Unique Modifier }",
  "Enemies Pinned by you are Pacified — Unscalable Value",
  "{ Unique Modifier }",
  "50% increased Pin Buildup",
  "{ Unique Modifier }",
  "Trigger Eternal Screams when you Pin a target — Unscalable Value",
  "--------",
  "Corrupted",
)
