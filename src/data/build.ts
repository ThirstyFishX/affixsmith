/**
 * Builds the craft data, for `npm run data` and for the data workflow (scripts/publish-data.mjs).
 *
 *   RePoE-fork  -> mod pools, item bases, runes, currency descriptions, image paths, market stat ids (the game's own data)
 *   poe2db.tw   -> mod weights, and which mod an essence, alloy or liquid guarantees
 *
 * Doesn't touch the game's files or servers; reads these two sites only.
 */
import { WEAPONS } from '../core/engine.ts'
import { template } from '../core/parse.ts'
import type { Augment, Dataset, ModDef } from '../core/types.ts'
import type { Runeshape } from '../core/rewards.ts'
import { buildGuide } from './guide.ts'
import { readTemple } from './temple.ts'
import { readTroops } from './troops.ts'
import { kindsOnSite } from './trade-kinds.ts'
import { lineStats } from './trade-lines.ts'
import { isOpposite, tradeHash } from './trade-hash.ts'

export const REPOE = 'https://repoe-fork.github.io/poe2/'
export const P2DB = 'https://poe2db.tw/us/'
/** Raise it when the format of the dataset changes: every format is published in its own folder. */
export const SCHEMA = 7
/** One more whenever the code here learns to read something new. Data that older code built is never used over what came with the app, however new it is. */
export const MADE = 1

/** null: no such page (404). Caching, pauses and retries are up to the caller. */
export type Get = (url: string, file: string, whole?: (text: string) => boolean) => Promise<string | null>
type Any = any // raw JSON of the two sources

const ATTRS = ['str', 'dex', 'int', 'str_dex', 'str_int', 'dex_int']
/** RePoE item_class -> poe2db page. Functions choose by base. */
const armourPage = (prefix: string, attrs = ATTRS) => (b: Any): string | null => {
  const a = attrs.find((x) => b.tags.includes(`${x}_armour`))
  return a ? `${prefix}_${a}` : null
}
const CLASS_PAGE: Record<string, string | ((b: Any) => string | null)> = {
  Claw: 'Claws', Dagger: 'Daggers', Wand: 'Wands', 'One Hand Sword': 'One_Hand_Swords',
  'One Hand Axe': 'One_Hand_Axes', 'One Hand Mace': 'One_Hand_Maces', Sceptre: 'Sceptres',
  Spear: 'Spears', Flail: 'Flails', Bow: 'Bows', Staff: 'Staves', 'Two Hand Sword': 'Two_Hand_Swords',
  'Two Hand Axe': 'Two_Hand_Axes', 'Two Hand Mace': 'Two_Hand_Maces', Warstaff: 'Quarterstaves',
  Crossbow: 'Crossbows', TrapTool: 'Traps', Talisman: 'Talismans', Amulet: 'Amulets', Ring: 'Rings',
  Belt: 'Belts', Quiver: 'Quivers', TowerShield: 'Tower_Shields', Targe: 'Targes', Buckler: 'Bucklers',
  CrestShield: 'Crest_Shields', Focus: 'Foci', LifeFlask: 'Life_Flasks', ManaFlask: 'Mana_Flasks',
  UtilityFlask: 'Charms',
  Gloves: armourPage('Gloves'), Boots: armourPage('Boots'), Helmet: armourPage('Helmets'),
  'Body Armour': armourPage('Body_Armours', ['str_dex_int', ...ATTRS]),
  Jewel: (b: Any) => b.name.replace(/ /g, '_'),
  // Craftable things that aren't gear
  Map: (b: Any) => (b.tags.includes('map_key_low') ? 'Waystones_low_tier' : b.tags.includes('map_key_medium') ? 'Waystones_mid_tier' : 'Waystones_top_tier'),
  TowerAugmentation: (b: Any) => b.name.replace(/ /g, '_'), Relic: (b: Any) => b.name.replace(/ /g, '_'),
  AssassinCoin: () => null, // Prospero's Coin: comes Corrupted, so there is nothing to craft and no page to read
}
/** What the app calls a class whose name in the game files says nothing to a player. */
const KIND: Record<string, string> = { AssassinCoin: 'Coin' }
/** These classes have hidden mods without a text; they are left out of the pool. */
const NEEDS_TEXT = new Set(['area', 'tablet', 'sanctum_relic', 'assassin_coin'])
/** Lines of a Waystone mod that only tell what the mod pays for. */
const REWARD = /more (Waystones found in Area|Rarity of Items found in this Area|Pack size|Magic and Rare Monsters|Effectiveness)$|^Rare Monsters have \S+ more chance/
/**
 * How often a mod comes up can't be read from the game's files: every weight there is 0 or 1. The numbers are poe2db's, and after a patch they can stay as they
 * were. What the patch notes say is applied here, and only while the page still has the number from before (1.0.1: Cast Speed 25% and the four damage types
 * about 50% more often, Life Regeneration 20% less often).
 */
const CHANCES: { id: RegExp; on: string[]; was: number; now: number }[] = [
  { id: /^CastSpeedJewellery\d/, on: ['Ring', 'Amulet'], was: 1000, now: 1250 },
  { id: /^(?:Fire|Cold|Lightning|Chaos)DamagePercent\d/, on: ['Ring'], was: 500, now: 750 },
  { id: /^LifeRegeneration\d/, on: ['Ring', 'Amulet'], was: 1000, now: 800 },
]
export const chanceNow = (id: string, kind: string, w: number): number => CHANCES.find((c) => c.was === w && c.on.includes(kind) && c.id.test(id))?.now ?? w

