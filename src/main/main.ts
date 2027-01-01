import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, Menu, net, Notification, screen, session, shell, Tray } from 'electron'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { UiohookKey, uIOhook } from 'uiohook-napi'
import { registerArtScheme, serveArt } from './art.ts'
import { createCopyListener } from './copy-listener.ts'
import { createUpdater, readData } from './data.ts'
import { createReader, isTurkishCopy, type GameTurkish } from '../core/from-turkish.ts'
import type { GameNames } from '../core/game-names.ts'
import { buildsUrl, goodLeague } from '../core/market.ts'
import { pageOf } from '../core/pages.ts'
import { MAX_URL, OFFICIAL, TRADE_PAGE, tradeUrl, type Official } from './site.ts'
import { DEFAULT_KEYS, DEFAULT_TOGGLE, PICTURE_KEYS, canCopy, caps, goesWithClick, holdsOf, isAction, isClickAway, isCopyThen, pickKey, readMoved, setSigns, split, upgradeKeys, usesAlt, type ClickAway, type CopyThen, type Keys, type Moved, type Picked } from '../core/keys.ts'
import { createPace, inWords } from '../core/pace.ts'
import type { Offset } from '../core/place.ts'
import type { Places } from '../core/army/panel.ts'
import { GAME_TITLE, boundsOf, clipboardCounter, foregroundTitle, gameOpen, gameWindow, giveBack, inFront, noteFront, stayInactive, titleAt } from './foreground.ts'
import { createGuide, type Spot } from './guide.ts'
import { altWentUp, goHome, holding, letGo, letGoOf, startCopy, tapCopy, unheard, signsOf } from './game-keys.ts'
import { hookCode } from './hook-code.ts'
import { createLabels, pressOf } from './labels.ts'
import { createLootFile } from './loot-file.ts'
import { createPanel } from './panel.ts'
import { createPrices } from './prices.ts'
import { readLines, readPicture, type GameLang } from './reader.ts'
import { reportOf } from './report.ts'
import { saveFile } from './save-file.ts'
import { createScout } from './scout.ts'
import { createShortcuts } from './shortcuts.ts'
import { createSide } from './side.ts'
import { createTrade } from './trade.ts'
import { onClock } from '../core/listings.ts'
import { hop } from './hop.ts'
import { createPlusSetup, plusExe } from './plus-setup.ts'
import { createUpgrade } from './upgrade.ts'
import { createWire, type Send, type Wire } from './wire.ts'
import { createTicket } from '../core/guard.ts'
import { createOpening } from '../core/opening.ts'
import { createStepAside } from '../core/step-aside.ts'
import { LEAST, boxFor, isTextSize, nearestSize, scaleOf, stepSize, type TextSize } from '../core/text-size.ts'
import { APP_ID, ID, NAME, REPO_URL, userAgent } from '../core/brand.ts'
import { T, isLang, language, locale, setLanguage, termsFrom, type Lang } from '../core/lang.ts'

const DEMO = process.argv.includes('--demo')
/** Development: `--item=file.txt` shows that item text without the game. */
const ITEM_FILE = process.argv.find((a) => a.startsWith('--item='))?.slice(7)
const HIDDEN = process.argv.includes('--hidden') || process.argv.includes('--updated') // started with Windows or by the setup of a new version: waits in the tray, no window
const NO_UPDATE = process.argv.includes('--no-update')
const PRINT = process.argv.includes('--print') // says in the terminal what it does; the setup test listens to that
const root = app.getAppPath(), ICON = path.join(root, 'dist', 'icon.ico')
let win: BrowserWindow | null = null
let side: ReturnType<typeof createSide> | null = null, drops: ReturnType<typeof createSide> | null = null
const guide = createGuide({
  quiet, log,
  spot: () => config.guideAt, move: (at) => { config.guideAt = at; saveConfig() }, release: () => { if (selfFront()) giveBack() },
  game: () => { const id = gameWindow(), at = id && boundsOf(id); return at ? screen.screenToDipRect(null, at) : null },
  onEvents: (events) => { if (!quitting) win?.webContents.send('guide', events) }, onState: () => { if (!quitting) win?.webContents.send('keys-changed') },
})
const labels = createLabels({ toDip: (r) => screen.screenToDipRect(null, r), quiet, onTop: () => { for (const w of ownWindows()) w.moveTop() }, onGone: () => { panel.hide(); if (!quitting) win?.webContents.send('labels-gone') }, onTaken: (at) => win?.webContents.send('label-taken', at) })
const panel: ReturnType<typeof createPanel> = createPanel({
  quiet, game: () => labels.game(), awake: () => labels.awake(), saved: () => config.panelAt, save: (kind, at) => { const { [kind]: _old, ...rest } = config.panelAt ?? {}; config.panelAt = at ? { ...rest, [kind]: at } : rest; saveConfig() },
  release: () => { if (selfFront()) giveBack() }, onMoved: (moved) => { if (!quitting) win?.webContents.send('panel-moved', moved) },
})
const loot = createLootFile({ documents: () => app.getPath('documents'), trash: (f) => shell.trashItem(f), now: () => new Date() })
let tray: Tray | null = null
let quitting = false

/** Until 0.12 the app had another name, and another folder. It moves over once, with its settings and search counters. */
const OLD_ID = 'poe2-craft-helper'
const home = path.join(app.getPath('appData'), ID), before = path.join(app.getPath('appData'), OLD_ID)
let movedIn = false
if (!fs.existsSync(home) && fs.existsSync(before)) try { fs.renameSync(before, home); movedIn = true } catch { /* still in use: starts with fresh settings */ }
app.setPath('userData', home)

