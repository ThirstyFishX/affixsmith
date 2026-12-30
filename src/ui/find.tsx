import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { finder } from '../core/turkish-names.ts'
import { everyWanted } from '../core/typed.ts'
import type { Dataset, Wanted } from '../core/types.ts'
import { Art, Back } from './parts.tsx'

/** How many are listed before you type more. */
const MOST = 60

/** Names what to look for on the market, for something the player doesn't have. Picking it opens the price page; nothing is searched before the player presses Search there. */
export function FindPage({ ds, pick, back, toPrices }: { ds: Dataset; pick: (w: Wanted) => void; back: () => void; toPrices: () => void }) {
  const [q, setQ] = useState(''), box = useRef<HTMLInputElement>(null), all = useMemo(() => everyWanted(ds), [ds]), find = useMemo(() => finder(q), [q])
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const words = q.trim().toLowerCase(), list = useMemo(() => {
    if (find.empty) return all.filter((w) => w.what === 'class')
    const first = (w: Wanted) => (w.name.toLowerCase().startsWith(words) ? 0 : 1)
    return all.filter((w) => find(w.name, w.what === 'unique' ? w.base : '')).sort((a, b) => first(a) - first(b))
  }, [all, find])
  return <div class="seek">
    <Back on={back} />
    <h2>{T('Market search', 'Pazarda ara')}</h2>
    <p>{T('For an item you don\'t have. Pick what it is, then add the mods you want.', 'Elinde olmayan bir item için. Önce ne olduğunu seç, sonra istediğin modları ekle.')}</p>
    <input ref={box} class="find" type="search" placeholder={T('Name of a Unique, a base or a kind of item', 'Unique, base ya da item türü adı')} aria-label={T('What to look for', 'Aranacak item')} value={q} onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && list[0] && !find.empty) pick(list[0]) }} />
    <div class="seek-list">{list.slice(0, MOST).map((w) => <button key={`${w.what} ${w.name} ${w.base}`} class={`k-${w.what === 'unique' ? 'Unique' : 'Normal'}`} onClick={() => pick(w)}>
      <Art class="ico" a={w.what === 'unique' ? ds.uniqueArt[w.name] : ds.bases[w.base]?.a} or={ds.bases[w.base]?.a} /><span><b lang="en">{w.name}</b><small>{w.what === 'unique' ? <span lang="en">{w.base}</span> : w.what === 'class' ? T('any base', 'bütün base\'ler') : <span lang="en">{ds.bases[w.base]?.c}</span>}</small></span></button>)}</div>
    {!list.length && <p class="hint">{T('No item with that name.', 'Bu adda bir item yok.')}</p>}
    {list.length > MOST && <p class="hint">{T(`${list.length - MOST} more. Type to narrow it down.`, `${list.length - MOST} item daha var. Yazarak daralt.`)}</p>}
    <p class="hint">{T('Orbs, runes, omens and gems are in the price list.', 'Orb, rune, omen ve gem fiyatları fiyat listesinde.')} <button class="chip" onClick={toPrices}>{T('Price list', 'Fiyat listesi')}</button></p>
  </div>
}
