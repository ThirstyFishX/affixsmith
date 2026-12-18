import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, Menu, net, screen, session, shell, Tray } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { UiohookKey, uIOhook } from 'uiohook-napi'
import { registerArtScheme, serveArt } from './art.ts'
import { createCopyListener } from './copy-listener.ts'
import { createUpdater, readData } from './data.ts'
import { isNote } from '../core/bulk.ts'
import { MAX_URL, TRADE_PAGE, buildsUrl, goodLeague, tradeUrl } from '../core/market.ts'
import { DEFAULT_KEYS, caps, isAction, isCopyThen, keyProblem, readKeys, type CopyThen, type Keys } from '../core/keys.ts'
import { createPace, inWords } from '../core/pace.ts'
import type { Offset } from '../core/place.ts'
import { GAME_TITLE, clipboardCounter, foregroundTitle, gameWindow, giveBack, inFront, noteFront, stayInactive } from './foreground.ts'
import { createPrices } from './prices.ts'
import { readPicture } from './reader.ts'
import { createScout } from './scout.ts'
import { createShortcuts } from './shortcuts.ts'
import { createSide } from './side.ts'
import { createTrade } from './trade.ts'
import { createWire } from './wire.ts'
import { createTicket } from '../core/guard.ts'
import { ID, NAME, REPO_URL, userAgent } from '../core/brand.ts'
import { T, isLang, language, locale, setLanguage, type Lang } from '../core/lang.ts'

const DEMO = process.argv.includes('--demo')
/** Geliştirme: `--item=dosya.txt` oyun olmadan o item metnini gösterir. */
const ITEM_FILE = process.argv.find((a) => a.startsWith('--item='))?.slice(7)
const HIDDEN = process.argv.includes('--hidden') // Windows açılışında: pencere açılmadan tepside bekler
const NO_UPDATE = process.argv.includes('--no-update')
const root = app.getAppPath(), ICON = path.join(root, 'dist', 'icon.ico')
let win: BrowserWindow | null = null
let side: ReturnType<typeof createSide> | null = null
let tray: Tray | null = null
let quitting = false

/** Until 0.12 the app had another name, and another folder. It moves over once, with its settings and search counters. */
const OLD_ID = 'poe2-craft-helper'
const home = path.join(app.getPath('appData'), ID), before = path.join(app.getPath('appData'), OLD_ID)
let movedIn = false
if (!fs.existsSync(home) && fs.existsSync(before)) try { fs.renameSync(before, home); movedIn = true } catch { /* still in use: starts with fresh settings */ }
app.setPath('userData', home)

interface Config { bounds?: Electron.Rectangle; /** Karşılaştırma penceresinin sürüklendiği yer. */ side?: Offset; openOnCopy: boolean; /** Ctrl+Alt+C'den sonra açılacak yer. */ copyThen: CopyThen; /** Fiyatlar indirilsin mi. */ prices: boolean; keys: Keys; lang: Lang }
const configFile = () => path.join(app.getPath('userData'), 'config.json')
let config: Config = { openOnCopy: false, copyThen: 'stay', prices: true, keys: { ...DEFAULT_KEYS }, lang: 'en' }
function loadConfig(): void {
  try { const c = JSON.parse(fs.readFileSync(configFile(), 'utf8')); config = { ...config, ...c, copyThen: isCopyThen(c.copyThen) ? c.copyThen : 'stay', keys: readKeys(c.keys), lang: isLang(c.lang) ? c.lang : movedIn ? 'tr' : 'en' } } catch { /* first run */ }
  setLanguage(config.lang)
}
function saveConfig(): void {
  try { fs.writeFileSync(configFile(), JSON.stringify(config)) } catch (e) { console.error('ayar kaydedilemedi', e) }
}

/** Sorun çıkınca bakılacak kısa günlük; her açılışta sıfırlanır. Pano içeriği ve başka pencerelerin adı yazılmaz. */
const logFile = () => path.join(app.getPath('userData'), 'log.txt')
function log(what: string, fresh = false): void {
  const line = `${new Date().toLocaleTimeString(locale())} ${what}\n`
  try { if (fresh) fs.writeFileSync(logFile(), line); else fs.appendFileSync(logFile(), line) } catch { /* günlük yazılamıyorsa uygulama yine çalışsın */ }
}

