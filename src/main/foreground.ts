import koffi from 'koffi'

/**
 * Yalnızca pencere yöneticisine sorulan iki bilgi: öndeki pencerenin başlığı ve panonun değişim sayacı.
 * Oyun sürecine erişilmez (OpenProcess / bellek okuma yok), oyuna girdi gönderilmez (SendInput yok).
 */
const user32 = koffi.load('user32.dll')
const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()')
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(uintptr_t hWnd, _Out_ uint16_t* text, int max)')
const GetClipboardSequenceNumber = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()')

export const GAME_TITLE = 'Path of Exile 2'

export function foregroundTitle(): string {
  const buf = Buffer.alloc(512)
  const n = GetWindowTextW(GetForegroundWindow(), buf, 256)
  return buf.toString('utf16le', 0, n * 2)
}
/** Öndeki pencere oyunsa numarası. Pencereye bir şey gönderilmez; numara yalnızca Windows'tan o pencerenin resmini istemeye yarar. */
export const gameWindow = (): string | null => (foregroundTitle() === GAME_TITLE ? String(GetForegroundWindow()) : null)
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(uintptr_t hWnd, int index)')
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(uintptr_t hWnd, int index, intptr_t value)')
const GWL_EXSTYLE = -20, WS_EX_NOACTIVATE = 0x08000000
/**
 * Yalnızca uygulamanın KENDİ penceresine: tıklanınca klavyeyi almasın, oyun önde kalsın. Electron'un "focusable: false" ayarı
 * kullanılmaz; o, başlıktan sürüklemeyi ve boyutlandırmayı da engeller.
 */
export function stayInactive(ownWindow: Buffer): void {
  const hwnd = ownWindow.readBigUInt64LE()
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, Number(GetWindowLongPtrW(hwnd, GWL_EXSTYLE)) | WS_EX_NOACTIVATE)
}
/** Uygulamanın kendi penceresi gerçekten önde mi. Electron'un isFocused'ı, önde başka program varken de evet diyebiliyor. */
export const inFront = (ownWindow: Buffer): boolean => BigInt(GetForegroundWindow()) === ownWindow.readBigUInt64LE()
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(uintptr_t hWnd)')
let before: number | bigint = 0
/** Bizden önce öndeki program; adı olmayanlar (görev çubuğu gibi) hatırlanmaz. */
export function noteFront(own: (Buffer | undefined)[]): void {
  const h = GetForegroundWindow()
  if (foregroundTitle() && !own.some((o) => o && BigInt(h) === o.readBigUInt64LE())) before = h
}
/**
 * Yazı kutusu kapanınca veya pencere sürüklenip bırakılınca klavyeyi önceki programa (çoğu zaman oyuna) geri verir; Alt+Tab'ın yaptığı
 * gibi yalnızca öne getirir, pencereye hiçbir şey göndermez. Electron'un blur'u bunun yerine görev çubuğunu öne getiriyor ve
 * oyuna tıklanana kadar bütün kısayollar boşa gidiyordu.
 */
export const giveBack = (): boolean => !!before && SetForegroundWindow(before)
/** Pano içeriğini okumaz; yalnızca kaç kez değiştiğini söyler. */
export const clipboardCounter = (): number => GetClipboardSequenceNumber()
