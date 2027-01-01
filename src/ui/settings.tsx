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
import { Section, Setting, Toggle } from './setting.tsx'
import { VIEWS, type Look } from './view.tsx'
import { AFTER } from '../core/habits.ts'
import { TEXT_SIZES, type TextSize } from '../core/text-size.ts'
import { AccountPage } from './account.tsx'
import { PlusPage } from './plus-offer.tsx'
import { LANGS, T, s as plural, type Lang } from '../core/lang.ts'

export interface Options { textSize: TextSize; /** Language of the names, lines and terms of the game. */ terms: Lang; /** The campaign guide, which follows the game's log. */ guide: boolean; guideState: GuideState; /** Download and show prices. */ prices: boolean; /** Listings inside the app. */ listings: boolean; /** Ctrl+C opens the window. */ openOnCopy: boolean; /** The price key copies the item under the mouse itself. */ pressCopy: boolean; /** The price key also starts the search. */ keySearch: boolean; /** The price key reads support gems from the screen when the game copies nothing. */ gemLook: boolean; /** Shortcuts that changed with an update, until the player has read that. */ moved: Moved[]; lang: Lang; /** What opens after Ctrl+Alt+C. */ copyThen: CopyThen; /** What a click back into the game does to the window. */ clickAway: ClickAway; /** New versions install themselves; null for a copy that can't. */ selfUpdate: boolean | null; /** Start with Windows; null when not packaged. */ autoStart: boolean | null }
export type Page = 'general' | 'prices' | 'keys' | 'news' | 'account' | 'plus'
const PAGES: [Page, string][] = [['general', T('General', 'Genel')], ['prices', T('Prices', 'Fiyatlar')], ['keys', T('Shortcuts', 'Tuşlar')], ['news', T("What's new", 'Yenilikler')]]
export const LATEST = CHANGELOG[0]!.version
/** The notes of this version have not been looked at yet. */
export const hasNews = (): boolean => localStorage.getItem('seen-version') !== LATEST

/** Another language starts the window over; it comes back to this page, because there are two of them to pick. */
const speak = (what: 'lang' | 'terms') => (l: Lang): void => { sessionStorage.setItem('open', 'settings'); window.helper.setOption(what, l) }
export const cameBack = (): boolean => { const back = sessionStorage.getItem('open') === 'settings'; sessionStorage.removeItem('open'); return back }

/** The campaign guide: says exactly which lines of the game's log are read, because the player has to know that before turning it on. */
function GuideOption({ ds, on, state, set }: { ds: Dataset; on: boolean; state: GuideState; set: (on: boolean) => void }) {
  const [bad, setBad] = useState<string | null>(null), [over, setOver] = useState(false), old = ds.guide ? oldAreas(ds.guide) : []
  return <>
    <Toggle on={on} name={T('Show the guide in the campaign', "Campaign'de rehberi göster")} hint={T('A small window says what to do in the area you are in. For this the app reads three kinds of lines from the log the game writes: the area, your passive points and the login.', 'Küçük bir pencere, bulunduğun bölgede ne yapacağını söyler. Bunun için oyunun yazdığı günlükten üç tür satır okunur: bölge, passive puanların ve oyuna giriş.')}
      more={T("The login is how it notices another character. Chat, names and everything else in the log are ignored, nothing is sent and no key is pressed. Only how far each character is stays, on this PC, without its name.", 'Karakter değiştirdiğini giriş satırından anlar. Sohbet, adlar ve günlüğün geri kalanı kullanılmaz, hiçbir şey gönderilmez, tuşa basılmaz. Yalnızca her karakterin nerede kaldığı durur, o da bu bilgisayarda ve adsız.')} set={set} />
    {on && <div class="keyrow sub"><span class="text"><small class={bad || state === 'missing' ? 'warn' : ''}>{bad ?? (state === 'missing' ? T("The game's log wasn't found. Pick Client.txt in the “logs” folder of Path of Exile 2.", 'Oyunun günlüğü bulunamadı. Path of Exile 2 klasöründeki “logs” içinden Client.txt dosyasını seç.') : over ? T('The guide starts over from the area you are in.', 'Rehber bulunduğun bölgeden yeniden başladı.') : T("The game's log was found. Every character has its own progress; a new one starts from the beginning.", 'Oyunun günlüğü bulundu. Her karakterin ilerlemesi ayrı tutulur, yeni karakter baştan başlar.'))}</small></span>
      {state === 'missing' ? <button class="chip" onClick={() => void window.helper.pickLog().then(setBad)}>{T('Pick the file', 'Dosyayı seç')}</button> : <button class="chip" title={T('Clears the ticks of the character you are playing. The others keep theirs', 'Oynadığın karakterin işaretlerini siler. Öbür karakterlerinki kalır')} onClick={() => { startOver(); setOver(true) }}>{T('Start over', 'Baştan başla')}</button>}</div>}
    {on && <div class="keyrow sub"><span class="text"><small class={old.length ? 'warn' : ''}>{old.length ? T(`The last patch changed these areas, and their steps haven't been rewritten yet: ${old.join(', ')}.`, `Son yama bu bölgeleri değiştirdi, adımları henüz yeniden yazılmadı: ${old.join(', ')}.`) : T(`Compared with game version ${ds.gameVersion}: no area has changed since the steps were written. New data comes in on its own every hour.`, `Oyunun ${ds.gameVersion} sürümüyle karşılaştırıldı: adımlar yazıldığından beri değişen bölge yok. Yeni veri her saat kendiliğinden gelir.`)}</small></span><button class="chip" onClick={() => window.helper.checkData()}>{T('Check now', 'Denetle')}</button></div>}
  </>
}

