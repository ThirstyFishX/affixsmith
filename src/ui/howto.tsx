import { useContext, useMemo, useState } from 'preact/hooks'
import type { Rating } from '../core/advice.ts'
import { METHODS, clues, fullAbyss, targetsOf, type Gamble } from '../core/howto.ts'
import type { Route } from '../core/route.ts'
import type { Dataset, Item, ModDef } from '../core/types.ts'
import { Steps, tidy } from './advice.tsx'
import { Art, Cash, PriceContext, iconByName, pct, shown } from './parts.tsx'
import type { Lab } from './plan.tsx'
import { useBase, useJobs, withFallback, type Want } from './planner.ts'

/** Tam Abyss tahmini bu kadar isabetten azsa sayı vermek yanıltır. */
const ENOUGH = 5
const ROWS = [...METHODS.map((m) => ({ id: m.id as string, name: m.name, groups: m.groups as readonly string[] | null, kind: 'plan' as const })), { id: 'putrefaction', name: 'Tam Abyss (Putrefaction)', groups: null, kind: 'gamble' as const }]
type Cell = { route: Route } | { gamble: Gamble } | null | undefined

/** "Bu item nasıl yapılır?": bitmiş bir itemi beyaz tabandan yeniden yapmanın yolları, yöntemler yan yana. */
export function HowTo({ ds, item, rating, lab, aim, toMarket }: { ds: Dataset; item: Item; rating: Rating | null; lab: Lab; /** Bu modları Öneri sekmesinin hedefi yapar. */ aim: (mods: ModDef[]) => void; toMarket: (mods: ModDef[]) => void }) {
  const [base] = useBase(item.base), { book, one } = useContext(PriceContext), price = useMemo(() => withFallback(one), [one])
  const t = useMemo(() => targetsOf(item, rating), [item, rating]), seen = useMemo(() => clues(item), [item])
  const sets = [...(t.valued.length ? [{ id: 'valued', name: 'Değerli modlar', mods: t.valued }] : []), { id: 'exact', name: 'Birebir aynısı', mods: t.exact }]
  const wants: Want[] = sets.flatMap((s) => ROWS.map((r) => ({ targets: s.mods, kind: r.kind, groups: r.groups })))
  const res = useJobs(item, wants, base, price, `${book?.league}|${book?.at}`)
  const cell = (si: number, ri: number): Cell => {
    const r = res[si * ROWS.length + ri]
    if (r === undefined || r === null) return r
    if (Array.isArray(r)) { const g = r.find((x) => x.cost !== null && x.p * x.trials >= ENOUGH); return g ? { gamble: g } : null }
    return r.fresh ? { route: r.fresh } : null
  }
  const costOf = (c: Cell) => (!c ? null : 'route' in c ? c.route.cost : c.gamble.cost!)
  const all = sets.flatMap((_, si) => ROWS.map((_, ri) => costOf(cell(si, ri)) ?? [])).flat()
  const best = (si: number) => { let at = -1, low = Infinity; ROWS.forEach((_, ri) => { const c = costOf(cell(si, ri)); if (c !== null && c < low) { low = c; at = ri } }); return at }
  const full = fullAbyss(item)
  const [pick, setPick] = useState<[number, number] | null>(null), chosen = pick ?? (best(0) >= 0 ? [0, best(0)] as [number, number] : null)
  const shown = chosen ? cell(chosen[0], chosen[1]) : undefined, set = chosen ? sets[chosen[0]]! : null
  if (item.rarity === 'Unique') return <p class="lead2">Unique item adım adım craftlanmaz; düşer ya da pazardan alınır. Beyaz tabana Orb of Chance atmak ise tam bir şans oyunu.</p>
  if (!t.exact.length) return <p class="lead2">Bu itemde yeniden yapılacak mod yok. Üstünde mod olan bitmiş bir itemi okutursan onu sıfırdan yapmanın yollarını burada karşılaştırırım.</p>
  return <div class="howto">
    {seen.length > 0 && <><h3>Bu item nasıl yapılmış?</h3><ul class="seen">{seen.map((x) => <li>{x}</li>)}</ul></>}
    <h3>Aynısını yapmanın yolları</h3>
    <p class="hint">Hepsi beyaz bir <span lang="en">{item.base}</span> ile başlar; birebir aynısı için item level en az {t.ilvl}. Masraflar ortalamadır, taban dahil. Adımları görmek için bir fiyata dokun.</p>
    {t.valued.length > 0 && <details class="more"><summary>Değerli modlar: {t.valued.length} / {t.exact.length}</summary>{t.valued.map((m) => <p lang="en" class="game-text">{tidy(m)}</p>)}<p class="hint">Diğerleri alıcının aramadığı ya da kademesi düşük modlar; kopyada aranmaz.</p></details>}
    <table class="cmp">
      <thead><tr><th>Yöntem</th>{sets.map((s) => <th>{s.name}</th>)}</tr></thead>
      <tbody>{ROWS.map((r, ri) => <tr>
        <th>{r.name}{r.kind === 'gamble' && full && <small>bu item böyle yapılmış görünüyor</small>}</th>
        {sets.map((_, si) => { const c = cell(si, ri), on = chosen?.[0] === si && chosen[1] === ri, cost = costOf(c)
          return <td><button class={`${on ? 'on' : ''} ${best(si) === ri ? 'best' : ''}`} disabled={!c} aria-pressed={on} onClick={() => setPick([si, ri])}>
            {c === undefined ? <i class="wait">…</i> : cost === null ? <small>{r.kind === 'gamble' ? 'tutmuyor' : 'yol yok'}</small> : <>≈ <Cash ex={cost} among={all} />{c && 'gamble' in c && <small title="Kaba tahmin">?</small>}</>}</button></td> })}
      </tr>)}</tbody>
    </table>
    {chosen && set && shown && <section class="goal">
      <h3>{ROWS[chosen[1]]!.name} · {set.name}</h3>
      {'route' in shown ? <Steps ds={ds} item={item} lab={lab} route={shown.route} now={false} recipe /> : <Gambled ds={ds} item={item} g={shown.gamble} ilvl={Math.max(1, ...set.mods.map((m) => m.l))} />}
      <div class="chips after"><button class="primary" title="Beyaz tabanı alıp okuttuğunda Öneri sekmesi bu modlara göre yol gösterir" onClick={() => aim(set.mods)}>Bunu hedefim yap</button><button class="chip" onClick={() => toMarket(set.mods)}>Hazırının fiyatına bak</button></div>
    </section>}
  </div>
}