interface Config { bounds?: Electron.Rectangle; /** Not there yet in the settings of an older version. */ textSize?: TextSize | undefined; /** Where the player's own loot filter is. */ lootFilter?: string; /** What that one was when the app's filter was written, as a short mark. */ lootMark?: string; /** Sounds for it that aren't in the game's folder. */ lootSounds?: string[]; /** The campaign guide, which reads the game's log. Off until the player turns it on. */ guide: boolean; /** Where the guide was dragged to. */ guideAt?: Spot; /** The same for the box with the plan for the army, on each screen of the game. */ panelAt?: Places; /** The game's log, if the player picked it by hand. */ guideLog?: string; /** Where the window with your own item was dragged to. */ own?: Offset; /** The same for the one with what a boss drops. */ dropsAt?: Offset; openOnCopy: boolean; /** The price key copies the item under the mouse itself (game-keys.ts). */ pressCopy: boolean; /** The price key also starts the search. On until the player turns it off. */ keySearch: boolean; /** When the game copies nothing, the price key looks for the name of a support gem on the screen. Off until the player turns it on: without that no price key takes a picture. */ gemLook: boolean; /** The player has picked a price key with Alt in the settings, where it says that the app presses Ctrl for it. Without this it never does. */ altCopy: boolean; /** Shortcuts that changed with an update, until the player has read that. */ moved: Moved[]; /** What opens after Ctrl+Alt+C. */ copyThen: CopyThen; /** What a click back into the game does to the window. */ clickAway: ClickAway; /** Download prices or not. */ prices: boolean; /** Listings inside the app: the user is asked before the first search. */ listings: boolean; /** New versions install themselves. */ selfUpdate: boolean; keys: Keys; lang: Lang; /** Language of the names, lines and terms of the game; null: the same as the app's. */ terms: Lang | null; /** The language the game itself runs in, as seen on the last item that was copied. */ game: GameLang }
const configFile = () => path.join(app.getPath('userData'), 'config.json')
let config: Config = { guide: false, openOnCopy: false, pressCopy: true, keySearch: true, gemLook: false, altCopy: false, moved: [], copyThen: 'stay', clickAway: 'auto', prices: true, listings: false, selfUpdate: true, keys: { ...DEFAULT_KEYS }, lang: 'en', terms: null, game: 'en' }
/** Did this copy come from the setup, and can it replace its own files? An unpacked zip can't update itself. */
const installed = app.isPackaged && fs.existsSync(path.join(path.dirname(process.execPath), `Uninstall ${NAME}.exe`)) && canWrite(path.dirname(process.execPath))
function canWrite(dir: string): boolean {
  const probe = path.join(dir, `.write-${process.pid}`)
  try { fs.writeFileSync(probe, ''); fs.rmSync(probe); return true } catch { return false }
}
function loadConfig(): void {
  let upgraded = false
  try { const c = JSON.parse(fs.readFileSync(configFile(), 'utf8')); const up = upgradeKeys(c.keys, c.altCopy === true); config = { ...config, ...c, copyThen: isCopyThen(c.copyThen) ? c.copyThen : 'stay', clickAway: isClickAway(c.clickAway) ? c.clickAway : 'auto', textSize: isTextSize(c.textSize) ? c.textSize : undefined, keys: up.keys, moved: [...readMoved(c.moved).filter(([a]) => !up.moved.some(([x]) => x === a)), ...up.moved], pressCopy: c.pressCopy !== false, keySearch: c.keySearch !== false, gemLook: c.gemLook === true, altCopy: c.altCopy === true, guide: c.guide === true, terms: termsFrom(c), game: c.game === 'tr' ? 'tr' : 'en', listings: typeof c.listings === 'boolean' ? c.listings : movedIn, lang: isLang(c.lang) ? c.lang : movedIn ? 'tr' : 'en' }; delete (config as { turkish?: unknown }).turkish; delete (config as { keyset?: unknown }).keyset; upgraded = up.moved.length > 0 } catch { /* first run */ }
  // In the older builds the open key also hid the window; now that takes a key of its own
  if (movedIn && !config.keys.toggle && !Object.values(config.keys).includes(DEFAULT_TOGGLE)) config.keys.toggle = DEFAULT_TOGGLE
  setLanguage(config.lang)
  if (movedIn || upgraded) saveConfig()
}
function saveConfig(): void {
  try { saveFile(configFile(), JSON.stringify(config)) } catch (e) { console.error("couldn't save the settings", e) }
}

/**
 * What the app is doing. The released app keeps no log: only a copy that runs from the source code writes one, for whoever works on it, and it starts
 * over at every launch. Clipboard contents and the names of other windows aren't in it either way.
 */
const logFile = () => path.join(app.getPath('userData'), 'log.txt')
function log(what: string, fresh = false): void {
  if (PRINT) console.log(what)
  if (app.isPackaged) return
  const line = `${new Date().toLocaleTimeString(locale())} ${what}\n`
  try { if (fresh) fs.writeFileSync(logFile(), line); else fs.appendFileSync(logFile(), line) } catch { /* the app keeps working without a log */ }
}

/** If the saved place is no longer on a screen (a monitor was unplugged), it goes back to the right edge. */
function startBounds(): Electron.Rectangle {
  const b = config.bounds
  if (b && screen.getAllDisplays().some(({ workArea: w }) => b.x < w.x + w.width - 80 && b.x + b.width > w.x + 80 && b.y >= w.y - 10 && b.y < w.y + w.height - 80)) return b
  const w = screen.getPrimaryDisplay().workArea
  const height = Math.min(960, w.height - 80)
  return { x: w.x + w.width - 500, y: w.y + Math.round((w.height - height) / 2), width: 480, height }
}

/** Our windows stay above the game but don't take the keyboard when clicked. */
function quiet(w: BrowserWindow): void {
  w.setAlwaysOnTop(true, 'screen-saver')
  stayInactive(w.getNativeWindowHandle())
}

