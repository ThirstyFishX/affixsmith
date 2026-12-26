import type { Guide, GuideArea } from '../core/types.ts'
import { P2DB, html, type Get } from './build.ts'
import { SIGHTS } from './guide-sights.ts'
import { ASIDE, BONUSES, LATER, ORDER, POINTS, ROUTE, SAME } from './guide-text.ts'

/** What is used of an area in RePoE's world_areas. */
interface WorldArea { name: string; act: number; area_level: number; is_town: boolean }

const UNUSED = /DNT|UNUSED/, POINTS_LINE = /Passive Skill Points/
/** "+30 to Spirit" -> "+# to Spirit" and [30] */
const shape = (t: string) => t.replace(/\d+(?:\.\d+)?/g, '#'), numbers = (t: string) => t.match(/\d+(?:\.\d+)?/g) ?? []

/** The permanent bonuses that the page of an area or of a quest item names: {+30 to Spirit}. */
export function readBonuses(page: string): string[] {
  const text = page.replace(/<(script|style|nav)[\s\S]*?<\/\1>/g, ''), from = text.indexOf('Objectives /')
  const braces = from < 0 ? [] : [...text.slice(from, text.indexOf(' Attr /', from)).matchAll(/\{([^{}]{4,300})\}/g)].map((m) => html(m[1]!.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')))
  return [...new Set(braces.length ? braces : [...text.matchAll(/>Grants ([^]{4,200}?)<(?:br|\/div)/g)].map((m) => html(m[1]!.replace(/<[^>]+>/g, ''))))].filter((l) => !POINTS_LINE.test(l))
}

/** Areas that PoE2DB's page of an act marks with a lasting reward: passive points, or the star on the icon of a boss or place. */
export function readMarks(page: string): string[] {
  return (page.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).flatMap((row) => {
    const area = /class="WorldAreas"[^>]*>([\s\S]*?)<\/a>/.exec(row)?.[1]
    return area && (/WorldMap\/[\w/]*(?:Upgrade|Active)\.webp/.test(row) || /class="explicitMod">\([\s\S]{0,400}?Passive Skill Points/.test(row)) ? [html(area)] : []
  })
}

/** Bosses and places that PoE2DB's page of an act lists for each area. guide-sights.ts holds what it was when the guide was written. What a boss gives stands behind its name, "Beira (+10% to Cold Resistance", and is left out: how it is written there changes without a patch, and buildGuide compares the bonuses themselves. */
export function readSights(page: string): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const row of page.match(/<tr>[\s\S]*?<\/tr>/g) ?? []) {
    const area = /class="WorldAreas"[^>]*>([\s\S]*?)<\/a>/.exec(row)?.[1], sights = [...row.matchAll(/WorldMap\/[\w/]+\.webp"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => html(m[1]!).replace(/ \([\s\S]*$/, ''))
    if (area && sights.length) out[html(area)] = [...new Set(sights)].sort()
  }
  return out
}
export async function allSights(get: Get, acts: number): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {}
  for (let n = 1; n <= acts; n++) for (const [area, list] of Object.entries(readSights((await get(`${P2DB}Act_${n}`, `p2db/Act_${n}.html`)) ?? ''))) out[area] ??= list
  return out
}

/**
 * Puts the guide together: the words are ours (guide-text.ts), names and levels of the areas come from the game data, the numbers of the bonuses from
 * PoE2DB. Whatever no longer fits after a patch goes to `gaps`; the data workflow reports it, and the guide says so in that area.
 */
export async function buildGuide(world: Record<string, WorldArea>, get: Get, log: (line: string) => void): Promise<Guide> {
  const gaps: string[] = [], areas: GuideArea[] = [], known = new Set([...ROUTE.map((r) => r.id), ...Object.keys(SAME)])
  let act = 1
  for (const r of ROUTE) {
    const w = world[r.id]
    if (!w || UNUSED.test(w.name)) { gaps.push(`${r.id}: the game no longer has this area`); continue }
    act = w.act < 10 ? w.act : act // the town after the last act belongs to act 10
    areas.push({ id: r.id, n: w.name, act, l: w.area_level, ...(w.is_town ? { town: 1 } : {}), ...(r.skip ? { skip: 1 } : {}), s: r.s })
  }
  // Areas a patch added: shown with their name until someone writes about them
  for (const [id, w] of Object.entries(world)) {
    if (known.has(id) || !/^G\d+_/.test(id) || UNUSED.test(w.name) || w.act > 9 || /_WorldMap$/.test(id)) continue
    const aside = ASIDE.test(id), after = areas.findLastIndex((a) => a.act <= w.act)
    if (!aside) gaps.push(`${id}: ${w.name} (act ${w.act}) is new and not in the guide yet`)
    areas.splice(after + 1, 0, { id, n: w.name, act: w.act, l: w.area_level, ...(w.is_town ? { town: 1 } : {}), ...(aside ? { skip: 1 } : { x: 1 }), s: [] })
  }
  const home = (b: string) => ROUTE.find((r) => r.s.some((s) => s.b === b))!.id, page = async (name: string) => { try { return await get(P2DB + name, `p2db/${name}.html`) } catch { return null } }
  const bonuses: Guide['bonuses'] = {}
  for (const [id, b] of Object.entries(BONUSES)) {
    const text = await page(b.page), now = text ? readBonuses(text) : null
    bonuses[id] = b.x
    if (!now) { log(`  ! guide: no page for ${b.page}`); continue }
    if (now.map(shape).join('\n') !== b.was.map(shape).join('\n')) { gaps.push(`${home(id)}: the bonus reads "${now.join(' / ')}" now`); continue }
    const left = now.flatMap(numbers)
    bonuses[id] = b.x.map((x) => x.replace(/\d+(?:\.\d+)?/g, () => left.shift()!))
  }
  const acts = Math.max(...areas.map((a) => a.act))
  let sights: Record<string, string[]> = {}
  try { sights = await allSights(get, acts) } catch { log('  ! guide: no page for the acts') }
  for (const [area, was] of Object.entries(SIGHTS)) {
    const now = sights[area], id = areas.find((a) => a.n === area)?.id
    if (!now || !id) continue // a missing page is no news, and a missing area has been reported already
    const more = now.filter((x) => !was.includes(x)), less = was.filter((x) => !now.includes(x))
    if (more.length || less.length) gaps.push(`${id}: ${area} has changed (${[...more.map((x) => `+ ${x}`), ...less.map((x) => `- ${x}`)].join(', ')})`)
  }
  const pays = (a: GuideArea) => a.s.some((s) => s.p || s.b), paid = new Set(areas.filter((a) => pays(a) || areas.some((b) => b.id === LATER[a.id] && pays(b))).map((a) => a.n))
  for (let n = 1; n <= acts; n++) for (const name of readMarks((await page(`Act_${n}`)) ?? '')) if (!paid.has(name)) gaps.push(`${areas.find((a) => a.n === name)?.id ?? `act ${n}`}: ${name} has a lasting reward the guide doesn't know`)
  log(`guide: ${areas.length} areas, ${areas.reduce((k, a) => k + a.s.length, 0)} steps, ${gaps.length} gaps`)
  for (const g of gaps) log(`  ! guide: ${g}`)
  const have = new Set(areas.map((a) => a.id)), order = ORDER.filter((id) => have.has(id)).filter((id, i, all) => id !== all[i - 1])
  return { areas, same: SAME, points: POINTS, bonuses, gaps, order }
}