/** Kayıtlı konum artık bir ekranda değilse (monitör çıkarıldıysa) sağ kenara döner. */
function startBounds(): Electron.Rectangle {
  const b = config.bounds
  if (b && screen.getAllDisplays().some(({ workArea: w }) => b.x < w.x + w.width - 80 && b.x + b.width > w.x + 80 && b.y >= w.y - 10 && b.y < w.y + w.height - 80)) return b
  const w = screen.getPrimaryDisplay().workArea
  const height = Math.min(960, w.height - 80)
  return { x: w.x + w.width - 500, y: w.y + Math.round((w.height - height) / 2), width: 480, height }
}

/** Pencerelerimiz oyunun üstünde durur ama tıklanınca klavyeyi almaz. */
function quiet(w: BrowserWindow): void {
  w.setAlwaysOnTop(true, 'screen-saver')
  stayInactive(w.getNativeWindowHandle())
}

function createWindow(): void {
  win = new BrowserWindow({
    ...startBounds(), minWidth: 400, minHeight: 420, frame: false, show: false, skipTaskbar: true, backgroundColor: '#100d0a', title: NAME, icon: ICON,
    webPreferences: { preload: path.join(root, 'dist', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, v8CacheOptions: 'none' },
  })
  quiet(win)
  side = createSide(win, { quiet, saved: () => config.side, save: (o) => { config.side = o; saveConfig() }, release: () => { if (selfFront()) giveBack() } })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  const remember = () => { if (!win) return; config.bounds = win.getBounds(); saveConfig(); if (!usingKeyboard) typing(false) } // sürüklemek klavyeyi alır
  win.on('moved', remember)
  win.on('resized', remember)
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); conceal() } })
  void win.loadFile(path.join(root, 'dist', 'index.html'))
}

/**
 * Pencere tıklanınca klavyeyi almaz, oyun önde kalır; böylece sonraki Ctrl+Alt+C oyuna gider. Klavye yalnızca bir yazı kutusu
 * kullanılırken veya yeni tuş seçilirken alınır. Oyunun penceresine hiçbir çağrı yapılmaz.
 */
let usingKeyboard = false
const selfFront = (): boolean => !!win && (inFront(win.getNativeWindowHandle()) || !!side?.front())
const seeFront = () => noteFront([win?.getNativeWindowHandle(), side?.handle()])
/** Klavye bizdeyken gizlenirse önce oyuna geri verilir. */
function conceal(): void { if (usingKeyboard || selfFront()) typing(false); win?.hide() }
function typing(on: boolean): void {
  usingKeyboard = on
  if (!win || selfFront() === on) return
  if (on) { seeFront(); win.focus(); setTimeout(() => { if (usingKeyboard && !selfFront()) log('klavye alınamadı') }, 300) } else { if (!giveBack()) win.blur(); setTimeout(() => log(`klavye bırakıldı, ${foregroundTitle() === GAME_TITLE ? 'oyun önde' : 'oyun önde değil'}`), 300) }
}
/** Oyunun odağını almadan gösterir. */
const reveal = () => { if (win && !win.isVisible()) win.showInactive() }
const toggle = () => { if (win?.isVisible()) conceal(); else reveal() }
/** Yeni item çizilmeden pencere açılmaz; açılsa bir an için eski item görünürdü. */
let drawing = false
function revealDrawn(): void { if (!drawing || win?.isVisible()) reveal(); else setTimeout(reveal, 250) }

const readText = async () => (await clipboard.readText()).slice(0, 20_000)

/**
 * "Sitede aç": resmi arama sayfasını kullanıcının kendi tarayıcısında açar. Adres burada kurulur; pencereden hazır adres
 * kabul edilmez. İlanları uygulama içinde listeleyen kısım trade.ts'tedir.
 */
const pace = createPace(Date.now)
async function openTrade(league: unknown, query: unknown): Promise<string | null> {
  if (!goodLeague(league)) return 'Lig adı geçersiz.'
  let url = `${TRADE_PAGE}${encodeURIComponent(league.trim())}`
  if (query !== null) {
    try { url = tradeUrl(league, JSON.parse(String(query))) } catch { return 'Arama hazırlanamadı.' }
  }
  if (!url.startsWith(TRADE_PAGE) || url.length > MAX_URL + 40) return 'Adres tarayıcı için fazla uzun. Birkaç filtreyi kapat.'
  const left = pace.take()
  if (left) return `Çok sık arama yapıldı. Site seni bekletmesin diye açmadım; ${inWords(left)} sonra yeniden bas.`
  try { await shell.openExternal(url); return null } catch { return 'Tarayıcı açılamadı.' }
}

/** Ayarlar sayfasıyla tepsi menüsünün ortak seçenekleri. */
const options = () => ({ prices: config.prices, openOnCopy: config.openOnCopy, copyThen: config.copyThen, lang: language(), autoStart: app.isPackaged ? app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin : null })
let setOption: (name: unknown, on: unknown) => void = () => {}

