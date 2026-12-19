import type { Action } from './actions.ts'
import { affixes, canBeRare, family, maxSlotsWith } from './engine.ts'
import { T } from './lang.ts'
import { rangeOf } from './origin.ts'
import { CHAOTIC_OMENS, GONE_OMENS, locked, type Outcome } from './outcome.ts'
import type { Reach } from './reach.ts'
import { fits } from './route.ts'
import { isSkill } from './skill.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'

/**
 * "Craft it yourself": the player takes mods off the item and puts others on, and the app answers with the way there, or with why there
 * is none. The changes are kept apart from the item and name mods by their data, so they still hold when the item is copied again after
 * a step in the game, or after a trial.
 */
export interface Edit {
  /** Which item it was made on. */
  of: { base: string; ilvl: number; name: string; rarity: Item['rarity'] }
  /** Mods that have to stay, or come back. */
  keep: ModDef[]
  /** Lines of the item the data doesn't know; they stay too, but no way can promise it. */
  unknown: string[]
  /** Mods that have to go. */
  gone: string[]
  /** New mods; at: the mod it was picked in place of. */
  add: { mod: ModDef; at: string | null }[]
}
export const keyOf = (m: ItemMod): string => m.def?.id ?? m.lines.join('\n')
const plain = (m: ItemMod) => !!m.affix && !m.pending

export const startEdit = (item: Item): Edit => {
  const mods = affixes(item).filter(plain)
  return { of: { base: item.base, ilvl: item.ilvl, name: item.name, rarity: item.rarity }, keep: mods.flatMap((m) => m.def ?? []), unknown: mods.filter((m) => !m.def).map(keyOf), gone: [], add: [] }
}
export const isEdited = (e: Edit | null): e is Edit => !!e && (e.gone.length > 0 || e.add.length > 0)
/** The same item, copied again. A Rare keeps its name; before that the name changes with the mods, so one of the wanted mods has to be on it. */
export function isSame(e: Edit, item: Item): boolean {
  if (e.of.base !== item.base || e.of.ilvl !== item.ilvl || (e.of.rarity === 'Unique') !== (item.rarity === 'Unique')) return false
  if (e.of.name === item.name) return true
  if (e.of.rarity === 'Rare' && item.rarity === 'Rare' && e.of.name !== e.of.base) return false
  return !e.keep.length || wantedOf(e).some((t) => item.mods.some((m) => fits(m.def, t)))
}
/** After an update of the data: the same mods there. One that no longer exists is dropped. */
export function renew(e: Edit, ds: Dataset): Edit {
  const now = new Map(ds.mods.map((m) => [m.id, m]))
  return { ...e, keep: e.keep.flatMap((m) => now.get(m.id) ?? []), add: e.add.flatMap((a) => { const mod = now.get(a.mod.id); return mod ? [{ ...a, mod }] : [] }) }
}

const drop = (l: string[], k: string) => l.filter((x) => x !== k)
export const takeOff = (e: Edit, m: ItemMod): Edit => ({ ...e, keep: e.keep.filter((d) => d !== m.def), unknown: drop(e.unknown, keyOf(m)), gone: [...drop(e.gone, keyOf(m)), keyOf(m)], add: e.add.filter((a) => a.mod !== m.def) })
/** Takes the change back, with the mod that was picked in its place. */
export const putBack = (e: Edit, m: ItemMod): Edit => ({ ...e, keep: m.def && !e.keep.includes(m.def) ? [...e.keep, m.def] : e.keep, unknown: m.def ? e.unknown : [...drop(e.unknown, keyOf(m)), keyOf(m)], gone: drop(e.gone, keyOf(m)), add: e.add.filter((a) => a.at !== keyOf(m)) })
/** at: the mod it replaces, which has to be taken off already; was: another new mod that it takes the place of. */
export const putOn = (e: Edit, mod: ModDef, at: string | null, was: ModDef | null = null): Edit => ({ ...e, add: [...e.add.filter((a) => a.mod !== was && (!at || a.at !== at)), { mod, at }] })
/** Gives up on a mod that isn't on the item: a new one, or one that was lost on the way. */
export const forget = (e: Edit, mod: ModDef): Edit => ({ ...e, keep: e.keep.filter((d) => d !== mod), add: e.add.filter((a) => a.mod !== mod) })

