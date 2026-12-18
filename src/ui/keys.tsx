import { useEffect, useState } from 'preact/hooks'
import { KEY_ACTIONS, caps, fromPress, type KeyAction, type Keys } from '../core/keys.ts'

export interface KeyState { keys: Keys; taken: KeyAction[] }
export const Caps = ({ keys }: { keys: string }) => <span class="caps">{caps(keys).map((c) => <kbd>{c}</kbd>)}</span>

/** Tuş ayarları: kutuya tıkla, yeni tuşa bas. */
export function KeysPanel({ state }: { state: KeyState }) {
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
      if (keys === null) return // Ctrl, Alt ve Shift tek başına yetmez; devamı beklenir
      void window.helper.setKey(wait, keys).then((why) => { setBad(why ? [wait, why] : null); if (!why) stop() })
    }
    addEventListener('keydown', press, true); addEventListener('blur', stop)
    return () => { removeEventListener('keydown', press, true); removeEventListener('blur', stop); window.helper.pauseKeys(false) }
  }, [wait])
  return <>
    <p class="hint">Değiştirmek için kutuya tıkla, sonra yeni tuşa bas. Tuşlar yalnızca oyun ya da bu pencere öndeyken çalışır.</p>
    <div class="keyrow fixed"><span class="text"><b>Itemi kopyala ve göster</b><small>Oyunun kendi kopyalama tuşu, değişmez.</small></span><Caps keys="Ctrl+Alt+C" /></div>
    {KEY_ACTIONS.map(([id, name, hint]) => { const k = state.keys[id], on = wait === id; return <div class="keyrow">
      <span class="text"><b>{name}</b>{bad?.[0] === id ? <small class="bad">{bad[1]}</small> : k && state.taken.includes(id) ? <small class="warn">Başka bir program bu tuşu kullanıyor, başka tuş seç.</small> : hint && <small>{hint}</small>}</span>
      <button class={`keybox ${on ? 'on' : ''}`} aria-label={`${name}: ${k ? caps(k).join(' + ') : 'tuş yok'}`} onClick={() => { setBad(null); setWait(on ? null : id) }}>{on ? 'Tuşa bas…' : k ? <Caps keys={k} /> : <span class="none">Tuş seç</span>}</button>
      <button class="icon" disabled={!k} title="Tuşu kaldır" aria-label={`Tuşu kaldır: ${name}`} onClick={() => { setBad(null); setWait(null); void window.helper.setKey(id, null) }}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button></div> })}
    <p class="under"><button class="link" onClick={() => { setBad(null); setWait(null); window.helper.resetKeys() }}>Varsayılana dön</button></p>
    <p class="hint">Seçtiğin tuşu oyun görmez; oyunda kullanmadığın bir tuş seç. Bu tuşlar yalnızca bu pencereyi yönetir: hideout, mesaj veya davet göndermez, çünkü uygulama oyuna hiç tuş basmaz.</p>
  </>
}
