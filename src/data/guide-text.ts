import type { GuideStep } from '../core/types.ts'

/**
 * The words of the campaign guide, written for game version 1.0 (acts 1 to 6). Names and levels of the areas and the numbers of the permanent
 * bonuses aren't here: they come from the game data with every build (guide.ts), and so does the warning when the game and this file no longer match.
 *
 * Order of the route: Exile UI by Lailloken (MIT). Hints for acts 1 to 4: PoE2 leveling guide by domistae (MIT). Rewards and quests: PoE2DB.
 */
type More = Omit<GuideStep, 't' | 'to'>
const act = (en: string, tr: string, more: More = {}): GuideStep => ({ t: [en, tr], ...more })
/** Go to another area; ticks itself when the player gets there. Without words of its own it says the name of the area. */
const go = (to: string, words?: [string, string] | null, more: More = {}): GuideStep => ({ to, ...(words ? { t: words } : {}), ...more })
/** Loot, not needed. */
const opt = (en: string, tr: string, g?: string, more: More = {}): GuideStep => ({ t: [en, tr], o: 1, ...(g ? { g } : {}), ...more })
/** Only worth it with the first character of a league. */
const once = (en: string, tr: string, g?: string, more: More = {}): GuideStep => ({ t: [en, tr], f: 1, ...(g ? { g } : {}), ...more })
const PORTAL = act('Portal back to town', 'Portalla Town\'a dön')

const GEM = 'Uncut Skill Gem', SUPPORT = 'Uncut Support Gem', SPIRIT = 'Uncut Spirit Gem', SOCKET = "Artificer's Orb", ANVIL = 'Verisium Anvil'

/**
 * Passive points: how many, and where they usually arrive. Each one is ticked by the line the game writes when the points arrive.
 * Books can be read anywhere, so the place is only a hint.
 */
export const POINTS: Record<string, { n: number; at: string[] }> = {
  crowbell: { n: 2, at: ['G1_11'] }, lute: { n: 2, at: ['G1_town'] },
  kabala: { n: 2, at: ['G2_4_1'] }, letter: { n: 2, at: ['G2_town'] },
  silverfist: { n: 2, at: ['G3_3'] }, blood: { n: 2, at: ['G3_16'] },
  tujen: { n: 2, at: ['G4_town'] }, yama: { n: 2, at: ['G4_4_3'] },
  cedrus: { n: 2, at: ['G5_town'] }, armando: { n: 2, at: ['G5_4'] },
  oriana: { n: 2, at: ['G6_5'] }, doryani: { n: 2, at: ['G_Endgame_Town'] },
}
/** Permanent bonuses: the page of PoE2DB that says how much, and the words from the day this was written. With more than one entry the player picks one. */
export const BONUSES: Record<string, { page: string; /** What the page said. */ was: string[]; /** How the guide says it: the same numbers in the same order. */ x: string[] }> = {
  beira: { page: 'Clearfell', was: ['+10% to Cold Resistance'], x: ['+10% to Cold Resistance'] },
  mists: { page: 'Freythorn', was: ['+30 to Spirit'], x: ['+30 to Spirit'] },
  candlemass: { page: 'Ogham_Manor', was: ['+20 to maximum Life'], x: ['+20 to maximum Life'] },
  medallion: { page: 'Valley_of_the_Titans', was: ['30% increased Charm Charges gained +1 Charm Slot', '30% increased Charm Effect Duration +1 Charm Slot'], x: ['30% increased Charm Charges gained, +1 Charm Slot', '30% increased Charm Effect Duration, +1 Charm Slot'] },
  garukhan: { page: 'The_Spires_of_Deshar', was: ['+10% to Lightning Resistance'], x: ['+10% to Lightning Resistance'] },
  venom: { page: 'The_Venom_Crypts', was: ['25% increased Stun Threshold', '30% increased Elemental Ailment Threshold', '25% increased Mana Regeneration Rate'], x: ['25% increased Stun Threshold', '30% increased Elemental Ailment Threshold', '25% increased Mana Regeneration Rate'] },
  blackjaw: { page: 'Jiquanis_Machinarium', was: ['+10% to Fire Resistance'], x: ['+10% to Fire Resistance'] },
  ignagduk: { page: 'The_Azak_Bog', was: ['+30 to Spirit'], x: ['+30 to Spirit'] },
  shark: { page: 'Whakapanu_Island', was: ['+30% increased Global Armour, Evasion and Energy Shield', '+15% of Armour also applies to Elemental Damage', 'Gain Deflection Rating equal to 12% of Evasion Rating', '+12% faster start of Energy Shield Recharge'], x: ['30% increased Global Armour, Evasion and Energy Shield', '15% of Armour also applies to Elemental Damage, 12% of Evasion Rating as Deflection, 12% faster start of Energy Shield Recharge'] },
  navali: { page: 'Eye_of_Hinekora', was: ['5% increased Maximum Mana'], x: ['5% increased Maximum Mana'] },
  tattoos: { page: 'Halls_of_the_Dead', was: ['Grants Bonus Attributes And Resistances'], x: ['Attributes and Resistances'] },
  goddess: { page: 'Abandoned_Prison', was: ['30% increased Life Recovery from Flasks', '30% increased Mana Recovery from Flasks'], x: ['30% increased Life Recovery from Flasks', '30% increased Mana Recovery from Flasks'] },
  vial: { page: 'Mysterious_Vial', was: ['5% increased Maximum Life'], x: ['5% increased Maximum Life'] },
  blight: { page: 'Blighted_Crypt', was: ['+40 to Spirit'], x: ['+40 to Spirit'] },
}

/** Where the reward for this area is handed out, if it is another one: PoE2DB marks the place of the quest, the guide the step that brings the points. */
export const LATER: Record<string, string> = { G6_6_2: 'G_Endgame_Town' }
/** Other copies of an area that the game uses during a quest. */
export const SAME: Record<string, string> = { G2_3a: 'G2_3', G2_3s: 'G2_3', G2_8a: 'G2_8', G3_10: 'G3_10_Airlock' }

