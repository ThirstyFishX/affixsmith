import type { Action } from './actions.ts'
import { affixes, canBeRare, families, maxSlots, normalPool, poolOf, slots, type Family } from './engine.ts'
import type { PriceOf } from './route.ts'
import { reachAll, type Reach, type Way } from './reach.ts'
import type { Affix, Dataset, Item, ItemMod, ModDef } from './types.ts'
import { THEME_NAME, VALUED, fitsTheme, plainText, themesOf, worthOf, type Theme, type Worth } from './value.ts'

/** Itemdeki bir modun değerlendirmesi. */
export interface Judged { mod: ItemMod; worth: Worth; /** 1 = en iyi; özel modlarda null. */ tier: number | null; of: number; verdict: 'good' | 'low' | 'filler' | 'unknown'; why: string }
export interface Rating { theme: Theme; themes: Theme[]; label: 'great' | 'good' | 'ok' | 'weak' | 'empty'; mods: Judged[]; good: number; open: Record<Affix, number>; /** Açık yer ya da düzeltilecek mod varsa tek cümlelik özet. */ text: string }

/** Kademenin yeterince yüksek olup olmadığı: ilk üç kademe ya da kademelerin üst yarısı. */
const high = (tier: number | null, of: number) => tier === null || tier <= 3 || tier <= of * 0.45
/** Aynı itemde birbirini tamamlamayan elementler: +Fire Spell ile +Cold Spell birlikte kimseye yaramaz. */
const element = (m: ModDef): string | null => /Level of all (Fire|Cold|Lightning|Chaos|Physical) Spell Skills|^#% increased (Fire|Cold|Lightning|Chaos) Damage$/.exec(plainText(m))?.slice(1).find(Boolean) ?? null

function judge(ds: Dataset, item: Item, theme: Theme): Judged[] {
  const k = item.baseDef!.k, mods = affixes(item), byMod = new Map<ModDef, { f: Family; tier: number }>()
  for (const f of families(ds, item, normalPool(ds, item).map(([i]) => ds.mods[i]!))) for (const t of f.tiers) byMod.set(t.mod, { f, tier: t.tier })
  return mods.map((mod): Judged => {
    if (!mod.def) return { mod, worth: { stars: 1, theme: 'any', why: '' }, tier: null, of: 0, verdict: 'unknown', why: mod.pending ? 'henüz açılmadı' : 'veride bulunamadı' }
    const worth = worthOf(k, mod.def), at = byMod.get(mod.def), tier = at?.tier ?? null, of = at?.f.tiers.length ?? 1
    const useful = worth.stars >= 2 && fitsTheme(worth.theme, theme)
    const verdict = useful ? (high(tier, of) ? 'good' : 'low') : 'filler'
    const why = verdict === 'good' ? worth.why : verdict === 'low' ? `aranan mod ama kademesi düşük (T${tier}/${of})` : worth.stars >= 2 ? `${THEME_NAME[worth.theme]} build'leri arar, itemin geri kalanıyla uyuşmuyor` : worth.why
    return { mod, worth, tier, of, verdict, why }
  })
}

export function rateItem(ds: Dataset, item: Item, want?: Theme): Rating | null {
  const k = item.baseDef!.k
  if (!VALUED.has(k)) return null
  const themes = themesOf(k), power = (l: Judged[]) => l.reduce((s, j) => s + (j.verdict === 'good' ? (j.worth.stars === 3 ? 1.25 : 1) : j.verdict === 'low' ? 0.3 : 0), 0)
  const all = themes.map((theme) => ({ theme, mods: judge(ds, item, theme) })).sort((a, b) => power(b.mods) - power(a.mods))
  const pick = all.find((x) => x.theme === want) ?? all[0]!, score = power(pick.mods) * (k === 'Jewel' ? 1.5 : 1), good = pick.mods.filter((m) => m.verdict === 'good').length
  const s = slots(item, item.rarity === 'Rare' || !canBeRare(item) ? item.rarity : 'Rare'), open = { p: s.p.open, s: s.s.open }, free = open.p + open.s
  const label = !pick.mods.length ? 'empty' : score >= 5 ? 'great' : score >= 3.5 ? 'good' : score >= 2 ? 'ok' : 'weak'
  const low = pick.mods.filter((m) => m.verdict === 'low').length, waste = pick.mods.filter((m) => m.verdict === 'filler').length
  const room = free ? `${[open.p && `${open.p} prefix`, open.s && `${open.s} suffix`].filter(Boolean).join(' ve ')} yeri boş` : 'boş yeri yok'
  const text = !pick.mods.length ? 'Üzerinde mod yok; sıfırdan craft için uygun.' : `${[good && `${good} iyi`, low && `${low} düşük kademe`, waste && `${waste} işe yaramaz`].filter(Boolean).join(', ') || 'Tanınmayan'} mod. ${room[0]!.toLocaleUpperCase('tr')}${room.slice(1)}.`
  return { theme: pick.theme, themes, label, mods: pick.mods, good, open, text }
}

