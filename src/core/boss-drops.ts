/** What a key to a boss leads to. `from`: the fight or place the key opens, by its name in the game. */
export interface BossDrops { keys: readonly string[]; from: string; /** Uniques, lineage gems and other valuable drops tied to it, without everyday loot. */ drops: readonly string[] }
/**
 * Written by hand: the game's data doesn't say who drops what. Only drops PoE2DB or Maxroll tie to that boss are here (25 December 2026); if a source only names
 * the mechanic (Darkness Enthroned, Undying Hate), or nothing at all (Blessed Bonds), it is left out. So are the Reliquary Keys:
 * what their vault holds depends on what supporters picked, and nobody publishes it. The list doesn't claim to be complete.
 */
export const BOSS_DROPS: readonly BossDrops[] = [
  { keys: ['An Audience with the King'], from: 'The King in the Mists', drops: ['Ingenuity', 'The Burden of Shadows', 'Pragmatism', 'From Nothing', 'Head of the King', 'Ritualistic Reliquary Key'] },
  { keys: ['Head of the King', 'Call of the Shadows'], from: 'The Bodach', drops: ['Vestige of Darkness', 'Forgotten Warden', "Sylvan's Effigy", 'Liminal Coil', 'Periphery', "Mórrigan's Insight", "Catha's Brilliance", 'Carved Mischief', 'Carved Majesty', 'Carved Cunning', 'Carved Tenacity'] },
  { keys: ['Origin Core', 'Origin Spark', 'Origin Cradle'], from: 'The Arbiter of Divinity', drops: ['Decree of Loyalty', 'Decree of Acuity', 'Decree of Flight', 'Opportunity', 'The Ordained', 'Her Declaration', "Seraph's Heart"] },
  { keys: ["Raven's Reflection"], from: 'The Raven Trickster', drops: ['Veilpiercer', "Sadist's Mercy", 'The Auspex', "Horror's Flight", "The Raven's Flock", 'Split Personality', "Tangmazu's Thurible", "Trickster's Shard", 'Raven-Touched Shard'] },
  { keys: ['Djinn Barya'], from: 'Zarokh, the Temporal', drops: ['Temporalis', 'Sandstorm Visage', 'Against the Darkness'] },
  { keys: ['Inscribed Ultimatum', 'Cowardly Fate', 'Deadly Fate', 'Victorious Fate'], from: 'The Trialmaster', drops: ['Glimpse of Chaos', 'Hateforge', "Mahuxotl's Machination", 'The Adorned', "Zerphi's Genesis"] },
  // Olroth's Resolve is Olroth's own; the others come from Expedition as a whole
  { keys: ['Expedition Logbook'], from: 'Expedition', drops: ["Olroth's Resolve", 'Heroic Tragedy', 'Keeper of the Arc', 'Olrovasara', 'Svalinn', 'Eventide Petals', "Uhtred's Chalice", "Olroth's Reliquary Key"] },
  { keys: ['The Triskelion Reforged', 'Shattered Triskelion'], from: 'The Aberration', drops: ['Eyes of the Runefather', 'The Unleashed', 'Twisted Empyrean', 'Revered Starlit Ore', 'Venerable Starlit Ore', "Olroth's Conviction"] },
  // Its two bosses drop the Sac, and the Sac leads to Xesht
  { keys: ['Breachstone'], from: 'Breach Stronghold', drops: ['Breachlord Sac'] },
  { keys: ['Breachlord Sac'], from: 'Xesht, We That Are One', drops: ['Beyond Reach', 'Choir of the Storm', 'The Pandemonius', "Xoph's Blood", 'Hand of Wisdom and Action', 'Skin of the Loyal', 'Controlled Metamorphosis', "Xesht's Reliquary Key"] },
  { keys: ['Simulacrum'], from: 'Simulacrum', drops: ['Assailum', 'Perfidy', 'Melting Maelstrom', 'Strugglescream', 'Collapsing Horizon', 'Megalomaniac', 'Voices', "Tangmazu's Reliquary Key"] },
  // The Calamity Fragments go into a door in The Burning Monolith as well, and this is the only boss there. Maxroll: the harder fight drops the same, more often
  { keys: ['Ancient Crisis Fragment', 'Faded Crisis Fragment', 'Weathered Crisis Fragment', 'Primary Calamity Fragment', 'Secondary Calamity Fragment', 'Tertiary Calamity Fragment'], from: 'The Arbiter of Ash', drops: ['Ab Aeterno', 'Morior Invictus', 'Sine Aequo', 'Solus Ipse', 'Prism of Belief', 'Sacred Flame', "The Arbiter's Reliquary Key"] },
  { keys: ["Sevira's First Signet", "Sevira's Second Signet", "Sevira's Third Signet"], from: 'Sevira, Sovereign of Silas', drops: ["Pale Sovereign's Demand", "Belmund's Bane", "Belmund's Bandolier", 'Cradle of Blood'] },
  { keys: ['Idol of Estazunti'], from: 'Sealed Vault', drops: ["Atalui's Bloodletting"] },
  { keys: ["Kulemak's Invitation"], from: 'Vessel of Kulemak', drops: ["The Master's Reach", 'Grip of Kulemak', 'The Unborn Lich', "Tecrod's Revenge"] },
]
/** The first of these names that is a key to a boss. */
export const dropsOf = (names: readonly string[]): BossDrops | undefined => BOSS_DROPS.find((b) => names.some((n) => b.keys.includes(n)))
