import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { KEY_ACTIONS, caps, fromPress, needsItem, skillOffer, type KeyAction, type Keys, type Picked } from '../core/keys.ts'
import { T } from '../core/lang.ts'

export interface KeyState { keys: Keys; taken: KeyAction[] }
export const Caps = ({ keys }: { keys: string }) => <span class="caps">{caps(keys).map((c) => <kbd>{c}</kbd>)}</span>

/** Shortcut settings: click the box, press the new key. One that is taken or can't work isn't saved as it is (pickKey). A skill key is, once the player says so with the button under the reason. */
export function KeysPanel({ state, children }: { state: KeyState; children?: ComponentChildren }) {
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
  return <>
    <p class="hint">{T('To change a shortcut, click its box and press the new key. Shortcuts only work while the game or this window is in front.', 'Değiştirmek için kutuya tıkla, sonra yeni tuşa bas. Tuşlar yalnızca oyun ya da bu pencere öndeyken çalışır.')}</p>
    <div class="keyrow fixed"><span class="text"><b>{T('Copy the item and show it', 'Itemi kopyala ve göster')}</b><small>{T("The game's own copy key. It can't be changed.", 'Oyunun kendi kopyalama tuşu, değişmez.')}</small></span><Caps keys="Ctrl+Alt+C" /></div>
    {children}
    {KEY_ACTIONS().map(([id, name, hint]) => { const k = state.keys[id], on = wait === id; return <div class="keyrow">
      <span class="text"><b>{name}</b>{said?.id === id ? <><small class={said.keys ? 'warn' : 'bad'}>{said.note}</small>{said.skill && <span class="anyway"><small>{skillOffer()}</small><button class="chip" onClick={() => save(id, said.skill!, true)}>{T(`Use ${caps(said.skill).join('+')} anyway`, `Yine de ${caps(said.skill).join('+')} kullan`)}</button></span>}</> : k && state.taken.includes(id) ? <small class="warn">{T('Another program is using this key. Pick a different one.', 'Başka bir program bu tuşu kullanıyor, başka tuş seç.')}</small> : hint && <small>{hint}</small>}</span>
      <button class={`keybox ${on ? 'on' : ''}`} aria-label={`${name}: ${k ? caps(k).join(' + ') : T('no key', 'tuş yok')}`} onClick={() => { setSaid(null); setWait(on ? null : id) }}>{on ? (needsItem(id) ? T('Ctrl or Alt + a key…', 'Ctrl ya da Alt + tuş…') : T('Press a key…', 'Tuşa bas…')) : k ? <Caps keys={k} /> : <span class="none">{T('Pick a key', 'Tuş seç')}</span>}</button>
      <button class="icon" disabled={!k} title={T('Remove the key', 'Tuşu kaldır')} aria-label={T(`Remove the key: ${name}`, `Tuşu kaldır: ${name}`)} onClick={() => { setSaid(null); setWait(null); void window.helper.setKey(id, null) }}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></div> })}
    <p class="under"><button class="link" onClick={() => { setSaid(null); setWait(null); window.helper.resetKeys() }}>{T('Reset to default', 'Varsayılana dön')}</button></p>
    <p class="hint">{T("The game doesn't see a key you pick here, so pick one you don't use in the game. The app never clicks, never moves your character and never messages anyone.", 'Seçtiğin tuşu oyun görmez; oyunda kullanmadığın bir tuş seç. Uygulama hiçbir zaman tıklamaz, karakterini oynatmaz, kimseye mesaj göndermez.')}</p>
  </>
}
