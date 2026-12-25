import { useState } from 'preact/hooks'
import { CHANGELOG } from './changelog.ts'
import { startOver } from './guide.tsx'
import { KeysPanel, type KeyState } from './keys.tsx'
import type { GuideState } from '../main/guide.ts'
import { oldAreas } from '../core/guide.ts'
import type { Dataset } from '../core/types.ts'
import { CLICK_AWAY, COPY_THEN, type ClickAway, type CopyThen, type Moved } from '../core/keys.ts'
import { LeagueMenu, type League } from './league.tsx'
import { forgetHabits, habitsNow, keepsHabits, readSaved, setHabits, writeSaved } from './market.tsx'
import { Back, Menu } from './parts.tsx'
import { AFTER } from '../core/habits.ts'
import { LANGS, T, s as plural, type Lang } from '../core/lang.ts'

export interface Options { /** Language of the names, lines and terms of the game. */ terms: Lang; /** The campaign guide, which follows the game's log. */ guide: boolean; guideState: GuideState; /** Download and show prices. */ prices: boolean; /** Listings inside the app. */ listings: boolean; /** Ctrl+C opens the window. */ openOnCopy: boolean; /** The price key copies the item under the mouse itself. */ pressCopy: boolean; /** The price key also starts the search. */ keySearch: boolean; /** The price key reads support gems from the screen when the game copies nothing. */ gemLook: boolean; /** Shortcuts that changed with an update, until the player has read that. */ moved: Moved[]; lang: Lang; /** What opens after Ctrl+Alt+C. */ copyThen: CopyThen; /** What a click back into the game does to the window. */ clickAway: ClickAway; /** New versions install themselves; null for a copy that can't. */ selfUpdate: boolean | null; /** Start with Windows; null when not packaged. */ autoStart: boolean | null }
export type Page = 'general' | 'keys' | 'account' | 'news'
const PAGES: [Page, string][] = [['general', T('General', 'Genel')], ['keys', T('Shortcuts', 'Tuşlar')], ['account', T('Account', 'Hesap')], ['news', T("What's new", 'Yenilikler')]]
export const LATEST = CHANGELOG[0]!.version
/** The notes of this version have not been looked at yet. */
export const hasNews = (): boolean => localStorage.getItem('seen-version') !== LATEST

/** Another language starts the window over; it comes back to this page, because there are two of them to pick. */
const speak = (what: 'lang' | 'terms') => (l: Lang): void => { sessionStorage.setItem('open', 'settings'); window.helper.setOption(what, l) }
export const cameBack = (): boolean => { const back = sessionStorage.getItem('open') === 'settings'; sessionStorage.removeItem('open'); return back }

export const Toggle = ({ on, name, hint, set }: { on: boolean; name: string; hint: string; set: (on: boolean) => void }) => <button class="keyrow option" role="switch" aria-checked={on} onClick={() => set(!on)}>
  <span class="text"><b>{name}</b><small>{hint}</small></span><i class={`switch ${on ? 'on' : ''}`} /></button>