/** All areas in the order of the route. `skip`: the way never leads through here. */
export const ROUTE: { id: string; skip?: 1; s: GuideStep[] }[] = [
  // --- Act 1
  { id: 'G1_1', s: [act('Kill the Bloated Miller at the end', "Sondaki Bloated Miller'ı öldür"), go('G1_town')] },
  { id: 'G1_town', s: [
    act('Renly: take the gem', "Renly: gem'i al", { g: GEM, till: 'G1_4' }),
    go('G1_2'),
    opt('Renly: reward for The Devourer', 'Renly: The Devourer ödülü', SUPPORT, { need: 'G1_3', till: 'G1_7' }),
    act('Renly: have the Runed Spikes made', 'Renly: Runed Spikes yaptır', { need: 'G1_5', till: 'G1_6' }),
    act('Waypoint back to The Grelwood', "Waypoint ile The Grelwood'a dön", { need: 'G1_5', till: 'G1_6' }),
    act('Una: give her the lute, read the book', 'Una: lavtayı ver, kitabı oku', { need: 'G1_13_1', p: 'lute' }),
    opt('Finn: pick a charm', 'Finn: bir charm seç', 'Charm', { need: 'G1_12', till: 'G2_town' }),
    once('Renly: give him the Smithing Tools', "Renly: Smithing Tools'u ver", 'Salvage Bench', { need: 'G1_13_2', till: 'G2_town' }),
    act('Leitis: take the gem', "Leitis: gem'i al", { g: GEM, need: 'G1_15', till: 'G2_town' }),
    go('G2_1', ["The Hooded One: follow the Beast's trail", "The Hooded One: Beast'in izini sür"], { need: 'G1_15' }),
  ] },
  { id: 'G1_2', s: [
    act('Kill Beira of the Rotten Pack, use the head', "Beira of the Rotten Pack'i öldür, düşen başı kullan", { b: 'beira' }),
    go('G1_4'),
    opt('Stash in the Mysterious Campsite', "Mysterious Campsite'taki sandık", GEM),
    opt('Mud Burrow: kill The Devourer', "Mud Burrow: The Devourer'ı öldür", `${GEM}, ${SUPPORT}`),
  ] },
  { id: 'G1_3', skip: 1, s: [opt('Kill The Devourer', "The Devourer'ı öldür", GEM), opt('Then talk to Renly in town', 'Sonra Town\'da Renly ile konuş', SUPPORT)] },
  { id: 'G1_4', s: [
    act('Follow the glowing roots to the Tree of Souls, talk to Una', "Parlayan kökleri Tree of Souls'a kadar izle, Una ile konuş", { till: 'G1_5' }),
    go('G1_5', ['Follow the river upstream to The Red Vale', 'Nehri yukarı doğru izle: The Red Vale']),
    act('Break the 3 Runic Seals at the tree', "Ağaçtaki 3 Runic Seal'ı kır", { need: 'G1_5', till: 'G1_7' }),
    go('G1_6', ['Follow the mushrooms to The Grim Tangle', 'Mantarları izle: The Grim Tangle'], { need: 'G1_5' }),
    opt('Kill the Brambleghast (tough)', "Brambleghast'ı öldür (zor)", GEM),
    opt('Kill the witch in the hut', 'Kulübedeki cadıyı öldür', SUPPORT),
  ] },
  { id: 'G1_5', s: [act('Use the 3 obelisks. The Rust King comes at the last one', '3 dikilitaşı kullan. Sonuncuda The Rust King çıkar'), act('Portal to town, then talk to Renly', 'Portalla Town\'a dön, Renly ile konuş')] },
  { id: 'G1_6', s: [act('Una clears the roots that block the way', 'Yolu kapatan kökleri Una açar'), go('G1_7', ['Follow the caskets to the Cemetery of the Eternals', 'Tabutları izle: Cemetery of the Eternals']), opt('Kill Ervig, the Rotted Druid', "Ervig, the Rotted Druid'i öldür", SUPPORT)] },
  { id: 'G1_7', s: [
    go('G1_9', ['Tomb of the Consort: first key piece', 'Tomb of the Consort: ilk anahtar parçası']),
    go('G1_8', ['Mausoleum of the Praetor: second key piece', 'Mausoleum of the Praetor: ikinci anahtar parçası']),
    act('Open the gate, kill Lachlann', "Kapıyı aç, Lachlann'ı öldür", { need: 'G1_8' }),
    go('G1_11', null, { need: 'G1_8' }),
    opt("Bring the sword back to the Knight's Grave", "Kılıcı Knight's Grave'e geri götür", 'Orb of Alchemy'),
    opt('Ancient Ruin at the edge', 'Kenardaki Ancient Ruin', 'Ring'),
  ] },
  { id: 'G1_9', s: [act('Kill Asinia, take the key piece', "Asinia'yı öldür, anahtar parçasını al"), act('Back to the Cemetery of the Eternals', "Cemetery of the Eternals'a dön"), opt("The knight's hidden treasure", 'Şövalyenin gizli hazinesi', SUPPORT)] },
  { id: 'G1_8', s: [act('Kill Draven, take the key piece', "Draven'ı öldür, anahtar parçasını al"), act('Back to the Cemetery of the Eternals', "Cemetery of the Eternals'a dön"), opt('Forgotten Riches at the edge', 'Kenardaki Forgotten Riches', SUPPORT)] },
  { id: 'G1_11', s: [
    act('Follow the blood trails, kill The Crowbell, read the book', "Kan izlerini izle, The Crowbell'i öldür, kitabı oku", { p: 'crowbell' }),
    go('G1_13_1', ['Ogham Farmlands: touch the waypoint', 'Ogham Farmlands: waypointe dokun']),
    go('G1_12', ['Follow the edge to Freythorn', 'Kenardan git: Freythorn']),
    opt('Small ritual in the middle', 'Ortadaki küçük ritüel', GEM),
  ] },
  { id: 'G1_13_1', s: [act("Una's home: take the lute. She gives you a book for it", "Una'nın evi: lavtayı al. Karşılığında kitap verir", { p: 'lute' }), go('G1_13_2'), opt('Crop circle', 'Ekin çemberi', GEM)] },
  { id: 'G1_12', s: [act('Clear the 3 small altars', '3 küçük sunağı temizle'), act('Big altar: kill The King in the Mists, use the skull', "Büyük sunak: The King in the Mists'i öldür, kafatasını kullan", { b: 'mists' }), PORTAL] },
  { id: 'G1_13_2', s: [
    act('Kill The Executioner, free Leitis', "The Executioner'ı öldür, Leitis'i kurtar"),
    go('G1_14'),
    once('Follow the paved road: Smithing Tools in the workshop', 'Taş yolu izle: atölyedeki Smithing Tools', 'Salvage Bench'),
    opt('Chest in the same house', 'Aynı evdeki sandık', SOCKET),
  ] },
  { id: 'G1_14', s: [go('G1_15'), opt('Gallows at the edge', 'Kenardaki darağacı', SUPPORT)] },
  { id: 'G1_15', s: [act('Floor 1: kill Candlemass, use the essence', "1. kat: Candlemass'ı öldür, essence'ı kullan", { b: 'candlemass' }), act('Floor 3: kill Count Geonor', "3. kat: Count Geonor'u öldür"), PORTAL] },
  // --- Act 2
  { id: 'G2_1', s: [act('Kill Rathbreaker', "Rathbreaker'ı öldür"), act('Zarka at the start: take the gem', "Baştaki Zarka: gem'i al", { g: GEM }), go('G2_town'), opt('Chest in the camp', 'Kamptaki sandık', SUPPORT)] },
  { id: 'G2_town', s: [
    act('Talk to Asala, then use the Desert Map', "Asala ile konuş, sonra Desert Map'i kullan", { till: 'G2_10_1' }),
    go('G2_10_1'),
    act('Talk to Risu', 'Risu ile konuş', { need: 'G2_10_2', till: 'G2_2' }),
    go('G2_2', null, { need: 'G2_10_2' }),
    act('Zarka: take the gem', "Zarka: gem'i al", { g: GEM, need: 'G2_3', till: 'G2_5_1' }),
    go('G2_5_1', null, { need: 'G2_3' }),
    act('Zarka: give her the tusks', 'Zarka: dişleri ver', { g: SUPPORT, need: 'G2_5_2', till: 'G2_6' }),
    go('G2_4_1', null, { need: 'G2_5_2' }),
    act('Zarka: give her the Essence of Water', "Zarka: Essence of Water'ı ver", { g: SUPPORT, need: 'G2_4_3', till: 'G2_7' }),
    go('G2_6', null, { need: 'G2_4_3' }),
    act('Zarka: give her the ruby, take the horn', 'Zarka: yakutu ver, boruyu al', { g: SUPPORT, need: 'G2_7', till: 'G2_8' }),
    act("Traitor's Passage on the map: sound the horn at the front, talk to Asala", "Haritadan Traitor's Passage: önde boruyu çal, Asala ile konuş", { need: 'G2_7', till: 'G2_8' }),
    go('G2_8', null, { need: 'G2_7' }),
    act('Shambrin: give the Final Letter, read the book', "Shambrin: Final Letter'ı ver, kitabı oku", { need: 'G2_8', p: 'letter' }),
    go('G2_13', ['Trial of the Sekhemas, if you have the key', 'Trial of the Sekhemas (anahtarın varsa)'], { need: 'G2_2', a: 1 }),
    go('G2_12', null, { need: 'G2_9_2' }),
    act('At the front: The Hooded One', 'En önde: The Hooded One', { need: 'G2_12', till: 'G3_1' }),
    go('G3_1', ['Asala: Sandswept Marsh', 'Asala: Sandswept Marsh'], { need: 'G2_12' }),
  ] },
  { id: 'G2_10_1', s: [go('G2_10_2'), opt('Faridun War Cache at the edge', 'Kenardaki Faridun War Cache', SOCKET)] },
  { id: 'G2_10_2', s: [act('Follow the rails, kill Rudja', "Rayları izle, Rudja'yı öldür"), act('Free Risu from the cage', "Kafesteki Risu'yu kurtar"), PORTAL] },
  { id: 'G2_2', s: [
    act('Sound the horn at the front, talk to Asala', 'Önde boruyu çal, Asala ile konuş', { need: 'G2_7', till: 'G2_8' }),
    go('G2_3', ['At the fork take the side without parchment: The Halani Gates', 'Yol ayrımında parşömensiz taraf: The Halani Gates']),
    opt('The side with parchment: kill Balbala for the trial key', "Parşömenli taraf: trial anahtarı için Balbala'yı öldür", "Balbala's Barya"),
    opt('Bell Chest', 'Bell Chest', GEM),
  ] },
  { id: 'G2_3', s: [act('Asala opens the gates', 'Kapıları Asala açar'), act('Kill Jamanra', "Jamanra'yı öldür"), act('Down the stairs to the checkpoint, portal out', "Merdivenden checkpoint'e in, portalla çık"), opt('Tents before the gates', 'Kapılardan önceki çadırlar', 'Weapon')] },
  { id: 'G2_13', s: [act('Finish the trial, pick your Ascendancy', "Trial'ı bitir, Ascendancy'ni seç", { a: 1 })] },
  { id: 'G2_5_1', s: [go('G2_5_2'), opt('Cracks in the ground lead to the Lightless Passage', "Yerdeki çatlaklar Lightless Passage'a götürür", 'The Well of Souls'), opt('Fossil shrine', 'Fosil sunağı', SUPPORT)] },
  { id: 'Abyss_Intro', skip: 1, s: [go('Abyss_Hub', null, { o: 1 })] },
  { id: 'Abyss_Hub', skip: 1, s: [opt('Desecrated mods are revealed here. You can come back any time', 'Desecrated modlar burada açılır. İstediğin zaman gelebilirsin')] },
  { id: 'G2_5_2', s: [act('Kill hyenas until the Sun Clan Relic drops. The altar in the Valley of the Titans needs it', "Sun Clan Relic düşene kadar sırtlan öldür. Valley of the Titans'taki sunak için lazım", { b: 'medallion' }), act('Kill Ekbab and Iktab, take the tusks', "Ekbab ve Iktab'ı öldür, dişleri al"), PORTAL] },
  { id: 'G2_4_1', s: [
    act('Kill snakes until the Kabala Clan Relic drops. The altar in the Valley of the Titans needs it', "Kabala Clan Relic düşene kadar yılan öldür. Valley of the Titans'taki sunak için lazım", { b: 'medallion' }),
    act('Kill Kabala, read the book', "Kabala'yı öldür, kitabı oku", { p: 'kabala' }),
    go('G2_4_2'),
    opt('Abandoned Shrine down the stairs', 'Merdivenin altındaki Abandoned Shrine', 'Amulet'),
  ] },
  { id: 'G2_4_2', s: [go('G2_4_3'), opt('Golden Tomb', 'Golden Tomb', SPIRIT)] },
  { id: 'G2_4_3', s: [act('The Heart of Keth: kill Azarian', "The Heart of Keth: Azarian'ı öldür"), act('Water Goddess: take the cinders, then the Essence of Water', "Su tanrıçası: közleri, sonra Essence of Water'ı al"), PORTAL, opt('Guarded sarcophagus', 'Korunan lahit', SUPPORT), opt('Pick an offering', 'Adaklardan birini seç', 'Ring')] },
  { id: 'G2_6', s: [
    act('Use the seal at the end of each of the 3 canyons', '3 kanyonun her birinin sonundaki mührü kullan'),
    act('In one of them: put both relics on the altar, pick a bonus', "Birinde: iki Relic'i sunağa koy, bonusu seç", { b: 'medallion' }),
    go('G2_7'),
  ] },
  { id: 'G2_7', s: [act('Kill Zalmarath, take the ruby', "Zalmarath'ı öldür, yakutu al"), PORTAL, opt("The titan's sword", 'Titanın kılıcı', 'Iron Rune')] },
  { id: 'G2_8', s: [
    act('Fallen dekhara near the towers: take the Final Letter', "Kulelerin yanındaki ölü dekhara: Final Letter'ı al", { p: 'letter' }),
    go('G2_9_1'),
    opt('Vultures on the muddy side path: easier trial key than Balbala', "Çamurlu yan yoldaki akbabalar: Balbala'dan kolay trial anahtarı", 'Djinn Barya'),
    opt('Skeleton on the side path', 'Yan yoldaki iskelet', SOCKET),
  ] },
  { id: 'G2_9_1', s: [go('G2_9_2'), opt('Shifting Vases', 'Shifting Vases', SUPPORT)] },
  { id: 'G2_9_2', s: [act('Activate the statue of the Sisters of Garukhan', 'Sisters of Garukhan heykelini etkinleştir', { b: 'garukhan' }), act('Kill Tor Gul at the far end', "En uçtaki Tor Gul'u öldür"), PORTAL] },
  { id: 'G2_12', s: [act('Kill Jamanra, the Abomination', "Jamanra, the Abomination'ı öldür"), act('Talk to Asala, portal back to town', 'Asala ile konuş, portalla Town\'a dön')] },
  // --- Act 3
  { id: 'G3_1', s: [go('G3_town'), opt('Kill Rootdredge', "Rootdredge'i öldür", GEM), opt('Orok Campfire near the exit', 'Çıkışa yakın Orok Campfire', "Jeweller's Orb")] },
  { id: 'G3_town', s: [
    go('G3_3', ['Top exit: Jungle Ruins', 'Üst çıkış: Jungle Ruins']),
    act("Servi: give her the venom, pick one draught. You can't change it later", 'Servi: zehri ver, bir iksir seç. Sonradan değişmez', { need: 'G3_4', b: 'venom' }),
    opt('Servi: give her the spear', 'Servi: mızrağı ver', 'Charm', { need: 'G3_7', till: 'G3_12' }),
    go('G3_10_Airlock', ['The Trial of Chaos, if you have the Ultimatum', "The Trial of Chaos (Ultimatum'un varsa)"], { need: 'G3_5', a: 1 }),
    go('G3_8', ['Down the stairs, Alva: The Drowned City', 'Aşağı in, Alva: The Drowned City'], { need: 'G3_7' }),
    once('Oswald: give him the hammer', 'Oswald: çekici ver', 'Forgemaster\'s Bench', { need: 'G3_9', till: 'G3_14' }),
    go('G3_12', ['Down the stairs, the door behind Alva', "Aşağı in, Alva'nın arkasındaki kapı"], { need: 'G3_11' }),
    go('G3_14', ['Through the gateway, down the stairs: Utzaal', 'Geçitten gir, aşağı in: Utzaal'], { need: 'G3_12' }),
    go('G4_town', ['Doryani, then Alva: Kingsmarch', 'Doryani, sonra Alva: Kingsmarch'], { need: 'G3_17' }),
  ] },
  { id: 'G3_3', s: [
    act('Kill Mighty Silverfist in the middle, read the book', "Ortadaki Mighty Silverfist'i öldür, kitabı oku", { p: 'silverfist' }),
    go('G3_4', ['Follow the snakes to The Venom Crypts', 'Yılanları izle: The Venom Crypts']),
    go('G3_2_1', null, { need: 'G3_4' }),
    act('Put the Large Soul Core on the Stone Altar', "Large Soul Core'u Stone Altar'a koy", { need: 'G3_6_2', till: 'G3_2_2' }),
    go('G3_2_2', null, { need: 'G3_6_2' }),
    opt('Troubled Camp', 'Troubled Camp', 'Rare gloves'),
  ] },
  { id: 'G3_4', s: [act('Find the corpse, take the venom for Servi', 'Cesedi bul, Servi için zehri al', { b: 'venom' }), act('Leave by the exit: back to Jungle Ruins', "Çıkıştan çık: Jungle Ruins'e dön"), opt('Sarcophagus in the side crypt', 'Yan mahzendeki lahit', SUPPORT)] },
  { id: 'G3_2_1', s: [go('G3_5', ['Chimeral Wetlands. The camp can show you the way', 'Chimeral Wetlands. Kamptaki kişi yolu gösterebilir']), opt('Camp', 'Kamp', 'Rare boots')] },
  { id: 'G3_5', s: [
    go('G3_10_Airlock', ['The Temple of Chaos: touch the waypoint', 'The Temple of Chaos: waypointe dokun']),
    act('Kill the Chimera, take the Inscribed Ultimatum, the key to the trial', "Chimera'yı öldür, trial anahtarı olan Inscribed Ultimatum'u al"),
    go('G3_6_1'),
    opt('Camp', 'Kamp', 'Rare helmet'),
  ] },
  { id: 'G3_10_Airlock', s: [act('Finish The Trial of Chaos. You can also do it later', "The Trial of Chaos'u bitir. Sonraya da bırakabilirsin", { a: 1 })] },
  { id: 'G3_6_1', s: [act('Open the side room with Soul Cores, kill Blackjaw, use the Flame Core', "Yan odayı Soul Core'larla aç, Blackjaw'ı öldür, Flame Core'u kullan", { b: 'blackjaw' }), go('G3_6_2', ["Open the exit with Soul Cores: Jiquani's Sanctum", "Çıkışı Soul Core'larla aç: Jiquani's Sanctum"])] },
  { id: 'G3_6_2', s: [act('Put a Soul Core into each of the 2 generators', '2 jeneratöre birer Soul Core koy'), act('Back at the start: take the Large Soul Core, kill Zicoatl', "Başa dön: Large Soul Core'u al, Zicoatl'ı öldür"), act('Waypoint to Jungle Ruins', "Waypoint ile Jungle Ruins'e dön")] },
  { id: 'G3_2_2', s: [act('Use the mechanism at the very end', 'En sondaki mekanizmayı çalıştır'), go('G3_7'), opt("Narag's Hut", "Narag's Hut", 'Rare weapon'), opt('Grave Findings', 'Grave Findings', 'Rare belt')] },
  { id: 'G3_7', s: [act('Kill Ignagduk, use the skull', "Ignagduk'u öldür, kafatasını kullan", { b: 'ignagduk' }), PORTAL] },
  { id: 'G3_8', s: [go('G3_11'), once('The Molten Vault', 'The Molten Vault', 'Forgemaster\'s Bench')] },
  { id: 'G3_9', skip: 1, s: [once('Kill Mektul, bring the hammer to Oswald', "Mektul'u öldür, çekici Oswald'a götür", 'Forgemaster\'s Bench')] },
  { id: 'G3_11', s: [act('Kill The Queen of Filth, take the idol', "The Queen of Filth'i öldür, idolü al"), PORTAL, opt('3 mushrooms for the cauldron', 'Kazan için 3 mantar', 'Flasks')] },
  { id: 'G3_12', s: [act('The way up is in a corner. Kill Ketzuli at the top', "Yukarı yol köşelerden birinde. En üstteki Ketzuli'yi öldür"), act('Talk to Alva, go back to town', 'Alva ile konuş, Town\'a dön')] },
  { id: 'G3_14', s: [act('Kill Vaal Goliaths until the Sacrificial Heart drops. The altar in Aggorat needs it', "Sacrificial Heart düşene kadar Vaal Goliath öldür. Aggorat'taki sunak için lazım", { p: 'blood' }), act('Follow the paved road, kill Viper', "Taş yolu izle, Viper'ı öldür"), go('G3_16')] },
  { id: 'G3_16', s: [act('Put the heart on the sacrificial altar, use the dagger', 'Kalbi kurban sunağına koy, hançeri kullan', { p: 'blood' }), go('G3_17')] },
  { id: 'G3_17', s: [act('Kill Doryani', "Doryani'yi öldür"), PORTAL] },
  // --- Act 4
  { id: 'G4_town', s: [
    act('Doryani, then Alva and Rog: take the Boat Charter', "Doryani, sonra Alva ve Rog: Boat Charter'ı al", { till: 'G4_1_1' }),
    act('Makoru sails you to the islands. Next says which one comes first', "Makoru seni adalara götürür. Hangisinin önce olduğu Sıradaki'de yazar", { till: 'G4_8b' }),
    act("Dannig: have the Verisium Spikes made, back to Journey's End", "Dannig: Verisium Spikes yaptır, Journey's End'e dön", { need: 'G4_2_2', till: 'G4_8b' }),
    act('Tujen, once Omniphobia is dead: take the book, read it', 'Tujen (Omniphobia ölünce): kitabı al, oku', { need: 'G4_2_2', p: 'tujen' }),
    act('Kaimana, once she is here: give her the Shark Fin', "Kaimana buraya gelince: Shark Fin'i ver", { need: 'G4_11_1b', b: 'shark' }),
    act('With all weapon pieces: The Hooded One', 'Silah parçaları tamamsa: The Hooded One', { need: 'G4_4_3', till: 'G4_8b' }),
    go('G4_8b', null, { need: 'G4_4_3' }),
    go('G4_11_1b', null, { need: 'G4_10' }),
    go('G5_1', ['The Hooded One, then Makoru: Oriath', 'The Hooded One, sonra Makoru: Oriath'], { need: 'G4_11_2' }),
    opt('Rog: give him the Humming Pearl', "Rog: Humming Pearl'ü ver", 'Amulet', { need: 'G4_3_2', till: 'G5_1' }),
    once('Dannig: give him the 4 Torn Map Pieces', "Dannig: 4 Torn Map Piece'i ver", ANVIL, { need: 'G4_7', till: 'G5_1' }),
  ] },
  { id: 'G4_1_1', s: [go('G4_1_2'), once('Torn Map Piece on the sailor near the shore', 'Kıyıdaki denizcide Torn Map Piece', ANVIL), opt('Kill The Blind Beast', "The Blind Beast'i öldür", GEM), opt('Beast Pen', 'Beast Pen', `${GEM}, ${SUPPORT}`)] },
  { id: 'G4_1_2', s: [act('Follow the lava upstream, kill Krutog', "Lavı yukarı doğru izle, Krutog'u öldür"), act('Free Matiki from the cage. He takes you to the Eye of Hinekora', "Kafesteki Matiki'yi kurtar. Seni Eye of Hinekora'ya o götürür"), opt('Magma Twins in the nest', 'Yuvadaki Magma Twins', 'Ring')] },
  { id: 'G4_2_1', s: [go('G4_2_2', ["Follow the beach: Journey's End", "Sahili izle: Journey's End"]), once('Torn Map Piece in the stash', "Zuladaki Torn Map Piece", ANVIL)] },
  { id: 'G4_2_2', s: [
    act('Talk to Tujen, kill Captain Hartlin, take the Verisium', "Tujen ile konuş, Captain Hartlin'i öldür, Verisium'u al"),
    act('Town: Dannig makes the Verisium Spikes', "Town: Dannig Verisium Spikes'ı yapar"),
    act('Back here: talk to Freya, spike the totems, kill Omniphobia. Tujen has the book', "Geri dön: Freya ile konuş, spike'ları totemlere sapla, Omniphobia'yı öldür. Kitabı Tujen verir", { p: 'tujen' }),
  ] },
  { id: 'G4_3_1', s: [act('Kill the Great White One. Kaimana in Ngakanu wants the Shark Fin', "Great White One'ı öldür. Shark Fin'i Ngakanu'daki Kaimana istiyor", { b: 'shark' }), go('G4_3_2'), once('Torn Map Piece on the petrified pirate', 'Taşlaşmış korsanda Torn Map Piece', ANVIL), opt('Kill the Dread Crab', "Dread Crab'ı öldür", SUPPORT)] },
  { id: 'G4_3_2', s: [act('Follow the singing, kill Diamora', "Şarkıyı izle, Diamora'yı öldür"), opt('Beckoning Clam: a pearl for Rog', 'Beckoning Clam: Rog için inci', 'Amulet')] },
  { id: 'G4_11_1a', skip: 1, s: [act('Kaimana: give her the Shark Fin, use what she gives you', "Kaimana: Shark Fin'i ver, verdiğini kullan", { need: 'G4_3_1', b: 'shark' }), opt('Ruhaki sells weapons, Kaimana jewellery', 'Ruhaki silah, Kaimana takı satar')] },
  { id: 'G4_5_1', s: [act('Kill Necromancers until the Chapel Key drops. Goddess of Justice in the chapel: pick one', 'Chapel Key düşene kadar Necromancer öldür. Şapeldeki Goddess of Justice: birini seç', { b: 'goddess' }), go('G4_5_2')] },
  { id: 'G4_5_2', s: [act('Follow the sea side, kill The Prisoner', "Deniz tarafını izle, The Prisoner'ı öldür")] },
  { id: 'G4_7', s: [act('The island is a spiral. Kill the Scourge of the Skies at the end', "Ada bir sarmal. Sondaki Scourge of the Skies'ı öldür"), once('Torn Map Piece in the nest', 'Yuvada Torn Map Piece', ANVIL)] },
  { id: 'G4_4_1', s: [act('Matiki at the well, then pass the 3 tests', 'Kuyudaki Matiki, sonra 3 testi geç'), act("Navali's Rest in the Silent Hall at the edge", "Kenardaki Silent Hall'da Navali's Rest", { b: 'navali' }), go('G4_4_2'), opt('Behind the waterfall', 'Şelalenin arkası', SPIRIT)] },
  { id: 'G4_4_2', s: [act('Pass the 3 tests, give the tattoos to the totems', 'Üç testi geç, dövmeleri totemlere ver', { b: 'tattoos' }), act('Kill Yama The White. Navali gives the points in the next area', "Yama The White'ı öldür. Puanları bir sonraki bölgede Navali verir", { p: 'yama' }), go('G4_4_3')] },
  { id: 'G4_4_3', s: [act('Navali: take the Tattoo of Hinekora, use it', "Navali: Tattoo of Hinekora'yı al, kullan", { p: 'yama' }), PORTAL] },
  { id: 'G4_13', skip: 1, s: [once('Dannig: open the expedition', "Dannig: expedition'ı aç", ANVIL), once('Summon Farrow at the Deserted Post', "Deserted Post'ta Farrow'u çağır", ANVIL)] },
  { id: 'G4_8a', skip: 1, s: [opt('Only vendors for now. The story brings you back after the islands', 'Şimdilik yalnızca satıcılar var. Adalardan sonra hikâye seni yine getirir')] },
  { id: 'G4_8b', s: [act('Follow Lorandis, destroy the shield', "Lorandis'i izle, kalkanı kır"), act('Kill Torvian', "Torvian'ı öldür"), go('G4_10'), opt('Golden Bells', 'Golden Bells', 'Exalted Orbs, Regal Orbs')] },
  { id: 'G4_10', s: [act('Kill Benedictus', "Benedictus'u öldür"), act('Enter the site, watch the scene', 'Kazı alanına gir, sahneyi izle'), PORTAL] },
  { id: 'G4_11_1b', s: [go('G4_11_2')] },
  { id: 'G4_11_2', s: [act('Defeat Tavakai', "Tavakai'yi yen"), act('Talk to him, portal back to town', 'Onunla konuş, portalla Town\'a dön')] },
  // --- Act 5
  { id: 'G5_1', s: [act('Free the Stranded Man, talk to him', "Stranded Man'i kurtar, onunla konuş"), act('Follow the water, kill Odyg', "Suyu izle, Odyg'i öldür"), go('G5_town'), opt('Key in the boatshed, trunk on the ship', 'Kayıkhanedeki anahtar, gemideki sandık', 'Jewels')] },
  { id: 'G5_town', s: [
    act('Elwynian: ask about the well', 'Elwynian: kuyuyu sor', { till: 'G5_3_1' }),
    go('G5_2'),
    act('Elwynian: take the Mysterious Vial, drink it', "Elwynian: Mysterious Vial'i al, iç", { need: 'G5_3_1', b: 'vial' }),
    act('Cedrus: give him Veronica, read the book', "Cedrus: Veronica'yı ver, kitabı oku", { need: 'G5_6', p: 'cedrus' }),
    act('Waypoint to the Gardens of Cecilia', 'Waypoint ile Gardens of Cecilia', { need: 'G5_9', till: 'G5_10' }),
    act('Elwynian: take the gem for the Blighted Crypt', "Elwynian: Blighted Crypt ödülü gem'i al", { g: GEM, need: 'G5_11', till: 'G6_town' }),
  ] },
  { id: 'G5_2', s: [go('G5_3_1', ['The Cisterns are at the edge', 'The Cisterns kenarda']), opt('Orphanage: kill Ursea', "Yetimhane: Ursea'yı öldür", "Greater Jeweller's Orb")] },
  { id: 'G5_3_1', s: [act('Destroy the nests on the waterwheel in the middle. Elwynian has the reward', 'Ortadaki su çarkının yuvalarını yok et. Ödülü Elwynian verir', { b: 'vial' }), act('Kill The Vermin Lord at the far end', "En uçtaki The Vermin Lord'u öldür"), go('G5_5')] },
  { id: 'G5_5', s: [act('Summon Cedrus, talk to him', "Cedrus'u çağır, onunla konuş"), go('G5_6', ['Follow the statues: The Grand Arena, touch the waypoint', 'Heykelleri izle: The Grand Arena, waypointe dokun']), go('G5_7')] },
  { id: 'G5_7', s: [act('Gate in the far corner: free Innocence', "Uzak köşedeki kapı: Innocence'ı kurtar"), go('G5_8_1'), opt('Ring of Statues', 'Ring of Statues', 'Jewellery')] },
  { id: 'G5_8_1', s: [go('G5_8_2', ['Blighted Crypt: touch the waypoint', 'Blighted Crypt: waypointe dokun']), go('G5_9', ['Gardens of Cecilia: touch the waypoint', 'Gardens of Cecilia: waypointe dokun']), act('Waypoint to The Grand Arena', 'Waypoint ile The Grand Arena')] },
  { id: 'G5_6', s: [
    act('The zone is a spiral. Kill Thrax at the end, take Veronica to Cedrus', "Bölge bir sarmal. Sondaki Thrax'ı öldür, Veronica'yı Cedrus'a götür", { p: 'cedrus' }),
    PORTAL,
    opt('Cassius', 'Cassius', 'Full set of gear'), opt('Caged beasts', 'Kafesteki canavarlar', GEM),
  ] },
  { id: 'G5_9', s: [go('G5_10', ['Fallen Estates, at the edge', 'Fallen Estates (kenarda)']), opt('Unfinished Match: the chess board', 'Unfinished Match: satranç tahtası', '2 Greater Runes'), opt('Kill Anatolia', "Anatolia'yı öldür", 'Ring')] },
  { id: 'G5_10', s: [act('Reach the gate, talk to Cedrus', 'Kapıya ulaş, Cedrus ile konuş'), go('G5_11'), act('Den of Pleasure: go in if you pass it. There is another way later', 'Den of Pleasure: önünden geçersen gir. Sonra başka yolu da var', { till: 'G5_4' })] },
  { id: 'G5_11', s: [
    act('Waypoint to the Blighted Crypt first, if you only touched its waypoint', "Blighted Crypt'te yalnızca waypointe dokunduysan önce oraya dön", { till: 'G5_12' }),
    act('Find the 4 busts, 2 on each floor', '4 büstü bul, her katta 2 tane'),
    act('Put them in the Dining Hall, kill Siro', "Yemek salonuna yerleştir, Siro'yu öldür"),
    go('G5_12'),
    opt('Gemling Apparatus on floor 1', '1. kattaki Gemling Apparatus', "Gemcutter's Prism"), opt('Exhibit of Wealth', 'Exhibit of Wealth', 'Orbs'),
  ] },
  { id: 'G5_8_2', s: [act('Plagued Core at the edge: clear the swarms, kill the Blighted Revulsion, use the skull', "Kenardaki Plagued Core: sürüleri temizle, Blighted Revulsion'ı öldür, kafatasını kullan", { b: 'blight' }), act('Elwynian gives you a gem for it', 'Elwynian bunun için gem verir', { g: GEM }), opt('Guarded Nest', 'Guarded Nest', SUPPORT)] },
  { id: 'G5_12', s: [go('G5_4', ['Open the panel near the start: Den of Pleasure', 'Girişe yakın paneli aç: Den of Pleasure']), go('G5_13'), opt('Makeshift Prison: the man knows where a gem is', "Makeshift Prison: oradaki adam bir gem'in yerini biliyor", SPIRIT), opt('Shuddering Pit', 'Shuddering Pit', SUPPORT)] },
  { id: 'G5_4', s: [act('Kill Armando at the edge, read the book', "Kenardaki Armando'yu öldür, kitabı oku", { p: 'armando' }), act('Back the way you came', 'Geldiğin yoldan dön')] },
  { id: 'G5_13', s: [act('Watch the ceremony, go down, talk to Essie', 'Töreni izle, aşağı in, Essie ile konuş'), act('Kill Paulius, look at the sarcophagus, talk to Innocence', "Paulius'u öldür, lahde bak, Innocence ile konuş"), go('G5_14')] },
  { id: 'G5_14', s: [act('Kill Nero', "Nero'yu öldür"), go('G5_15'), opt('Forgotten Tithings', 'Forgotten Tithings', 'Orbs')] },
  { id: 'G5_15', s: [act('Kill Magnus, use the lever', "Magnus'u öldür, kolu çek"), go('G5_16'), opt('3 Tolling Bells', '3 Tolling Bells', 'Orbs')] },
  { id: 'G5_16', s: [act('Kill Lumerius', "Lumerius'u öldür"), go('G6_town'), opt('Twilight Bureaus', 'Twilight Bureaus', 'Loot')] },
  // --- Act 6
  { id: 'G6_town', s: [act("Take Lumerius' loot, talk to The Hooded One", "Lumerius'un ganimetini al, The Hooded One ile konuş", { till: 'G6_1' }), go('G6_1')] },
  { id: 'G6_1', s: [go('G6_2'), go('G6_3'), go('G6_4'), go('G6_5', ["With all three free, The Hooded One: Oriana's Dream", "Üçü de kurtulunca The Hooded One: Oriana's Dream"])] },
  { id: 'G6_2', s: [act('Defeat Asala, open the cocoon, talk to her', "Asala'yı yen, kozayı aç, onunla konuş"), act('Back to the Corrupted Expanse', "Corrupted Expanse'e dön")] },
  { id: 'G6_3', s: [act('Defeat Doryani, open the cocoon, talk to him', "Doryani'yi yen, kozayı aç, onunla konuş"), act('Back to the Corrupted Expanse', "Corrupted Expanse'e dön")] },
  { id: 'G6_4', s: [act('Defeat Tavakai, open the cocoon, talk to him', "Tavakai'yi yen, kozayı aç, onunla konuş"), act('Back to the Corrupted Expanse', "Corrupted Expanse'e dön")] },
  { id: 'G6_5', s: [act('Kill Oriana at the end, read the book', "Sondaki Oriana'yı öldür, kitabı oku", { p: 'oriana' }), go('G6_6_1')] },
  { id: 'G6_6_1', s: [go('G6_6_2'), opt('2 essences', '2 essence', 'Essences')] },
  { id: 'G6_6_2', s: [act('Kill The Beast', "The Beast'i öldür"), go('G_Endgame_Town', ['Doryani: The Ziggurat Refuge', 'Doryani: The Ziggurat Refuge']), opt('2 strongboxes', '2 strongbox', 'Loot')] },
  { id: 'G_Endgame_Town', s: [act('Doryani: talk until the quest is done, read the book', 'Doryani: görev bitene kadar konuş, kitabı oku', { p: 'doryani' })] },
]

