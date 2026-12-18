import type { BaseDef, Dataset, Item, ItemMod, ModDef, Rarity } from './types.ts'

const SEP = /^-{4,}$/
const RARITIES: Rarity[] = ['Normal', 'Magic', 'Rare', 'Unique']
const RUNE = /\s*\((?:added )?rune\)\s*$/i
const LINE_TAG = /\s*\((fractured|desecrated|crafted|implicit|rune|added rune|enchant|unscalable value)\)\s*$/i

export type ParseResult =
  | { ok: true; item: Item }
  /** not-item: alakasız pano metni. language: item ama İngilizce değil. unsupported: item ama craftlanabilir taban değil. */
  | { ok: false; why: 'not-item' | 'language' | 'unsupported'; detail?: string; /** unsupported: fiyatına bakılabilecek adlar ve yığındaki adet. */ names?: string[]; stack?: number; /** Gem seviyesi. */ level?: number }

/** Sayıları ve aralıkları tek simgeye indirger; "+72(70-84) to maximum Life" ile "+(70-84) to maximum Life" aynı olur. */
export function template(text: string): string {
  return text
    .replace(/[—–]/g, '-')
    .replace(/-?\d+(?:\.\d+)?\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/g, '¤')
    .replace(/\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/g, '¤')
    .replace(/\d+(?:\.\d+)?/g, '¤')
    .replace(/[+-]¤/g, '¤')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Satırdaki atılmış değerler (parantez içindeki aralıklar hariç). */
function rolled(text: string): number[] {
  return [...text.replace(/\([^)]*\)/g, '').matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Math.abs(Number(m[0])))
}

const templateCache = new WeakMap<ModDef, string>()
function modTemplate(m: ModDef): string {
  let t = templateCache.get(m)
  if (t === undefined) templateCache.set(m, (t = template(m.x.split('\n').join(' '))))
  return t
}

/** Atılan değer modun metnindeki aralıklara ne kadar uzak (0 = hepsi içinde). */
function distance(m: ModDef, values: number[]): number {
  const ranges = [...m.x.matchAll(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)/g)].map((r) =>
    r[3] !== undefined ? [Number(r[3]), Number(r[3])] : [Math.abs(Number(r[1])), Math.abs(Number(r[2]))].sort((a, b) => a - b),
  )
  return ranges.reduce((sum, [lo, hi], i) => {
    const v = values[i]
    if (v === undefined) return sum + 1
    return sum + (v < lo! ? lo! - v : v > hi! ? v - hi! : 0)
  }, 0)
}

/** Itemdeki satırı veri setindeki moda bağlar: önce metin, sonra ad, en son değer aralığı. "Tier" numarasına güvenilmez. */
function resolve(ds: Dataset, candidates: ModDef[], mod: Pick<ItemMod, 'affix' | 'name' | 'lines'>): ModDef | null {
  const text = template(mod.lines.join(' '))
  const values = rolled(mod.lines.join(' '))
  const pick = (list: ModDef[]) => {
    let hits = list.filter((m) => (!mod.affix || m.t === mod.affix) && modTemplate(m) === text)
    const named = mod.name ? hits.filter((m) => m.n === mod.name) : []
    if (named.length) hits = named
    return hits.sort((a, b) => distance(a, values) - distance(b, values))[0] ?? null
  }
  return pick(candidates) ?? pick(ds.mods)
}

function findBase(ds: Dataset, raw: string, cls: string, exact: boolean): { name: string; def: BaseDef } | null {
  const name = raw.replace(/^(?:(?:Superior|Exceptional|Vestigial)\s+)+/, '')
  const direct = ds.bases[raw] ?? ds.bases[name]
  if (direct) return { name: ds.bases[raw] ? raw : name, def: direct }
  if (exact) return null
  // Magic item adı: "<önek> <taban> <sonek>" -> içindeki en uzun taban adı
  let best: { name: string; def: BaseDef } | null = null
  for (const [b, def] of Object.entries(ds.bases)) {
    if (def.c !== cls || (best && b.length <= best.name.length)) continue
    if (` ${name} `.includes(` ${b} `)) best = { name: b, def }
  }
  return best
}