/** keep: stays, gone: has to go, new: came as wanted, loose: came along the way and doesn't matter. */
export type RowState = 'keep' | 'gone' | 'new' | 'loose'
export interface Look {
  rows: { mod: ItemMod; state: RowState }[]
  /** Wanted mods that aren't on the item (yet); lost: it was on the item before. */
  missing: { mod: ModDef; lost: boolean }[]
  /** Places nothing is planned for. */
  free: Record<Affix, number>
  /** Places the item can have at most. */
  max: Record<Affix, number>
}
const wantedOf = (e: Edit): ModDef[] => [...new Set([...e.keep, ...e.add.map((a) => a.mod)])]
export function lookAt(item: Item, e: Edit): Look {
  const mods = affixes(item), want = wantedOf(e), added = e.add.map((a) => a.mod)
  const rows = mods.map((mod): Look['rows'][number] => ({ mod, state: mod.pending ? 'loose' : e.gone.includes(keyOf(mod)) ? 'gone' : added.some((t) => fits(mod.def, t)) ? 'new' : e.unknown.includes(keyOf(mod)) || want.some((t) => fits(mod.def, t)) ? 'keep' : 'loose' }))
  const missing = want.filter((t) => !mods.some((m) => fits(m.def, t))).map((mod) => ({ mod, lost: !added.includes(mod) }))
  const max = maxSlotsWith(item, item.rarity === 'Unique' ? 'Unique' : canBeRare(item) ? 'Rare' : 'Magic', want)
  const used = (a: Affix) => rows.filter((r) => r.mod.affix === a && r.state !== 'gone' && (r.state !== 'loose' || r.mod.pending)).length + missing.filter((m) => m.mod.t === a).length
  return { rows, missing, max, free: { p: Math.max(0, max.p - used('p')), s: Math.max(0, max.s - used('s')) } }
}
/** What the planner has to do. Nothing new wanted: the item should end up as it is drawn, without anything else on it. */
export const jobOf = (item: Item, e: Edit): { targets: ModDef[]; gone: number[]; exact: boolean } =>
  ({ targets: wantedOf(e), gone: item.mods.flatMap((m, i) => (plain(m) && e.gone.includes(keyOf(m)) ? [i] : [])), exact: !e.add.length })
/** Whether the item is what was asked for. */
export const isDone = (look: Look, e: Edit): boolean => !look.missing.length && !look.rows.some((r) => r.state === 'gone' || (r.state === 'loose' && (!!r.mod.pending || !e.add.length)))
/** The item without the mods that have to go and the ones that don't matter: what can be added to this one, can be added in the end. */
export const bareOf = (item: Item, e: Edit): Item => { const { rows } = lookAt(item, e); return { ...item, mods: item.mods.filter((m) => !rows.some((r) => r.mod === m && (r.state === 'gone' || (r.state === 'loose' && !m.pending)))) } }

/** What has no price, of the mods that can't be had without it. The item that brings the mod first. */
export function unpriced(reach: Reach[], missing: ModDef[], price: (name: string) => number | null): string[] {
  const out = new Set<string>()
  for (const t of missing) {
    const ways = [...(reach.find((r) => r.fam.tiers.some((x) => x.mod === t))?.ways ?? [])].flatMap(([m, l]) => (m.l >= t.l ? l : [])), names = ways.map((w) => [w.action.name, ...w.omens])
    if (names.some((l) => l.every((n) => price(n) !== null))) continue
    for (const w of ways) if (price(w.action.name) === null) out.add(w.action.name)
  }
  return [...out].slice(0, 3)
}

// ---------------------------------------------------------------- one line