function createTray(checkData: () => void): () => void {
  tray = new Tray(ICON)
  tray.setToolTip(NAME)
  const menu = () => tray!.setContextMenu(Menu.buildFromTemplate([
    { label: `Göster / gizle${config.keys.toggle ?? config.keys.open ? ` (${caps((config.keys.toggle ?? config.keys.open)!).join('+')})` : ''}`, click: toggle },
    { label: 'Ayarlar', click: () => { win?.webContents.send('action', 'settings'); reveal() } },
    { label: 'Ctrl+C ile otomatik aç', type: 'checkbox', checked: config.openOnCopy, click: (i) => setOption('openOnCopy', i.checked) },
    { label: 'Fiyatları göster', type: 'checkbox', checked: config.prices, click: (i) => setOption('prices', i.checked) },
    { label: 'Windows açılınca başlat', type: 'checkbox', enabled: app.isPackaged, checked: options().autoStart === true, click: (i) => setOption('autoStart', i.checked) },
    { type: 'separator' },
    { label: 'Veriyi şimdi güncelle', click: () => { checkData(); reveal() } },
    { label: 'Günlük klasörünü aç', click: () => void shell.openPath(app.getPath('userData')) },
    { type: 'separator' },
    { label: 'Çıkış', click: () => { quitting = true; app.quit() } },
  ]))
  menu()
  tray.on('click', toggle)
  return menu
}

// Pencere durağan metin ve küçük resimlerden oluşur: ekran kartı kullanılmaz, oyuna kalır. Tarayıcı önbelleklerine de gerek yok;
// veri, fiyat ve resimler kendi klasörlerinde zaten saklanıyor.
app.disableHardwareAcceleration()
app.commandLine.appendSwitch('disable-http-cache')
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
/** Eski sürümlerin bıraktığı, artık kullanılmayan Chromium önbellekleri; yalnızca adı burada yazanlar silinir. */
const LEFTOVER = ['Cache', 'Code Cache', 'GPUCache', 'GrShaderCache', 'ShaderCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GPUPersistentCache']
function dropLeftovers(): void {
  for (const n of LEFTOVER) try { fs.rmSync(path.join(app.getPath('userData'), n), { recursive: true, force: true }) } catch { /* kullanımdaysa sonraki açılışta */ }
}

