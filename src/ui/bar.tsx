import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { TOOLS, readBar, switchTool, type Tool } from '../core/bar.ts'
import { T } from '../core/lang.ts'

/** wide: its button has the name next to the picture. */
const ABOUT: Record<Tool, { name: string; what: string; wide?: string; icon: ComponentChildren }> = {
  market: { name: T('Price check', 'Fiyat'), what: T('What the item on screen sells for', 'Ekrandaki item kaça satılıyor'), wide: T('Price', 'Fiyat'), icon: <><path d="M2 2.5h5.6L14 8.9 8.9 14 2.5 7.6z" /><circle cx="5.3" cy="5.4" r=".9" /></> },
  find: { name: T('Market search', 'Pazarda ara'), what: T('For an item you don\'t have: name it and add mods', 'Elinde olmayan item için: adını yaz, mod ekle'), wide: T('Search', 'Ara'), icon: <path d="M2.5 6.5h11L12.4 3H3.6zM3.5 6.5V13h9V6.5M6.5 13V9.5h3V13" /> },
  craft: { name: 'Craft', what: T('What the item can roll, and how to craft it', 'Iteme ne gelebilir, nasıl craftlanır'), wide: 'Craft', icon: <path d="M9.2 6.8 3.6 12.4a1.1 1.1 0 0 1-1.6-1.6l5.6-5.6M6.6 3.6 9 1.8l5.2 5.2-1.6 1.6z" /> },
  prices: { name: T('Price list', 'Fiyat listesi'), what: T('Orbs, omens, runes and uniques', 'Orb, omen, rune ve unique fiyatları'), icon: <><ellipse cx="8" cy="4.5" rx="5" ry="2" /><path d="M3 4.5v7c0 1.1 2.2 2 5 2s5-.9 5-2v-7M3 8c0 1.1 2.2 2 5 2s5-.9 5-2" /></> },
  stash: { name: T('Stash search', 'Stash araması'), what: T('Writes the text for the search box of your stash', "Stash'indeki arama kutusunun yazısını hazırlar"), icon: <><circle cx="7" cy="7" r="4.2" /><path d="M10.2 10.2 14 14" /></> },
  army: { name: T('Conquerors army', 'Conquerors ordusu'), what: T('Where to put your troops (prototype)', 'Birliklerini nereye koyacağın (prototip)'), icon: <path d="M4 14V2M4 2.8h8.5L10.3 5.6l2.2 2.8H4" /> },
  temple: { name: 'Temple boss rush', what: T('Where each card goes (prototype)', 'Hangi kart nereye konur (prototip)'), icon: <path d="M1.8 13.5h12.4M3.6 13.5v-3h8.8v3M5.4 10.5v-3h5.2v3M6.8 7.5V4.2h2.4v3.3" /> },
  loot: { name: 'Loot filter', what: T('Colors and sounds for what drops', 'Düşenlerin rengi ve sesi'), icon: <path d="M2 3h12L9.6 8.4v4.8l-3.2-1.7V8.4z" /> },
  read: { name: T('Read the copied item', 'Panodaki itemi oku'), what: T('Opens the item you copied last', 'Son kopyaladığın itemi açar'), icon: <path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3" /> },
}
const Icon = ({ of }: { of: Tool }) => <svg viewBox="0 0 16 16" aria-hidden="true">{ABOUT[of].icon}</svg>

/** The buttons the player has added, and the menu that opens every tool and adds or removes its button. on: its page is open. */
export function ToolBar({ on, go }: { on: (t: Tool) => boolean; go: (t: Tool) => void }) {
  const [bar, setBar] = useState(() => readBar(localStorage.getItem('bar'))), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false) } } // closes the menu, not the window
    addEventListener('pointerdown', away, true); addEventListener('keydown', esc, true); addEventListener('blur', away)
    return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc, true); removeEventListener('blur', away) }
  }, [open])
  const change = (t: Tool) => { const next = switchTool(bar, t); localStorage.setItem('bar', JSON.stringify(next)); setBar(next) }
  return <>
    {bar.map((t) => { const { name, wide } = ABOUT[t]; return <span key={t} class={`pinned ${bar.length > 4 ? 'many' : ''}`} onContextMenu={(e) => { e.preventDefault(); change(t) }}><button class={`icon ${wide ? 'wide' : ''} ${on(t) ? 'on' : ''}`} data-to={t} title={T(`${name}. Right click takes the button away`, `${name}. Sağ tık düğmeyi kaldırır`)} aria-label={name} aria-pressed={t === 'read' ? undefined : on(t)} onClick={() => go(t)}><Icon of={t} />{wide && <span>{wide}</span>}</button><button class="unpin" title={T('Take this button away', 'Bu düğmeyi kaldır')} aria-label={T(`Take ${name} off the bar`, `${name}: düğmesini kaldır`)} onClick={() => change(t)}><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" /></svg></button></span> })}
    <div class="toolbox" ref={box}>
      <button class={`icon add-tool ${bar.length ? '' : 'wide'} ${open ? 'on' : ''}`} title={T('Open a tool, or add its button here', 'Bir araç aç ya da düğmesini buraya ekle')} aria-label={T('Tools', 'Araçlar')} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>{!bar.length && <span>{T('Tools', 'Araçlar')}</span>}</button>
      {open && <div class="tool-list">
        {TOOLS.map((t) => { const { name, what } = ABOUT[t], has = bar.includes(t), tip = has ? T(`Take ${name} off the bar`, `${name}: düğmesini kaldır`) : T(`Add ${name} to the bar`, `${name}: düğmesini ekle`)
          return <div class={`tool ${on(t) ? 'on' : ''}`}><button class="tool-go" data-open={t} onClick={() => { setOpen(false); go(t) }}><Icon of={t} /><span><b>{name}</b><small>{what}</small></span></button>
            <button class={`tool-pin ${has ? 'on' : ''}`} data-pin={t} title={tip} aria-label={tip} aria-pressed={has} onClick={() => change(t)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={has ? 'M3.5 8.4l3 3 6-6.6' : 'M8 3.5v9M3.5 8h9'} /></svg></button></div> })}
        <p>{T('Click a name to open it, + to keep its button at the top. A right click on a button takes it away. Your shortcuts work either way.', 'Açmak için ada, düğmesini üstte tutmak için +\'ya bas. Düğmeye sağ tıklarsan kalkar. Kısayolların her durumda çalışır.')}</p>
      </div>}
    </div>
  </>
}
