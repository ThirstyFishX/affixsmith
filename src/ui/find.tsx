import { useEffect, useMemo, useRef } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { finder } from '../core/turkish-names.ts'
import type { ScoutBook } from '../core/scout.ts'
import { everySold, everyWanted, type Sold } from '../core/typed.ts'
import type { Dataset, Wanted } from '../core/types.ts'
import { Art, Back, pictureOf } from './parts.tsx'
import { usePriceList } from './prices.tsx'
import type { Thing } from './thing.tsx'

/** How many are listed before you type more. */
const MOST = 60

/** Names what to look for on the market, for something the player doesn't have. What was picked opens with its filters, still as a part of this tool; nothing is searched before the player presses Search there. */
export function FindPage({ ds, scout, q, setQ, pick, open, back }: { /** What was typed: still there when the player comes back for another one. */ q: string; setQ: (q: string) => void; ds: Dataset; scout: ScoutBook | null; pick: (w: Wanted) => void; /** Something without mods: a gem, an orb, a key. */ open: (t: Thing) => void; back: () => void }) {
  const box = useRef<HTMLInputElement>(null), all = useMemo(() => everyWanted(ds), [ds]), prices = usePriceList(ds, scout), sold = useMemo(() => everySold(ds, prices.filter((r) => r.k !== 'Unique').map((r) => r.n)), [ds, prices]), find = useMemo(() => finder(q), [q])
  // The game stays in front while the window is used, so the keyboard has to be asked for
  useEffect(() => { window.helper.typing(true); box.current?.focus({ preventScroll: true }); box.current?.select() }, [])
  const words = q.trim().toLowerCase(), list = useMemo((): (Wanted | Sold)[] => {
    if (find.empty) return all.filter((w) => w.what === 'class')
    const first = (w: { name: string }) => (w.name.toLowerCase().startsWith(words) ? 0 : 1)
    return [...all.filter((w) => find(w.name, w.what === 'unique' ? w.base : '')), ...sold.filter((w) => find(w.name, ''))].sort((a, b) => first(a) - first(b))
  }, [all, sold, find])
  const take = (w: Wanted | Sold) => ('base' in w ? pick(w) : open({ names: [w.name], stack: 1, level: null, auto: 0, sought: true, ...(w.what === 'gem' ? { gem: { level: null, quality: 0, sockets: 0, corrupted: false } } : w.what === 'key' ? { area: 0 } : {}) }))
  const kind = (w: Wanted | Sold) => (w.what === 'unique' ? <span lang="en">{w.base}</span> : w.what === 'class' ? T('any base', 'bütün base\'ler') : w.what === 'base' ? <span lang="en">{ds.bases[w.base]?.c}</span> : w.what === 'gem' ? 'Skill Gem' : w.what === 'support' ? 'Support Gem' : w.what === 'key' ? T('Key', 'Anahtar') : T('Price and sellers', 'Fiyatı ve satıcıları'))
  return <div class="seek">
    <Back on={back} />
    <h2>{T('Market search', 'Pazarda ara')}</h2>
    <p>{T('For an item you don\'t have. Pick what it is, then add the mods you want.', 'Elinde olmayan bir item için. Önce ne olduğunu seç, sonra istediğin modları ekle.')}</p>
    <input ref={box} class="find" type="search" placeholder={T('Unique, base, kind of item, gem, orb…', 'Unique, base, item türü, gem, orb…')} aria-label={T('What to look for', 'Aranacak item')} value={q} onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && list[0] && !find.empty) take(list[0]) }} />
    <div class="seek-list">{list.slice(0, MOST).map((w) => <button key={`${w.what} ${w.name} ${'base' in w ? w.base : ''}`} class={`k-${w.what === 'unique' ? 'Unique' : 'Normal'}`} onClick={() => take(w)}>
      {'base' in w ? <Art class="ico" a={w.what === 'unique' ? ds.uniqueArt[w.name] : ds.bases[w.base]?.a} or={ds.bases[w.base]?.a} /> : <Art class="ico" a={pictureOf(ds, w.name, w.what === 'gem')} />}<span><b lang="en">{w.name}</b><small>{kind(w)}</small></span></button>)}</div>
    {!list.length && <p class="hint">{T('No item with that name.', 'Bu adda bir item yok.')}</p>}
    {list.length > MOST && <p class="hint">{T(`${list.length - MOST} more. Type to narrow it down.`, `${list.length - MOST} item daha var. Yazarak daralt.`)}</p>}
  </div>
}
