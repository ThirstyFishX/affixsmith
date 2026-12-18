import { CHANGELOG } from './changelog.ts'
import { KeysPanel, type KeyState } from './keys.tsx'
import { useState } from 'preact/hooks'
import { COPY_THEN, type CopyThen } from '../core/keys.ts'
import { LeagueMenu, type League } from './league.tsx'
import { readSaved, writeSaved } from './market.tsx'
import { Back, Menu } from './parts.tsx'
import { LANGS, T, type Lang } from '../core/lang.ts'

export interface Options { /** Download and show prices. */ prices: boolean; /** Listings inside the app. */ listings: boolean; /** Ctrl+C opens the window. */ openOnCopy: boolean; /** Shortcuts copy the item under the mouse themselves. */ pressCopy: boolean; lang: Lang; /** What opens after Ctrl+Alt+C. */ copyThen: CopyThen; /** Start with Windows; null when not packaged. */ autoStart: boolean | null }
export type Page = 'general' | 'keys' | 'account' | 'news'
const PAGES: [Page, string][] = [['general', T('General', 'Genel')], ['keys', T('Shortcuts', 'Tuşlar')], ['account', T('Account', 'Hesap')], ['news', T("What's new", 'Yenilikler')]]
export const LATEST = CHANGELOG[0]!.version
/** The notes of this version have not been looked at yet. */
export const hasNews = (): boolean => localStorage.getItem('seen-version') !== LATEST

const Toggle = ({ on, name, hint, set }: { on: boolean; name: string; hint: string; set: (on: boolean) => void }) => <button class="keyrow option" role="switch" aria-checked={on} onClick={() => set(!on)}>
  <span class="text"><b>{name}</b><small>{hint}</small></span><i class={`switch ${on ? 'on' : ''}`} /></button>

