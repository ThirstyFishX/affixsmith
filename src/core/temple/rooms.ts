import { T } from '../lang.ts'
import type { TempleKind } from '../types.ts'

/**
 * The rooms of Atziri's Temple. Names, numbers and what raises a room come from the data (src/data/temple.ts) and follow the game by themselves; the table
 * here is what the page said on 14 December 2026 and stands in until the data has them. By hand, because no page has it: which rooms may stand next to each
 * other apart from the ones that raise each other, and what is laid only once.
 */
export type RoomId = 'path' | 'garrison' | 'commander' | 'armoury' | 'smithy' | 'golem' | 'generator' | 'thaumaturge' | 'alchemy' | 'corruption' | 'sacrificial' | 'spymaster' | 'synthflesh' | 'surgeon' | 'vault' | 'legion' | 'transcendent' | 'architect' | 'key' | 'currency' | 'gem' | 'augment' | 'tablet' | 'unique' | 'extract' | 'water' | 'mountain' | 'grass' | 'forest' | 'swamp' | 'desert' | 'reward'
export interface Room {
  id: RoomId; /** Its kind, as the game writes it. */ n: string; /** Its name at tier I to IV: a card shows the first. */ names: readonly string[]; /** What it does at tier I to IV, as a number; the words are in saysOf. */ fx: readonly number[]; /** What it adds to the temple, if fx is something else. */ gives?: readonly number[]
  /** A neighbour of this kind raises it, up to so many of them. */ by: Partial<Record<RoomId, number>>; /** Fits next to these too. */ beside: readonly RoomId[]; /** Next to this one it becomes another room. */ turns: Partial<Record<RoomId, RoomId>>; /** So many Generators raise it. */ power: number
  /** Only one in the temple. */ once?: boolean; /** Has a single tier. */ one?: boolean; /** Laid by the game or from the Architect's console: hangs on anything, but nothing can be laid that only hangs on it. */ free?: boolean; /** Terraforming Research: the temple counts as this kind of area too. */ biome?: string; /** What its device at tier III works like. */ like?: string; /** On a card. */ card?: boolean
}
export type Rooms = Readonly<Record<RoomId, Room>>
const room = (id: RoomId, n: string, more: Partial<Room> = {}): Room => ({ id, n, names: [], fx: [], by: {}, beside: [], turns: {}, power: 0, ...more }), card = true, one = true, free = true
const biome = (id: RoomId, b: string): Room => { const n = `Terraforming Research: ${b}`; return room(id, n, { one, free, names: [n], biome: b }) }
const BUILT: Rooms = {
  path: room('path', 'Path', { card, names: ['Path'] }),
  garrison: room('garrison', 'Garrison', { card, names: ['Guardhouse', 'Barracks', 'Hall of War', 'Warrior Assembly'], fx: [8, 12, 16, 20], by: { commander: 1, armoury: 1 }, turns: { synthflesh: 'transcendent', spymaster: 'legion' } }),
  commander: room('commander', 'Commander', { card, names: ["Commander's Chamber", "Commander's Hall", "Commander's Headquarters", "Commander's Station"], fx: [10, 25, 35, 40], by: { garrison: 3, transcendent: 3 }, beside: ['legion'] }),
  armoury: room('armoury', 'Armoury', { card, names: ['Depot', 'Arsenal', 'Gallery', 'Royal Reserves'], fx: [10, 25, 35, 40], by: { smithy: 1, alchemy: 1 } }),
  smithy: room('smithy', 'Smithy', { card, names: ['Bronzeworks', 'Chamber of Iron', 'Golden Forge', 'Immaculate Forge'], fx: [15, 30, 45, 50], by: { golem: 1 }, power: 1 }),
  golem: room('golem', 'Golem Works', { card, names: ['Workshop', 'Automaton Lab', 'Stone Legion', 'Precision of Science'], fx: [8, 15, 22, 25], power: 2 }),
  generator: room('generator', 'Generator', { card, names: ['Dynamo', 'Shrine of Empowerment', 'Solar Nexus', 'Infinite Horizon'], fx: [3, 4, 5, 5], gives: [10, 25, 35, 40], by: { thaumaturge: 1, sacrificial: 1 } }),
  thaumaturge: room('thaumaturge', 'Thaumaturge', { card, names: ["Thaumaturge's Laboratory", "Thaumaturge's Cuttery", "Thaumaturge's Cathedral", "Thaumaturge's Culmination"], fx: [8, 15, 22, 25], by: { sacrificial: 1 }, like: 'Crystallised Corruption' }),
  alchemy: room('alchemy', 'Alchemy Lab', { card, names: ['Chamber of Souls', 'Core Machinarium', 'Grand Phylactory', 'Decorous Phylactory'], fx: [10, 25, 35, 40], by: { thaumaturge: 2 }, like: 'Core Destabiliser' }),
  corruption: room('corruption', 'Corruption Chamber', { card, names: ['Crimson Hall', 'Catalyst of Corruption', 'Locus of Corruption', 'Rapture of Corruption'], fx: [10, 25, 35, 40], by: { thaumaturge: 1, sacrificial: 1 }, like: "Architect's Orb" }),
  sacrificial: room('sacrificial', 'Sacrificial Chamber', { card, once: true, names: ['Altar of Sacrifice', 'Hall of Offerings', 'Apex of Oblation', 'Empyrean of Blood'], fx: [15, 30, 45, 50], like: 'Vaal Cultivation Orb' }),
  spymaster: room('spymaster', 'Spymaster', { card, names: ["Spymaster's Study", 'Hall of Shadows', 'Omnipresent Panopticon', 'Espionage Core'], fx: [8, 15, 22, 25] }),
  synthflesh: room('synthflesh', 'Synthflesh Lab', { card, names: ['Prosthetic Research', 'Synthflesh Sanctum', 'Crucible of Transcendence', 'Supremacy of Function'], fx: [10, 20, 30, 35], by: { surgeon: 1 }, power: 1 }),
  surgeon: room('surgeon', 'Flesh Surgeon', { card, names: ["Surgeon's Ward", "Surgeon's Theatre", "Surgeon's Symphony", 'Surgical Glory'], fx: [10, 20, 30, 35], by: { synthflesh: 1 } }),
  vault: room('vault', 'Treasure Vault', { card, one, names: ['Sealed Vault'], fx: [25] }),
  legion: room('legion', 'Legion Barracks', { names: ["Viper's Loyals", "Viper's Loyals", 'Elite Legion', 'Unmatched Legionnaires'], fx: [25, 25, 35, 40], by: { armoury: 1, spymaster: 1 }, turns: { synthflesh: 'transcendent' } }),
  transcendent: room('transcendent', 'Transcendent Barracks', { names: ['Steelflesh Quarters', 'Steelflesh Quarters', 'Collective Legion', 'Chamber of the Perfected'], fx: [25, 25, 35, 40], by: { synthflesh: 1 }, power: 1 }),
  architect: room('architect', "Architect's Chamber", { one, free, names: ["Architect's Chamber"] }),
  key: room('key', 'Royal Access Chamber', { one, free, names: ['Royal Access Chamber'] }),
  currency: room('currency', 'Currency Vault', { one, free, names: ["Kishara's Vault"] }),
  gem: room('gem', 'Lineage Gems Vault', { one, free, names: ['Vault of Reverence'] }),
  augment: room('augment', 'Augments Vault', { one, free, names: ["Jiquani's Vault"] }),
  tablet: room('tablet', 'Tablets Vault', { one, free, names: ['Tablet Research Vault'] }),
  unique: room('unique', 'Uniques Vault', { one, free, names: ['Ancient Reliquary Vault'] }),
  extract: room('extract', 'Extraction Chamber', { one, free, names: ['Extraction Chamber'] }),
  water: biome('water', 'Water'), mountain: biome('mountain', 'Mountain'), grass: biome('grass', 'Grass'), forest: biome('forest', 'Forest'), swamp: biome('swamp', 'Swamp'), desert: biome('desert', 'Desert'),
  reward: room('reward', T('Reward room', 'Ödül odası'), { one, free }),
}
/** How PoE2DB calls a kind -> its id here. */
export const KINDS: ReadonlyMap<string, RoomId> = new Map(Object.values(BUILT).filter((r) => r.id !== 'reward').map((r) => [r.n, r.id]))
/** The rooms from the Architect's console, apart from the Royal Access Chamber: what is in them is taken once. */
export const isVault = (r: Room): boolean => !!r.free && r.id !== 'architect' && r.id !== 'key'
/** Rooms on the page that need nothing here: the way in, Atziri's own room, the terraforming rooms (by hand above, one for each kind of area), and what the console does to a room that stands already. */
export const ASIDE: readonly string[] = ['Entrance', "Atziri's Chamber", 'Terraforming Research', 'Sacrifice a Room to Upgrade Sacrificial Chamber']
/** The rooms with what the data says about them now. */
export function roomsOf(list: readonly TempleKind[] | undefined): Rooms {
  if (!list?.length) return BUILT
  const out: Record<RoomId, Room> = { ...BUILT }
  for (const k of list) {
    const id = KINDS.get(k.n)
    if (!id || out[id].one || id === 'path') continue
    const ids = <V,>(l: readonly (readonly [string, V])[] | undefined) => (l ?? []).flatMap(([n, v]) => { const x = KINDS.get(n); return x ? [[x, v] as const] : [] }), was = out[id], first = k.names.find(Boolean) ?? was.names[0]!, least = k.fx.find((x) => x !== null) ?? null
    out[id] = { ...was, names: was.names.map((n, i) => k.names[i] ?? (i ? n : first)), power: k.gen ?? 0, by: Object.fromEntries(ids(k.by)), turns: Object.fromEntries(ids(k.turns).flatMap(([x, v]) => { const to = KINDS.get(v); return to ? [[x, to]] : [] })),
      // How far a Generator reaches isn't on the page: its number there is what it adds to the temple
      ...(least === null ? {} : { [id === 'generator' ? 'gives' : 'fx']: was.fx.map((_, i) => k.fx[i] ?? least) }) }
  }
  return out
}
export const TIERS = ['', 'I', 'II', 'III', 'IV'] as const
/** The name for people: the kind of a room, or what the card of a vault says. */
export const nameOf = (r: Room): string => ((r.one && r.names[0]) || r.n)
/** The same for a small button. */
export const shortOf = (r: Room): string => (r.biome ? `Terraforming: ${r.biome}` : r.names[0] || r.n)
/** What a room does at this tier. */
export function saysOf(r: Room, tier: number): string {
  if (r.biome) return T(`The temple also counts as a ${r.biome} Area`, `Tapınak aynı zamanda ${r.biome} Area sayılır`)
  switch (r.id) {
    case 'currency': return T('Rare chests with currency inside', 'İçinde currency veren rare sandıklar var')
    case 'gem': return T('A Lineage Support Gem inside', 'İçinde bir Lineage Support Gem var')
    case 'augment': return T('Runes inside', "İçinde Rune'lar var")
    case 'tablet': return T('The device inside corrupts a Tablet', "İçindeki cihaz bir Tablet'i corrupt eder")
    case 'unique': return T('A Unique inside', 'İçinde bir Unique var')
    case 'extract': return T('Destroys an item and gives back what was socketed in it', 'Itemi yok eder, içine takılanları geri verir')
  }
  const v = r.fx[Math.max(1, tier) - 1]
  if (v === undefined) return ''
  switch (r.id) {
    case 'garrison': return T(`${v}% more monster packs`, `%${v} daha fazla monster pack`)
    case 'commander': return T(`rare monsters ${v}% more effective`, `rare monster'lar %${v} daha etkili`)
    case 'armoury': return T(`humanoid monsters ${v}% more effective`, `humanoid monster'lar %${v} daha etkili`)
    case 'smithy': return T(`${v}% more rarity in chests`, `sandıklarda %${v} daha fazla rarity`)
    case 'golem': return T(`Garrison, Commander, Armoury, Smithy and Legion rooms give ${v}% more`, `Garrison, Commander, Armoury, Smithy ve Legion odaları %${v} fazla verir`)
    case 'spymaster': return T(`Generators, Synthflesh, Flesh Surgeon, Transcendent and Alchemy rooms give ${v}% more`, `Generator, Synthflesh, Flesh Surgeon, Transcendent ve Alchemy odaları %${v} fazla verir`)
    case 'thaumaturge': return T(`Corruption and Sacrificial Chambers and Sealed Vaults give ${v}% more`, `Corruption Chamber, Sacrificial Chamber ve Sealed Vault %${v} fazla verir`)
    case 'generator': return T(`Power reaches ${v} places far`, `Elektrik ${v} kare uzağa gider`)
    case 'alchemy': return T(`${v}% more rarity from monsters`, `monster'lardan %${v} daha fazla rarity`)
    case 'corruption': return T(`${v}% more chance for extra mods on rare monsters`, `rare monster'larda %${v} ek mod şansı`)
    case 'sacrificial': return T(`${v}% more rare chests`, `%${v} daha fazla rare sandık`)
    case 'synthflesh': return T(`${v}% more experience`, `%${v} daha fazla experience`)
    case 'surgeon': return T(`unique monsters ${v}% more effective`, `unique monster'lar %${v} daha etkili`)
    case 'vault': return T(`${v}% more rarity from monsters, with chests inside`, `monster'lardan %${v} daha fazla rarity, içinde sandıklar var`)
    case 'legion': return T(`${v}% more rare packs`, `%${v} daha fazla rare pack`)
    case 'transcendent': return T(`${v}% more magic packs`, `%${v} daha fazla magic pack`)
    default: return ''
  }
}