let revived = -Infinity, drawnSoon: NodeJS.Timeout | undefined
/** Nobody gets to see the window before its page is there. */
const opening = createOpening({
  show: () => { if (win && !win.isVisible()) { win.showInactive(); win.moveTop(); if (usingKeyboard) win.focus() /* the page has asked for the keyboard already */ } },
  slow: () => {
    log('the window takes long to open')
    app.setAppUserModelId(APP_ID)
    new Notification({ title: NAME, body: T("Still starting. The window opens by itself as soon as it's ready. This takes longer while the computer is busy or low on memory.", 'Hâlâ açılıyor. Pencere hazır olunca kendiliğinden gelir. Bilgisayar yoğunken ya da bellek azken daha uzun sürer.') }).show()
  },
  later: (f, ms) => void setTimeout(f, ms),
})
const scale = () => scaleOf(config.textSize ?? 'normal')
/** Draws the main window at the chosen size. Every other window is about:blank to the browser and has no size of its own, so nothing is zoomed there. */
const zoom = () => { const s = scale(); win?.setMinimumSize(Math.ceil(LEAST.width * s), Math.ceil(LEAST.height * s)); win?.webContents.setZoomFactor(s) }
function setTextSize(size: TextSize): void {
  const from = scale()
  config.textSize = size
  if (win && from !== scale()) {
    const b = win.getBounds(), to = boxFor(b, screen.getDisplayMatching(b).workArea, from, scale())
    zoom(); win.setBounds(to); config.bounds = to
    side?.scale(scale() / from); drops?.scale(scale() / from)
  }
  saveConfig(); win?.webContents.send('keys-changed')
}
function createWindow(): void {
  win = new BrowserWindow({
    ...startBounds(), minWidth: Math.ceil(LEAST.width * scale()), minHeight: Math.ceil(LEAST.height * scale()), frame: false, show: false, skipTaskbar: true, backgroundColor: '#100d0a', title: NAME, icon: ICON,
    webPreferences: { preload: path.join(root, 'dist', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, v8CacheOptions: 'none' },
  })
  quiet(win)
  const release = () => { if (selfFront()) giveBack() }
  side = createSide(win, { where: 'right', title: () => T('Comparison', 'Karşılaştırma'), quiet, saved: () => config.own, save: (o) => { config.own = o; saveConfig() }, release })
  drops = createSide(win, { where: 'left', title: () => T('Boss drops', "Boss'tan düşenler"), quiet, saved: () => config.dropsAt, save: (o) => { config.dropsAt = o; saveConfig() }, release })
  // The page may open five kinds of windows of its own, all empty and filled by the page itself; nothing else
  const kinds: Record<string, { options: () => Electron.BrowserWindowConstructorOptions; adopt: (w: BrowserWindow) => void } | undefined> = { side, drops, labels, guide, panel }
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    const kind = Object.hasOwn(kinds, frameName) ? kinds[frameName] : undefined
    return url === 'about:blank' && kind ? { action: 'allow', overrideBrowserWindowOptions: kind.options() } : { action: 'deny' }
  })
  win.webContents.on('did-create-window', (w, { frameName }) => {
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    w.webContents.setZoomFactor(1) // what is drawn over the game has to sit exactly on it
    kinds[frameName]?.adopt(w)
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.on('ready-to-show', opening.drawn)
  win.webContents.on('did-finish-load', () => { config.textSize ??= nearestSize(win!.webContents.getZoomFactor()); zoom() })
  win.webContents.on('did-finish-load', () => { drawnSoon = setTimeout(opening.drawn, 300) }) // after a breakdown the other one may not come again
  // If the page itself breaks down, for example because the memory is full, it starts over instead of staying empty: at once, and after that only every 30 seconds
  win.webContents.on('render-process-gone', (_e, { reason }) => {
    if (quitting || reason === 'clean-exit') return
    log(`the window broke down (${reason})`)
    labels.hide()
    const open = opening.gone() || win?.isVisible(), wait = performance.now() - revived < 30_000 ? 30_000 : 500
    clearTimeout(drawnSoon); conceal(); if (open) reveal()
    revived = performance.now() + wait
    setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.reload() }, wait)
  })
  const remember = () => { if (!win) return; config.bounds = win.getBounds(); saveConfig(); if (!usingKeyboard) typing(false) } // dragging takes the keyboard
  win.on('moved', remember)
  win.on('resized', remember)
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); conceal() } })
  void win.loadFile(path.join(root, 'dist', 'index.html'))
}

/**
 * The window doesn't take the keyboard when clicked, the game stays in front; that way the next Ctrl+Alt+C goes to the game. The
 * keyboard is only taken while a text box is in use or a new key is being picked.
 */
let usingKeyboard = false
/** The app's windows that are on the screen, without the labels on top of the game. */
const ownWindows = () => BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed() && w.isVisible() && !labels.owns(w))
const mouseOnOwn = (): boolean => { const p = screen.getCursorScreenPoint(); return ownWindows().some((w) => { const b = w.getBounds(); return p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height }) }
const selfFront = (): boolean => !!win && (inFront(win.getNativeWindowHandle()) || !!side?.front() || !!drops?.front() || guide.front() || panel.front())
const seeFront = () => noteFront([win?.getNativeWindowHandle(), side?.handle(), drops?.handle(), guide.handle(), panel.handle()])
/** If we have the keyboard when hiding, it goes back to the game first. */
function conceal(): void { opening.drop(); if (usingKeyboard || selfFront()) typing(false); win?.hide() }
function typing(on: boolean): void {
  usingKeyboard = on
  if (!win || selfFront() === on) return
  if (on) { seeFront(); win.focus(); setTimeout(() => { if (usingKeyboard && !selfFront()) log("couldn't take the keyboard") }, 300) } else { if (!giveBack()) win.blur(); setTimeout(() => log(`gave the keyboard back, ${foregroundTitle() === GAME_TITLE ? 'the game is in front' : 'the game is not in front'}`), 300) }
}
const aside = createStepAside({ front: () => !!gameWindow(), hide: () => { if (win?.isVisible()) conceal() }, later: setTimeout })
/** Shows the window without taking the focus from the game. */
const reveal = () => { aside.stay(); if (win && !win.isVisible()) opening.want() }
const toggle = () => { if (win?.isVisible()) conceal(); else reveal() }
/** The window shows something the player follows in the game, a crafting plan or the army for example. */
let planView = true
/** The player clicked back into the game. The click was theirs and is over; the window only gets out of the way. x, y: in screen pixels. */
function clickedAway(x: number, y: number): void {
  // The window under the mouse has to be the game: a color picker or a list of ours can reach beyond our window
  if (!goesWithClick(config.clickAway, { visible: !!win?.isVisible(), plan: planView, own: mouseOnOwn() }) || titleAt(x, y) !== GAME_TITLE) aside.stay()
  else aside.clicked()
}
/** The window doesn't open before the new item is drawn, or the old one would show for a moment. */
let drawing = false
function revealDrawn(): void { if (!drawing || win?.isVisible()) reveal(); else setTimeout(reveal, 250) }

