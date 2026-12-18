import { CHANGELOG } from './changelog.ts'
import { KeysPanel, type KeyState } from './keys.tsx'
import { useState } from 'preact/hooks'
import { COPY_THEN, type CopyThen } from '../core/keys.ts'
import { LeagueBar, type League } from './league.tsx'
import { readSaved, writeSaved } from './market.tsx'
import { Back, Menu } from './parts.tsx'
import { LANGS, T, type Lang } from '../core/lang.ts'

export interface Options { /** Fiyatlar indirilsin ve gösterilsin. */ prices: boolean; /** Ctrl+C ile pencere kendiliğinden açılsın. */ openOnCopy: boolean; lang: Lang; /** Ctrl+Alt+C'den sonra açılacak yer. */ copyThen: CopyThen; /** Windows açılınca başlasın; paketlenmemiş çalıştırmada null. */ autoStart: boolean | null }
export type Page = 'general' | 'keys' | 'account' | 'news'
const PAGES: [Page, string][] = [['general', 'Genel'], ['keys', 'Tuşlar'], ['account', 'Hesap'], ['news', 'Yenilikler']]
export const LATEST = CHANGELOG[0]!.version
/** Bu sürümün notlarına henüz bakılmadı. */
export const hasNews = (): boolean => localStorage.getItem('seen-version') !== LATEST

const Toggle = ({ on, name, hint, set }: { on: boolean; name: string; hint: string; set: (on: boolean) => void }) => <button class="keyrow option" role="switch" aria-checked={on} onClick={() => set(!on)}>
  <span class="text"><b>{name}</b><small>{hint}</small></span><i class={`switch ${on ? 'on' : ''}`} /></button>

export function SettingsPanel({ page, setPage, keys, options, league, back }: { page: Page; setPage: (p: Page) => void; keys: KeyState; options: Options | null; league: League; back: () => void }) {
  const [compare, setCompare] = useState(() => readSaved().compare), unread = hasNews(), open = (p: Page) => { if (p === 'news') localStorage.setItem('seen-version', LATEST); setPage(p) }, set = (name: keyof Options) => (on: boolean) => window.helper.setOption(name, on)
  return <>
    <Back on={back} />
    <h2>Ayarlar</h2>
    <div class="pages" role="tablist">{PAGES.map(([p, name]) => <button role="tab" aria-selected={page === p} class={page === p ? 'on' : ''} onClick={() => open(p)}>{name}{p === 'news' && unread && <i class="dot" title="Yeni sürümün notları" />}</button>)}</div>
    {page === 'general' && <>
      {options && <div class="keyrow tall"><span class="text"><b>{T('Language', 'Dil')}</b><small>{T('Game terms stay in English in both.', 'Oyun terimleri ikisinde de İngilizce kalır.')}</small></span><Menu name={T('Language', 'Dil')} value={options.lang} list={LANGS} on={(v) => window.helper.setOption('lang', v)} /></div>}
      <div class="keyrow tall"><span class="text"><b>Oynadığın lig</b><small>Bütün fiyatlar ve aramalar bu ligden gelir. Yeni lig açılınca listeye kendiliğinden eklenir.</small></span><LeagueBar league={league} title="" /></div>
      {options && <>
        <Toggle on={options.prices} name="Fiyatları göster" hint="Kapalıyken fiyat verisi indirilmez, lig listesi yenilenmez." set={set('prices')} />
        <div class="keyrow tall"><span class="text"><b>Ctrl+Alt+C yeni item getirince</b><small>Tek basışta fiyat bakmak için “ilanları da ara”yı seç. Her yeni item bir arama hakkı harcar.</small></span><Menu name="Ctrl+Alt+C yeni item getirince" value={options.copyThen} list={COPY_THEN} on={(v) => window.helper.setOption('copyThen', v)} /></div>
        <Toggle on={options.openOnCopy} name="Ctrl+C ile pencereyi aç" hint="Kapalıyken pencere yalnızca kendi tuşuyla veya Ctrl+Alt+C ile açılır." set={set('openOnCopy')} />
        <Toggle on={compare} name="Karşılaştırma penceresi" hint="İlana bakarken yanında kendi itemin de açılır. Kapalıyken yalnızca ilandaki item görünür." set={(on) => { writeSaved({ compare: on }); setCompare(on) }} />
        {options.autoStart !== null && <Toggle on={options.autoStart} name="Windows açılınca başlat" hint="Pencere açılmadan, saatin yanındaki simgede bekler." set={set('autoStart')} />}</>}
    </>}
    {page === 'keys' && <KeysPanel state={keys} />}
    {page === 'account' && <div class="prose">
      <p><b>Hesap bağlı değil, bağlanması da gerekmiyor.</b> Item, fiyat ve craft bölümlerinin hepsi girişsiz çalışır.</p>
      <p>Hesabı bağlamanın izinli tek yolu, GGG'nin onayladığı uygulamalara verdiği resmi giriştir. GGG şu anda yeni uygulama başvurusu almıyor, bu yüzden bağlama düğmesi yok.</p>
      <p>Bu uygulama senden hiçbir zaman Path of Exile şifresi, e-postası veya çerezi istemez. Bunları isteyen bir program hesabını riske atar.</p>
      <p class="hint">Kaynak: pathofexile.com/developer/docs, “Registering your Application”. Son bakış 18 Aralık 2026.</p></div>}
    {page === 'news' && CHANGELOG.map((r, i) => <section class="release"><h3>{r.version} <small>{r.date}</small>{i === 0 && <em>Yüklü sürüm</em>}</h3><ul>{r.items.map((x) => <li>{x}</li>)}</ul></section>)}
  </>
}
