import { useEffect, useRef, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import { Back } from './parts.tsx'
import { Toggle } from './settings.tsx'

/** "Report a problem": shows what the form on GitHub gets before it opens. item: the text of the item read last. */
export function ReportPanel({ item, data, back }: { item: string | null; data: string; back: () => void }) {
  const [on, setOn] = useState(!!item), [report, setReport] = useState<{ text: string; cut: boolean } | null>(null), [picked, setPicked] = useState(false), box = useRef<HTMLTextAreaElement>(null)
  const own = on ? item : null, name = item?.replace(/\r/g, '').split('\n').filter((l) => !/^\s*$|^(?:Item Class|Rarity): /.test(l))[0]
  useEffect(() => { let live = true; setPicked(false); void window.helper.report(own, data).then((r) => { if (live) setReport(r) }); return () => { live = false } }, [own, data])
  /** The app never writes to the clipboard, so the player copies it. For Ctrl+C this window needs the keyboard, or the game would get the key. */
  const pick = () => { window.helper.typing(true); box.current?.focus(); box.current?.select(); setPicked(true) }
  return <div class="report">
    <Back on={back} />
    <h2>{T('Report a problem', 'Sorun bildir')}</h2>
    <p>{T('This opens a form on GitHub in your browser, with the text below filled in. You write what happened and send it yourself. The app sends nothing, and everybody can read what you post there.', 'Tarayıcında GitHub’daki bir form açılır, aşağıdaki metin içinde hazır gelir. Ne olduğunu sen yazar, formu sen gönderirsin. Uygulama hiçbir şey göndermez; oraya yazdığını herkes okuyabilir.')}</p>
    {item && <Toggle on={on} name={T('Add the last item', 'Son itemi ekle')} hint={T(`${name}. Leave it out if your problem isn't about this item.`, `${name}. Sorun bu itemle ilgili değilse kapat.`)} set={setOn} />}
    <textarea ref={box} readOnly spellcheck={false} aria-label={T('The text for the form', 'Forma gidecek metin')} value={report?.text ?? ''} rows={own ? 13 : 2} />
    {report?.cut && <p class="warn">{T('This item is too long for the link, so its place in the form stays empty. Copy the text here and paste it there.', 'Bu item bağlantıya sığmıyor, formdaki yeri boş kalır. Metni buradan kopyalayıp oraya yapıştır.')}</p>}
    <div class="acts"><button class="primary" disabled={!report} onClick={() => void window.helper.report(own, data, true)}>{T('Open the form', 'Formu aç')}</button>
      <button class="chip" disabled={!report} onClick={pick}>{picked ? T('Now press Ctrl+C', 'Şimdi Ctrl+C bas') : T('Select the text', 'Metni seç')}</button></div>
    <p class="hint">{T('The form needs a GitHub account. Without one, select the text, copy it and post it where you found the app.', 'Form için GitHub hesabı gerekir. Hesabın yoksa metni seç, kopyala ve uygulamayı bulduğun yerde paylaş.')}</p>
    <p class="hint">{T(<>If a key does nothing, the log helps too: <span class="path">%APPDATA%\affixsmith\log.txt</span>. Read it before you post it, it can contain the name of a folder on your PC.</>, <>Bir tuş çalışmıyorsa günlük de işe yarar: <span class="path">%APPDATA%\affixsmith\log.txt</span>. Paylaşmadan önce oku, içinde bilgisayarındaki bir klasörün adı geçebilir.</>)}</p>
  </div>
}
