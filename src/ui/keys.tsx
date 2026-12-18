import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { KEY_ACTIONS, canCopy, caps, fromPress, needsItem, type KeyAction, type Keys } from '../core/keys.ts'
import { T } from '../core/lang.ts'

export interface KeyState { keys: Keys; taken: KeyAction[] }
export const Caps = ({ keys }: { keys: string }) => <span class="caps">{caps(keys).map((c) => <kbd>{c}</kbd>)}</span>

/** Shortcut settings: click the box, press the new key. */
export function KeysPanel({ state, copies, children }: { state: KeyState; /** Shortcuts copy the item themselves. */ copies: boolean; children?: ComponentChildren }) {
  const [wait, setWait] = useState<KeyAction | null>(null), [bad, setBad] = useState<[KeyAction, string] | null>(null)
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
      void window.helper.setKey(wait, keys).then((why) => { setBad(why ? [wait, why] : null); if (!why) stop() })
    }
    addEventListener('keydown', press, true); addEventListener('blur', stop)
    return () => { removeEventListener('keydown', press, true); removeEventListener('blur', stop); window.helper.pauseKeys(false) }
  }, [wait])
  return <>
    <p class="hint">{T('To change a shortcut, click its box and press the new key. Shortcuts only work while the game or this window is in front.', 'Değiştirmek için kutuya tıkla, sonra yeni tuşa bas. Tuşlar yalnızca oyun ya da bu pencere öndeyken çalışır.')}</p>
    <div class="keyrow fixed"><span class="text"><b>{T('Copy the item and show it', 'Itemi kopyala ve göster')}</b><small>{T("The game's own copy key. It can't be changed.", 'Oyunun kendi kopyalama tuşu, değişmez.')}</small></span><Caps keys="Ctrl+Alt+C" /></div>
    {children}
    {KEY_ACTIONS().map(([id, name, hint]) => { const k = state.keys[id], on = wait === id; return <div class="keyrow">
      <span class="text"><b>{name}</b>{bad?.[0] === id ? <small class="bad">{bad[1]}</small> : k && state.taken.includes(id) ? <small class="warn">{T('Another program is using this key. Pick a different one.', 'Başka bir program bu tuşu kullanıyor, başka tuş seç.')}</small> : k && copies && needsItem(id) && !canCopy(id, state.keys) ? <small class="warn">{T("Has no Ctrl in it, so it can't copy. It uses the item you copied last.", 'İçinde Ctrl yok, bu yüzden kopyalayamaz. Son kopyaladığın itemi kullanır.')}</small> : hint && <small>{hint}</small>}</span>
      <button class={`keybox ${on ? 'on' : ''}`} aria-label={`${name}: ${k ? caps(k).join(' + ') : T('no key', 'tuş yok')}`} onClick={() => { setBad(null); setWait(on ? null : id) }}>{on ? T('Press a key…', 'Tuşa bas…') : k ? <Caps keys={k} /> : <span class="none">{T('Pick a key', 'Tuş seç')}</span>}</button>
      <button class="icon" disabled={!k} title={T('Remove the key', 'Tuşu kaldır')} aria-label={T(`Remove the key: ${name}`, `Tuşu kaldır: ${name}`)} onClick={() => { setBad(null); setWait(null); void window.helper.setKey(id, null) }}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></div> })}
    <p class="under"><button class="link" onClick={() => { setBad(null); setWait(null); window.helper.resetKeys() }}>{T('Reset to default', 'Varsayılana dön')}</button></p>
    <p class="hint">{T("The game doesn't see a key you pick here, so pick one you don't use in the game. The app never clicks, moves your character, sends messages or uses your hideout.", 'Seçtiğin tuşu oyun görmez; oyunda kullanmadığın bir tuş seç. Uygulama hiçbir zaman tıklamaz, karakterini oynatmaz, mesaj göndermez, hideout kullanmaz.')}</p>
  </>
}