/** The words of a Turkish game; read from the disk with the first Turkish copy. */
let words: GameTurkish | null = null, reader: ReturnType<typeof createReader> | null = null
const gameWords = (): GameTurkish => (words ??= JSON.parse(fs.readFileSync(path.join(root, 'data', 'game-turkish.json'), 'utf8')) as GameTurkish)
function gameIs(game: GameLang): void { if (config.game !== game) { config.game = game; saveConfig() } }
/** The last item copied in a Turkish game, as the game wrote it. Only for a problem report, where the translation could be the problem; stays in memory. */
let turkishCopy: { english: string; own: string } | null = null
/** The text on the clipboard. An item copied in a Turkish game is turned into the English text right here, so nothing after this has to know about it. */
const readText = async () => {
  const text = (await clipboard.readText()).slice(0, 20_000)
  if (!isTurkishCopy(text)) { if (/^\s*(?:Item Class|Rarity): /.test(text)) gameIs('en'); return text }
  gameIs('tr')
  const r = (reader ??= createReader(gameWords())).english(text)
  log(`item copied from a Turkish game${r.unknown ? `, ${r.unknown} lines not known` : ''}`)
  turkishCopy = { english: r.text, own: text }
  return r.text
}

/**
 * "Open on site": opens the official search page in the user's own browser. The address is built here; a ready-made address from the
 * window is not accepted. The part that lists the results inside the app is in trade.ts.
 */
const pace = createPace(() => performance.now()) // the clock of the computer can be turned, this one can't
async function openTrade(league: unknown, query: unknown): Promise<string | null> {
  if (!goodLeague(league)) return T("That league name isn't valid.", 'Lig adı geçersiz.')
  let url = `${TRADE_PAGE}${encodeURIComponent(league.trim())}`
  if (query !== null) {
    try { url = tradeUrl(league, JSON.parse(String(query))) } catch { return T("Couldn't prepare the search.", 'Arama hazırlanamadı.') }
  }
  if (!url.startsWith(TRADE_PAGE) || url.length > MAX_URL + 40) return T('The address is too long for the browser. Turn off a few filters.', 'Adres tarayıcı için fazla uzun. Birkaç filtreyi kapat.')
  const left = pace.take()
  if (left) return T(`Too many searches in a short time. The page wasn't opened, to keep the site from making you wait. Press again in ${inWords(left)}.`, `Çok sık arama yapıldı. Site seni bekletmesin diye açmadım; ${inWords(left)} sonra yeniden bas.`)
  try { await shell.openExternal(url); return null } catch { return T("Couldn't open the browser.", 'Tarayıcı açılamadı.') }
}

/** Options shared by the settings page and the tray menu. */
const options = () => ({ textSize: config.textSize ?? 'normal', guide: config.guide, guideState: guide.state(), prices: config.prices, listings: config.listings, openOnCopy: config.openOnCopy, pressCopy: config.pressCopy, keySearch: config.keySearch, gemLook: config.gemLook, moved: config.moved, copyThen: config.copyThen, clickAway: config.clickAway, lang: language(), terms: config.terms ?? language(), selfUpdate: installed ? config.selfUpdate !== false : null, autoStart: app.isPackaged ? app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin : null })
let setOption: (name: unknown, on: unknown) => void = () => {}

function createTray(checkData: () => void): () => void {
  tray = new Tray(ICON)
  tray.setToolTip(NAME)
  const menu = () => tray!.setContextMenu(Menu.buildFromTemplate([
    { label: `${T('Show / hide', 'Göster / gizle')}${config.keys.toggle ? ` (${caps(config.keys.toggle).join('+')})` : ''}`, click: toggle },
    { label: T('Settings', 'Ayarlar'), click: () => { win?.webContents.send('action', 'settings'); reveal() } },
    { label: T('Open the window with Ctrl+C', 'Ctrl+C ile otomatik aç'), type: 'checkbox', checked: config.openOnCopy, click: (i) => setOption('openOnCopy', i.checked) },
    { label: T('Show prices', 'Fiyatları göster'), type: 'checkbox', checked: config.prices, click: (i) => setOption('prices', i.checked) },
    // Opens the settings instead of switching it on here: what is read from the game's log is written there
    { label: T('Campaign guide', 'Campaign rehberi'), click: () => { win?.webContents.send('action', 'guide'); reveal() } },
    { label: T('Start with Windows', 'Windows açılınca başlat'), type: 'checkbox', enabled: app.isPackaged, checked: options().autoStart === true, click: (i) => setOption('autoStart', i.checked) },
    { type: 'separator' },
    { label: T('Update data now', 'Veriyi şimdi güncelle'), click: () => { checkData(); reveal() } },
    { label: T("Open the app's folder", 'Uygulamanın klasörünü aç'), click: () => void shell.openPath(app.getPath('userData')) },
    { type: 'separator' },
    { label: T('Quit', 'Çıkış'), click: () => { quitting = true; app.quit() } },
  ]))
  menu()
  tray.on('click', toggle)
  return menu
}

// The window is still text and small pictures: the graphics card isn't used and is left for the game. The browser caches aren't needed
// either; data, prices and pictures are already kept in their own folders.
app.disableHardwareAcceleration()
app.commandLine.appendSwitch('disable-http-cache')
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
/** Chromium caches left behind by old versions and no longer used, and the log that versions up to 0.30.0 kept; only the names written here are deleted. */
const LEFTOVER = ['Cache', 'Code Cache', 'GPUCache', 'GrShaderCache', 'ShaderCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GPUPersistentCache', 'log.txt']
function dropLeftovers(): void {
  for (const n of LEFTOVER) try { fs.rmSync(path.join(app.getPath('userData'), n), { recursive: true, force: true }) } catch { /* in use: next time */ }
}