/**
 * The way through the campaign, one area after the other, with the areas you come back to and the trips to town. The guide follows the player along it
 * and shows the next stops. Areas left out here (trials, side places) are fine to visit: the guide waits until the player is back on the way.
 * A short visit only to touch a waypoint is on the list too, so that the guide doesn't think the player has gone further.
 */
export const ORDER: string[] = [
  'G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5', 'G1_town', 'G1_4', 'G1_6', 'G1_7', 'G1_9', 'G1_7', 'G1_8', 'G1_7', 'G1_11', 'G1_13_1', 'G1_13_2', 'G1_town', 'G1_12', 'G1_13_2', 'G1_14', 'G1_15', 'G1_town',
  'G2_1', 'G2_town', 'G2_10_1', 'G2_10_2', 'G2_town', 'G2_2', 'G2_3', 'G2_town', 'G2_5_1', 'G2_5_2', 'G2_town', 'G2_4_1', 'G2_4_2', 'G2_4_3', 'G2_town', 'G2_6', 'G2_7', 'G2_town', 'G2_2', 'G2_8', 'G2_9_1', 'G2_9_2', 'G2_town', 'G2_12', 'G2_town',
  'G3_1', 'G3_town', 'G3_3', 'G3_4', 'G3_3', 'G3_2_1', 'G3_5', 'G3_10_Airlock', 'G3_5', 'G3_6_1', 'G3_6_2', 'G3_3', 'G3_2_2', 'G3_7', 'G3_town', 'G3_8', 'G3_11', 'G3_town', 'G3_12', 'G3_town', 'G3_14', 'G3_16', 'G3_17', 'G3_town',
  'G4_town', 'G4_1_1', 'G4_1_2', 'G4_2_1', 'G4_2_2', 'G4_town', 'G4_2_2', 'G4_3_1', 'G4_town', 'G4_3_1', 'G4_3_2', 'G4_11_1a', 'G4_5_1', 'G4_5_2', 'G4_7', 'G4_4_1', 'G4_4_2', 'G4_4_3', 'G4_town', 'G4_8b', 'G4_10', 'G4_town', 'G4_11_1b', 'G4_11_2', 'G4_town',
  'G5_1', 'G5_town', 'G5_2', 'G5_3_1', 'G5_5', 'G5_6', 'G5_5', 'G5_7', 'G5_8_1', 'G5_8_2', 'G5_8_1', 'G5_9', 'G5_6', 'G5_town', 'G5_9', 'G5_10', 'G5_11', 'G5_8_2', 'G5_town', 'G5_11', 'G5_12', 'G5_4', 'G5_12', 'G5_13', 'G5_14', 'G5_15', 'G5_16',
  'G6_town', 'G6_1', 'G6_2', 'G6_1', 'G6_3', 'G6_1', 'G6_4', 'G6_1', 'G6_5', 'G6_6_1', 'G6_6_2', 'G_Endgame_Town',
]

/** Areas of the campaign that aren't on the route: side places of other quests and unused ones. A new area that is on neither list is reported. */
export const ASIDE: RegExp = /^(G1_10|G2_11|G3_15|G4_9_|G4_14|G4_ship|G\d_WorldMap)$/