/** Does the site have a filter for every line of this mod? Relics have a kind of their own there, and what a Vaal Orb adds is an implicit or an enchant. */
export function onSite(m: Pick<ModDef, 'id' | 'x' | 'h'>): boolean {
  const lines = m.x.split('\n')
  return m.id.startsWith('Sanctum') || (m.h ?? []).every((h, i) => (h ? kindsOnSite(h).length > 0 : REWARD.test(lines[i] ?? ''))) || lines.every((l) => (['implicit', 'enchant'] as const).some((k) => lineStats(template(l), k).length))
}
/** The same mod with 0 for a line the site has no filter for (a new mod after a patch): asked for all the same, it would make the site refuse the whole search. */
export const askable = <M extends Pick<ModDef, 'id' | 'x' | 'h'>>(m: M): M => (m.h && !onSite(m) ? { ...m, h: m.h.map((h) => (h && kindsOnSite(h).length ? h : 0)) } : m)
const JEWELS = new Set(['Ruby', 'Emerald', 'Sapphire', 'Diamond', 'Time-Lost Ruby', 'Time-Lost Emerald', 'Time-Lost Sapphire', 'Time-Lost Diamond'])

/** "[Crafted|Crafted] x" / "[Fire] x" markup to plain text. */
const plain = (s: unknown) => String(s ?? '').replace(/\[(?:[^\[\]|]*\|)?([^\[\]]+)\]/g, '$1').replace(/\r/g, '')
export const html = (s: unknown) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim()

/** Takes the ModsView({...}) JSON out of a page, without running any code. */
function modsView(page: string): Any {
  const at = page.indexOf('ModsView({')
  if (at < 0) return null
  const s = page.slice(at + 9)
  let depth = 0, str = false, esc = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false }
    else if (c === '"') str = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return JSON.parse(s.slice(0, i + 1))
  }
  return null
}

const links = (s: string) => [...s.matchAll(/<a class="([^"]*)"[^>]*>([\s\S]*?)<\/a>(?:\s*<span class="itemQuantity">(\d+)<\/span>)?/g)].map((m) => ({ cls: m[1]!, name: html(m[2]), qty: Number(m[3] ?? 1) })).filter((l) => l.name)

/** Verisium Anvil: "Runeforged X | Cost: X, Verisium 20". */
function readForge(page: string): Dataset['forge'] {
  return page.split('<div class="col">').slice(1).flatMap((block) => {
    const at = block.indexOf('Cost:')
    const result = links(block.slice(0, at))[0], cost = links(block.slice(at))
    const unique = cost.find((l) => /Unique/.test(l.cls)), base = cost.find((l) => /whiteitem/.test(l.cls))
    if (at < 0 || !result || !base) return []
    return [{ r: result.name, u: unique?.name ?? null, b: base.name, c: cost.filter((l) => /currency/.test(l.cls)).map((l): [string, number] => [l.name, l.qty]) }]
  })
}

/** Forgemaster's Bench tarifleri: "Pearlescent Amulet | 1x Jade Amulet, 1x Amber Amulet, …". */
function readBench(page: string): Dataset['bench'] {
  return (page.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).flatMap((row) => {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]!)
    if (cells.length < 2) return []
    const bare = (t: string) => html(t.replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, ' ')) // a ">" inside an attribute must not end the tag
    const i = [...bare(cells[1]!).matchAll(/(\d+)x (.+?)(?= \d+x |$)/g)].map((m): [string, number] => [m[2]!.trim(), Number(m[1])])
    return i.length ? [{ r: bare(cells[0]!), i }] : []
  })
}

/** The list of all Uniques: which ones drop on which base. Left out if the page looks wrong; the app then uses the bases of the price source. */
export function readUniques(page: string): Pick<Dataset, 'uniques'> {
  const uniques: Record<string, string[]> = {}
  for (const m of page.matchAll(/<span class="uniqueName">([^<]+)<\/span>\s*<span class="uniqueTypeLine">([^<]+)</g)) { const n = html(m[1]), list = (uniques[html(m[2])] ??= []); if (!list.includes(n)) list.push(n) }
  for (const b of ['Emerald', 'Sapphire']) if (uniques.Ruby?.includes('Grand Spectrum') && !uniques[b]?.includes('Grand Spectrum')) (uniques[b] ??= []).push('Grand Spectrum') // three jewels, one entry
  return Object.values(uniques).flat().length > 300 ? { uniques } : {}
}

/** Runeshape Combinations of Expedition: which runes next to each other give what. */
export function readRuneshapes(page: string): Runeshape[] {
  const from = page.indexOf('id="RuneshapeCombinations"'), to = page.indexOf('class="tab-pane', from + 60), seen = new Set<string>()
  return from < 0 ? [] : page.slice(from, to < 0 ? undefined : to).split('<div class="col">').slice(1).flatMap((block) => {
    const head = /justify-content-between"><div>([\s\S]*?)<\/div>/.exec(block)?.[1] ?? '', m = /^(.*?)(?: x(\d+))? Lv(\d+)(?:-(\d+)|\+)$/.exec(html(head))
    if (!m) return []
    const r = [...block.matchAll(/<a href="(\w+)_Rune"/g)].map((x) => x[1]!.replace(/_/g, ' ')), one: Runeshape = { n: m[1]!, q: Number(m[2] ?? 1), l: [Number(m[3]), m[4] ? Number(m[4]) : null], r, ...(/QuestItem/.test(head) ? { quest: 1 } : {}) }
    const key = JSON.stringify(one); if (!r.length || seen.has(key)) return []
    seen.add(key)
    return [one]
  })
}