/** What a price check starts with. On the price screen it can be changed for one item. */
const MARGINS = (): [string, string][] => [['0', T('Exact values', 'Birebir')], ...['10', '20', '30', '50'].map((n): [string, string] => [n, T(`Up to ${n}% lower`, `%${n} düşük olabilir`)])]
function StartOption() {
  const [margin, setMargin] = useState(() => readSaved().margin), name = T('How a price check starts', 'Fiyat araması nasıl başlasın')
  return <Setting name={name} hint={T('For every new item. You can still change it on the price screen, for that item only.', 'Her yeni item için. Fiyat ekranında yalnızca o item için değiştirebilirsin.')} more={T("Exact looks for at least the values of your item. A lower limit finds more listings, but worse ones too: a +2 to a level can then find +1.", 'Birebir, en az itemindeki değerleri arar. Sınırı düşürürsen daha çok ilan çıkar ama daha kötüleri de gelir: +2 level ararken +1 çıkabilir.')}><Menu name={name} value={String(margin)} list={MARGINS()} on={(v) => setMargin(writeSaved({ margin: Number(v) }).margin)} /></Setting>
}

/** The two looks of the price page. */
function ViewOption() {
  const [view, setView] = useState<Look>(() => readSaved().view ?? 'full'), name = T('Look of the price page', 'Fiyat sayfasının görünümü')
  return <Setting name={name} hint={VIEWS().find(([v]) => v === view)![2]} more={T('The search itself is the same in both, and so are the limits. In the simple view the other filters are behind “More filters”, and a click on a price opens the listing.', 'Aramanın kendisi ve sınırlar ikisinde de aynı. Basit görünümde kalan filtreler “Öbür filtreler” düğmesinde durur, bir fiyata tıklayınca ilan açılır.')}><Menu name={name} value={view} list={VIEWS().map(([v, n]) => [v, n] as const)} on={(v) => { writeSaved({ view: v }); setView(v) }} /></Setting>
}

