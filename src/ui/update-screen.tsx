import { T } from '../core/lang.ts'
import type { UpdateGate } from '../core/update-gate.ts'

/** Stands in place of everything else while a new version waits. */
export function UpdateScreen({ gate, own, percent, pressed, failed, go, page, skip }: { gate: UpdateGate; /** The version that is running. */ own: string; percent: number; /** The button was pressed; it installs once it has arrived. */ pressed: boolean; failed: boolean; go: () => void; page: () => void; skip: () => void }) {
  const { version, view } = gate, busy = view === 'starting' || (pressed && !failed), more = !busy && ((failed && view !== 'page') || gate.skip)
  return <div class="scroll"><main class="update"><section>
    <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M24 13v17M16.5 23l7.5 7.5 7.5-7.5M16 35.5h16" /></svg>
    <h2>{view === 'starting' ? T('Installing the update', 'Güncelleme kuruluyor') : T('Update available', 'Güncelleme var')}</h2>
    <div class="from-to"><span><small>{T('You have', 'Sendeki')}</small><b>{own}</b></span><i aria-hidden="true" /><span class="new"><small>{T('New', 'Yeni')}</small><b>{version}</b></span></div>
    {busy ? <>
      <div class="bar"><i class={view === 'getting' ? '' : 'on'} style={{ width: view === 'getting' ? `${percent}%` : '100%' }} /></div>
      <p role="status">{view === 'getting' ? T(`Downloading, ${percent}%. It installs right after.`, `İniyor, %${percent}. İner inmez kurulur.`) : view === 'starting' ? T('The app closes now and opens again in about 15 seconds.', 'Uygulama şimdi kapanır, yaklaşık 15 saniye sonra açılır.') : T('One moment…', 'Bir saniye…')}</p>
    </> : <>
      {failed ? <p class="bad" role="alert">{T("The update couldn't be installed. Check your internet connection and try again.", 'Güncelleme kurulamadı. İnternetini denetleyip yeniden dene.')}</p>
        : <p>{view === 'page' ? T("This copy can't update itself. Please download the new version.", 'Bu kopya kendini güncelleyemiyor. Lütfen yeni sürümü indir.') : T('Please start the update to go on.', 'Devam etmek için lütfen güncellemeyi başlat.')}</p>}
      <button class="primary" onClick={view === 'page' ? page : go}>{view === 'page' ? T('Open the download page', 'İndirme sayfasını aç') : failed ? T('Try again', 'Yeniden dene') : T('Update now', 'Şimdi güncelle')}</button>
      <p class="hint">{view === 'page' ? T('With the Setup file, later updates take one click.', 'Setup dosyasını seçersen sonrakiler tek tıkla kurulur.') : T('Takes about 15 seconds, then the app opens again. The game can stay open, and your settings are kept.', 'Yaklaşık 15 saniyede kurulur ve uygulama yeniden açılır. Oyun açık kalabilir, ayarların değişmez.')}</p>
    </>}
    {more && <div class="more">
      {failed && view !== 'page' && <button class="chip" onClick={page}>{T('Download page', 'İndirme sayfası')}</button>}
      {gate.skip && <button class="chip" title={T(`Keeps ${own} until you start the app again`, `Uygulamayı yeniden açana kadar ${own} kalır`)} onClick={skip}>{T('Not now', 'Şimdilik geç')}</button>}
    </div>}
  </section></main></div>
}