export type Ask = 'remove' | 'swap' | 'value'
/** Kind of a line on the card: 'mod' is a prefix or a suffix. */
export type LineKind = 'mod' | 'implicit' | 'unique' | 'enchant' | 'anoint' | 'rune' | 'skill'
/** Of the lines above the mods that aren't an implicit or a rune. */
export const kindOfLine = (l: string): LineKind => (isSkill(l) ? 'skill' : /^Allocates /.test(l) ? 'anoint' : 'enchant')

export interface Tool { action: Action; omens: string[]; out: Outcome }
export interface Answer { ok: boolean; title: string; text: string; /** What can be used for it, or instead. */ tools: Tool[] }

/** The reason in a sentence, for somebody who doesn't know the words. */
export function lockText(item: Item): string | null {
  if (item.corrupted) return T("This item is Corrupted. Its mods can't be removed, replaced or added to anymore.", 'Bu item Corrupted. Modları artık silinemez, değiştirilemez, yeni mod da eklenemez.')
  if (item.mirrored) return T("This item is Mirrored, so nothing on it can be changed.", 'Bu item Mirrored, üzerinde hiçbir şey değiştirilemez.')
  if (item.sanctified) return T("This item is Sanctified, so it can't be crafted on anymore.", 'Bu item Sanctified, artık craft yapılamaz.')
  if (item.unidentified) return T('Identify the item first with a Scroll of Wisdom.', 'Önce itemi Scroll of Wisdom ile identify et.')
  return null
}
const tool = (item: Item, actions: Action[], name: string, omens: string[] = []): Tool[] => { const a = actions.find((x) => x.name === name); if (!a) return []; const out = a.run(item, new Set(omens)); return out.irrelevant ? [] : [{ action: a, omens, out }] }
/** Everything that can be used on the item right now and isn't a rune, a recipe or a catalyst without a mod to raise. */
export const usable = (item: Item, actions: Action[]): Tool[] => actions.filter((a) => a.group !== 'Runes and sockets' && a.group !== 'Bench and Anvil' && a.group !== 'Breach and quality').flatMap((a) => { const out = a.run(item); return out.blocked ? [] : [{ action: a, omens: [], out }] })

