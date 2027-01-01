import { useEffect, useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import type { Switched } from '../main/plus-setup.ts'
import type { UpgradeState } from '../main/upgrade.ts'
import { Section } from './setting.tsx'

/** Plus+ is another program, with a login. This app only says what it does and what it can cost, and installs it for whoever agrees. Nothing of it runs here. */
export const PlusOffer = ({ more }: { more: () => void }) => <div class="plusoffer"><span><b>Affixsmith Plus+</b><small>{T('Travel to Hideout, messages, your sales and live search, with your own account.', 'Kendi hesabınla Travel to Hideout, mesaj, satışların ve live search.')}</small></span>
  <button class="chip on" onClick={more}>{T('Switch to Plus+', "Plus+'a geç")}</button></div>

const BOXES = () => [
  T('I have read this. GGG has not approved Plus+, and my account could be restricted or closed.', 'Okudum. GGG Plus+’ı onaylamadı; hesabım kısıtlanabilir ya da kapatılabilir.'),
  T('I switch because I want to. What happens to my account is my own responsibility, not that of the people who make Plus+.', 'Kendi isteğimle geçiyorum. Hesabıma olacaklardan Plus+’ı yapanlar değil, ben sorumluyum.'),
  T('I get the program as it is, without any warranty.', 'Programı olduğu gibi, hiçbir garanti olmadan alıyorum.')]

export function PlusPage() {
  const [boxes, setBoxes] = useState([false, false, false]), yes = boxes.every(Boolean), [step, setStep] = useState<UpgradeState | null>(null), [busy, setBusy] = useState(false), [said, setSaid] = useState<Switched | null>(null)
  useEffect(() => window.helper.onPlusState(setStep), [])
  const go = async () => { if (!yes || busy) return; setBusy(true); setSaid(null); setStep(null); const r = await window.helper.plusSwitch(); setSaid(r); if (r !== 'ok') setBusy(false) }
  return <div class="account">
    <p>{T('So many of you asked for a login that there is a second edition with one. Plus+ is a separate program for players who want to use their trade account in the app. It is free and open to everybody. This app stays as it is, without a login, and you can go back to it at any time: a button in Plus+ deletes everything of Plus+ except your shortcuts and opens this app again.', 'Giriş isteyen o kadar çok kişi oldu ki, girişli ikinci bir sürüm hazırladık. Plus+, pazar hesabını uygulamada kullanmak isteyenler için ayrı bir programdır. Ücretsizdir, herkese açıktır. Bu uygulama olduğu gibi, girişsiz kalır; istediğin zaman geri dönebilirsin: Plus+ içindeki düğme, tuşların dışında Plus+’ın her şeyini siler ve bu uygulamayı yeniden açar.')}</p>
    <Section name={T('What it adds', 'Ne katar?')}><ul>
      <li>{T('Travel to Hideout and a message to the seller, from the listing.', 'İlanın üstünden Travel to Hideout ve satıcıya mesaj.')}</li>
      <li>{T('The list of what you sold, in the app.', 'Sattıklarının listesi, uygulamanın içinde.')}</li>
      <li>{T('A box over the game when a live search of yours finds something, with Travel to Hideout under it.', 'Live search bir şey bulunca oyunun üstünde bir kutu, altında Travel to Hideout.')}</li>
      <li>{T('600 searches in six hours instead of 300.', 'Altı saatte 300 yerine 600 arama.')}</li></ul></Section>
    <Section name={T('The risk', 'Risk')}><ul>
      <li>{T(<><b>Your account is at risk.</b> GGG hasn't approved Plus+. We read its terms as not allowing other programs to use your account, and it can limit or close an account for that. We think the risk is low, but it isn't zero.</>, <><b>Hesabın risk altında.</b> GGG Plus+’a onay vermedi. Koşullarından anladığımız, başka programların hesabını kullanmasına izin yok; bu yüzden bir hesabı kısıtlayabilir ya da kapatabilir. Riskin düşük olduğunu düşünüyoruz ama sıfır değil.</>)}</li>
      <li>{T(<><b>You are responsible for what happens to your account.</b> The people who make Plus+ take no responsibility for it.</>, <><b>Hesabına olacaklardan sen sorumlusun.</b> Plus+’ı yapanlar sorumluluk almaz.</>)}</li>
      <li>{T('If a part of Plus+ turns out to put accounts in danger, it can be switched off for everybody from here.', 'Plus+’ın bir bölümü hesapları tehlikeye atarsa buradan herkeste kapatılabilir.')}</li>
      <li>{T('You log in on the official page, in your own browser. Plus+ never sees your password, and there is no server of ours.', 'Girişi resmi sayfada, kendi tarayıcında yaparsın. Plus+ şifreni görmez, bizim bir sunucumuz da yok.')}</li>
      <li>{T("If you don't want that risk, stay here. This app works without your account.", 'Bu riski istemiyorsan burada kal. Bu uygulama hesabın olmadan çalışır.')}</li></ul></Section>
    <Section name={T('How you switch', 'Nasıl geçilir?')}><ol>
      <li>{T('Tick the boxes and press the button. Plus+ is downloaded (about 110 MB) and installed by itself, like a new version of this app.', 'Kutuları işaretle, düğmeye bas. Plus+ iner (yaklaşık 110 MB) ve kendiliğinden kurulur, bu uygulamanın güncellemesi gibi.')}</li>
      <li>{T('This app closes and Plus+ opens with your keys and settings. There you agree once more and connect your browser.', 'Bu uygulama kapanır, Plus+ tuşların ve ayarlarınla açılır. Orada bir kez daha onay verir, tarayıcını bağlarsın.')}</li>
      <li>{T('Only one of the two can be open at a time. Each one gets its own updates by itself.', 'İkisi aynı anda açık olamaz. Her biri güncellemelerini kendiliğinden alır.')}</li></ol></Section>
    <div class="agreeing">{BOXES().map((t, i) => <label><input type="checkbox" checked={boxes[i]} onChange={(e) => { const on = e.currentTarget.checked; setBoxes(boxes.map((b, j) => (j === i ? on : b))) }} /><span>{t}</span></label>)}</div>
    <button class="primary" disabled={!yes || busy} onClick={() => void go()}>{!busy ? T('I agree, install Plus+ and switch', "Kabul ediyorum, Plus+'ı kur ve geç") : step?.step === 'getting' ? T(`Downloading… ${step.percent}%`, `İndiriliyor… %${step.percent}`) : step?.step === 'starting' || said === 'ok' ? T('Installing. Plus+ opens in a moment…', 'Kuruluyor. Plus+ birazdan açılacak…') : T('One moment…', 'Bir saniye…')}</button>
    {said && said !== 'ok' && <p class="warn" role="status">{said === 'page' ? T('This copy of the app can\'t install it. Get the Setup from the page of Plus+.', 'Uygulamanın bu kopyası kuramıyor. Setup’ı Plus+ sayfasından indir.') : T('That didn\'t work. Check your internet connection and press again, or get the Setup from the page of Plus+.', 'Olmadı. İnternet bağlantını denetleyip yeniden bas ya da Setup’ı Plus+ sayfasından indir.')}</p>}
    <div class="chips"><button class="chip" onClick={() => window.helper.openOfficial('plus')}>{T('The page of Plus+', 'Plus+ sayfası')}</button></div>
  </div>
}