export function SettingsPanel({ page, setPage, keys, options, league, back }: { page: Page; setPage: (p: Page) => void; keys: KeyState; options: Options | null; league: League; back: () => void }) {
  const [compare, setCompare] = useState(() => readSaved().compare), unread = hasNews(), open = (p: Page) => { if (p === 'news') localStorage.setItem('seen-version', LATEST); setPage(p) }, set = (name: keyof Options) => (on: boolean) => window.helper.setOption(name, on)
  return <>
    <Back on={back} />
    <h2>{T('Settings', 'Ayarlar')}</h2>
    <div class="pages" role="tablist">{PAGES.map(([p, name]) => <button role="tab" aria-selected={page === p} class={page === p ? 'on' : ''} onClick={() => open(p)}>{name}{p === 'news' && unread && <i class="dot" title={T('Notes for the new version', 'Yeni sürümün notları')} />}</button>)}</div>
    {page === 'general' && <>
      {options && <div class="keyrow tall"><span class="text"><b>{T('Language', 'Dil')}</b><small>{T('Game terms stay in English in both.', 'Oyun terimleri ikisinde de İngilizce kalır.')}</small></span><Menu name={T('Language', 'Dil')} value={options.lang} list={LANGS} on={(v) => window.helper.setOption('lang', v)} /></div>}
      <div class="keyrow tall"><span class="text"><b>{T('Your league', 'Oynadığın lig')}</b><small>{T('All prices and searches in the app are for this league. It stays until you change it here. New leagues are added to the list on their own.', 'Uygulamadaki bütün fiyatlar ve aramalar bu ligden gelir. Sen buradan değiştirene kadar aynı kalır. Yeni lig açılınca listeye kendiliğinden eklenir.')}</small></span><LeagueMenu league={league} /></div>
      {options && <>
        <Toggle on={options.prices} name={T('Show prices', 'Fiyatları göster')} hint={T("When this is off, no price data is downloaded and the league list isn't updated.", 'Kapalıyken fiyat verisi indirilmez, lig listesi yenilenmez.')} set={set('prices')} />
        <Toggle on={options.listings} name={T('Show listings inside the app', 'İlanları uygulamada göster')} hint={T('Uses a service of the trade site that GGG hasn\'t documented for apps. Low risk, not zero. When this is off, searches only open on the site.', 'Pazar sitesinin GGG tarafından uygulamalar için belgelenmemiş servisini kullanır. Riski düşüktür, sıfır değildir. Kapalıyken aramalar yalnızca sitede açılır.')} set={set('listings')} />
        <div class="keyrow tall"><span class="text"><b>{T('When Ctrl+Alt+C brings a new item', 'Ctrl+Alt+C yeni item getirince')}</b><small>{T('To check the price in one press, pick “search listings too”. Every new item uses up one search.', 'Tek basışta fiyat bakmak için “ilanları da ara”yı seç. Her yeni item bir arama hakkı harcar.')}</small></span><Menu name={T('When Ctrl+Alt+C brings a new item', 'Ctrl+Alt+C yeni item getirince')} value={options.copyThen} list={COPY_THEN()} on={(v) => window.helper.setOption('copyThen', v)} /></div>
        <Toggle on={options.openOnCopy} name={T('Open the window with Ctrl+C', 'Ctrl+C ile pencereyi aç')} hint={T('When this is off, the window only opens with its own shortcut or Ctrl+Alt+C.', 'Kapalıyken pencere yalnızca kendi tuşuyla veya Ctrl+Alt+C ile açılır.')} set={set('openOnCopy')} />
        <Toggle on={compare} name={T('Compare with my item', 'Kendi itemimle karşılaştır')} hint={T('While a listing is open, your own item stands in a small window on the right. When this is off, you only see the listed item.', 'Bir ilan açıkken kendi itemin sağda küçük bir pencerede durur. Kapalıyken yalnızca ilandaki item görünür.')} set={(on) => { writeSaved({ compare: on }); setCompare(on) }} />
        {options.autoStart !== null && <Toggle on={options.autoStart} name={T('Start with Windows', 'Windows açılınca başlat')} hint={T('It starts in the tray next to the clock, without opening the window.', 'Pencere açılmadan, saatin yanındaki simgede bekler.')} set={set('autoStart')} />}</>}
    </>}
    {page === 'keys' && <KeysPanel state={keys}>{options && <Toggle on={options.pressCopy} name={T('Shortcuts copy the item themselves', 'Kısayollar itemi kendisi kopyalasın')} hint={T("When you press a shortcut, the app presses the game's copy key once for the item under the mouse. Nothing else is ever sent, and never on its own. When this is off, copy the item with Ctrl+Alt+C first.", 'Kısayola bastığında uygulama, farenin altındaki item için oyunun kopyalama tuşuna bir kez basar. Başka hiçbir şey göndermez, kendiliğinden de basmaz. Kapalıyken itemi önce Ctrl+Alt+C ile kopyalaman gerekir.')} set={set('pressCopy')} />}</KeysPanel>}
    {page === 'account' && <div class="prose">
      <p>{T(<><b>No account is connected, and you don't need to connect one.</b> Items, prices and crafting all work without a login.</>, <><b>Hesap bağlı değil, bağlanması da gerekmiyor.</b> Item, fiyat ve craft bölümlerinin hepsi girişsiz çalışır.</>)}</p>
      <p>{T("The only allowed way to connect an account is the official login that GGG gives to apps it has approved. GGG isn't taking applications for new apps right now, so there is no connect button.", "Hesabı bağlamanın izinli tek yolu, GGG'nin onayladığı uygulamalara verdiği resmi giriştir. GGG şu anda yeni uygulama başvurusu almıyor, bu yüzden bağlama düğmesi yok.")}</p>
      <p>{T('This app never asks you for your Path of Exile password, email or cookies. A program that does puts your account at risk.', 'Bu uygulama senden hiçbir zaman Path of Exile şifresi, e-postası veya çerezi istemez. Bunları isteyen bir program hesabını riske atar.')}</p>
      <p class="hint">{T('Source: pathofexile.com/developer/docs, “Registering your Application”. Last checked 18 December 2026.', 'Kaynak: pathofexile.com/developer/docs, “Registering your Application”. Son bakış 18 Aralık 2026.')}</p></div>}
    {page === 'news' && CHANGELOG.map((r, i) => <section class="release"><h3>{r.version} <small>{r.date}</small>{i === 0 && <em>{T('Installed', 'Yüklü sürüm')}</em>}</h3><ul>{r.items.map((x) => <li>{x}</li>)}</ul></section>)}
  </>
}