export function parseItem(ds: Dataset, text: string): ParseResult {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim())
  while (lines.length && !lines[0]) lines.shift()
  if (!lines.some((l) => SEP.test(l))) return { ok: false, why: 'not-item' }
  const cls = /^Item Class: (.+)$/.exec(lines[0] ?? '')?.[1]
  if (!cls) return /^[^:]{2,30}[:：] ?\S/.test(lines[0] ?? '') && /^[^:]{2,30}[:：] ?\S/.test(lines[1] ?? '') ? { ok: false, why: 'language' } : { ok: false, why: 'not-item' }
  const rarity = /^Rarity: (.+)$/.exec(lines[1] ?? '')?.[1] as Rarity

  const sections: string[][] = [[]]
  for (const l of lines) SEP.test(l) ? sections.push([]) : l && sections.at(-1)!.push(l)
  const head = sections[0]!.slice(2)
  const level = lines.map((l) => /^(?:Gem )?Level: (\d+)/.exec(l)?.[1]).find(Boolean), stack = Number(/^Stack Size: ([\d.,]+)/m.exec(lines.join('\n'))?.[1]?.replace(/[.,]/g, '')) || 1
  const other = (detail: string): ParseResult => ({ ok: false, why: 'unsupported', detail, stack, ...(level ? { level: Number(level) } : {}), names: head.flatMap((n) => (level ? [`${n} (Level ${level})`, n] : [n])) })
  if (!RARITIES.includes(rarity)) return other(cls)
  const has = (s: string) => lines.includes(s)
  const unidentified = lines.some((l) => /^Unidentified(?: \(|$)/.test(l))
  const titled = head.length >= 2
  const baseLine = (titled ? head[1] : head[0]) ?? ''
  const found = findBase(ds, baseLine, cls, titled || rarity === 'Normal')
  if (!found) return other(`${cls}: ${baseLine}`)

  const item: Item = {
    cls, rarity, name: head[0] ?? '', base: found.name, baseDef: found.def,
    ilvl: Number(lines.map((l) => /^Item Level: (\d+)/.exec(l)?.[1]).find(Boolean) ?? 0),
    corrupted: has('Corrupted') || has('Twice Corrupted'), sanctified: has('Sanctified'), mirrored: has('Mirrored'),
    unidentified, detailed: lines.some((l) => /^\{.*Modifier.*\}$/.test(l)), mods: [],
    sockets: (lines.map((l) => /^Sockets: (.+)$/.exec(l)?.[1]).find(Boolean)?.match(/\S/g) ?? []).length,
    runes: lines.filter((l) => RUNE.test(l)).map((l) => l.replace(RUNE, '')),
    quality: quality(lines), props: [], extras: [],
  }
  const ilvlAt = sections.findIndex((s) => s.some((l) => l.startsWith('Item Level:')))
  item.props = sections.slice(1, Math.max(1, ilvlAt)).flat().filter((l) => /^[A-Z][^{}]*: \S/.test(l) && !/^(Sockets|Quality)\b/.test(l)).map((l) => l.replace(/ \((augmented|unmet)\)/g, ''))
  item.extras = extras(sections.slice(ilvlAt + 1))

  const pool = ds.pools[found.def.p]!
  const candidates = [...new Set([...pool.normal.map((x) => x[0]), ...Object.values(pool.unlock).flat(), ...pool.desecrated, ...pool.breach, ...pool.genesis, ...pool.bloodmark, ...pool.guaranteed.map((x) => x[1])])].map((i) => ds.mods[i]!)
  item.mods = item.detailed ? parseDetailed(sections.slice(1)) : parseBasic(ds, candidates, sections.slice(1))
  for (const m of item.mods) if (m.affix && !m.pending && !m.def) m.def = resolve(ds, candidates, m)
  return { ok: true, item }
}

function quality(lines: string[]): Item['quality'] {
  for (const l of lines) {
    const m = /^Quality(?: \(([^)]+)\))?: \+?(\d+)%/.exec(l)
    if (m) return { value: Number(m[2]), type: m[1] ?? null }
  }
  return null
}