/** Notables that can be anointed on an amulet and their three Liquid Emotions. A name can stand for two of them, each with its own effect and recipe. */
function readNotables(page: string): Dataset['notables'] {
  const seen = new Set<string>()
  return page.split('<div class="col">').slice(1).flatMap((block) => {
    const n = html(/<a class="PassiveSkills"[^>]*>([\s\S]*?)<\/a>/.exec(block)?.[1])
    const e = [...block.matchAll(/<a class="BlightCraftingItems" href="(?:\/us\/)?([^"]+)"/g)].map((m) => m[1]!.replace(/_/g, ' '))
    const x = [...block.matchAll(/<div class="implicitMod">([\s\S]*?)<\/div>/g)].map((m) => html(m[1]!.replace(/<br\s*\/?>/g, ' ').replace(/<\/?(?:span|a)[^>]*>/g, '').replace(/<[^>]+>/g, ' ')))
    const key = [n, ...e].join('|')
    if (!n || e.length < 1 || seen.has(key)) return []
    seen.add(key)
    return [{ n, e, x }]
  })
}

/** Image path without "Art/2DItems/" and the extension. */
const art = (b: Any): string | null => /^Art\/2DItems\/(.+)\.dds$/.exec(b.visual_identity?.dds_file ?? '')?.[1] ?? null