/** The answer for a line the planner isn't needed for; null: a normal prefix or suffix that can be changed. */
export function answerFor(item: Item, actions: Action[], kind: LineKind, mod: ItemMod | null, lines: string[], ask: Ask): Answer | null {
  const shut = lockText(item), left = () => usable(item, actions)
  const no = (title: string, text: string, tools: Tool[] = []): Answer => ({ ok: false, title, text, tools }), yes = (title: string, text: string, tools: Tool[]): Answer => ({ ok: true, title, text, tools })
  const CANT = { remove: T("It can't be removed", 'Kaldırılamaz'), swap: T("It can't be replaced", 'Değiştirilemez'), value: T("The value can't be changed", 'Değeri değiştirilemez') }[ask]
  if (shut) return no(CANT, shut, left())
  if (kind === 'rune') return ask === 'swap'
    ? yes(T('You can put another rune over it', 'Üstüne başka bir rune takabilirsin'), T('The old rune is lost. Pick the new one under "Runes and sockets" in Methods.', 'Eski rune yok olur. Yenisini Craft yolları\'ndaki "Rune ve socket" bölümünden seç.'), [])
    : no(CANT, ask === 'value' ? T('A rune always gives the same value. A higher tier of the same rune gives more.', 'Rune\'un verdiği değer hep aynıdır. Daha yüksek kademesini takarsan artar.') : T("A rune can't be taken out, only another one can go over it. An Orb of Extraction gives the runes back, but it destroys the item.", 'Takılı rune sökülmez, yalnızca üstüne başkası takılır. Orb of Extraction rune\'ları geri verir ama itemi yok eder.'), ask === 'remove' ? tool(item, actions, 'Orb of Extraction') : [])
  if (kind === 'skill') return ask === 'value' ? yes(T('You can raise its level', 'Seviyesi yükseltilebilir'), T('Perfect Flux raises the skill of the item to level 20.', "Perfect Flux, itemin verdiği skill'i level 20'ye çıkarır."), tool(item, actions, 'Perfect Flux')) : no(CANT, T('The skill belongs to the base. For another skill you need another base.', 'Bu skill tabanın kendisine ait. Başka skill için başka taban gerekir.'))
  if (kind === 'anoint') return ask === 'swap' ? yes(T('You can anoint it again', 'Yeniden anoint yapabilirsin'), T('The new Notable takes the place of the old one. All recipes are under "Possible mods", source Anoint.', 'Yeni Notable eskisinin yerine geçer. Bütün tarifler "Ne gelebilir?" sekmesinde, kaynak: Anoint.'), tool(item, actions, 'Anoint (Instilling)')) : no(CANT, T('An anointed Notable stays until you anoint another one over it.', 'Anoint edilen Notable, üstüne başkasını yapana kadar kalır.'))
  if (kind === 'enchant') return no(CANT, T("No currency removes or changes a line like this.", 'Böyle bir satırı silen ya da değiştiren bir eşya yok.'))
  if (ask === 'value') {
    if (mod?.fractured) return no(CANT, T("It's Fractured: the mod and its value are locked for good.", 'Fractured: hem mod hem değeri kalıcı olarak kilitli.'))
    if (mod?.pending) return no(CANT, T('Reveal it at the Well of Souls first.', "Önce Well of Souls'ta aç."))
    if (!rangeOf(lines).length && !(mod?.def && /\(-?[\d.]+--?[\d.]+\)/.test(mod.def.x)) && item.detailed) return no(T('There is nothing to reroll', 'Değişecek bir sayı yok'), T('This line has the same value on every item.', 'Bu satırın değeri her itemde aynıdır.'))
    const raise = mod?.def ? actions.filter((a) => a.group === 'Breach and quality').flatMap((a) => { const out = a.run(item); return !out.blocked && out.changes.some((c) => c.mod === mod) ? [{ action: a, omens: [], out }] : [] }) : []
    return yes(T('You can reroll its value', 'Değerini yeniden atabilirsin'), kind === 'implicit'
      ? T('A Divine Orb rerolls every value on the item within its range. With an Omen of the Blessed it only rerolls the implicit.', 'Divine Orb itemdeki bütün değerleri kendi aralığında yeniden atar. Omen of the Blessed ile yalnızca implicit yenilenir.')
      : T('A Divine Orb rerolls every value on the item within its range, so the good ones can drop too. You can\'t pick a single line.', 'Divine Orb itemdeki bütün değerleri kendi aralığında yeniden atar, yani iyi olanlar da düşebilir. Tek bir satırı seçemezsin.') + (raise.length ? ' ' + T('A catalyst raises this mod without any risk.', 'Catalyst ise bu modu risksiz güçlendirir.') : ''),
      [...tool(item, actions, 'Divine Orb', kind === 'implicit' ? ['Omen of the Blessed'] : []), ...raise])
  }
  if (kind === 'implicit') return no(CANT, T('This line belongs to the base. For another one you need another base.', 'Bu satır tabanın kendisine ait. Başkasını istiyorsan başka taban gerekir.'))
  if (item.rarity === 'Unique') return no(CANT, T("The mods of a Unique are fixed: none can be removed, replaced or added. You can only reroll their values, or use a Vaal Orb.", 'Unique itemin modları sabittir: silinmez, değişmez, yenisi eklenmez. Yalnızca değerleri yeniden atılır ya da üstüne Vaal Orb basılır.'), left())
  if (mod?.fractured) return no(CANT, T("It's Fractured, which locks it for good. No currency can remove or replace it.", 'Bu mod Fractured, yani kalıcı kilitli. Hiçbir eşya onu silemez ya da değiştiremez.'))
  if (mod?.pending) return no(T('Reveal it first', 'Önce aç'), T('This mod is still hidden. Open it at the Well of Souls, then you can change it.', "Bu mod henüz kapalı. Well of Souls'ta aç, sonra değiştirebilirsin."))
  return null
}