/** Mod olmayan etkiler: "Grants Skill: …", (enchant) satırları ve { … Enhancement } başlığının altındakiler. */
function extras(sections: string[][]): string[] {
  const out: string[] = []
  for (const sec of sections) {
    let under = false
    for (const l of sec) {
      if (/^\{.*\}$/.test(l)) under = /Enhancement/i.test(l)
      else if (under || /^Grants Skill: /.test(l) || /\(enchant\)\s*$/i.test(l)) out.push(l.replace(/\s*\(enchant\)\s*$/i, ''))
    }
  }
  return out
}

function blank(): ItemMod {
  return { kind: 'other', affix: null, name: null, tier: null, lines: [], fractured: false, desecrated: false, crafted: false, pending: false, def: null }
}

/** `{ Fractured Prefix Modifier "Hale" (Tier: 8) — Life }` başlıklı kopya. */
function parseDetailed(sections: string[][]): ItemMod[] {
  const out: ItemMod[] = []
  for (const sec of sections) {
    let cur: ItemMod | null = null
    for (const line of sec) {
      const h = /^\{\s*(.*?)\s*\}$/.exec(line)
      if (h && /Enhancement/i.test(h[1]!)) { cur = null; continue } // enchant; extras() okur
      if (h) {
        const label = h[1]!.split('"')[0]!
        cur = blank()
        cur.kind = /\bPrefix\b/i.test(label) ? 'prefix' : /\bSuffix\b/i.test(label) ? 'suffix' : /Implicit/i.test(label) ? 'implicit' : /Unique/i.test(label) ? 'unique' : 'other'
        cur.affix = cur.kind === 'prefix' ? 'p' : cur.kind === 'suffix' ? 's' : null
        cur.name = /"([^"]+)"/.exec(h[1]!)?.[1] ?? null
        cur.tier = Number(/\((?:Tier|Rank): (\d+)\)/.exec(h[1]!)?.[1]) || null
        cur.fractured = /\bFractured\b/i.test(label)
        cur.desecrated = /\bDesecrated\b/i.test(label)
        cur.crafted = /\bCrafted\b/i.test(label)
        cur.pending = /Unrevealed|(?:Forge|Blood)mark\b/i.test(h[1]!)
        // Fractured modda kademenin yazmaması da Forgemark demektir: Fracturing Orb kademeyi silmez
        cur.league = !cur.pending && (/\bCoW\b|Conquerors of Wraeclast|Bloodforged/i.test(h[1]!) || (cur.fractured && !!cur.affix && cur.tier === null))
        out.push(cur)
        continue
      }
      if (!cur || /^\(.*\)$/.test(line) || RUNE.test(line)) continue // açıklama satırı ya da rün
      addLine(cur, line)
    }
  }
  return out
}

function addLine(mod: ItemMod, raw: string): void {
  let line = raw
  for (let t = LINE_TAG.exec(line); t; t = LINE_TAG.exec(line)) {
    const tag = t[1]!.toLowerCase()
    if (tag === 'fractured') mod.fractured = true
    if (tag === 'desecrated') mod.desecrated = true
    if (tag === 'crafted') mod.crafted = true
    line = line.slice(0, t.index)
  }
  if (/Unrevealed|Forgemark|Bloodmark/i.test(line)) mod.pending = true
  mod.lines.push(line)
}

/** Başlıksız kopya: yalnızca satır metninden eşleştirir; hibrit modlar iki satırı birlikte dener. */
function parseBasic(ds: Dataset, candidates: ModDef[], sections: string[][]): ItemMod[] {
  const out: ItemMod[] = []
  const from = sections.findIndex((s) => s.some((l) => l.startsWith('Item Level:')))
  for (const sec of sections.slice(from + 1)) {
    for (let i = 0; i < sec.length; i++) {
      if (/\((?:implicit|rune|added rune|enchant)\)$/i.test(sec[i]!)) continue
      for (const n of [2, 1]) {
        if (i + n > sec.length) continue
        const mod = blank()
        for (const l of sec.slice(i, i + n)) addLine(mod, l)
        const def = mod.pending ? null : resolve({ ...ds, mods: [] }, candidates, mod)
        if (!def?.t) continue
        mod.def = def
        mod.affix = def.t
        mod.kind = def.t === 'p' ? 'prefix' : 'suffix'
        mod.name = def.n
        out.push(mod)
        i += n - 1
        break
      }
    }
  }
  return out
}