const MELEE1 = ['Claw', 'Dagger', 'One Hand Sword', 'One Hand Axe', 'One Hand Mace', 'Spear', 'Flail']
const MARTIAL = [...MELEE1, 'Bow', 'Crossbow', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Warstaff', 'Talisman', 'TrapTool']
const SHIELDS = ['TowerShield', 'Targe', 'Buckler', 'CrestShield']
const ARMOUR = ['Body Armour', 'Helmet', 'Gloves', 'Boots', ...SHIELDS, 'Focus']
/** RePoE's rune category -> item classes. A new category that isn't listed is logged and skipped. */
const AUGMENT_KINDS: Record<string, string[]> = {
  All: [...MARTIAL, 'Wand', 'Staff', 'Sceptre', ...ARMOUR], Armour: ARMOUR, 'Martial Weapon': MARTIAL, 'Wand or Staff': ['Wand', 'Staff'],
  'Caster Weapon': ['Wand', 'Staff', 'Sceptre'], 'Martial Or Caster Weapon': [...MARTIAL, 'Wand', 'Staff', 'Sceptre'], 'Martial Weapon Wand or Staff': [...MARTIAL, 'Wand', 'Staff'],
  'Body Armour': ['Body Armour'], Boots: ['Boots'], Helmet: ['Helmet'], Gloves: ['Gloves'], Sceptre: ['Sceptre'], Shield: SHIELDS, Buckler: ['Buckler'],
  'Buckler or Targe': ['Buckler', 'Targe'], 'Non-parrying Shields': ['TowerShield', 'CrestShield'], Focus: ['Focus'], Wand: ['Wand'], Staff: ['Staff'],
  Bow: ['Bow'], Crossbow: ['Crossbow'], Talisman: ['Talisman'], Dagger: ['Dagger'], Spear: ['Spear'], Trap: ['TrapTool'], Quarterstaff: ['Warstaff'],
  Sword: ['One Hand Sword', 'Two Hand Sword'], 'One Hand Sword': ['One Hand Sword'], 'Two Hand Sword': ['Two Hand Sword'], 'One Hand Mace': ['One Hand Mace'], 'Two Hand Mace': ['Two Hand Mace'],
  'One Hand Mace or Quarterstaff': ['One Hand Mace', 'Warstaff'], 'Crossbow Bow or Spear': ['Crossbow', 'Bow', 'Spear'], 'Quarterstaff or Spear': ['Warstaff', 'Spear'],
  'Maces or Talisman': ['One Hand Mace', 'Two Hand Mace', 'Talisman'],
}

const spawnWeight = (m: Any, tags: Set<string>): number => m.spawn_weights.find((s: Any) => tags.has(s.tag))?.weight ?? 0
const affix = (m: Any) => (m.generation_type === 'prefix' ? 'p' : m.generation_type === 'suffix' ? 's' : null)

/** The lines of a mod without what differs between RePoE and the page: their order, the kind of dash, what a radius jewel says first, and inner values ("local jewel effect base radius [300]"). */
const linesOf = (t: string): string => t.split('\n').map((l) => l.replace(/[—–−]/g, '-').replace(/^(Small|Notable) Passive Skills in Radius also grant /, '').replace(/\s+/g, ' ').trim().toLowerCase()).filter((l) => l && !/^[a-z %+_-]+ \[-?\d+\]$/.test(l)).sort().join('\n')

/**
 * Tells which mods a row of an essence, alloy or liquid emotion can mean. Until 22 December 2026 the page named the mod itself (Code). Now it is
 * found by family, prefix or suffix, level and text. A row for armour says "Armour, Evasion and Energy Shield" for every base: it means all versions.
 */
export function rowMods(mods: Record<string, Any>, missing: Set<string>): (row: Any, jewel: boolean) => string[] {
  const byFamily = new Map<string, string[]>()
  for (const [id, m] of Object.entries(mods)) if (affix(m)) for (const g of m.groups) { const k = `${g}|${affix(m)}|${m.required_level}`; byFamily.set(k, [...(byFamily.get(k) ?? []), id]) }
  return (m, jewel) => {
    if (m.ModGenerationTypeID !== undefined && ![1, 2].includes(+m.ModGenerationTypeID)) return [] // neither prefix nor suffix: left over from the first game (Essence of the Sanguar, patch 1.0.1)
    if (m.Code) { if (!mods[m.Code]) missing.add(m.Code); return mods[m.Code] ? [m.Code] : [] }
    const near = [...new Set<string>((m.ModFamilyList ?? []).flatMap((g: string) => byFamily.get(`${g}|${+m.ModGenerationTypeID === 1 ? 'p' : 's'}|${+m.Level}`) ?? []))]
    const text = linesOf(String(m.str ?? '').replace(/<br\s*\/?>/g, '\n').split('\n').map(html).join('\n')), range = /^(\(\d+-\d+\)%) increased armour, evasion and energy shield$/.exec(text)?.[1]
    const same = near.filter((id) => { const own = linesOf(plain(mods[id].text)); return range ? own.startsWith(`${range} increased `) && mods[id].groups.includes('DefencesPercent') : own === text })
    // Other mods can say the same. Meant is one for this kind of item, a radius mod if the row says so, and the one named after the essence or alloy.
    const radius = /^(Small|Notable) Passive Skills in Radius also grant /.test(html(m.str)), narrow = (list: string[], ok: (id: string) => boolean) => { const some = list.filter(ok); return some.length ? some : list }
    const found = same.length ? narrow(narrow(narrow(same, (id) => mods[id].domain === (jewel ? 'misc' : 'item')), (id) => radius === /Radius/.test(id)), (id) => /^(Essence|Alloy|Crafted)/.test(id)) : near.length === 1 ? near : []
    if (!found.length) missing.add(`${html(m.Name)}: ${html(m.str)}`)
    return found
  }
}

/** "with a new guaranteed modifier", "with a new guaranteed Fractured Crafted modifier" */
export const PROMISES = /\bguaranteed\s(?:[\w\s]*\s)?modifier\b/i

/** An essence can say which weapons it is for: "augments a Rare Caster Weapon". A list that gives it a mod for something else is wrong. */
export function fitsWeapon(says: string, k: string): boolean {
  const kind = /\bRare (Caster|Martial) Weapon\b/.exec(says.replace(/\s+/g, ' '))?.[1], caster = ['Wand', 'Staff'].includes(k)
  return !kind || (kind === 'Caster' ? caster : WEAPONS.has(k) && !caster && k !== 'Sceptre')
}

export async function buildDataset(get: Get, log: (line: string) => void, before?: Pick<Dataset, 'troops'> | null): Promise<Dataset> {
  const must = async (url: string, file: string) => { const t = await get(url, file); if (t === null) throw new Error(`missing at the source: ${url}`); return t }
  const version = (await must(`${REPOE}version.txt`, 'repoe/version.txt')).trim()
  const load = async (f: string): Promise<Any> => JSON.parse(await must(`${REPOE}${f}.min.json`, `repoe/${f}.json`))
  const [mods, baseItems, itemClasses, augments, uniques] = [await load('mods'), await load('base_items'), await load('item_classes'), await load('augments'), await load('uniques')]
  // --- stat ids of the trade site: the site isn't asked, they are calculated from the game's stat table
  const groupsOf = async (file: string) => { const g = new Map<string, string[]>(); for (const e of await load(`stat_translations/${file}_descriptions`)) for (const id of e.ids) g.set(id, e.ids); return g }
  const statGroup = await groupsOf('stat'), mapGroup = await groupsOf('map_stat')
  /** Waystones, Tablets and Relics have their own stat tables; the first one that knows the stat counts. */
  const ownTables: Record<string, Map<string, string[]>[]> = { area: [await groupsOf('endgame_map_stat'), mapGroup], tablet: [await groupsOf('tablet_stat'), await groupsOf('endgame_map_stat'), mapGroup], sanctum_relic: [await groupsOf('sanctum_relic_stat')] }
  const hashCache = new Map<string, number>()
  /** Market id of every text line of a mod (negative: the site stores it with the opposite sign); null if the lines don't match. */
  const hashesOf = (m: Any, radius?: 'Small' | 'Notable'): number[] | null => {
    const all = plain(m.text).split('\n'), groups = new Map<string, boolean>(), tables = [...(ownTables[m.domain] ?? []), statGroup]
    // On a Waystone the lines about the reward ("15% more Waystones found in Area") are properties of the item; the site has no stat for them
    const lines = m.domain === 'area' ? all.filter((l) => !REWARD.test(l)) : all
    for (const st of m.stats) {
      if ((m.domain === 'area' && /_final_from_map$/.test(st.id)) || (!st.min && !st.max)) continue // a stat that is always 0 has no line
      const g = tables.map((t) => t.get(st.id)).find(Boolean)
      const key = g && [...g, ...(radius ? [`local_jewel_mod_stats_added_to_${radius.toLowerCase()}_passives`] : [])].join('|')
      if (key) groups.set(key, (groups.get(key) ?? false) || st.min < 0 || st.max < 0)
    }
    if (!groups.size || (groups.size !== lines.length && groups.size !== 1)) return null
    const own = [...groups].map(([g, minus], i) => {
      let h = hashCache.get(g)
      if (h === undefined) hashCache.set(g, (h = tradeHash(g.split('|'))))
      return isOpposite(h, groups.size === lines.length ? lines[i]! : lines.join(' '), minus) ? -h : h
    })
    let n = 0
    return lines.length === all.length || own.length !== lines.length ? own : all.map((l) => (REWARD.test(l) ? 0 : own[n++]!))
  }
  log(`RePoE version: ${version}`)

  /**
   * The game writes Time-Lost jewel mods as "Small / Notable Passive Skills in Radius also grant …". RePoE's text lacks that
   * beginning, so it is read from the poe2db page. Key: name, level, prefix/suffix and group; for liquid emotion mods the mod id.
   */
  const radiusKind = new Map<string, 'Small' | 'Notable'>()
  const radiusOf = (id: string, m: Any) => radiusKind.get(id) ?? (m.spawn_weights.some((s: Any) => s.tag.endsWith('radius_jewel') && s.weight > 0) ? radiusKind.get(`${m.name}|${m.required_level}|${affix(m)}|${m.groups.join(',')}`) : undefined)

  // --- list of mods
  /** A mod the game data has no text for; on an item it names the Notable it got. */
  const UNTOLD: Record<string, string> = { EssenceGrantedPassive: 'Allocates a random Notable Passive Skill' }
  const outMods: Dataset['mods'] = []
  const modIndex = new Map<string, number>()
  const intern = (id: string): number => {
    const seen = modIndex.get(id)
    if (seen !== undefined) return seen
    const m = mods[id]
    if (!m) return -1
    modIndex.set(id, outMods.length)
    const radius = radiusOf(id, m), text = plain(m.text) || UNTOLD[id] || ''
    outMods.push(askable({
      id, n: m.name, t: affix(m), l: m.required_level, g: m.groups, tags: m.implicit_tags,
      x: radius ? text.split('\n').map((l) => `${radius} Passive Skills in Radius also grant ${l}`).join('\n') : text, s: m.stats.map((s: Any) => [s.id, s.min, s.max]),
      ...(['item', 'misc', 'flask', 'desecrated', 'conquerors', 'assassin_coin', ...Object.keys(ownTables)].includes(m.domain) && m.text ? { h: hashesOf(m, radius) ?? undefined } : {}),
    }))
    return outMods.length - 1
  }

  // --- runes, soul cores and idols for sockets
  const augs: Augment[] = []
  const unknown = new Set<string>()
  for (const [id, x] of Object.entries<Any>(augments)) {
    const b = baseItems[id]
    if (!b?.name || b.release_state === 'unreleased') continue
    const fx: Augment['fx'] = []
    for (const [cat, v] of Object.entries<Any>(x.categories)) {
      const kinds = AUGMENT_KINDS[cat]
      if (!kinds) { unknown.add(cat); continue }
      const lines = (v.stat_text ?? []).flatMap((t: string) => plain(t).split('\n'))
      const bonded = (v.bonded_stat_text ?? []).flatMap((t: string) => plain(t).split('\n'))
      if (lines.length || bonded.length) fx.push({ k: kinds, x: lines, b: bonded })
    }
    if (fx.length) augs.push({ n: b.name, t: plain(x.type_name), l: x.required_level ?? 0, a: art(b), lim: x.limit ? plain(typeof x.limit === 'string' ? x.limit : JSON.stringify(x.limit)) : null, fx })
  }
  if (unknown.size) log(`  ! unknown rune category: ${[...unknown].join(', ')}`)
  /** "Can roll Berserking modifiers" and the like: theme -> item classes it fits. */
  const themes = new Map<string, Set<string>>()
  for (const a of augs) for (const f of a.fx) for (const l of f.x) {
    const t = /^Can roll (.+) modifiers$/.exec(l)?.[1]?.toLowerCase()
    if (t) for (const k of f.k) (themes.get(t) ?? themes.set(t, new Set()).get(t)!).add(k)
  }

  const byDomain: Record<'normal' | 'desecrated' | 'corrupted' | 'bloodmark', string[]> = { normal: [], desecrated: [], corrupted: [], bloodmark: [] }
  for (const [id, m] of Object.entries<Any>(mods)) {
    if (!m.text && (!m.stats.length || NEEDS_TEXT.has(m.domain))) continue
    if (m.generation_type === 'corrupted') byDomain.corrupted.push(id)
    else if (!affix(m)) continue
    else if (m.domain === 'desecrated') byDomain.desecrated.push(id)
    else if (m.domain === 'conquerors') byDomain.bloodmark.push(id)
    else byDomain.normal.push(id)
  }

  // --- tabanlar
  const wanted = Object.entries<Any>(baseItems).filter(([, b]) => CLASS_PAGE[b.item_class] && b.release_state !== 'unreleased' && b.name && (b.item_class !== 'Jewel' || JEWELS.has(b.name)))
  const pages = new Map<string, Any>()
  for (const [, b] of wanted) {
    const p = CLASS_PAGE[b.item_class]
    const name = typeof p === 'function' ? p(b) : p
    if (name) pages.set(name, null)
  }
  log(`${wanted.length} bases, ${pages.size} poe2db pages`)
  for (const name of pages.keys()) {
    const t = await get(P2DB + name, `p2db/${name}.html`, (x) => x.includes('ModsView({'))
    const v = t && modsView(t)
    if (!v) log(`  ! ${name}: no ModsView`)
    pages.set(name, v)
  }

  const guaranteedMissing = new Set<string>()
  const modsOf = rowMods(mods, guaranteedMissing)

  for (const [name, view] of pages) if (name.startsWith('Time-Lost_')) for (const m of [...(view?.normal ?? []), ...(view?.desecrated ?? []), ...(view?.liquid ?? [])]) {
    const kind = /^(Small|Notable) Passive Skills in Radius also grant /.exec(html(String(m.str ?? '').replace(/<[^>]+>/g, '')))?.[1]
    if (kind) for (const key of m.Code || !(view?.liquid ?? []).includes(m) ? [m.Code ?? `${html(m.Name)}|${+m.Level}|${+m.ModGenerationTypeID === 1 ? 'p' : 's'}|${(m.ModFamilyList ?? []).join(',')}`] : modsOf(m, true)) radiusKind.set(key, kind as 'Small' | 'Notable')
  }

  // If the page of another class has a weight for the same mod, use that (poe2db's Targe page leaves out hybrid armour mods, for example).
  const anyWeight = new Map<string, number>()
  for (const view of pages.values()) for (const m of view?.normal ?? []) {
    const w = Number(m.DropChance)
    const k = `${html(m.Name)}|${+m.Level}|${+m.ModGenerationTypeID === 1 ? 'p' : 's'}|${(m.ModFamilyList ?? []).join(',')}`
    if (w > 1 && !anyWeight.has(k)) anyWeight.set(k, w)
  }

  const stats = { exact: 0, onlyRepoe: 0, onlyP2db: 0, known: 0, unknown: 0 }
  const mismatch: string[] = []
  const pools: Dataset['pools'] = []
  const poolKey = new Map<string, number>()
  const bases: Dataset['bases'] = {}
  const checked = new Set<string>()

  /** What gives a mod according to the page of any class. */
  const given = new Set([...pages.values()].flatMap((v) => ['essence', 'perfect_essence', 'liquid'].flatMap((sec): string[] => (v?.[sec] ?? []).filter((m: Any) => modsOf(m, sec === 'liquid').length).map((m: Any) => html(m.Name)))))
  /** poe2db doesn't change all of its pages at once. An essence that promises a mod and is on the page of no class yet still has a page of its own. */
  const alone = Object.values<Any>(baseItems).filter((b) => PROMISES.test(plain(b.properties?.description ?? '')) && b.release_state !== 'unreleased' && !given.has(b.name)).map((b): string => b.name)
  if (alone.length) log(`  ! on no class page, read from their own: ${alone.join(', ')}`)

  /** Reads the "Class | Modifier | Pre/Suf | Level" table on the pages of essences and alloys: of all of them if the class page is empty, otherwise of those no class page has. */
  const pageCache = new Map<string, [string, number][]>(), texts = new Map<string, string | null>() // each page is asked for once, one that doesn't exist too
  async function guaranteedFromCurrencyPages(pageName: string, normalIds: string[], only?: string[]): Promise<[string, number][]> {
    const done = pageCache.get(pageName)
    if (done) return done
    const label = pageName.replace(/_/g, ' ').replace(/(?: (?:str|dex|int))+$/, '') // "Body Armours str" is the name of a page, the table says "Body Armours"
    const names = new Set<string>(only ?? alone)
    if (!only) for (const v of pages.values()) for (const sec of ['essence', 'perfect_essence']) for (const m of v?.[sec] ?? []) names.add(html(m.Name))
    const norm = (t: string) => t.replace(/[—–]/g, '-').replace(/\s+/g, ' ').trim()
    const all = Object.entries<Any>(mods).filter(([, m]) => affix(m) && m.domain === 'item').map(([id, m]) => ({ id, t: affix(m), req: Math.floor(m.required_level * 0.8), x: norm(plain(m.text)), g: m.groups }))
    const inPool = new Set(normalIds)
    /** Table row -> mod ids. "Required Level" is 0.8 times the mod level. */
    const match = (type: string, text: string, req: number): string[] => {
      const same = all.filter((m) => m.t === type && m.req === req)
      const exact = same.filter((m) => m.x === text), own = exact.find((m) => inPool.has(m.id)), any = exact.find((m) => /^(Essence|Alloy)/.test(m.id)) ?? exact[0]
      if (own) return [own.id]
      if (text === 'Mark of the Abyssal Lord') return [type === 'p' ? 'EssenceAbyssPrefix' : 'EssenceAbyssSuffix']
      if (/Strength, Dexterity or Intelligence$/.test(text)) return same.filter((m) => inPool.has(m.id) && ['Strength', 'Dexterity', 'Intelligence'].includes(m.g[0])).map((m) => m.id)
      const range = /^(\(\d+-\d+\)%) increased Armour, Evasion and Energy Shield$/.exec(text)
      const defences = range ? same.filter((m) => inPool.has(m.id) && m.g[0] === 'DefencesPercent' && m.x.startsWith(range[1]!)).map((m) => m.id) : []
      return defences.length ? defences : any ? [any.id] : []
    }
    const out: [string, number][] = []
    for (const name of names) {
      const slug = name.replace(/ /g, '_').replace(/'/g, '')
      if (!texts.has(slug)) texts.set(slug, await get(P2DB + slug, `p2db/${slug}.html`).catch(() => null)) // one page less is no reason to have no data
      const t = texts.get(slug)
      for (const row of t?.match(/<tr>[\s\S]*?<\/tr>/g) ?? []) {
        const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => html(c[1]!.replace(/<br\s*\/?>/g, ' ')))
        if (cells[0] !== label || cells.length < 4 || !/^(Prefix|Suffix)$/.test(cells[2]!)) continue
        const ids = match(cells[2] === 'Prefix' ? 'p' : 's', norm(cells[1]!), +cells[3]!)
        if (ids.length) for (const id of ids) out.push([name, intern(id)])
        else log(`  ! ${label}: "${name}" mod not matched: ${cells.join(' | ')}`)
      }
    }
    log(`${label}: ${out.length} guaranteed mods from the currency pages`)
    pageCache.set(pageName, out)
    return out
  }

  for (const [, b] of wanted) {
    const p = CLASS_PAGE[b.item_class]
    const pageName = typeof p === 'function' ? p(b) : p
    const view = pageName && pages.get(pageName)
    const tags = new Set<string>(b.tags)
    const isJewel = b.item_class === 'Jewel'
    const domain = isJewel ? 'misc' : b.domain
    const pick = (list: string[], dom?: string) => list.filter((id) => (!dom || mods[id].domain === dom) && spawnWeight(mods[id], tags) > 0)

    // poe2db weights: matched by name, level and prefix/suffix; by group if that isn't unique.
    const weight = new Map<string, number>()
    for (const m of view?.normal ?? []) {
      const k = `${html(m.Name)}|${+m.Level}|${+m.ModGenerationTypeID === 1 ? 'p' : 's'}`
      const w = Number(m.DropChance)
      weight.set(`${k}|${(m.ModFamilyList ?? []).join(',')}`, w)
      if (!weight.has(k)) weight.set(k, w)
    }
    const normalIds = pick(byDomain.normal, domain)
    // The two versions of a coin's mod are both level 1, so the order says which one is tier 1: the one that goes higher
    if (b.item_class === 'AssassinCoin') { const top = (id: string) => Math.max(0, ...mods[id].stats.map((x: Any) => Math.abs(x.max))); normalIds.sort((x, y) => top(y) - top(x)) }
    const wq: [number, number, number] = [0, 0, 0] // [from its own page, borrowed from another class, unknown]
    const normal = normalIds.map((id): [number, number] => {
      const m = mods[id]
      const k = `${m.name}|${m.required_level}|${affix(m)}`
      const full = `${k}|${m.groups.join(',')}`
      const own = weight.get(full) ?? weight.get(k) ?? 0
      const w = chanceNow(id, b.item_class, own > 1 ? own : anyWeight.get(full) ?? 0)
      wq[own > 1 ? 0 : w ? 1 : 2]++
      return [intern(id), w] // 0 = weight unknown
    })
    if (!normalIds.length) continue // special bases that can't be crafted (Ethereal Blade)
    if (view && !checked.has(pageName)) {
      checked.add(pageName)
      const mine = new Set(normalIds.map((id) => `${mods[id].name}|${mods[id].required_level}|${affix(mods[id])}`))
      const theirs = new Set<string>((view.normal ?? []).map((m: Any) => `${html(m.Name)}|${+m.Level}|${+m.ModGenerationTypeID === 1 ? 'p' : 's'}`))
      const a = [...mine].filter((x) => !theirs.has(x)), c = [...theirs].filter((x) => !mine.has(x))
      stats.exact += mine.size - a.length; stats.onlyRepoe += a.length; stats.onlyP2db += c.length
      if (a.length || c.length) mismatch.push(`${pageName} (${b.name}): RePoE fazla ${a.length}, poe2db fazla ${c.length} ${[...a, ...c].slice(0, 4).join(' ; ')}`)
      for (const [, w] of normal) w ? stats.known++ : stats.unknown++
    }

    // Garanti mod veren para birimleri (essence / alloy / liquid emotion)
    const guaranteed: [string, number][] = []
    for (const sec of ['essence', 'perfect_essence', 'liquid']) {
      const list = (view?.[sec] ?? []).flatMap((m: Any) => modsOf(m, isJewel).map((id) => ({ name: html(m.Name), id })))
      // The page lists every version of mods like "Armour, Evasion or Energy Shield"; the tags tell which one fits the base.
      const suits = (m: { id: string }) => spawnWeight(mods[m.id], tags) > 0, done = new Set<string>()
      for (const m of list) if (!done.has(`${m.name}|${m.id}`) && (suits(m) || !list.some((o: { name: string; id: string }) => o.name === m.name && suits(o)))) { done.add(`${m.name}|${m.id}`); guaranteed.push([m.name, intern(m.id)]) }
    }

    if (pageName && (!view || alone.length)) guaranteed.push(...(await guaranteedFromCurrencyPages(pageName, normalIds, view ? alone : undefined)))

    /** Mods that need an extra tag (rune, Breach, Genesis Tree) and aren't in the normal pool. */
    const have = new Set(normalIds)
    const extra = (list: string[], tag: string, dom?: string) => {
      const more = new Set([...tags, tag])
      return list.filter((id) => !have.has(id) && (!dom || mods[id].domain === dom) && mods[id].spawn_weights.some((s: Any) => s.tag === tag) && spawnWeight(mods[id], more) > 0).map(intern)
    }
    const corrupted = pick(byDomain.corrupted, domain)
    const pool = {
      wq,
      normal,
      desecrated: pick(byDomain.desecrated).map(intern),
      breach: ['Amulet', 'Ring', 'Belt'].includes(b.item_class) ? extra(byDomain.desecrated, 'breach_desecration') : [],
      genesis: !['Ring', 'Belt'].includes(b.item_class) ? [] : [...new Set(['genesis_tree_caster', 'genesis_tree_minion'].flatMap((t) => extra(byDomain.normal, t, domain)))],
      unlock: Object.fromEntries([...themes].filter(([, kinds]) => kinds.has(b.item_class)).map(([t]) => [t, extra(byDomain.normal, t, domain)])),
      corrupted: corrupted.map(intern),
      corruptedUp: corrupted.map((id) => intern(id.replace(/^Corruption/, 'CorruptionUpgrade'))),
      bloodmark: pick(byDomain.bloodmark).map(intern),
      guaranteed,
    }
    const key = JSON.stringify(pool)
    if (!poolKey.has(key)) { poolKey.set(key, pools.length); pools.push(pool) }
    const rec = { c: itemClasses[b.item_class]?.name ?? b.item_class, k: KIND[b.item_class] ?? b.item_class, l: b.drop_level, p: poolKey.get(key)!, page: pageName ?? null, a: art(b), z: [b.inventory_width, b.inventory_height] as [number, number] }
    if (bases[b.name] && bases[b.name]!.p !== rec.p) log(`  ! same name, different pool: ${b.name}`)
    if (!bases[b.name] || rec.l > bases[b.name]!.l) bases[b.name] = rec
  }

  // --- currency descriptions (game text)
  const currencies: Dataset['currencies'] = {}
  for (const [id, b] of Object.entries<Any>(baseItems)) {
    if (!['StackableCurrency', 'Omen', 'IncubatorStackable', 'UncutSkillGemStackable', 'UncutReservationGemStackable', 'UncutSupportGemStackable'].includes(b.item_class) || b.release_state === 'unreleased') continue
    const text = b.properties?.description || (/ jewel to apply it|at the Verisium Anvil/.test(b.properties?.directions ?? '') ? b.properties.directions : '') // Bloodstone of Sevira and the Starlit Ores have no description in the game
    if (!text) continue
    currencies[b.name] ??= { d: plain(text), id: id.split('/').pop()!, a: art(b) }
  }

  const recipePage = async (name: string) => { const t = await get(P2DB + name, `p2db/${name}.html`); if (!t) log(`  ! ${name}: no page`); return t ?? '' }
  const forge = readForge(await recipePage('Runeforging'))
  const bench = readBench(await recipePage('Reforging_Bench'))
  const notables = readNotables(await recipePage('Liquid_Emotions'))
  const runeshapes = readRuneshapes(await recipePage('Runeshape_Combinations'))
  const listed = readUniques(await recipePage('Unique_item'))
  const troops = readTroops(await recipePage('Conquerors_of_Wraeclast_league'), before?.troops), temple = readTemple(await recipePage('Atziris_Temple'))
  if (!listed.uniques) log('  ! Unique_item: no list')
  if (temple.length < 15) log(`  ! Atziris_Temple: only ${temple.length} rooms, left out`)
  log(`Verisium Anvil ${forge.length}, Runeshape ${runeshapes.length}, Forgemaster's Bench ${bench.length}, anoint ${notables.length}, troops ${troops.length}, temple rooms ${temple.length}`)

  const guide = await buildGuide(await load('world_areas'), get, log)

  const uniqueArt: Dataset['uniqueArt'] = {}
  for (const u of Object.values<Any>(uniques)) if (!u.is_alternate_art) { const a = art(u); if (a) uniqueArt[u.name] ??= a }

  const skillArt: Dataset['skillArt'] = {}
  for (const g of Object.values<Any>(await load('skill_gems'))) {
    const n = g.base_item?.display_name, a = /^Art\/2DArt\/((?:Skill|Buff)Icons\/[\w '()&,.-]+(?:\/[\w '()&,.-]+)*)\.dds$/.exec(g.icon_dds_file ?? '')?.[1]
    if (g.gem_type !== 'support' && n && a && g.base_item.release_state !== 'unreleased') skillArt[n] ??= a
  }

  // --- Unique mods: line pattern -> market id (only those known to exist on the site; leftovers of the first game are dropped)
  const uniqueLines: Dataset['uniqueLines'] = {}
  const unique = (line: string, h: number) => { if (!kindsOnSite(h).includes('explicit')) return; const list = (uniqueLines[template(line)] ??= []); if (!list.includes(h)) list.push(h) }
  for (const [id, m] of Object.entries<Any>(mods)) {
    // desecrated: Heart of the Well and its like. What a Unique can turn into is a prefix or suffix for a few gloves
    if (!(m.generation_type === 'unique' || /UniqueMutated/.test(id)) || !['item', 'misc', 'flask', 'desecrated', 'tablet'].includes(m.domain) || !m.text) continue
    const h = hashesOf(m), lines = plain(m.text).split('\n')
    if (h?.length === lines.length) lines.forEach((l, i) => unique(l, h[i]!)); else if (h?.length === 1) unique(lines.join(' '), h[0]!) // one filter for two lines: "Requires no charge to use" / "Cannot be used more than once per second"
  }

  // --- things that are sold but not used in crafting: only their picture and their price
  const others: NonNullable<Dataset['others']> = {}, SOLD = ['StackableCurrency', 'MapFragment', 'AtlasCurrency', 'Breachstone', 'VaultKey', 'PinnacleKeyStackable', 'Support Skill Gem', 'ExpeditionLogbook', 'Expedition2Logbooks', 'ItemisedSanctum', 'UltimatumKey', 'BrequelFruit']
  for (const b of Object.values<Any>(baseItems)) { const a = SOLD.includes(b.item_class) && b.release_state === 'released' && !currencies[b.name] && !/DNT|UNUSED/.test(b.name) ? art(b) : null; if (a) others[b.name] ??= a }

  const named = new Set([...Object.keys(currencies), ...Object.keys(others), ...augs.map((x) => x.n)]), priceIds: Dataset['priceIds'] = {}
  for (const [id, b] of Object.entries<Any>(baseItems)) if (named.has(b.name)) priceIds[id.split('/').pop()!] ??= b.name
  const kindsIn = new Map<number, Set<string>>()
  for (const b of Object.values(bases)) kindsIn.set(b.p, (kindsIn.get(b.p) ?? new Set()).add(b.k))
  for (const [i, p] of pools.entries()) p.guaranteed = p.guaranteed.filter(([n]) => { const ok = [...kindsIn.get(i) ?? []].some((k) => fitsWeapon(currencies[n]?.d ?? '', k)); if (!ok) log(`  ! ${n}: not for ${[...kindsIn.get(i) ?? []].join(', ')}, left out`); return ok })
  const out: Dataset = { schema: SCHEMA, gameVersion: version, builtAt: new Date().toISOString(), made: MADE, mods: outMods, pools, bases, currencies, augments: augs, priceIds, uniqueArt, ...listed, guide, ...(troops.length ? { troops } : {}), ...(temple.length > 14 ? { temple } : {} /* half a page: the app uses its own table */), others, skillArt, uniqueLines, forge, bench, notables, runeshapes }
  log(`mods ${outMods.length}, pools ${pools.length}, bases ${Object.keys(bases).length}, currencies ${Object.keys(currencies).length}, runes ${augs.length}`)
  log(`cross-check: ${JSON.stringify(stats)}`)
  for (const m of mismatch) log(`  differs: ${m}`)
  if (guaranteedMissing.size) log(`  guaranteed mods that RePoE doesn't have: ${[...guaranteedMissing].join(', ')}`)
  return out
}