/** The mods the player always switches on or off, which the price screen does for them. */
function HabitsOption() {
  const [on, setOn] = useState(keepsHabits), [n, setN] = useState(() => Object.values(habitsNow()).filter((h) => h.n >= AFTER).length)
  return <>
    <Toggle on={on} name={T('Remember my picks', 'Seçtiklerimi hatırla')} hint={T('Switch the same mod on or off on two items of a kind, and the price screen does it for you from then on.', 'Aynı tür iki itemde aynı modu açar ya da kapatırsan fiyat ekranı bundan sonra onu senin yerine yapar.')} more={T('Only this PC knows about it, and it never starts a search by itself.', 'Bunu yalnızca bu bilgisayar bilir, kendiliğinden arama başlatmaz.')} set={(v) => { setHabits(v); setOn(v); setN(0) }} />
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
        <Section name={T('Language and text', 'Dil ve yazı')}>
          <Setting name={T('App language', 'Uygulamanın dili')} hint={T('Buttons, explanations and settings.', 'Düğmeler, açıklamalar ve ayarlar.')}><Menu name={T('App language', 'Uygulamanın dili')} value={options.lang} list={LANGS} on={speak('lang')} /></Setting>
          <Setting name={T('Language of the game terms', 'Oyun terimlerinin dili')} hint={T('Mods, item names and currency.', 'Modlar, item adları ve currencyler.')} more={T('Words like Prefix and Suffix too. Point at a Turkish one to see the English. The trade site is always searched in English.', 'Prefix ve Suffix gibi terimler de. Türkçe seçersen üstüne gelince İngilizcesi çıkar. Pazar araması her zaman İngilizce yapılır.')}><Menu name={T('Language of the game terms', 'Oyun terimlerinin dili')} value={options.terms} list={LANGS} on={speak('terms')} /></Setting>
          <Setting name={T('Text size', 'Yazı boyutu')} hint={T('For this window and the small ones next to it. The window gets wider with the text.', 'Bu pencere ve yanındaki küçükler için. Pencere de yazıyla birlikte genişler.')} more={T("The labels on top of the game and the campaign guide keep their size.", 'Oyunun üstündeki etiketler ve campaign rehberi aynı boyda kalır.')}><Menu name={T('Text size', 'Yazı boyutu')} value={options.textSize} list={TEXT_SIZES()} on={(v) => window.helper.setOption('textSize', v)} /></Setting>
        </Section>
        <Section name={T('Window', 'Pencere')}>
          <Setting name={T('When you click back into the game', 'Oyuna tıklayınca')} hint={T('Your key brings the window back the way it was.', 'Tuşun pencereyi bıraktığın gibi geri getirir.')} more={T('What you follow in the game can stay open: a crafting plan, your army, your temple, Runeshape rewards and the stash search.', 'Oyunda takip ettiklerin açık kalabilir: craft planı, ordun, tapınağın, Runeshape ödülleri ve stash araması.')}><Menu name={T('When you click back into the game', 'Oyuna tıklayınca')} value={options.clickAway} list={CLICK_AWAY()} on={(v) => window.helper.setOption('clickAway', v)} /></Setting>
          {options.autoStart !== null && <Toggle on={options.autoStart} name={T('Start with Windows', 'Windows açılınca başlat')} hint={T('It waits in the tray next to the clock.', 'Pencere açılmaz, saatin yanındaki simgede bekler.')} set={set('autoStart')} />}
          {options.selfUpdate !== null && <Toggle on={options.selfUpdate} name={T('Install new versions by itself', 'Yeni sürümleri kendiliğinden kur')} hint={T('Only while the game is closed. Your settings stay.', 'Yalnızca oyun kapalıyken. Ayarların kalır.')} more={T('It takes about 15 seconds. When this is off, the window still tells you about a new version, but you can skip it for now.', 'Yaklaşık 15 saniye sürer. Kapalıyken pencere yeni sürümü yine haber verir, ama şimdilik geçebilirsin.')} set={set('selfUpdate')} />}
        </Section>
        <Section name={T('Campaign guide', 'Campaign rehberi')}><GuideOption ds={ds} on={options.guide} state={options.guideState} set={set('guide')} /></Section></>}
      <Section name={T('Account', 'Hesap')}><Setting name={T("No account is connected, and you don't need one", 'Hesap bağlı değil, bağlaman da gerekmiyor')} hint={T('This app never asks for your Path of Exile password, email or cookies.', 'Bu uygulama senden hiçbir zaman Path of Exile şifresi, e-postası veya çerezi istemez.')}
        more={T("A program that does ask for them puts your account at risk. The only allowed way to connect an account is the official login that GGG gives to apps it has approved, and GGG isn't taking applications for new apps right now. Source: pathofexile.com/developer/docs, last checked 1 January 2027.", "Bunları isteyen bir program hesabını riske atar. Hesabı bağlamanın izinli tek yolu, GGG'nin onayladığı uygulamalara verdiği resmi giriştir. GGG şu anda yeni uygulama başvurusu almıyor. Kaynak: pathofexile.com/developer/docs, son bakış 1 Ocak 2027.")}><button class="chip" onClick={() => open('account')}>{T('Why?', 'Neden?')}</button></Setting>
        <Setting name="Affixsmith Plus+" hint={T('A separate program that works with your account, at your own risk.', 'Hesabınla çalışan ayrı bir program, riski sana ait.')}><button class="chip" onClick={() => open('plus')}>{T('Switch to Plus+', "Plus+'a geç")}</button></Setting></Section>
    </>}
    {page === 'account' && <><h3 class="sub">{T('Why there is no login', 'Neden giriş yok?')}</h3><AccountPage /></>}
    {page === 'plus' && <><h3 class="sub">{T('Switch to Plus+', "Plus+'a geç")}</h3><PlusPage /></>}
    {page === 'prices' && <>
      <Section name={T('Price lists', 'Fiyat listeleri')}>
        <Setting name={T('Your league', 'Oynadığın lig')} hint={T('All prices and searches are for this league.', 'Bütün fiyatlar ve aramalar bu ligden gelir.')} more={T('It stays until you change it here. New leagues are added to the list on their own.', 'Sen buradan değiştirene kadar aynı kalır. Yeni lig açılınca listeye kendiliğinden eklenir.')}><LeagueMenu league={league} /></Setting>
        {options && <Toggle on={options.prices} name={T('Show prices', 'Fiyatları göster')} hint={T("When this is off, no price data is downloaded and the league list isn't updated.", 'Kapalıyken fiyat verisi indirilmez, lig listesi yenilenmez.')} set={set('prices')} />}
      </Section>
      <Section name={T('Price check', 'Fiyat araması')}>
        {options && <Toggle on={options.listings} name={T('Show listings inside the app', 'İlanları uygulamada göster')} hint={T("Uses a service of the trade site that GGG hasn't documented for apps. Low risk, not zero.", 'Pazar sitesinin GGG tarafından uygulamalar için belgelenmemiş servisini kullanır. Riski düşüktür, sıfır değildir.')} more={T('When this is off, searches only open on the site.', 'Kapalıyken aramalar yalnızca sitede açılır.')} set={set('listings')} />}
        <ViewOption />
        <StartOption />
        <HabitsOption />
      </Section>
    </>}
    {page === 'keys' && <KeysPanel state={keys} copies={options?.pressCopy !== false}>{options && <>
      <Section name={T('What the price key does', 'Fiyat tuşu ne yapsın')}>
        <Toggle on={options.keySearch} name={T('Search right away', 'Hemen arasın')} hint={T('One press opens the item and searches.', 'Tek basışta itemi açar ve arar.')} more={T('It searches with the mods the app picked. When this is off, the key only opens the item, and you start the search with Check price.', 'Uygulamanın işaretlediği modlarla arar. Kapalıyken tuş yalnızca itemi açar, aramayı “Fiyatına bak” ile sen başlatırsın.')} set={set('keySearch')} />
        <Toggle on={options.pressCopy} name={T('Copy the item itself', 'Itemi kendisi kopyalasın')} hint={T("You hold Ctrl or Alt, and the app adds the rest of the game's copy key once. It never clicks.", "Ctrl'yi veya Alt'ı sen tutarsın, uygulama oyunun kopyalama tuşunun kalanını bir kez ekler. Hiç tıklamaz.")} more={T("It adds Alt+C or Ctrl+C. With Ctrl: let go of it before you click, because Ctrl+click buys in a shop and moves items in the stash. With Alt: the app lets go of Alt and presses Ctrl, both for a moment. When this is off, copy the item with Ctrl+Alt+C first.", "Alt+C ya da Ctrl+C ekler. Ctrl'li tuşta tıklamadan önce Ctrl'yi bırak: Ctrl+tık dükkânda satın alır, stashta itemi taşır. Alt'lı tuşta uygulama bir anlığına Alt'ı bırakır ve Ctrl'ye basar. Kapalıyken itemi önce Ctrl+Alt+C ile kopyalaman gerekir.")} set={set('pressCopy')} />
        <Toggle on={options.gemLook} name={T('Read support gems from the screen', "Support gem'leri ekrandan okusun")} hint={T("The game doesn't copy the ones in the Skills window. A press that copies nothing then takes one picture of the game window.", 'Oyun, Skills penceresindekileri kopyalamıyor. Bir şey kopyalanmayan basışta oyun penceresinin tek bir resmi alınır.')} more={T("The gem's name is read on your PC and the picture is thrown away. When this is off, the price key never takes a picture.", "Gem'in adı bilgisayarında okunur ve resim atılır. Kapalıyken fiyat tuşu hiç resim almaz.")} set={set('gemLook')} />
      </Section>
      <Section name={T('When you copy an item', 'Item kopyalayınca')}>
        <Setting name={T('Ctrl+Alt+C opens', 'Ctrl+Alt+C şunu açsın')} hint={T('For a new item.', 'Yeni itemde.')}><Menu name={T('Ctrl+Alt+C opens', 'Ctrl+Alt+C şunu açsın')} value={options.copyThen} list={COPY_THEN()} on={(v) => window.helper.setOption('copyThen', v)} /></Setting>
        <Toggle on={options.openOnCopy} name={T('Ctrl+C opens the window too', 'Ctrl+C de pencereyi açsın')} hint={T('When this is off, the window only opens with its own shortcut or Ctrl+Alt+C.', 'Kapalıyken pencere yalnızca kendi tuşuyla veya Ctrl+Alt+C ile açılır.')} set={set('openOnCopy')} />
      </Section></>}</KeysPanel>}
    {page === 'news' && CHANGELOG.map((r, i) => <section class="release"><h3>{r.version} <small>{r.date}</small>{i === 0 && <em>{T('Installed', 'Yüklü sürüm')}</em>}</h3><ul>{r.items.map((x) => <li>{x}</li>)}</ul></section>)}
  </>
}
