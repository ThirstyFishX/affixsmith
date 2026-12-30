import { useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { readSaved, writeSaved } from './market.tsx'

/** How the price page looks. The search is the same in both. */
export type Look = 'full' | 'simple'
export const VIEWS = (): [Look, name: string, what: string][] => [
  ['full', T('Detailed', 'Ayrıntılı'), T('Each listing next to your own values, with pictures and every filter in sight.', 'Her ilan senin değerlerinle yan yana, resimlerle ve bütün filtreler açıkta.')],
  ['simple', T('Simple', 'Basit'), T('Your mods, and below them only the prices and how long each has been listed.', 'Modların, altında da yalnızca fiyatlar ve ne zamandır ilanda oldukları.')],
]
const LOOK: Record<Look, preact.ComponentChildren> = {
  full: <><path d="M6 6h12v12H6zM23 8h34M23 14h20" /><path class="soft" d="M6 24h15M25 24h12M41 24h16" /><path d="M6 33h7v7H6zM6 44h7v7H6z" /><path class="soft" d="M18 36.500h10M34 36.500h8M48 36.500h9M18 47.500h10M34 47.500h8M48 47.500h9" /></>,
  simple: <><path d="M6 8h30" /><path class="soft" d="M6 17h32M46 17h11M6 24h32M46 24h11" /><path d="M6 33h12M6 39h12M6 45h12M6 51h12" /><path class="soft" d="M26 33h12M26 39h12M26 45h12M26 51h12" /></>,
}

/** Asked once, until the player has picked one. Nothing waits for the answer: up to then the page is the detailed one. */
export function PickView({ on }: { on?: (v: Look) => void }) {
  const [done, setDone] = useState(() => readSaved().view !== null)
  if (done) return null
  return <section class="views" role="group" aria-label={T('Look of the price page', 'Fiyat sayfasının görünümü')}><b>{T('How should the price page look?', 'Fiyat sayfası nasıl görünsün?')}</b>
    <div>{VIEWS().map(([v, name, what]) => <button data-view={v} onClick={() => { writeSaved({ view: v }); setDone(true); on?.(v) }}><svg viewBox="0 0 63 57" aria-hidden="true">{LOOK[v]}</svg><span><b>{name}</b><small>{what}</small></span></button>)}</div>
    <p class="hint">{T('You can change this any time in Settings > Prices.', "Bunu istediğin zaman Ayarlar > Fiyatlar'dan değiştirebilirsin.")}</p></section>
}