registerArtScheme()
if (!app.requestSingleInstanceLock()) app.quit()
else {
  dropLeftovers()
  app.on('second-instance', reveal)
  app.on('before-quit', () => { quitting = true })
  app.on('will-quit', () => { globalShortcut.unregisterAll(); uIOhook.stop() })
  app.on('window-all-closed', () => { /* keeps running in the tray */ })

  void app.whenReady().then(async () => {
    loadConfig()
    // Electron's own menu can't be seen, but its keys work: Ctrl+R would start the page over. Only those for the size of the text stay, and they change the setting
    const size = (by: -1 | 0 | 1) => (accelerator: string) => ({ label: accelerator, accelerator, click: () => setTextSize(stepSize(config.textSize ?? 'normal', by)) })
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'View', submenu: [...['Ctrl+Plus', 'Ctrl+=', 'Ctrl+numadd'].map(size(1)), ...['Ctrl+-', 'Ctrl+numsub'].map(size(-1)), ...['Ctrl+0', 'Ctrl+num0'].map(size(0))] }]))
    log(`version ${app.getVersion()} started`, true)
    // A clock that keeps going even if the computer's clock changes: turning the clock doesn't open the limits
    const t0 = Date.now() - performance.now(), steady = () => t0 + performance.now()
    const wire = createWire({ fetch: (url, init) => net.fetch(url, init), hop, now: steady, log })
    // The window itself can never reach the internet; every request goes through wire
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (r, done) => done({ cancel: r.webContentsId !== undefined }))
    // Permission for a picture of the screen: only when the Runeshape, the stash or the army key is pressed, or the price key while the player lets it read support gems, once for that press. Camera, microphone,
    // location and all other permissions are off
    const shot = createTicket(steady, 3000)
    /** The press whose picture is being read; 0: none. */
    let shooting = 0, presses = 0
    session.defaultSession.setPermissionRequestHandler((wc, what, done) => done(what === 'display-capture' && wc === win?.webContents && shot.take()))
    session.defaultSession.setPermissionCheckHandler(() => false)
    /** A real click or key press in the window; repeats from holding a key down don't count. */
    const ticket = createTicket(steady), /** The same for reading the clipboard. */ click = createTicket(steady)
    const pressed = (i: Electron.InputEvent) => i.type === 'mouseDown' || ((i.type === 'keyDown' || i.type === 'rawKeyDown') && !i.modifiers?.some((x) => x.toLowerCase() === 'isautorepeat'))
    const agent = userAgent(app.getVersion())
    // A new version that was already downloaded is installed here, before the shortcuts and the window exist
    const ours: Wire = Object.assign(((url, init) => wire(url, { ...init, headers: { ...init?.headers, 'User-Agent': agent } })) as Send, { where: (url: string, headers?: Record<string, string>) => wire.where(url, { ...headers, 'User-Agent': agent }) })
    const leave = () => { quitting = true; app.quit() }
    // No questions asked, and the program is started afterwards. A new version of this app goes into the folder of this copy and keeps the shortcuts as they are.
    // The folder has to come last and without quotes, so the line is put together here
    const begin = (setup: string, here: boolean) => new Promise<void>((ok, no) => {
      const p = spawn(setup, ['/S', ...(here ? ['--updated'] : []), '--force-run', ...(here ? [`/D=${path.dirname(process.execPath)}`] : [])], { argv0: `"${setup}"`, windowsVerbatimArguments: true, detached: true, stdio: 'ignore' })
      p.once('error', no); p.once('spawn', () => { p.unref(); ok() })
    })
    const upgrade = createUpgrade({
      wire: ours, dir: path.join(app.getPath('userData'), 'update'), version: app.getVersion(), now: steady, log,
      installed: () => installed, on: () => config.selfUpdate !== false && !NO_UPDATE, gameOpen, away: () => !win?.isVisible(),
      run: (setup) => {
        if (!win && !HIDDEN) { app.setAppUserModelId(APP_ID); new Notification({ title: NAME, body: T('Installing the new version. The app opens by itself in a moment.', 'Yeni sürüm kuruluyor. Uygulama birazdan kendiliğinden açılacak.') }).show() }
        return begin(setup, true)
      },
      quit: leave, onState: (s) => { if (!quitting) win?.webContents.send('upgrade-state', s) },
    })
    const plus = createPlusSetup({
      wire: ours, dir: path.join(app.getPath('appData'), 'affixsmith-plus', 'update'), exe: plusExe(process.env['LOCALAPPDATA'] ?? path.join(app.getPath('home'), 'AppData', 'Local')), able: installed, now: steady, log,
      run: (setup) => begin(setup, false), open: (exe) => { app.relaunch({ execPath: exe, args: [] }); leave() }, quit: leave,
      onState: (s) => { if (!quitting) win?.webContents.send('plus-state', s) },
    })
    const start = await upgrade.atStart(!HIDDEN)
    if (start === 'leaving') return
    serveArt((url, init) => wire(url, { ...init, headers: { 'User-Agent': agent } }))
    const updater = createUpdater({
      send: (url, init) => wire(url, { ...init, headers: { 'User-Agent': agent } }),
      log,
      onState: (s) => { if (!quitting) win?.webContents.send('data-state', s) },
      onNewData: () => { if (!quitting) win?.webContents.send('data-changed') },
    })
    const prices = createPrices({
      dir: path.join(app.getPath('userData'), 'prices'),
      // no-store: the server sends a one-year cache time even for a 404; prices.ts does the keeping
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
    const ahead = () => Date.now() - steady(), tradeNow = () => onClock(trade.state(), ahead()), answered = async <A extends object>(ask: Promise<A>): Promise<A> => { const a = await ask; return 'at' in a && typeof a.at === 'number' ? { ...a, at: a.at + ahead() } : a }
    const trade = createTrade({
      file: path.join(app.getPath('userData'), 'trade-limit.json'),
      fetch: (url, init) => wire(url, { ...init, signal: AbortSignal.timeout(15_000), cache: 'no-store' as const, headers: { Accept: 'application/json', 'User-Agent': agent, ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }) } }),
      now: steady,
      gesture: ticket.take,
      log,
      onState: (s) => { if (!quitting) win?.webContents.send('trade-state', onClock(s, ahead())) },
      onTotal: (n) => { if (!quitting) win?.webContents.send('trade-total', n) },
      allowed: () => config.listings,
    })
    ipcMain.handle('trade-state', tradeNow)
    ipcMain.handle('trade-search', (_e, league: unknown, query: unknown) => answered(trade.search(league, query)))
    ipcMain.handle('trade-bulk', (_e, league: unknown, code: unknown) => answered(trade.bulk(league, code)))
    ipcMain.handle('trade-more', (_e, no: unknown) => answered(trade.more(no)))
    ipcMain.on('trade-open', (_e, no: unknown) => { const url = trade.page(no); if (url && !pace.take()) void shell.openExternal(url).catch(() => {}) })
    ipcMain.handle('prices', (_e, league: unknown) => prices.book(String(league)))
    ipcMain.handle('market-prices', (_e, league: unknown) => (NO_UPDATE ? null : scout.book(String(league))))
    ipcMain.handle('price-days', (_e, league: unknown, id: unknown) => (NO_UPDATE ? null : scout.days(league, id)))
    ipcMain.handle('data', readData)
    ipcMain.handle('data-state', updater.state)
    ipcMain.on('check-data', () => { updater.check(); upgrade.check() })
    ipcMain.handle('upgrade-state', upgrade.state)
    ipcMain.handle('upgrade', upgrade.press)
    ipcMain.handle('plus-switch', () => (click.take() ? plus.press() : 'failed')) // only for a press on its button, under the text about the risk
    ipcMain.handle('read-clipboard', () => (click.take() ? readText() : '')) // only when the button in the window is pressed
    ipcMain.handle('open-trade', (_e, league: unknown, query: unknown) => openTrade(league, query))
    ipcMain.on('planner', (_e, how: unknown) => log(`craft plan: ${String(how).slice(0, 80)}`))
    ipcMain.on('open-official', (_e, page: unknown) => { if (typeof page === 'string' && Object.hasOwn(OFFICIAL, page)) void shell.openExternal(OFFICIAL[page as Official]).catch(() => {}) })
    ipcMain.on('open-repo', (_e, page: unknown) => void shell.openExternal(page === 'releases' ? `${REPO_URL}/releases/latest` : REPO_URL).catch(() => {}))
    let reported = -Infinity
    /** open: the button was pressed. Otherwise the window only shows what the form will get. */
    ipcMain.handle('report', (_e, item: unknown, data: unknown, open: unknown) => {
      const r = reportOf({ version: app.getVersion(), setup: installed, data, lang: language(), terms: config.terms ?? language(), game: config.game }, turkishCopy && turkishCopy.english === item ? turkishCopy.own : item)
      if (open === true && steady() - reported > 2_000) { reported = steady(); log(`report: the form on GitHub was opened, ${r.cut ? 'the item was too long for it' : r.item ? 'with the item' : 'without an item'}`); void shell.openExternal(r.url).catch(() => {}) } // a double click opens one page
      return { text: r.text, cut: r.cut }
    })
    const signs = signsOf(); setSigns(signs)
    ipcMain.on('lang', (e) => { e.returnValue = language() })
    ipcMain.on('signs', (e) => { e.returnValue = signs })
    ipcMain.on('turkish', (e) => { e.returnValue = (config.terms ?? language()) === 'tr' })
    ipcMain.on('open-page', (_e, site: unknown, name: unknown) => { if ((site === 'wiki' || site === 'db' || site === 'mods') && typeof name === 'string' && name) void shell.openExternal(pageOf(site, name.slice(0, 80), config.terms ?? language())).catch(() => {}) })
    ipcMain.on('open-builds', (_e, league: unknown) => void shell.openExternal(buildsUrl(String(league).slice(0, 60))).catch(() => {}))
    ipcMain.on('hide', conceal)
    ipcMain.on('plan-view', (_e, on: unknown) => { planView = on === true })
    ipcMain.handle('guide', guide.events)
    ipcMain.on('guide-size', (_e, height: unknown) => guide.fit(height))
    ipcMain.handle('pick-log', async (): Promise<string | null> => {
      const r = await dialog.showOpenDialog(win!, { title: T("Pick the game's log: Client.txt", "Oyunun günlüğünü seç: Client.txt"), filters: [{ name: 'Client.txt', extensions: ['txt'] }], properties: ['openFile'] }), file = r.filePaths[0]
      if (r.canceled || !file) return null
      if (!guide.pick(file)) return T("That isn't the game's log. It's called Client.txt and is in the “logs” folder of Path of Exile 2.", 'Bu dosya oyunun günlüğü değil. Adı Client.txt, yeri Path of Exile 2 klasöründeki “logs”.')
      config.guideLog = file; saveConfig()
      return null
    })
    ipcMain.on('side-size', (_e, name: unknown, height: unknown) => (name === 'drops' ? drops : side)?.fit(height))
    ipcMain.on('item-shown', (_e, now: unknown) => { if (now === true || config.openOnCopy || drawing) reveal(); drawing = false })
    createWindow()
    win!.webContents.on('input-event', (_e, i) => { if (pressed(i)) { ticket.give(); click.give() } })
    const redrawTray = createTray(() => { updater.check(); upgrade.check() })
    setOption = (name, on) => {
      if (name === 'lang' && isLang(on)) { config.lang = on; setLanguage(on); saveConfig(); redrawTray(); win?.webContents.reload(); return } // the window starts over in the new language
      if (name === 'terms' && isLang(on)) { config.terms = on; saveConfig(); win?.webContents.reload(); return }
      if (name === 'textSize' && isTextSize(on)) { setTextSize(on); return }
      if (name === 'copyThen' && isCopyThen(on)) config.copyThen = on
      else if (name === 'clickAway' && isClickAway(on)) config.clickAway = on
      else if (typeof on !== 'boolean') return
      else if (name === 'autoStart' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] })
      else if (name === 'prices') { config.prices = on; prices.enable(on); scout.enable(on) }
      else if (name === 'guide') { config.guide = on; void guide.turn(on, config.guideLog) }
      else if (name === 'selfUpdate') { config.selfUpdate = on; upgrade.changed() }
      else if (name === 'openOnCopy') config.openOnCopy = on
      else if (name === 'pressCopy') config.pressCopy = on
      else if (name === 'keySearch') config.keySearch = on
      else if (name === 'gemLook') config.gemLook = on
      else if (name === 'moved') config.moved = []
      else if (name === 'listings') { config.listings = on; win?.webContents.send('trade-state', tradeNow()) }
      else return
      saveConfig(); redrawTray(); win?.webContents.send('keys-changed')
    }
    ipcMain.handle('options', options)
    ipcMain.on('set-option', (_e, name: unknown, on: unknown) => setOption(name, on))
    if (!NO_UPDATE) { updater.start(); prices.start(config.prices); setTimeout(upgrade.check, 2_000); setInterval(upgrade.tick, 30_000) }

    /** One press, one picture: finds the game window and gives the permit for it. */
    const picture = () => {
      const id = shooting ? null : gameWindow(), at = id && boundsOf(id)
      if (!at || !win) { log(`no picture taken (${shooting ? 'still reading the last one' : "the game's window wasn't found"})`); return null }
      const n = shooting = ++presses
      setTimeout(() => { if (shooting === n) shooting = 0 }, 20_000)
      shot.give()
      return { at, n, source: `window:${id}:0` }
    }
    /** Waits for what the window found in the picture the price key asked for. */
    let looked: ((read: boolean) => void) | null = null
    ipcMain.on('looked', (_e, read: unknown) => looked?.(read === true))
    ipcMain.handle('read-lines', (_e, lines: unknown, again: unknown) => (looked ? readLines(path.join(root, 'dist', 'ocr-worker.cjs'), path.join(root, 'dist', 'ocr'), lines, (config.game === 'tr') === (again === true) ? 'en' : 'tr') : { error: T('nothing was asked for', 'istenmedi') }))
    /** The keyboard listener runs. Without it nobody could tell whether the player still holds an Alt key that the app has let go. */
    let hearing = false
    const listener = createCopyListener({
      keyC: UiohookKey.C,
      isGameFront: () => foregroundTitle() === GAME_TITLE,
      isSelfFront: () => selfFront(),
      counter: clipboardCounter,
      readText,
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => performance.now(),
      onItemText: (text, asked, then) => { if (then === 'search') ticket.give(); drawing = asked; win?.webContents.send('item-text', text, asked, then) },
      onAction: (a) => { if (a === 'search') ticket.give(); win?.webContents.send('action', a) },
      onShoot: (what) => {
        const p = picture(), again = what === 'army' && labels.plan()
        if (p) win!.webContents.send('shoot', p.source, labels.begin(p.at, what), what, again)
        else if (what === 'temple') { win?.webContents.send('action', 'temple'); reveal() } // its page is of use without a picture too
      },
      looks: () => config.gemLook,
      onLook: (then) => new Promise((done) => {
        const p = picture()
        if (!p) { done(false); return }
        const end = (read: boolean) => { clearTimeout(timer); looked = null; if (shooting === p.n) shooting = 0; if (!read) { drawing = false; ticket.take() } done(read) }, timer = setTimeout(() => end(false), 8000)
        looked = end
        if (then === 'search') ticket.give()
        drawing = true
        win!.webContents.send('look', p.source, then)
      }),
      closes: labels.closes,
      unlabel: labels.hide,
      onGuide: () => { if (config.guide) win?.webContents.send('guide-key'); else { win?.webContents.send('action', 'guide'); reveal() } },
      onMissed: (why) => win?.webContents.send('missed', why),
      copies: (a) => { const holds = config.pressCopy && canCopy(a, config.keys) ? holdsOf(config.keys[a]!) : null; return holds === 'alt' && !config.altCopy ? null : holds },
      startCopy: (a, altFirst) => startCopy(holdsOf(config.keys[a] ?? ''), split(config.keys[a] ?? '')?.key === 'C', altFirst || !hearing),
      tapCopy: (a) => tapCopy(holdsOf(config.keys[a] ?? '')),
      unheard,
      holding: (a) => holding(holdsOf(config.keys[a] ?? '')),
      letGo,
      letGoOf: (a) => letGoOf(config.keys[a] ?? ''),
      goHome: (a) => goHome(config.keys[a] ?? ''),
      mouseOnSelf: () => { const p = screen.getCursorScreenPoint(), b = win?.isVisible() ? win.getBounds() : null; return !!b && p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height },
      codeOf: (a) => { const key = split(config.keys[a] ?? '')?.key; return key ? hookCode(key) : null },
      release: () => typing(false),
      isVisible: () => win?.isVisible() ?? false,
      openOnCopy: () => config.openOnCopy,
      keySearch: () => config.keySearch,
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
    if (config.guide) void guide.turn(true, config.guideLog)
    const watch = setInterval(() => { const game = foregroundTitle() === GAME_TITLE; seeFront(); shortcuts.tick(); if (labels.shown()) labels.look(game ? 'game' : selfFront() ? 'self' : 'other', game || gameOpen()); panel.look(); guide.tick(game, selfFront()) }, 500)
    app.on('before-quit', () => clearInterval(watch)) // don't ask a window that is closing
    const useKeys = (keys: Keys) => { config.keys = keys; saveConfig(); shortcuts.set(keys); redrawTray(); win?.webContents.send('keys-changed') }
    ipcMain.handle('game-names', (): GameNames => { const { names, uniques, classes } = gameWords(); return { names, uniques, classes } })
    ipcMain.handle('filter-state', () => loot.state(config.lootFilter ?? null, config.lootSounds, config.lootMark))
    ipcMain.handle('filter-changed', () => loot.changed(config.lootFilter ?? null, config.lootMark))
    ipcMain.handle('filter-follow', (_e, id: unknown) => { const file = loot.followed(id); if (file) { config.lootFilter = file; saveConfig() } })
    ipcMain.handle('filter-sound', (_e, name: unknown) => loot.sound(name, config.lootSounds ?? []))
    ipcMain.handle('filter-pick-sound', async (): Promise<string | null> => {
      const r = await dialog.showOpenDialog(win!, { title: T('Pick a sound', 'Ses dosyası seç'), defaultPath: loot.folder(), filters: [{ name: T('Sounds', 'Sesler'), extensions: ['mp3', 'wav', 'ogg'] }], properties: ['openFile'] }), file = r.filePaths[0], name = !r.canceled && file ? loot.soundName(file) : null
      if (name && name === file) { config.lootSounds = [...(config.lootSounds ?? []).filter((x) => x !== name), name].slice(-30); saveConfig() }
      return name
    })
    ipcMain.handle('filter-pick', async (): Promise<string | null> => {
      const r = await dialog.showOpenDialog(win!, { title: T('Pick your loot filter', 'Loot filter dosyanı seç'), defaultPath: loot.folder(), filters: [{ name: T('Loot filters', 'Loot filterlar'), extensions: ['filter'] }, { name: T('All files', 'Bütün dosyalar'), extensions: ['*'] }], properties: ['openFile'] }), file = r.filePaths[0]
      if (r.canceled || !file) return null
      const no = loot.refuse(file); if (no) return no
      config.lootFilter = file; saveConfig()
      return null
    })
    ipcMain.handle('filter-none', () => { delete config.lootFilter; saveConfig() })
    ipcMain.handle('filter-save', (_e, order: unknown) => { const mark = config.lootFilter ? loot.markOf(config.lootFilter) : null, bad = loot.save(config.lootFilter ?? null, order); if (!bad) { if (mark) config.lootMark = mark; else delete config.lootMark; saveConfig() } log(bad ? 'loot filter: not saved' : 'loot filter: saved'); return bad })
    ipcMain.handle('filter-remove', () => loot.remove())
    ipcMain.handle('game-lines', () => {
      const game: GameLang = config.game ?? config.terms ?? language(), { lines, texts, unsure } = game === 'tr' ? gameWords() : {} as Partial<GameTurkish>
      return { game, words: lines ? { lines, texts, unsure } : null }
    })
    ipcMain.on('game-is', (_e, game: unknown) => gameIs(game === 'tr' ? 'tr' : 'en'))
    // other: hardly anything on it was known, so the same picture is read once more in the other language of the game
    let other = false
    ipcMain.handle('read-picture', async (_e, picture: unknown, again: unknown) => {
      if (again === true ? !other : !shooting) return { error: T('nothing was asked for', 'istenmedi') }
      other = false
      const game: GameLang = (config.game === 'tr') === (again === true) ? 'en' : 'tr'
      const t = performance.now(), r = picture === null ? { error: T('no picture of the game window', 'resim alınamadı') } : await readPicture(path.join(root, 'dist', 'ocr-worker.cjs'), path.join(root, 'dist', 'ocr'), picture, game)
      shooting = 0
      other = again !== true && 'rows' in r && r.rows.length > 0
      log(`runeshape${game === 'tr' ? ' (Turkish)' : ''}: ${'rows' in r ? `${r.rows.length} rows read (${r.rows.filter((x) => x.text.some((l) => /^\W*\d+\s*x/i.test(l))).length} with an amount) in ${Math.round(performance.now() - t)} ms` : r.error}`)
      return 'rows' in r ? { ...r, game } : r
    })
    ipcMain.on('picture-read', (_e, how: unknown) => { if (!shooting) return; shooting = 0; log(`picture read: ${String(how).slice(0, 200)}`) }) // it is read in the window's own workers
    ipcMain.on('labels-at', (_e, box: unknown, places: unknown, how: unknown, ends: unknown) => labels.put(box, places, how, ends))
    ipcMain.on('panel-at', (_e, kind: unknown, box: unknown, keep: unknown) => panel.put(kind, box, keep))
    ipcMain.on('panel-home', panel.home)
    ipcMain.on('panel-close', () => { if (labels.plan()) labels.hide() })
    ipcMain.on('typing', (_e, on: unknown) => typing(on === true))
    ipcMain.handle('keys', shortcuts.state)
    ipcMain.handle('set-key', (_e, action: unknown, keys: unknown, anyway: unknown): Picked => {
      if (!isAction(action) || (keys !== null && typeof keys !== 'string')) return { keys: null, note: T("Couldn't save the key.", 'Tuş kaydedilemedi.') }
      const { [action]: had, ...rest } = config.keys, told = () => { config.moved = config.moved.filter(([a]) => a !== action) }
      if (keys === null) { told(); useKeys(rest); return { keys: null, note: null } }
      const got = pickKey(keys, action, rest, shortcuts.free, anyway === true || had === keys) // the key it has already stays
      if (got.keys) { const next = { ...rest, [action]: got.keys }; told(); config.altCopy = usesAlt(next); useKeys(next) }
      return got
    })
    ipcMain.on('reset-keys', () => { config.moved = []; config.altCopy = false; useKeys({ ...DEFAULT_KEYS }) })
    ipcMain.on('pause-keys', (_e, on: unknown) => { shortcuts.pause(on === true); typing(on === true) })
    win!.on('blur', () => shortcuts.pause(false))
    win!.on('show', () => void scout.refresh()) // look for new prices when the window opens
    // A message on top of the game goes with the next thing the player does. Ctrl, Alt, Shift and the shortcut itself don't count: they may still be held. Prices stay, and what is typed or clicked in the app's own window has nothing to do with them
    const modifiers = new Set<number>([UiohookKey.Ctrl, UiohookKey.CtrlRight, UiohookKey.Alt, UiohookKey.AltRight, UiohookKey.Shift, UiohookKey.ShiftRight])
    // Taking a screenshot isn't something the player does in the game either: Print Screen, and anything with the Windows key. If another program comes to the front for it, the prices go a moment later (watch)
    const outside = (e: { keycode: number; metaKey: boolean }) => e.metaKey || e.keycode === UiohookKey.PrintScreen || e.keycode === UiohookKey.Meta || e.keycode === UiohookKey.MetaRight
    // Just after the game came to the front the shortcuts may not be registered yet. Every one of them starts with Ctrl, Alt or Shift (or is an F key), so they are by the time its letter follows, and the letter doesn't reach the game
    let held = 0 // a key that is held down repeats itself: that is still one press
    const isKeyOf = (e: { keycode: number }) => (a: keyof Keys) => e.keycode === hookCode(split(config.keys[a] ?? '')?.key ?? '')
    uIOhook.on('keydown', (e) => {
      const again = held === e.keycode
      held = e.keycode
      if (modifiers.has(e.keycode)) shortcuts.tick()
      if (labels.shown() && !again && !modifiers.has(e.keycode) && !outside(e) && !(labels.stays() && selfFront()) && !PICTURE_KEYS.some(isKeyOf(e))) labels.key(pressOf(e, UiohookKey, (Object.keys(config.keys) as (keyof Keys)[]).some(isKeyOf(e))))
      if (!shortcuts.paused()) void listener.keydown(e)
    })
    uIOhook.on('mousedown', (e) => { if (labels.shown() && !(labels.stays() && mouseOnOwn())) labels.click(e.x, e.y, e.ctrlKey); clickedAway(e.x, e.y) })
    uIOhook.on('wheel', (e) => { if (labels.shown() && !(labels.stays() && mouseOnOwn())) labels.wheel(e.x, e.ctrlKey) })
    uIOhook.on('keyup', (e) => { if (held === e.keycode) held = 0; if (e.keycode === UiohookKey.Alt) altWentUp(); listener.keyup(e) })
    try {
      uIOhook.start()
      hearing = true
      log('key listener running')
    } catch (e) {
      log(`key listener didn't start: ${String(e)}`)
      dialog.showErrorBox(NAME, T('Shortcuts won\'t work: the keyboard listener didn\'t start. You can still load an item with the "Read the copied item" button in the window.', 'Kısayollar çalışmayacak: klavye dinleyicisi başlatılamadı. Item için penceredeki "Panodaki itemi oku" düğmesini kullanabilirsin.'))
    }

    // The window shows at launch, so the user can see that the app is running and which key to use.
    // After an update somebody started by hand it comes back as promised, in front of the game too: it never takes the keyboard.
    if (!HIDDEN || start.show) reveal()
    win!.once('ready-to-show', () => { if (DEMO) win?.webContents.send('demo'); if (ITEM_FILE) { const text = fs.readFileSync(ITEM_FILE, 'utf8'); setTimeout(() => win?.webContents.send('item-text', text, true), 600) } })
  })
}