export interface Remover extends Tool { /** Chance that it's this mod. */ p: number; /** Something else comes in its place. */ fills: boolean; /** You choose the mod yourself. */ chosen: boolean }
/** Everything that can take this mod off, the surest first. Essences, Alloys and bones also remove one at random, but only to put their own mod in. */
export function removers(item: Item, mod: ItemMod, actions: Action[]): Remover[] {
  const out: Remover[] = []
  for (const action of actions) {
    if (action.group === 'Forgemark') { const o = action.run(item); if (!o.blocked && o.adds.length + (o.options?.length ?? 0) > 0 && (!/^Bloodvial/.test(action.name) || mod.affix === 's')) out.push({ action, omens: [], out: o, p: 1, fills: true, chosen: true }); continue }
    if (action.group !== 'Basic orbs') continue
    let best = 0
    for (const omen of [null, ...action.omens]) {
      if (omen && (GONE_OMENS.has(omen) || CHAOTIC_OMENS.has(omen) || omen === 'Omen of Greater Annulment')) continue
      const o = action.run(item, new Set(omen ? [omen] : [])), p = o.blocked ? 0 : o.removes.find((r) => r.mod === mod)?.p ?? 0
      if (p <= best + 1e-9) continue
      best = p; out.push({ action, omens: omen ? [omen] : [], out: o, p, fills: o.adds.length > 0, chosen: false })
    }
  }
  // Of the three grades of an orb, the plain one is enough: they remove the same.
  return out.filter((r) => !/^(Greater|Perfect) Chaos/.test(r.action.name)).sort((a, b) => Number(a.fills) - Number(b.fills) || b.p - a.p)
}
/** Essences, Alloys and bones that would remove a mod at random to make room for their own. */
export const makesRoom = (item: Item, actions: Action[]): boolean => actions.some((a) => ['Essence', 'Alloy', 'Abyss (Desecration)'].includes(a.group) && a.run(item).removes.length > 0)
/** Higher tiers of the mod on the item, best first. */
export const higher = (tiers: { mod: ModDef; locked: boolean }[], def: ModDef | null): ModDef[] => (def ? tiers.filter((t) => !t.locked && t.mod.l > def.l && family(t.mod) === family(def)).map((t) => t.mod) : [])

// ---------------------------------------------------------------- the rest of the item

export type Extra = 'socket' | 'quality' | 'value' | 'anoint' | 'corrupt'
export interface ExtraInfo { id: Extra; tools: Tool[]; /** Whether any of them can be used now. */ open: boolean }
const PICK: Record<Extra, (a: Action) => boolean> = {
  socket: (a) => a.name === "Artificer's Orb" || a.name === 'Orb of Extraction', quality: (a) => a.group === 'Breach and quality', value: (a) => a.name === 'Divine Orb' || a.name === 'Perfect Flux', anoint: (a) => a.name === 'Anoint (Instilling)', corrupt: (a) => a.group === 'Vaal (Corrupted)',
}
/** What else can be done to the item, besides its prefixes and suffixes. Things that never work on this kind of item are left out. */
export function extras(item: Item, actions: Action[]): ExtraInfo[] {
  return (Object.keys(PICK) as Extra[]).flatMap((id): ExtraInfo[] => {
    const tools = actions.filter(PICK[id]).flatMap((action): Tool[] => { const out = action.run(item); return out.irrelevant ? [] : [{ action, omens: [], out }] })
    tools.sort((a, b) => Number(!!a.out.blocked) - Number(!!b.out.blocked))
    return tools.length && !(id === 'socket' && tools.every((t) => t.action.name === 'Orb of Extraction')) ? [{ id, tools, open: tools.some((t) => !t.out.blocked) }] : []
  })
}
export const isLocked = (item: Item): boolean => !!locked(item)
