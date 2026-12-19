import { ADVICE } from './features.ts'
import { T } from './lang.ts'

/**
 * The keys the user picks. They control this window. The ones that need an item and have Ctrl in them make the game copy the one under the
 * mouse first: the app adds Alt+C to the player's Ctrl, once per press (main/copy-key.ts), and the setting "pressCopy" turns that off.
 * It never presses Ctrl itself, because Ctrl+click buys and moves items. None of the keys clicks, types in chat or sends a command.
 * Ctrl+Alt+C isn't here: that is the game's own copy key and it doesn't change.
 */
const ALL = () => [
  ['open', T('Show the item under the mouse', 'Farenin altındaki itemi göster'), T('Opens the window on the tab you were on.', 'Pencereyi kaldığın sekmede açar.')],
  ['toggle', T('Show / hide the window', 'Pencereyi göster / gizle'), T('The only key that hides the window. Opens it the way you left it.', 'Pencereyi yalnızca bu tuş gizler. Açınca bıraktığın hali gelir.')],
  ['search', T('Price check the item under the mouse', 'Farenin altındaki itemin fiyatına bak'), T('Searches right away and lists similar items. Uses one search each time.', 'Hemen arar, benzer itemlerin ilanlarını listeler. Her basış bir arama hakkı harcar.')],
  ['prices', T('Open the price list', 'Fiyat listesini aç'), T('Prices of orbs, omens, runes and uniques.', 'Orb, omen, rune ve unique fiyatları.')],
  ['runes', T('Price the Runeshape rewards', 'Runeshape ödüllerini fiyatla'), T("With the Runeshape Combinations list open in an Expedition: the prices appear next to the rows, and go away with your next click or key. Takes one picture of the game window, which isn't saved and never leaves your PC.", "Expedition'da Runeshape Combinations listesi açıkken: fiyatlar satırların yanında çıkar, sonraki tıklaman ya da tuşunla kaybolur. Oyun penceresinin tek bir resmini alır; resim saklanmaz, bilgisayarından çıkmaz.")],
  ['stash', T('Price the open stash tab', 'Açık stash sekmesini fiyatla'), T('With a stash tab open: what each stack is worth appears on the item, the total above. For orbs, runes, essences and everything else with a list price. Takes one picture, like the key above.', 'Stash sekmen açıkken: her yığının değeri itemin üstünde, toplamı yukarıda çıkar. Orb, rune, essence ve liste fiyatı olan her şey için. Üstteki tuş gibi tek bir resim alır.')],
  ['guide', T('Show / hide the campaign guide', 'Campaign rehberini göster / gizle'), T('Hidden, it comes back in the next area. Turn the guide on in the General settings first.', 'Gizlenince sonraki bölgede geri gelir. Önce Genel ayarlardan rehberi aç.')],
  ['advice', T('Open the Advice tab', 'Öneri sekmesini aç'), ''],
  ['how', T('Open the How to tab', 'Nasıl yapılır? sekmesini aç'), ''],
  ['mods', T('Open the Possible mods tab', 'Ne gelebilir? sekmesini aç'), ''],
  ['ways', T('Open the Methods tab', 'Craft yolları sekmesini aç'), ''],
  ['market', T('Open the Price screen', 'Fiyat ekranını aç'), ''],
] as const
export const KEY_ACTIONS = () => ALL().filter(([id]) => ADVICE || id !== 'advice')
/** What opens when Ctrl+Alt+C brings in a new item. */
export const COPY_THEN = () => [['stay', T('The page I was on', 'Kaldığım sayfa')], ['market', T('Price screen', 'Fiyat ekranı')], ['search', T('Price screen, search listings too', 'Fiyat ekranı, ilanları da ara')]] as const
export type CopyThen = ReturnType<typeof COPY_THEN>[number][0]
export const isCopyThen = (x: unknown): x is CopyThen => COPY_THEN().some(([id]) => id === x)
export type KeyAction = ReturnType<typeof KEY_ACTIONS>[number][0]
/** The keys that read the screen: one press, one picture (main.ts). */
export const PICTURE_KEYS = ['runes', 'stash'] as const
export type PictureKey = typeof PICTURE_KEYS[number]
export const takesPicture = (a: KeyAction): a is PictureKey => (PICTURE_KEYS as readonly KeyAction[]).includes(a)
export type Keys = Partial<Record<KeyAction, string>>
export const isAction = (x: unknown): x is KeyAction => KEY_ACTIONS().some(([id]) => id === x)
export const DEFAULT_TOGGLE = 'Alt+H'
/** Has Ctrl in it, so that it can copy. Ctrl+E, Q, R, T, F, W and D belong to skills in the game when you move with WASD. */
export const DEFAULT_SEARCH = 'Ctrl+G'
/** The others start empty, so they don't clash with the keys of other programs. An item can be opened with the game's own Ctrl+Alt+C. */
export const DEFAULT_KEYS: Keys = { toggle: DEFAULT_TOGGLE, search: DEFAULT_SEARCH }
const NO_ITEM: readonly string[] = ['toggle', 'prices', 'guide', ...PICTURE_KEYS]
export const needsItem = (a: KeyAction): boolean => !NO_ITEM.includes(a)
/** The key can copy the item under the mouse: it needs one, and the player's own Ctrl is part of it. */
export const canCopy = (a: KeyAction, keys: Keys): boolean => needsItem(a) && !!split(keys[a] ?? '')?.mods.includes('Ctrl')
/** Until 0.14.1 the app pressed Ctrl for keys without it, and the price key was Alt+E. That one moves to the new default, if it's free. Keys the user picked stay. */
export const upgradeKeys = (k: Keys): Keys => (k.search === 'Alt+E' && !Object.values(k).includes(DEFAULT_SEARCH) ? { ...k, search: DEFAULT_SEARCH } : k)

