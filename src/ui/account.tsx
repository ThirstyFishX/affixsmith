import { useState } from 'preact/hooks'
import { T } from '../core/lang.ts'
import type { Official } from '../main/site.ts'
import { Section } from './setting.tsx'
import { readSaved } from './market.tsx'

/** Why the app has no login. A note on the first page that shows until it's closed, once, and the whole story in the settings. */
const KEY = 'login-note'
export function LoginNote({ more }: { more: () => void }) {
  // Whoever is still asked for the look of the price page gets one question at a time
  const [shut, setShut] = useState(() => localStorage.getItem(KEY) !== null || readSaved().view === null)
  if (shut) return null
  const close = () => { localStorage.setItem(KEY, '1'); setShut(true) }
  return <section class="loginnote" aria-label={T('Why there is no login', 'Neden giriş yok')}><b>{T("Why we don't ask for your login", 'Neden hesap girişi istemiyoruz?')}</b>
    <p>{T('The trade site gives more searches to players who are logged in. We could have added a login for that, but it would mean handing your account to another program, and we read GGG\'s rules as not allowing it. Your account is worth more than a few searches.', 'Pazar sitesi giriş yapanlara daha çok arama hakkı veriyor. Bunun için uygulamaya giriş ekleyebilirdik. Ama bu, hesabını başka bir programa vermen demek; GGG\'nin kurallarından anladığımız, buna izin yok. Hesabın birkaç aramadan daha değerli.')}</p>
    <p>{T(<>If you run out of searches here, press <b>Search on the official site</b>. If you're logged in there, you can usually go on.</>, <>Buradaki arama hakkın biterse <b>Resmi sitede ara</b> düğmesine bas. Orada giriş yaptıysan çoğu zaman aramaya devam edebilirsin.</>)}</p>
    <div class="chips"><button class="chip" onClick={() => { close(); more() }}>{T('Read more', 'Ayrıntılar')}</button><button class="chip on" onClick={close}>{T('OK', 'Tamam')}</button></div></section>
}

const Go = ({ to, children }: { to: Official; children: string }) => <button class="chip" onClick={() => window.helper.openOfficial(to)}>{children}</button>
export const AccountPage = () => <div class="account">
  <p>{T("Affixsmith works without your account. It never asks for your Path of Exile password, email or cookies. This page says what you miss because of that, and why we still think it's the better way.", 'Affixsmith hesabın olmadan çalışır. Path of Exile şifreni, e-postanı veya çerezlerini hiçbir zaman istemez. Bu sayfa, bu yüzden neyin eksik kaldığını ve neden yine de böylesini doğru bulduğumuzu anlatır.')}</p>
  <Section name={T('What a login would add', 'Giriş neler katardı?')}><ul>
    <li>{T('More searches. On 1 January 2027 the trade site gave a logged-in browser 600 in six hours and 60 in five minutes. Without a login, the app gets 300 and 30.', 'Daha çok arama. Pazar sitesi 1 Ocak 2027\'de giriş yapılmış tarayıcıya altı saatte 600, beş dakikada 60 arama verdi. Girişsiz arayan uygulama 300 ve 30 alıyor.')}</li>
    <li>{T('Travel to Hideout and messages to sellers from the app.', 'Uygulamadan Travel to Hideout ve satıcıya mesaj.')}</li>
    <li>{T('A list of what you sold.', 'Sattıklarının listesi.')}</li></ul></Section>
  <Section name={T("Why we didn't add it", 'Neden eklemedik?')}><ul>
    <li>{T("GGG's terms of use don't let you give somebody else access to your account without their written permission. We read that as covering a program like this one.", 'GGG\'nin kullanım koşulları, yazılı izni olmadan hesabına başkasının erişmesine izin vermiyor. Bundan, böyle bir programın da buna girdiğini anlıyoruz.')}</li>
    <li>{T('GGG writes to developers that features against its guidelines can cost the accounts of the users, too, not only that of the developer.', 'GGG geliştiricilere, kurallarına aykırı özelliklerin yalnızca geliştiricinin değil, kullanıcıların hesabına da mal olabileceğini yazıyor.')}</li>
    <li>{T("There is an official login for apps that GGG has approved, but it isn't taking new applications right now, and that login has no trade search, no sales and no Travel to Hideout.", 'GGG\'nin onayladığı uygulamalar için resmi bir giriş var. Ama şu anda yeni başvuru almıyor, o girişte pazar araması, satış listesi ve Travel to Hideout da yok.')}</li>
    <li>{T('The key for such a login would have to be on your PC. What is not there cannot be stolen or lost.', 'Böyle bir girişin anahtarı bilgisayarında durmak zorunda. Orada olmayan şey çalınmaz, kaybolmaz.')}</li></ul></Section>
  <Section name={T('How to get all of it anyway', 'Hepsine yine de nasıl ulaşırsın?')}>
    <p>{T('Log in to the official trade site in your own browser. The app opens the same search there with one button, and buying, messages and Travel to Hideout are on that page. The app sees nothing of it.', 'Resmi pazar sitesine kendi tarayıcında giriş yap. Uygulama aynı aramayı orada tek düğmeyle açar; satın alma, mesaj ve Travel to Hideout o sayfadadır. Uygulama bunların hiçbirini görmez.')}</p>
    <div class="chips"><Go to="sales">{T('Your sales on the official site', 'Resmi sitede satışların')}</Go></div></Section>
  <Section name={T('What you should know', 'Bilmen gerekenler')}><ul>
    <li>{T("Listings inside the app come from a service of the trade site that GGG hasn't documented for apps. That risk is low, not zero. No account is in those requests, and you can turn them off in Settings > Prices.", 'Uygulamadaki ilanlar, pazar sitesinin GGG tarafından uygulamalar için belgelenmemiş servisinden gelir. Bu risk düşüktür, sıfır değildir. O isteklerde hesap yoktur; Ayarlar > Fiyatlar\'dan kapatabilirsin.')}</li>
    <li>{T("Don't give your password or cookies to any program that asks for them. What happens to your account then is on you.", 'Şifreni veya çerezlerini isteyen hiçbir programa verme. Sonrasında hesabına ne olacağı senin sorumluluğundadır.')}</li>
    <li>{T('Affixsmith Plus+ is a separate program for players who want a login anyway and take that risk themselves. It changes nothing in this app.', 'Affixsmith Plus+, yine de giriş isteyen ve bu riski kendisi üstlenen oyuncular için ayrı bir programdır. Bu uygulamada hiçbir şeyi değiştirmez.')}</li>
    <li>{T('If GGG opens an official login that allows this, we will look at it again.', 'GGG buna izin veren resmi bir giriş açarsa konuya yeniden bakarız.')}</li></ul>
    <div class="chips"><Go to="rules">{T("GGG's rules for apps", "GGG'nin uygulama kuralları")}</Go><Go to="terms">{T('Terms of use', 'Kullanım koşulları')}</Go></div>
    <p class="hint">{T('Rules last read on 1 January 2027. This is our reading, not legal advice.', 'Kurallar en son 1 Ocak 2027\'de okundu. Bu bizim yorumumuzdur, hukuki tavsiye değildir.')}</p></Section>
</div>