/** The campaign guide: says exactly which lines of the game's log are read, because the player has to know that before turning it on. */
function GuideOption({ ds, on, state, set }: { ds: Dataset; on: boolean; state: GuideState; set: (on: boolean) => void }) {
  const [bad, setBad] = useState<string | null>(null), [over, setOver] = useState(false), old = ds.guide ? oldAreas(ds.guide) : []
  return <>
    <Toggle on={on} name={T('Campaign guide', 'Campaign rehberi')} hint={T("In the campaign, a small window shows what to do in the area you're in and whether you can skip it. For this the app reads three kinds of lines from the log the game writes: the area you entered, the passive points you got, and that the game logged in, which is how it notices another character. Chat, names and everything else in it are ignored, nothing is sent and no key is pressed. Only how far each character is stays, on this PC, without its name.", "Campaign'de küçük bir pencere, girdiğin bölgede ne yapacağını ve atlayıp atlayamayacağını gösterir. Bunun için oyunun kendi yazdığı günlükten üç tür satır okunur: girdiğin bölge, aldığın passive puanları ve oyunun giriş yaptığı an; karakter değiştirdiğini bundan anlar. Sohbet, adlar ve geri kalanı kullanılmaz, hiçbir şey gönderilmez, tuşa basılmaz. Yalnızca her karakterin nerede kaldığı durur, o da bu bilgisayarda ve adsız.")} set={set} />
    {on && <div class="keyrow sub"><span class="text"><small class={bad || state === 'missing' ? 'warn' : ''}>{bad ?? (state === 'missing' ? T("The game's log wasn't found. Pick Client.txt in the “logs” folder of Path of Exile 2.", 'Oyunun günlüğü bulunamadı. Path of Exile 2 klasöründeki “logs” içinden Client.txt dosyasını seç.') : over ? T('The guide starts over from the area you are in.', 'Rehber bulunduğun bölgeden yeniden başladı.') : T("The game's log was found. Every character has its own progress; a new one starts from the beginning.", 'Oyunun günlüğü bulundu. Her karakterin ilerlemesi ayrı tutulur, yeni karakter baştan başlar.'))}</small></span>
      {state === 'missing' ? <button class="chip" onClick={() => void window.helper.pickLog().then(setBad)}>{T('Pick the file', 'Dosyayı seç')}</button> : <button class="chip" title={T('Clears the ticks of the character you are playing. The others keep theirs', 'Oynadığın karakterin işaretlerini siler. Öbür karakterlerinki kalır')} onClick={() => { startOver(); setOver(true) }}>{T('Start over', 'Baştan başla')}</button>}</div>}
    {on && <div class="keyrow sub"><span class="text"><small class={old.length ? 'warn' : ''}>{old.length ? T(`The last patch changed these areas, and their steps haven't been rewritten yet: ${old.join(', ')}.`, `Son yama bu bölgeleri değiştirdi, adımları henüz yeniden yazılmadı: ${old.join(', ')}.`) : T(`Compared with game version ${ds.gameVersion}: no area has changed since the steps were written. New data comes in on its own every hour.`, `Oyunun ${ds.gameVersion} sürümüyle karşılaştırıldı: adımlar yazıldığından beri değişen bölge yok. Yeni veri her saat kendiliğinden gelir.`)}</small></span><button class="chip" onClick={() => window.helper.checkData()}>{T('Check now', 'Denetle')}</button></div>}
  </>
}

/** What a price check starts with. On the price screen it can be changed for one item. */
const MARGINS = (): [string, string][] => [['0', T('Exact values', 'Birebir')], ...['10', '20', '30', '50'].map((n): [string, string] => [n, T(`Up to ${n}% lower`, `%${n} düşük olabilir`)])]
function StartOption() {
  const [margin, setMargin] = useState(() => readSaved().margin), name = T('How a price check starts', 'Fiyat araması nasıl başlasın')
  return <div class="keyrow tall"><span class="text"><b>{name}</b><small>{T("Exact looks for at least the values of your item. A lower limit finds more listings, but worse ones too: a +2 to a level can then find +1.", "Birebir, en az itemindeki değerleri arar. Sınırı düşürürsen daha çok ilan çıkar ama daha kötüleri de gelir: +2 level ararken +1 çıkabilir.")}</small></span><Menu name={name} value={String(margin)} list={MARGINS()} on={(v) => setMargin(writeSaved({ margin: Number(v) }).margin)} /></div>
}

/** The mods the player always switches on or off, which the price screen does for them. */
function HabitsOption() {
  const [on, setOn] = useState(keepsHabits), [n, setN] = useState(() => Object.values(habitsNow()).filter((h) => h.n >= AFTER).length)
  return <>
    <Toggle on={on} name={T('Remember my picks', 'Seçtiklerimi hatırla')} hint={T('If you switch the same mod on or off on two items of the same kind, the price screen does it for you from then on. Only this PC knows about it, and it never starts a search by itself.', 'Aynı tür iki itemde aynı modu açar ya da kapatırsan fiyat ekranı bundan sonra onu senin yerine yapar. Bunu yalnızca bu bilgisayar bilir, kendiliğinden arama başlatmaz.')} set={(v) => { setHabits(v); setOn(v); setN(0) }} />
    {on && n > 0 && <div class="keyrow sub"><span class="text"><small>{T(`${n} pick${plural(n)} remembered. On the price screen they say “your pick”.`, `${n} seçim hatırlanıyor. Fiyat ekranında yanlarında “senin seçimin” yazar.`)}</small></span><button class="chip" onClick={() => { forgetHabits(); setN(0) }}>{T('Forget all', 'Hepsini unut')}</button></div>}
  </>
}

