import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { KEY_ACTIONS, caps, fromPress, holdsOf, needsItem, skillOffer, takesPicture, type KeyAction, type Keys, type Picked } from '../core/keys.ts'
import { T } from '../core/lang.ts'
import { Section, Words } from './setting.tsx'

export interface KeyState { keys: Keys; taken: KeyAction[] }
export const Caps = ({ keys }: { keys: string }) => <span class="caps">{caps(keys).map((c) => <kbd>{c}</kbd>)}</span>

/** One line per shortcut, for the settings and the start page: click the box, press the new key. One that is taken or can't work isn't saved as it is (pickKey). A skill key is, once the player says so with the button under the reason. */
function useKeyRows(state: KeyState): { row: (id: KeyAction, hint: string, more?: string) => ComponentChildren; clear: () => void } {
  const [wait, setWait] = useState<KeyAction | null>(null), [said, setSaid] = useState<(Picked & { id: KeyAction }) | null>(null)
  const save = (id: KeyAction, keys: string, anyway?: boolean) => void window.helper.setKey(id, keys, anyway).then((got) => { setSaid(got.note ? { ...got, id } : null); if (got.keys) setWait(null) })
  useEffect(() => {
    if (!wait) return
    window.helper.pauseKeys(true)
    const stop = () => setWait(null)
    const press = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation()
      if (e.repeat) return
      if (e.key === 'Escape') { stop(); return }
      const keys = fromPress(e)
      if (keys === null) return // Ctrl, Alt and Shift alone are not enough; wait for the rest
      save(wait, keys)
    }
    addEventListener('keydown', press, true); addEventListener('blur', stop)
    return () => { removeEventListener('keydown', press, true); removeEventListener('blur', stop); window.helper.pauseKeys(false) }
  }, [wait])
  const row = (id: KeyAction, hint: string, more?: string) => { const k = state.keys[id], on = wait === id, name = KEY_ACTIONS().find(([a]) => a === id)![1]; return <div class="keyrow">
    <Words name={name} hint={said?.id === id || (k && state.taken.includes(id)) ? undefined : hint} more={more}>{said?.id === id ? <><small class={said.keys ? 'warn' : 'bad'}>{said.note}</small>{said.skill && <span class="anyway"><small>{skillOffer()}</small><button class="chip" onClick={() => save(id, said.skill!, true)}>{T(`Use ${caps(said.skill).join('+')} anyway`, `Yine de ${caps(said.skill).join('+')} kullan`)}</button></span>}</> : k && state.taken.includes(id) && <small class="warn">{T('Another program is using this key. Pick a different one.', 'Başka bir program bu tuşu kullanıyor, başka tuş seç.')}</small>}</Words>
    <button class={`keybox ${on ? 'on' : ''}`} aria-label={`${name}: ${k ? caps(k).join(' + ') : T('no key', 'tuş yok')}`} onClick={() => { setSaid(null); setWait(on ? null : id) }}>{on ? (needsItem(id) ? T('Ctrl or Alt + a key…', 'Ctrl ya da Alt + tuş…') : T('Press a key…', 'Tuşa bas…')) : k ? <Caps keys={k} /> : <span class="none">{T('Pick a key', 'Tuş seç')}</span>}</button>
    <button class="icon" disabled={!k} title={T('Remove the key', 'Tuşu kaldır')} aria-label={T(`Remove the key: ${name}`, `Tuşu kaldır: ${name}`)} onClick={() => { setSaid(null); setWait(null); void window.helper.setKey(id, null) }}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></div> }
  return { row, clear: () => { setSaid(null); setWait(null) } }
}
const GameKey = ({ name, hint }: { name: string; hint: string }) => <div class="keyrow fixed"><span class="text"><b>{name}</b><small>{hint}</small></span><Caps keys="Ctrl+Alt+C" /></div>