/** Bir modu getirmenin en ucuz yolu: masraf, fiyat bilinmiyorsa null. */
export interface Cheapest { way: Way; mod: ModDef; /** Bir kez tutturmanın kabaca bedeli: yalnız sıralama için, gelmeyen modu temizleme emeği de içinde. */ ex: number | null; /** Tek kullanım. */ one: number | null; p: number; /** Şans varsayıma dayanıyor (Well of Souls). */ guess: boolean }
/** En az bu kademeyi (ya da daha iyisini) getiren yollar arasından ortalama masrafı en düşük olan. */
export function cheapestWay(r: Reach, at: ModDef, price: PriceOf): Cheapest | null {
  const sum = new Map<string, { way: Way; p: number; mod: ModDef; guess: boolean }>()
  for (const [mod, ways] of r.ways) if (mod.l >= at.l) for (const way of ways) {
    const p = way.p ?? Math.min(1, 3 / Math.max(3, way.of)), key = `${way.action.id}|${way.omens.join()}|${way.need}`, old = sum.get(key)
    if (old) old.p = way.p === null || old.way.p === 1 ? Math.max(old.p, p) : old.p + p
    else sum.set(key, { way, p, mod, guess: way.p === null })
  }
  let best: Cheapest | null = null
  for (const { way, p, mod, guess } of sum.values()) {
    const parts = [way.action.name, ...way.omens].map(price), one = parts.some((x) => x === null) ? null : parts.reduce<number>((a, x) => a + x!, 0), ex = one === null ? null : one + (one + hassle(way)) * (1 / Math.min(1, p) - 1)
    const c: Cheapest = { way, mod, ex, one, p: Math.min(1, p), guess }
    if (!best || rank(c) < rank(best)) best = c
  }
  return best
}
/** Tutmayan denemenin bedeli, Exalted: gelen modun yeri yeniden açılır. Forgemark ile Bloodmark'ın modu Fractured/Bloodforged kaldığı için aynı itemde yeniden denenemez. */
const hassle = (w: Way) => (w.action.group === 'Forgemark' ? 60 : 2)
const rank = (c: Cheapest) => (c.way.need ? 1e3 : 0) + (c.ex ?? 1e7 / c.p)

export interface Proposal { id: 'start' | 'good' | 'top'; name: string; about: string; targets: ModDef[]; kept: ModDef[] }
/** Bütün alanı kapsayan beyaz taban: hangi modların hiç mümkün olduğu itemin şu anki haline bağlı olmasın. */
const bare = (item: Item): Item => ({ ...item, rarity: 'Normal', mods: item.mods.filter((m) => !m.affix || m.fractured), corrupted: false, sanctified: false, mirrored: false, unidentified: false })

/** Bu item türünde, seçilen build için satan mod setleri: ucuzdan pahalıya üç hedef. Itemdeki işe yarar modlar korunur. */
export function propose(ds: Dataset, item: Item, actions: Action[], price: PriceOf, theme: Theme): Proposal[] {
  const k = item.baseDef!.k
  if (!VALUED.has(k) || !canBeRare(item) || item.rarity === 'Unique') return []
  const pool = poolOf(ds, item), normal = new Set(normalPool(ds, item).map(([i]) => ds.mods[i]!)), given = new Set(pool.guaranteed.map(([, i]) => ds.mods[i]!))
  const reach = reachAll(ds, bare(item), actions).filter((r) => r.worth.stars >= 2 && fitsTheme(r.worth.theme, theme) && (r.state === 'now' || r.state === 'later') && [...r.ways.values()].flat().some((w) => w.action.group !== 'Forgemark'))
  const max = maxSlots(item, 'Rare'), total = max.p + max.s, judged = judge(ds, item, theme), small = total < 6
  const levels = [
    { id: 'start', name: 'Başlangıç', about: 'Ucuza satılabilir bir item.', size: small ? 2 : 3, share: 0.5, worst: 4, love: 4 },
    { id: 'good', name: 'İyi', about: 'Çoğu oyuncunun alacağı seviye.', size: small ? 3 : 4, share: 0.4, worst: 3, love: 10 },
    { id: 'top', name: 'Üst düzey', about: 'Bütün modları işe yarayan item; pahalı bir iş.', size: total, share: 0.25, worst: 2, love: 1000 },
  ] as const
  return levels.flatMap((lv): Proposal[] => {
    const used = { p: 0, s: 0 }, targets: ModDef[] = [], kept: ModDef[] = []
    let own = 0, el: string | null = null
    const only = (m: ModDef) => !normal.has(m) && !given.has(m)
    const put = (m: ModDef, keep: boolean): boolean => {
      const e = theme === 'spell' ? element(m) : null
      if (used[m.t!] >= max[m.t!] || targets.some((t) => t.g.some((g) => m.g.includes(g))) || (only(m) && own) || (e && el && e !== el)) return false
      used[m.t!]++; targets.push(m); if (keep) kept.push(m); if (only(m)) own++; if (e) el = e
      return true
    }
    const tierOf = (n: number) => Math.max(1, Math.min(lv.worst, Math.ceil(n * lv.share)))
    for (const j of judged) if (j.mod.def && (j.mod.fractured || (j.verdict === 'good' && (j.tier === null || j.tier <= tierOf(j.of) + 1)))) put(j.mod.def, true)
    const list = reach.flatMap((r) => {
      const open = r.fam.tiers.filter((t) => !t.locked && r.ways.has(t.mod)), t = open[Math.min(open.length, tierOf(open.length)) - 1]
      if (!t) return []
      const c = cheapestWay(r, t.mod, price)
      return c ? [{ mod: t.mod, key: (c.ex ?? 1e4 / c.p) / (r.worth.stars === 3 ? lv.love : 1) }] : []
    }).sort((a, b) => a.key - b.key)
    for (const x of list) { if (targets.length >= Math.max(lv.size, kept.length)) break; put(x.mod, false) }
    return targets.length ? [{ id: lv.id, name: lv.name, about: lv.about, targets, kept }] : []
  }).filter((p, i, all) => !all.slice(0, i).some((q) => q.targets.length === p.targets.length && q.targets.every((t) => p.targets.includes(t))))
}