/** Windows key code -> [Electron name, name on screen]. A key that isn't listed can't be picked. */
const NAMED: Record<number, [string, string]> = {
  32: ['Space', 'Space'], 33: ['PageUp', 'Page Up'], 34: ['PageDown', 'Page Down'], 35: ['End', 'End'], 36: ['Home', 'Home'], 37: ['Left', '←'], 38: ['Up', '↑'], 39: ['Right', '→'], 40: ['Down', '↓'],
  45: ['Insert', 'Insert'], 46: ['Delete', 'Delete'], 106: ['nummult', 'Num *'], 107: ['numadd', 'Num +'], 109: ['numsub', 'Num -'], 110: ['numdec', 'Num .'], 111: ['numdiv', 'Num /'],
}
for (let i = 0; i < 10; i++) { NAMED[48 + i] = [String(i), String(i)]; NAMED[96 + i] = [`num${i}`, `Num ${i}`] }
for (let i = 0; i < 26; i++) { const c = String.fromCharCode(65 + i); NAMED[65 + i] = [c, c] }
for (let i = 1; i <= 24; i++) NAMED[111 + i] = [`F${i}`, `F${i}`]
const LABEL = new Map(Object.values(NAMED)), MODS = ['Ctrl', 'Alt', 'Shift'] as const

export interface Press { keyCode: number; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }
/** Names of the pressed keys; null while only Ctrl/Alt/Shift are down, '' if the key can't be used. */
export function fromPress(e: Press): string | null {
  if ([16, 17, 18].includes(e.keyCode)) return null
  const key = NAMED[e.keyCode]
  return !key || e.metaKey ? '' : [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', key[0]].filter(Boolean).join('+')
}
export function split(keys: string): { mods: string[]; key: string } | null {
  const parts = keys.split('+'), key = parts.pop()!, ok = LABEL.has(key) && parts.every((m, i) => MODS.indexOf(m as 'Ctrl') > (i ? MODS.indexOf(parts[i - 1] as 'Ctrl') : -1))
  return ok ? { mods: parts, key } : null
}
const label = (key: string): string => (key === 'Space' ? T('Space', 'Boşluk') : key === 'numdec' ? T('Num .', 'Num ,') : LABEL.get(key)!)
export const caps = (keys: string): string[] => { const s = split(keys); return s ? [...s.mods, label(s.key)] : [keys] }

/** Why this key can't be picked; null if it can. */
export function keyProblem(keys: string, action: KeyAction, all: Keys): string | null {
  const s = split(keys)
  if (!s) return T("This key can't be used. Pick a letter, a number, an F key, an arrow or a numpad key.", 'Bu tuş kullanılamıyor. Harf, rakam, F tuşu, ok veya numara tuşu seç.')
  const f = /^F\d+$/.test(s.key), ctrl = s.mods.includes('Ctrl'), alt = s.mods.includes('Alt'), letter = /^[A-Z0-9]$/.test(s.key)
  if (keys === 'Ctrl+Alt+C' || (ctrl && !alt && s.key === 'C')) return T("That's the game's own copy key, so you can't use it here.", 'Bu, oyunun kopyalama tuşu; değiştirilemez.')
  if (ctrl && alt && letter) return T("Ctrl+Alt is the same as AltGr, so you couldn't type characters like @ anymore. Try just Alt or just Ctrl.", 'Ctrl+Alt, AltGr ile aynıdır; @ gibi işaretleri yazamazsın. Yalnızca Alt veya yalnızca Ctrl dene.')
  if (!f && !ctrl && !alt) return T('On its own this key would get in the way when you type in chat. Press it together with Ctrl or Alt.', 'Tek başına bu tuş sohbette yazmanı bozar. Ctrl veya Alt ile birlikte bas.')
  if (['Alt+F4', 'Ctrl+V', 'Ctrl+X', 'Ctrl+A', 'Ctrl+Z', 'Alt+Space'].includes(keys)) return T('Windows uses this key.', 'Bu tuşu Windows kullanıyor.')
  const other = KEY_ACTIONS().find(([id]) => id !== action && all[id] === keys)
  return other ? T(`This key is already in use: ${other[1]}.`, `Bu tuş zaten kullanılıyor: ${other[1]}.`) : null
}
/** Checks the setting on disk: a broken, forbidden or repeated key is dropped. If there is no setting at all, the default comes back. */
export function readKeys(raw: unknown): Keys {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_KEYS }
  const out: Keys = {}
  for (const [id] of KEY_ACTIONS()) { const k = (raw as Record<string, unknown>)[id]; if (typeof k === 'string' && !keyProblem(k, id, out)) out[id] = k }
  return out
}
