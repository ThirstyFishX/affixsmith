import { useEffect, useState } from 'preact/hooks'
import { T, locale, percent } from '../core/lang.ts'
import type { Day } from '../core/scout.ts'
import { Money } from './parts.tsx'

/** The last days of an item; asked once, only for the item on screen. */
export function useDays(league: string, id: number | undefined): Day[] | null {
  const [got, setGot] = useState<{ key: string; list: Day[] | null } | null>(null), key = `${league}/${id}`
  useEffect(() => {
    if (!id) return
    let live = true
    void window.helper.priceDays(league, id).then((list) => { if (live) setGot({ key, list }) })
    return () => { live = false }
  }, [key])
  return got?.key === key ? got.list : null
}
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
/** Change from seven days ago; null if days are missing. */
export const weekChange = (days: Day[] | null): number | null => (days && days.length > 1 ? days.at(-1)!.p / days[0]!.p - 1 : null)
export const Change = ({ d, title }: { d: number | null; title: string }) => {
  if (d === null || Math.abs(d) < 0.01) return null
  const p = Math.abs(d) * 100
  return <small class={d > 0 ? 'up' : 'down'} title={title}>{d > 0 ? '+' : '−'}{percent(Math.round(p).toLocaleString(locale()))}</small>
}

/** The same days as one small line, for where there is no room for more. */
export function Trend({ days }: { days: Day[] | null }) {
  if (!days || days.length < 2) return null
  const p = days.map((x) => x.p), lo = Math.min(...p), hi = Math.max(...p), y = (v: number) => (hi === lo ? 9 : 16 - ((v - lo) / (hi - lo)) * 14)
  return <span class="trend" title={`${T(`Last ${days.length} days`, `Son ${days.length} gün`)}\n${days.map((d) => `${day(d.d)}: ${d.p.toLocaleString(locale(), { maximumFractionDigits: 2 })} ex`).join('\n')}`}>
    <svg viewBox="0 0 56 18" aria-hidden="true"><path d={p.map((v, i) => `${i ? 'L' : 'M'}${1 + (i / (p.length - 1)) * 54} ${y(v)}`).join('')} /></svg><Change d={weekChange(days)} title={T('Compared with 7 days ago', 'Yedi gün öncesine göre')} /></span>
}

/** Average price per day on top, amount sold below: two measures in two strips over the same days. */
export function Week({ days, what }: { days: Day[]; /** Word after the number of the lower strip. */ what: string }) {
  const [on, setOn] = useState<number | null>(null)
  if (days.length < 2) return null
  const p = days.map((x) => x.p), lo = Math.min(...p), hi = Math.max(...p), top = Math.max(1, ...days.map((x) => x.v)), n = days.length
  const x = (i: number) => ((i + 0.5) / n) * 100, y = (v: number) => (hi === lo ? 50 : 92 - ((v - lo) / (hi - lo)) * 84)
  const line = p.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(''), at = on ?? n - 1, now = days[at]!
  return <figure class="week" onMouseLeave={() => setOn(null)} aria-label={`${T(`Last ${n} days`, `Son ${n} gün`)}: ${days.map((d) => `${day(d.d)} ${d.p.toLocaleString(locale(), { maximumFractionDigits: 2 })} Exalted, ${d.v.toLocaleString(locale())} ${what}`).join('; ')}`}>
    <figcaption><span>{on === null ? T('Last 7 days', 'Son 7 gün') : day(now.d)}</span>{on !== null && <><Money ex={now.p} /><span>{now.v.toLocaleString(locale())} {what}</span></>}<Change d={weekChange(days)} title={T('Compared with 7 days ago', 'Yedi gün öncesine göre')} /></figcaption>
    <div class="plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d={`${line}L${x(n - 1)} 100L${x(0)} 100Z`} /><path class="line" d={line} vector-effect="non-scaling-stroke" /></svg>
      <div class="track"><i class="at" style={{ left: `${x(at)}%`, top: `${y(now.p)}%` }} /></div>
      <div class="bars" style={{ '--n': n }}>{days.map((d, i) => <i class={i === on ? 'on' : ''} style={{ height: `${Math.max(4, (d.v / top) * 100)}%` }} />)}</div>
      <div class="hits">{days.map((_, i) => <i class={i === on ? 'on' : ''} onMouseEnter={() => setOn(i)} />)}</div>
    </div>
    <p class="ends"><span>{day(days[0]!.d)}</span><span>{day(days.at(-1)!.d)}</span></p>
  </figure>
}