/** Tam Abyss: tek seferlik kumar; planlayıcının adımları yerine elle yazılmış sıra. */
function Gambled({ ds, item, g, ilvl }: { ds: Dataset; item: Item; g: Gamble; ilvl: number }) {
  const use = (n: string) => <span class="use-in" lang="en"><Art class="ico" a={iconByName(ds, n)} />{shown(n)}</span>
  return <>
    <ol class="steps">
      <li><p>Beyaz bir <span lang="en">{item.base}</span> al (item level en az {ilvl}), {use('Orb of Alchemy')} ile Rare yap.</p></li>
      <li><p>{use('Omen of Putrefaction')} açıkken {use(g.bone)} at. Bütün modlar silinir, yerine kapalı modlar gelir, item Corrupted olur.</p></li>
      <li><p>Well of Souls'ta her kapalı modu aç. Aradıklarından biri seçeneklerde varsa onu seç.{g.echoes && <> Bir yer boşa giderse {use('Omen of Abyssal Echoes')} ile seçenekleri bir kez yenile.</>}</p></li>
    </ol>
    <div class="profit">
      <div class="pay"><span>Bir denemede tutma şansı</span><b>≈ {pct(g.p)}</b></div>
      <div class="pay"><span>Bir deneme</span><b>≈ <Cash ex={g.perTry ?? 0} among={[g.cost ?? 0]} /></b></div>
      <div class="pay"><span>Tutana kadar ortalama</span><b>≈ <Cash ex={g.cost ?? 0} /></b></div>
    </div>
    <p class="note unsure">Doğrulanmadı: kaç kapalı mod geldiği ve Well of Souls seçeneklerinin şansı oyun metninde yok. Deneme motoruyla {g.trials.toLocaleString('tr-TR')} kez oynatıldı; her mod türü eşit şanslı sayıldı.</p>
  </>
}