/** What the start page says under a shortcut: short, the settings have the rest. The ones that take a picture share a line of their own. */
const SHORT = (copies: boolean): Record<KeyAction, string> => ({
  search: copies ? T('Hover it in the game and press.', 'Oyunda üstüne gel ve bas.') : T('Copy the item with Ctrl+Alt+C first.', 'Önce itemi Ctrl+Alt+C ile kopyala.'),
  affixes: copies ? T('Every prefix and suffix it can get. Hover it and press.', 'Gelebilecek bütün prefix ve suffix\'ler. Üstüne gel ve bas.') : T('Every prefix and suffix it can get. Copy the item with Ctrl+Alt+C first.', 'Gelebilecek bütün prefix ve suffix\'ler. Önce itemi Ctrl+Alt+C ile kopyala.'),
  stash: T('Writes the price on each item. Works with the Favours of a Ritual and War Spoils too.', 'Fiyatı her itemin üstüne yazar. Ritual Favours ve War Spoils pencerelerinde de çalışır.'),
  runes: T('With the list open in an Expedition.', "Expedition'da liste açıkken."),
  army: T('In the battles of Conquerors. A prototype, so it can be wrong.', 'Conquerors savaşlarında. Prototip, yanılabilir.'),
  toggle: T('Brings it back the way you left it.', 'Bıraktığın gibi geri getirir.'),
  prices: T('Divine, Chaos and Exalted against each other, then everything else.', "Divine, Chaos ve Exalted'ın birbirine oranı, altında öbür fiyatlar."),
  find: T('Type what you are looking for and pick the mods. No item is needed.', 'Aradığını yaz, modlarını seç. Elinde item olması gerekmez.'),
  temple: T('With the Temple Console open. A prototype, still being tested.', 'Temple Console açıkken. Prototip, deneme aşamasında.'),
  guide: T('Turn the guide on in Settings > General first.', "Önce Ayarlar > Genel'den rehberi aç."),
  home: T("Presses Enter and sends /hideout in the game's chat, so send what you are typing first.", "Enter'a basar, sohbete /hideout yazıp gönderir; önce yarım kalan yazını gönder."),
})
/** The shortcuts by where they work, on both pages in the same order. */
const PLACES = (): [name: string, ids: KeyAction[]][] => [
  [T('On an item', 'Itemin üstünde'), ['search', 'affixes']],
  [T('With that screen open in the game', 'Oyunda o ekran açıkken'), ['stash', 'runes', 'army', 'temple']],
  [T('Anywhere', 'Her yerde'), KEY_ACTIONS().map(([id]) => id).filter((id) => !needsItem(id) && !takesPicture(id))],
]
const Craft = () => <GameKey name={T('Crafting help', 'Craft yardımı')} hint={T("The game's own copy key, it can't be changed.", 'Oyunun kendi kopyalama tuşu, değişmez.')} />
const ONE_PICTURE = T('Each press takes one picture of the game window, reads it on your PC and throws it away.', 'Her basışta oyun penceresinin tek bir resmi alınır, bilgisayarında okunur ve atılır.')

/** Settings > Shortcuts. children: what the keys do, below the keys themselves. */
export function KeysPanel({ state, copies, children }: { state: KeyState; /** The price key copies the item itself. */ copies: boolean; children?: ComponentChildren }) {
  const { row, clear } = useKeyRows(state), short = SHORT(copies), long = new Map(KEY_ACTIONS().map(([id, , hint]) => [id, hint]))
  return <>
    <p class="hint">{T('Click a box and press the new key. Shortcuts only work while the game or this window is in front.', 'Kutuya tıkla, sonra yeni tuşa bas. Tuşlar yalnızca oyun ya da bu pencere öndeyken çalışır.')}</p>
    {PLACES().map(([name, ids], i) => <Section key={name} name={name}>{ids.map((id) => row(id, short[id], id === 'toggle' || id === 'prices' || id === 'find' ? undefined : long.get(id)))}{i === 0 && <Craft />}</Section>)}
    <p class="under"><button class="link" onClick={() => { clear(); window.helper.resetKeys() }}>{T('Reset to default', 'Varsayılana dön')}</button></p>
    <p class="hint">{T("The game doesn't see a key you pick here, so pick one you don't use in the game. The app never clicks, never moves your character and never messages anyone.", 'Seçtiğin tuşu oyun görmez; oyunda kullanmadığın bir tuş seç. Uygulama hiçbir zaman tıklamaz, karakterini oynatmaz, kimseye mesaj göndermez.')}</p>
    {children}
  </>
}

/** The start page: every shortcut at a glance, and a click on its box changes it. Most of them start without a key, and players who never open the settings didn't know they exist. */
export function StartKeys({ state, copies, more }: { state: KeyState; copies: boolean; more: () => void }) {
  const { row } = useKeyRows(state), short = SHORT(copies), held = (['search', 'affixes'] as const).flatMap((a) => (state.keys[a] ? [holdsOf(state.keys[a]!)] : []))
  return <div class="startkeys">
    {PLACES().map(([name, ids], i) => <Section key={name} name={name}>{ids.map((id) => row(id, short[id]))}{i === 0 && <Craft />}
      {i === 0 && copies && held.length > 0 && <p class="hint">{held.includes('alt') ? T("While you hold Alt for such a key, the app adds Ctrl+C once and lets go of it right away, so that the game copies the item. It never clicks and does nothing on its own.", "Bu tuşlar için Alt'ı tutarken uygulama bir kez Ctrl+C ekler ve hemen bırakır, oyun da itemi kopyalar. Uygulama tıklamaz, kendiliğinden bir şey yapmaz.")
        : T("While you hold Ctrl for such a key, the app adds Alt+C once, so that the game copies the item. It doesn't press Ctrl, never clicks and does nothing on its own.", "Bu tuşlar için Ctrl'yi tutarken uygulama bir kez Alt+C ekler, oyun da itemi kopyalar. Ctrl'ye basmaz, tıklamaz, kendiliğinden bir şey yapmaz.")}</p>}
      {i === 1 && <p class="hint">{ONE_PICTURE}</p>}</Section>)}
    <p class="hint">{T("The game doesn't see a key you pick here, so pick one you don't use in the game.", 'Seçtiğin tuşu oyun görmez; oyunda kullanmadığın bir tuş seç.')} <button class="link" onClick={more}>{T('More about the shortcuts', 'Tuşlar hakkında daha fazlası')}</button></p>
  </div>
}