registerArtScheme()
if (!app.requestSingleInstanceLock()) app.quit()
else {
  dropLeftovers()
  app.on('second-instance', reveal)
  app.on('before-quit', () => { quitting = true })
  app.on('will-quit', () => { globalShortcut.unregisterAll(); uIOhook.stop() })
  app.on('window-all-closed', () => { /* tepside çalışmaya devam eder */ })

  void app.whenReady().then(() => {
    loadConfig()
    log(`sürüm ${app.getVersion()} başladı`, true)
    // Bilgisayarın saati değişse de ilerleyen saat: sınırlar saati oynatınca açılmaz
    const t0 = Date.now() - performance.now(), steady = () => t0 + performance.now()
    const wire = createWire({ fetch: (url, init) => net.fetch(url, init), now: steady, log })
    // Pencerenin kendisi internete hiç çıkamaz; bütün istekler wire'dan geçer
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (r, done) => done({ cancel: r.webContentsId !== undefined }))
    // Ekran resmi izni: yalnızca Runeshape tuşuna basılınca, o basış için bir kez. Kamera, mikrofon, konum gibi bütün izinler kapalıdır
    const shot = createTicket(steady, 3000)
    let shooting = false
    session.defaultSession.setPermissionRequestHandler((wc, what, done) => done(what === 'display-capture' && wc === win?.webContents && shot.take()))
    session.defaultSession.setPermissionCheckHandler(() => false)
    /** Penceredeki gerçek tıklama veya tuş basışı; basılı tutma tekrarı sayılmaz. */
    const ticket = createTicket(steady)
    const pressed = (i: Electron.InputEvent) => i.type === 'mouseDown' || ((i.type === 'keyDown' || i.type === 'rawKeyDown') && !i.modifiers?.some((x) => x.toLowerCase() === 'isautorepeat'))
    const agent = userAgent(app.getVersion())
    serveArt((url, init) => wire(url, { ...init, headers: { 'User-Agent': agent } }))
    const updater = createUpdater({
      send: (url, init) => wire(url, { ...init, headers: { 'User-Agent': agent } }),
      log,
      onState: (s) => { if (!quitting) win?.webContents.send('data-state', s) },
      onNewData: () => { if (!quitting) win?.webContents.send('data-changed') },
    })
    const prices = createPrices({
      dir: path.join(app.getPath('userData'), 'prices'),
      // no-store: sunucu 404'e bile bir yıllık önbellek süresi veriyor; saklamayı prices.ts yapıyor
      fetch: (url) => wire(url, { signal: AbortSignal.timeout(30_000), cache: 'no-store', headers: { 'User-Agent': agent } }),
      now: Date.now,
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
      log,
      onChange: () => { if (!quitting) win?.webContents.send('prices-changed') },
    })
    const scout = createScout({
      file: path.join(app.getPath('userData'), 'market-prices.json'),
      fetch: (url) => wire(url, { signal: AbortSignal.timeout(30_000), cache: 'no-store', headers: { 'User-Agent': agent } }),
      now: Date.now,
      log,
      onChange: () => { if (!quitting) win?.webContents.send('prices-changed') },
    })
    scout.enable(config.prices)
    const trade = createTrade({
      file: path.join(app.getPath('userData'), 'trade-limit.json'),
      fetch: (url, init) => wire(url, { ...init, signal: AbortSignal.timeout(15_000), cache: 'no-store' as const, headers: { Accept: 'application/json', 'User-Agent': agent, ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }) } }),
      now: steady,
      gesture: ticket.take,
      log,
      onState: (s) => { if (!quitting) win?.webContents.send('trade-state', s) },
    })
    ipcMain.handle('trade-state', trade.state)
    ipcMain.handle('trade-search', (_e, league: unknown, query: unknown) => trade.search(league, query))
    ipcMain.handle('trade-bulk', (_e, league: unknown, code: unknown) => trade.bulk(league, code))
    ipcMain.handle('trade-more', (_e, no: unknown) => trade.more(no))
    ipcMain.on('trade-open', (_e, no: unknown) => { const url = trade.page(no); if (url && !pace.take()) void shell.openExternal(url).catch(() => {}) })
    ipcMain.on('copy', (_e, text: unknown) => { if (typeof text === 'string' && (text.startsWith('@') || isNote(text))) { clipboard.writeText(text.slice(0, 500)); listener.skip() } }) // satıcı mesajı veya fiyat notu, kullanıcı düğmeye basınca; oyuna yapıştıran yine kullanıcıdır
    ipcMain.handle('prices', (_e, league: unknown) => prices.book(String(league)))
    ipcMain.handle('market-prices', (_e, league: unknown) => (NO_UPDATE ? null : scout.book(String(league))))
    ipcMain.handle('price-days', (_e, league: unknown, id: unknown) => (NO_UPDATE ? null : scout.days(league, id)))
    ipcMain.handle('data', readData)
    ipcMain.handle('data-state', updater.state)
    ipcMain.on('check-data', updater.check)
    ipcMain.handle('read-clipboard', readText) // yalnızca penceredeki düğmeye basılınca
    ipcMain.handle('open-trade', (_e, league: unknown, query: unknown) => openTrade(league, query))
    ipcMain.on('planner', (_e, how: unknown) => log(`craft planı: ${String(how).slice(0, 80)}`))
    ipcMain.on('open-repo', (_e, page: unknown) => void shell.openExternal(page === 'releases' ? `${REPO_URL}/releases/latest` : REPO_URL).catch(() => {}))
    ipcMain.on('lang', (e) => { e.returnValue = language() })
    ipcMain.on('open-builds', (_e, league: unknown) => void shell.openExternal(buildsUrl(String(league).slice(0, 60))).catch(() => {}))
    ipcMain.on('hide', conceal)
    ipcMain.on('side-size', (_e, height: unknown) => side?.fit(height))
    ipcMain.on('item-shown', () => { if (config.openOnCopy || drawing) reveal(); drawing = false })
    createWindow()
    win!.webContents.on('input-event', (_e, i) => { if (pressed(i)) ticket.give() })
    const redrawTray = createTray(updater.check)
    setOption = (name, on) => {
      if (name === 'lang' && isLang(on)) { config.lang = on; setLanguage(on); saveConfig(); redrawTray(); win?.webContents.reload(); return } // the window starts over in the new language
      if (name === 'copyThen' && isCopyThen(on)) config.copyThen = on
      else if (typeof on !== 'boolean') return
      else if (name === 'autoStart' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] })
      else if (name === 'prices') { config.prices = on; prices.enable(on); scout.enable(on) }
      else if (name === 'openOnCopy') config.openOnCopy = on
      else return
      saveConfig(); redrawTray(); win?.webContents.send('keys-changed')
    }
    ipcMain.handle('options', options)
    ipcMain.on('set-option', (_e, name: unknown, on: unknown) => setOption(name, on))
    if (!NO_UPDATE) { updater.start(); prices.start(config.prices) }

    const listener = createCopyListener({
      keyC: UiohookKey.C,
      isGameFront: () => foregroundTitle() === GAME_TITLE,
      isSelfFront: () => selfFront(),
      counter: clipboardCounter,
      readText,
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => performance.now(),
      altCOpens: () => config.keys.open === 'Alt+C',
      onItemText: (text, asked, then) => { if (then === 'search') ticket.give(); drawing = asked; win?.webContents.send('item-text', text, asked, then) },
      onAction: (a) => { if (a === 'search') ticket.give(); win?.webContents.send('action', a) },
      onShoot: () => {
        const id = shooting ? null : gameWindow()
        if (!id || !win) return
        shooting = true; shot.give(); win.webContents.send('shoot', `window:${id}:0`)
        setTimeout(() => { shooting = false }, 20_000)
      },
      onMissed: (why) => win?.webContents.send('missed', why),
      release: () => typing(false),
      isVisible: () => win?.isVisible() ?? false,
      openOnCopy: () => config.openOnCopy,
      copyThen: () => (config.copyThen === 'stay' ? null : config.copyThen),
      open: revealDrawn,
      hide: conceal,
      log,
    })
    const shortcuts = createShortcuts({
      front: () => foregroundTitle() === GAME_TITLE || selfFront(),
      register: (keys, press) => { try { return globalShortcut.register(keys, press) } catch { return false } },
      unregister: (keys) => globalShortcut.unregister(keys),
      press: (a) => void listener.press(a),
      log,
      onTaken: () => { if (!quitting) win?.webContents.send('keys-changed') },
    }, config.keys)
    const watch = setInterval(() => { seeFront(); shortcuts.tick() }, 500)
    app.on('before-quit', () => clearInterval(watch)) // kapanan pencereye sorulmasın
    const useKeys = (keys: Keys) => { config.keys = keys; saveConfig(); shortcuts.set(keys); redrawTray(); win?.webContents.send('keys-changed') }
    ipcMain.handle('read-picture', async (_e, picture: unknown) => {
      if (!shooting) return { error: 'istenmedi' }
      reveal() // resim alındı, pencere artık üstüne gelebilir
      const r = picture === null ? { error: 'resim alınamadı' } : await readPicture(path.join(root, 'dist', 'ocr-worker.cjs'), path.join(root, 'dist', 'ocr'), picture)
      shooting = false
      log(`runeshape: ${'lines' in r ? `${r.lines.length} satır okundu` : r.error}`)
      return r
    })
    ipcMain.on('typing', (_e, on: unknown) => typing(on === true))
    ipcMain.handle('keys', shortcuts.state)
    ipcMain.handle('set-key', (_e, action: unknown, keys: unknown): string | null => {
      if (!isAction(action) || (keys !== null && typeof keys !== 'string')) return 'Tuş kaydedilemedi.'
      const { [action]: _old, ...rest } = config.keys, bad = keys === null ? null : keyProblem(keys, action, rest)
      if (!bad) useKeys(keys === null ? rest : { ...rest, [action]: keys })
      return bad
    })
    ipcMain.on('reset-keys', () => useKeys({ ...DEFAULT_KEYS }))
    ipcMain.on('pause-keys', (_e, on: unknown) => { shortcuts.pause(on === true); typing(on === true) })
    win!.on('blur', () => shortcuts.pause(false))
    win!.on('show', () => void scout.refresh()) // pencere açılınca yeni fiyat var mı bakılır
    uIOhook.on('keydown', (e) => { if (!shortcuts.paused()) void listener.keydown(e) })
    uIOhook.on('keyup', (e) => listener.keyup(e))
    try {
      uIOhook.start()
      log('kısayol dinleyicisi çalışıyor')
    } catch (e) {
      log(`kısayol dinleyicisi başlamadı: ${String(e)}`)
      dialog.showErrorBox(NAME, 'Kısayollar çalışmayacak: klavye dinleyicisi başlatılamadı. Item için penceredeki "Panodaki itemi oku" düğmesini kullanabilirsin.')
    }

    // İlk açılışta pencere görünür; kullanıcı uygulamanın çalıştığını ve kısayolu görsün.
    win!.once('ready-to-show', () => { if (!HIDDEN) reveal(); if (DEMO) win?.webContents.send('demo'); if (ITEM_FILE) { const text = fs.readFileSync(ITEM_FILE, 'utf8'); setTimeout(() => win?.webContents.send('item-text', text, true), 600) } })
  })
}