export function SettingsPanel({ ds, page, setPage, keys, options, league, back }: { ds: Dataset; page: Page; setPage: (p: Page) => void; keys: KeyState; options: Options | null; league: League; back: () => void }) {
  const unread = hasNews(), open = (p: Page) => { if (p === 'news') localStorage.setItem('seen-version', LATEST); setPage(p) }, set = (name: keyof Options) => (on: boolean) => window.helper.setOption(name, on)
  return <>
    <Back on={back} />
    <h2>{T('Settings', 'Ayarlar')}</h2>
    <div class="pages" role="tablist">{PAGES.map(([p, name]) => <button role="tab" aria-selected={page === p} class={page === p ? 'on' : ''} onClick={() => open(p)}>{name}{p === 'news' && unread && <i class="dot" title={T('Notes for the new version', 'Yeni sürümün notları')} />}</button>)}</div>
    {page === 'general' && <>
      {options && <>
        <div class="keyrow tall"><span class="text"><b>{T('App language', 'Uygulamanın dili')}</b><small>{T('Buttons, explanations and settings.', 'Düğmeler, açıklamalar ve ayarlar.')}</small></span><Menu name={T('App language', 'Uygulamanın dili')} value={options.lang} list={LANGS} on={speak('lang')} /></div>
        <div class="keyrow tall"><span class="text"><b>{T('Language of the game terms', 'Oyun terimlerinin dili')}</b><small>{T('Mods, item names, currency and words like Prefix and Suffix. Point at a Turkish one to see the English. The trade site is always searched in English.', 'Modlar, item adları, currencyler, Prefix ve Suffix gibi terimler. Türkçe seçersen üstüne gelince İngilizcesi çıkar. Pazar araması her zaman İngilizce yapılır.')}</small></span><Menu name={T('Language of the game terms', 'Oyun terimlerinin dili')} value={options.terms} list={LANGS} on={speak('terms')} /></div></>}
      <div class="keyrow tall"><span class="text"><b>{T('Your league', 'Oynadığın lig')}</b><small>{T('All prices and searches in the app are for this league. It stays until you change it here. New leagues are added to the list on their own.', 'Uygulamadaki bütün fiyatlar ve aramalar bu ligden gelir. Sen buradan değiştirene kadar aynı kalır. Yeni lig açılınca listeye kendiliğinden eklenir.')}</small></span><LeagueMenu league={league} /></div>
      {options && <>
        <Toggle on={options.prices} name={T('Show prices', 'Fiyatları göster')} hint={T("When this is off, no price data is downloaded and the league list isn't updated.", 'Kapalıyken fiyat verisi indirilmez, lig listesi yenilenmez.')} set={set('prices')} />
        <Toggle on={options.listings} name={T('Show listings inside the app', 'İlanları uygulamada göster')} hint={T('Uses a service of the trade site that GGG hasn\'t documented for apps. Low risk, not zero. When this is off, searches only open on the site.', 'Pazar sitesinin GGG tarafından uygulamalar için belgelenmemiş servisini kullanır. Riski düşüktür, sıfır değildir. Kapalıyken aramalar yalnızca sitede açılır.')} set={set('listings')} />
        <div class="keyrow tall"><span class="text"><b>{T('When Ctrl+Alt+C brings a new item', 'Ctrl+Alt+C yeni item getirince')}</b><small>{T('To check the price in one press, pick “search listings too”. Every new item uses up one search.', 'Tek basışta fiyat bakmak için “ilanları da ara”yı seç. Her yeni item bir arama hakkı harcar.')}</small></span><Menu name={T('When Ctrl+Alt+C brings a new item', 'Ctrl+Alt+C yeni item getirince')} value={options.copyThen} list={COPY_THEN()} on={(v) => window.helper.setOption('copyThen', v)} /></div>
        <div class="keyrow tall"><span class="text"><b>{T('When you click back into the game', 'Oyuna tıklayınca pencere')}</b><small>{T('Your key brings the window back with everything still in it. What you follow in the game stays open: a crafting plan, your army, Runeshape rewards and the stash search.', 'Tuşun pencereyi geri getirir, içindekiler durur. Oyunda takip ettiklerin açık kalır: craft planı, ordun, Runeshape ödülleri ve stash araması.')}</small></span><Menu name={T('When you click back into the game', 'Oyuna tıklayınca pencere')} value={options.clickAway} list={CLICK_AWAY()} on={(v) => window.helper.setOption('clickAway', v)} /></div>
        <StartOption />
        <HabitsOption />
        <Toggle on={options.openOnCopy} name={T('Open the window with Ctrl+C', 'Ctrl+C ile pencereyi aç')} hint={T('When this is off, the window only opens with its own shortcut or Ctrl+Alt+C.', 'Kapalıyken pencere yalnızca kendi tuşuyla veya Ctrl+Alt+C ile açılır.')} set={set('openOnCopy')} />
        <GuideOption ds={ds} on={options.guide} state={options.guideState} set={set('guide')} />
        {options.selfUpdate !== null && <Toggle on={options.selfUpdate} name={T('Install new versions by itself', 'Yeni sürümleri kendiliğinden kur')} hint={T('Only while the game is closed. It takes about 15 seconds and your settings stay. When this is off, the window still tells you about a new version, but you can skip it for now.', 'Yalnızca oyun kapalıyken. Yaklaşık 15 saniye sürer, ayarların kalır. Kapalıyken pencere yeni sürümü yine haber verir, ama şimdilik geçebilirsin.')} set={set('selfUpdate')} />}
        {options.autoStart !== null && <Toggle on={options.autoStart} name={T('Start with Windows', 'Windows açılınca başlat')} hint={T('It starts in the tray next to the clock, without opening the window.', 'Pencere açılmadan, saatin yanındaki simgede bekler.')} set={set('autoStart')} />}</>}
    </>}
    {page === 'keys' && <KeysPanel state={keys}>{options && <><Toggle on={options.keySearch} name={T('The price key searches right away', 'Fiyat tuşu hemen arasın')} hint={T('One press opens the item and searches with the mods the app picked. Every new item uses up one search. When this is off, the key only opens the item, and you start the search with Check price.', 'Tek basışta itemi açar ve uygulamanın işaretlediği modlarla arar. Her yeni item bir arama hakkı harcar. Kapalıyken tuş yalnızca itemi açar, aramayı “Fiyatına bak” ile sen başlatırsın.')} set={set('keySearch')} />
      <Toggle on={options.pressCopy} name={T('The price key copies the item itself', 'Fiyat tuşu itemi kendisi kopyalasın')} hint={T("You hold Ctrl or Alt for the price key, and the app adds the rest of the game's copy key once, Alt+C or Ctrl+C. It never clicks. With Ctrl: let go of it before you click, because Ctrl+click buys in a shop and moves items in the stash. With Alt: the app presses Ctrl for a moment. When this is off, copy the item with Ctrl+Alt+C first.", "Fiyat tuşunda Ctrl'yi veya Alt'ı sen tutarsın, uygulama oyunun kopyalama tuşunun kalanını bir kez ekler: Alt+C ya da Ctrl+C. Uygulama hiç tıklamaz. Ctrl'li tuşta tıklamadan önce Ctrl'yi bırak: Ctrl+tık dükkânda satın alır, stashta itemi taşır. Alt'lı tuşta uygulama bir anlığına Ctrl'ye basar. Kapalıyken itemi önce Ctrl+Alt+C ile kopyalaman gerekir.")} set={set('pressCopy')} />
      <Toggle on={options.gemLook} name={T('The price key reads support gems from the screen', "Fiyat tuşu support gem'leri ekrandan okusun")} hint={T("The game doesn't copy a support gem that sits in the Skills window. With this on, a press that copies nothing takes one picture of the game window, reads the gem's name on your PC and throws the picture away. When this is off, the price key never takes a picture.", "Oyun, Skills penceresinde takılı duran support gem'i kopyalamıyor. Açıkken, hiçbir şey kopyalanmayan basışta oyun penceresinin tek bir resmi alınır, gem'in adı bilgisayarında okunur ve resim atılır. Kapalıyken fiyat tuşu hiç resim almaz.")} set={set('gemLook')} /></>}</KeysPanel>}
    {page === 'account' && <div class="prose">
      <p>{T(<><b>No account is connected, and you don't need to connect one.</b> Items, prices and crafting all work without a login.</>, <><b>Hesap bağlı değil, bağlanması da gerekmiyor.</b> Item, fiyat ve craft bölümlerinin hepsi girişsiz çalışır.</>)}</p>
      <p>{T("The only allowed way to connect an account is the official login that GGG gives to apps it has approved. GGG isn't taking applications for new apps right now, so there is no connect button.", "Hesabı bağlamanın izinli tek yolu, GGG'nin onayladığı uygulamalara verdiği resmi giriştir. GGG şu anda yeni uygulama başvurusu almıyor, bu yüzden bağlama düğmesi yok.")}</p>
      <p>{T('This app never asks you for your Path of Exile password, email or cookies. A program that does puts your account at risk.', 'Bu uygulama senden hiçbir zaman Path of Exile şifresi, e-postası veya çerezi istemez. Bunları isteyen bir program hesabını riske atar.')}</p>
      <p class="hint">{T('Source: pathofexile.com/developer/docs, “Registering your Application”. Last checked 18 December 2026.', 'Kaynak: pathofexile.com/developer/docs, “Registering your Application”. Son bakış 18 Aralık 2026.')}</p></div>}
    {page === 'news' && CHANGELOG.map((r, i) => <section class="release"><h3>{r.version} <small>{r.date}</small>{i === 0 && <em>{T('Installed', 'Yüklü sürüm')}</em>}</h3><ul>{r.items.map((x) => <li>{x}</li>)}</ul></section>)}
  </>
}
