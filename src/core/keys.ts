import type { Holds } from './copy-presses.ts'
import { T } from './lang.ts'

/**
 * The keys the user picks. They control this window. The two that need an item have Ctrl or Alt in them and make the game copy the one under
 * the mouse first: the app adds what is missing of Ctrl+Alt+C, once per press (main/game-keys.ts), and the setting "pressCopy" turns that off.
 * Ctrl+click buys and moves items, which speaks for both: a player who holds Ctrl for the price may click too early, and with Alt it is the app that has
 * to press Ctrl for a moment. So the default has Ctrl, the app never picks Alt on its own for an old key, and the settings say what Alt means.
 * None of the keys clicks. One of them, "home", sends the game's own chat command /hideout, once per press.
 * Ctrl+Alt+C isn't here: that is the game's own copy key and it doesn't change.
 */
export const KEY_ACTIONS = () => [
  ['toggle', T('Show / hide the window', 'Pencereyi göster / gizle'), T('The only key that hides the window. Opens it the way you left it.', 'Pencereyi yalnızca bu tuş gizler. Açınca bıraktığın hali gelir.')],
  ['search', T('Price check the item under the mouse', 'Farenin altındaki itemin fiyatına bak'), T('Opens the item on the price screen, with the mods that matter picked. Whether it searches right away is decided further down.', 'Itemi fiyat ekranında açar, önemli modları işaretli gelir. Hemen arayıp aramayacağı aşağıdan seçilir.')],
  ['affixes', T('What this item can roll', 'Bu iteme ne gelebilir?'), T('Copies the item under the mouse and lists every prefix and suffix it can get, prefixes first, with the tiers and their chances. Works on any item that has mods. It never searches.', 'Farenin altındaki itemi kopyalar, gelebilecek bütün prefix ve suffix\'leri kademeleri ve şanslarıyla listeler, önce prefix\'ler. Modu olan her itemde çalışır. Hiç arama yapmaz.')],
  ['prices', T('Open the price list', 'Fiyat listesini aç'), T('Divine, Chaos and Exalted against each other on top, below them the prices of orbs, omens, runes and uniques.', "En üstte Divine, Chaos ve Exalted'ın birbirine oranı, altında orb, omen, rune ve unique fiyatları.")],
  ['find', T('Search the market', 'Pazarda ara'), T('Opens Market search with the keyboard in its box: type the name of a Unique, a base or a kind of item and pick what it needs. It never searches on its own.', "Pazarda ara sayfasını açar, yazmaya hemen başlayabilirsin: Unique, base ya da item türünün adını yaz, aradığın özellikleri seç. Kendi başına arama yapmaz.")],
  ['runes', T('Price the Runeshape rewards', 'Runeshape ödüllerini fiyatla'), T("With the Runeshape Combinations list open in an Expedition: the prices appear next to the rows. They go when you press the key again, click or scroll. Takes one picture of the game window, which isn't saved and never leaves your PC.", "Expedition'da Runeshape Combinations listesi açıkken: fiyatlar satırların yanında çıkar. Tuşa yeniden basınca, tıklayınca ya da tekerleği çevirince gider. Oyun penceresinin tek bir resmini alır; resim saklanmaz, bilgisayarından çıkmaz.")],
  ['stash', T('Price your stash tab and inventory', 'Stash sekmeni ve envanterini fiyatla'), T('With a stash tab or your inventory open: what each stack is worth appears on the item, the totals at the top left. For orbs, runes, essences, uniques and everything else with a list price. Works with the Favours of a Ritual and War Spoils too. Press the key again to take the prices away. Takes one picture of the game window. It is not saved and never leaves your PC.', 'Stash sekmen ya da envanterin açıkken: her yığının değeri itemin üstünde, toplamlar sol üstte çıkar. Orb, rune, essence, unique ve liste fiyatı olan her şey için. Ritual\'daki Favours ve War Spoils pencerelerinde de çalışır. Fiyatları kapatmak için tuşa yeniden bas. Oyun penceresinin tek bir resmini alır; resim saklanmaz, bilgisayarından çıkmaz.')],
  ['army', T('Where to put your army', 'Ordunu nereye koyacağın'), T("A prototype, so it can be wrong. For the battles of Conquerors: on the battlefield, every place gets the name of the troop that belongs there, with the chance to win. Works on a mission's card and in the army window too. Press the key again to take it away. Takes one picture per press, which isn't saved and never leaves your PC.", 'Prototip, yanılabilir. Conquerors savaşları için: savaş alanında her yerin üstünde oraya koyacağın askerin adı ve kazanma oranı çıkar. Görev kartında ve ordu penceresinde de çalışır. Kapatmak için tuşa yeniden bas. Her basışta tek resim alır; resim saklanmaz, bilgisayarından çıkmaz.')],
  ['temple', T('Where your Temple cards go', 'Temple kartlarını nereye koyacağın'), T("A prototype, still being tested, so it can be wrong. With the Temple Console open: reads your temple and your cards, and the page says where each card goes, what you gain and what you lose. The page stays open while you click in the game. Press the key again to read the temple again. Takes one picture per press, which isn't saved and never leaves your PC.", 'Prototip, hâlâ deneme aşamasında, yanılabilir. Temple Console açıkken: tapınağını ve kartlarını okur; hangi kartın nereye konacağı, ne kazanıp ne kaybedeceğin sayfada yazar. Oyuna tıklarken sayfa açık kalır. Tapınak değişince tuşa yeniden bas. Her basışta tek resim alır; resim saklanmaz, bilgisayarından çıkmaz.')],
  ['guide', T('Show / hide the campaign guide', 'Campaign rehberini göster / gizle'), T('Hidden, it comes back in the next area. Turn the guide on in the General settings first.', 'Gizlenince sonraki bölgede geri gelir. Önce Genel ayarlardan rehberi aç.')],
  ['home', T('Go to your hideout', "Hideout'una git"), T("Sends /hideout in the game's chat, once per press. The app presses Enter for that, so send what you are typing and close any question on the screen first.", "Oyunun sohbetine /hideout yazıp gönderir, her basışta bir kez. Bunun için Enter'a basar; önce yarım kalan yazını gönder ve ekrandaki onay penceresini kapat.")],
] as const
/** What opens when Ctrl+Alt+C brings in a new item. */
export const COPY_THEN = () => [['stay', T('The page I was on', 'Kaldığım sayfa')], ['market', T('Price screen', 'Fiyat ekranı')], ['search', T('Price screen, search listings too', 'Fiyat ekranı, ilanları da ara')]] as const
export type CopyThen = ReturnType<typeof COPY_THEN>[number][0]
export const isCopyThen = (x: unknown): x is CopyThen => COPY_THEN().some(([id]) => id === x)
/** What a click back into the game does to the window. A crafting plan and the army are followed while clicking in the game, so by default those stay. */
export const CLICK_AWAY = () => [['auto', T('Hide it, but keep a plan open', 'Kapansın, plan açık kalsın')], ['always', T('Always hide it', 'Her zaman kapansın')], ['never', T('Leave it open', 'Açık kalsın')]] as const
export type ClickAway = ReturnType<typeof CLICK_AWAY>[number][0]
export const isClickAway = (x: unknown): x is ClickAway => CLICK_AWAY().some(([id]) => id === x)
/** plan: the window shows something to follow in the game; own: the click was on one of the app's own windows. */
export const goesWithClick = (how: ClickAway, { visible, plan, own }: { visible: boolean; plan: boolean; own: boolean }): boolean => visible && !own && (how === 'always' || (how === 'auto' && !plan))
export type KeyAction = ReturnType<typeof KEY_ACTIONS>[number][0]
/** What the window is told to do: a key, or the Price screen without a search. */
export type Go = KeyAction | 'market'
/** The keys that read the screen: one press, one picture (main.ts). */
export const PICTURE_KEYS = ['runes', 'stash', 'army', 'temple'] as const
export type PictureKey = typeof PICTURE_KEYS[number]
export const takesPicture = (a: Go): a is PictureKey => (PICTURE_KEYS as readonly Go[]).includes(a)
export type Keys = Partial<Record<KeyAction, string>>
export const isAction = (x: unknown): x is KeyAction => KEY_ACTIONS().some(([id]) => id === x)
export const DEFAULT_TOGGLE = 'Alt+H'
/** Has Ctrl in it, so that it can copy. Ctrl+E, Q, R, T, F, W and D belong to skills in the game when you move with WASD. */
export const DEFAULT_SEARCH = 'Ctrl+G'
/** The others start empty, so they don't clash with the keys of other programs. An item can be opened with the game's own Ctrl+Alt+C. */
export const DEFAULT_KEYS: Keys = { toggle: DEFAULT_TOGGLE, search: DEFAULT_SEARCH }
/** Works on the item under the mouse. Everything else opens or closes something, or takes a picture. */
export const needsItem = (a: KeyAction): boolean => a === 'search' || a === 'affixes'
/** The key can copy the item under the mouse: it needs one, and the player has picked a key for it. */
export const canCopy = (a: KeyAction, keys: Keys): boolean => needsItem(a) && !!keys[a]
/** Which part of the game's copy key the player holds with this shortcut. The app adds the other one. */
export const holdsOf = (keys: string): Holds => (split(keys)?.mods.includes('Ctrl') === false ? 'alt' : 'ctrl')
/** Does the player use a key with Alt for an item? Then the app presses Ctrl in the game for a moment (altNote). */
export const usesAlt = (keys: Keys): boolean => KEY_ACTIONS().some(([a]) => needsItem(a) && !!keys[a] && holdsOf(keys[a]!) === 'alt')
/** Windows key code -> [Electron name, name on screen]. A key that isn't listed can't be picked. */
const NAMED: Record<number, [string, string]> = {
  32: ['Space', 'Space'], 33: ['PageUp', 'Page Up'], 34: ['PageDown', 'Page Down'], 35: ['End', 'End'], 36: ['Home', 'Home'], 37: ['Left', '←'], 38: ['Up', '↑'], 39: ['Right', '→'], 40: ['Down', '↓'],
  45: ['Insert', 'Insert'], 46: ['Delete', 'Delete'], 106: ['nummult', 'Num *'], 107: ['numadd', 'Num +'], 109: ['numsub', 'Num -'], 110: ['numdec', 'Num .'], 111: ['numdiv', 'Num /'],
}
for (let i = 0; i < 10; i++) { NAMED[48 + i] = [String(i), String(i)]; NAMED[96 + i] = [`num${i}`, `Num ${i}`] }
for (let i = 0; i < 26; i++) { const c = String.fromCharCode(65 + i); NAMED[65 + i] = [c, c] }
for (let i = 1; i <= 24; i++) NAMED[111 + i] = [`F${i}`, `F${i}`]
/**
 * The keys with signs. Windows tells them apart by a code that belongs to the place on the keyboard, and Electron calls that code by what a US keyboard
 * has there: the key left of 1 is always "`", and it writes " on a Turkish keyboard. So the name on screen comes from the player's own keyboard (setSigns).
 */
const SIGNS: Record<number, string> = { 186: ';', 187: '=', 188: ',', 189: '-', 190: '.', 191: '/', 192: '`', 219: '[', 220: '\\', 221: ']', 222: "'" }
for (const [code, c] of Object.entries(SIGNS)) NAMED[Number(code)] = [c, c]
export const SIGN_CODES: readonly number[] = Object.keys(SIGNS).map(Number)
const isSign = (key: string): boolean => Object.values(SIGNS).includes(key)
const LABEL = new Map(Object.values(NAMED)), MODS = ['Ctrl', 'Alt', 'Shift'] as const

/** What the player's keyboard writes with each of the keys in SIGN_CODES. The main process asks Windows, the window gets it from the preload script. */
export function setSigns(signs: unknown): void {
  if (signs && typeof signs === 'object') for (const [code, c] of Object.entries(signs)) if (code in SIGNS && typeof c === 'string' && /^\S$/u.test(c)) LABEL.set(SIGNS[Number(code)]!, c)
}
setSigns((globalThis as { helper?: { signs?: unknown } }).helper?.signs)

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
const CODES = new Map(Object.entries(NAMED).map(([code, [key]]) => [key, Number(code)]))
/** Windows key code of the key in a shortcut, without Ctrl, Alt and Shift. */
export const codeOfKey = (keys: string): number | null => CODES.get(split(keys)?.key ?? '') ?? null
const label = (key: string): string => (key === 'Space' ? T('Space', 'Boşluk') : key === 'numdec' ? T('Num .', 'Num ,') : LABEL.get(key)!)
export const caps = (keys: string): string[] => { const s = split(keys); return s ? [...s.mods, label(s.key)] : [keys] }

/** Why this key can't be picked; null if it can. */
export function keyProblem(keys: string, action: KeyAction, all: Keys): string | null {
  const s = split(keys)
  if (!s) return T("This key can't be used. Pick a letter, a number, a sign like comma, an F key, an arrow or a numpad key.", 'Bu tuş kullanılamıyor. Harf, rakam, virgül gibi bir işaret, F tuşu, ok veya numara tuşu seç.')
  const f = /^F\d+$/.test(s.key), ctrl = s.mods.includes('Ctrl'), alt = s.mods.includes('Alt'), letter = /^[A-Z0-9]$/.test(s.key) || isSign(s.key)
  if (keys === 'Ctrl+Alt+C' || (ctrl && !alt && s.key === 'C')) return T("That's the game's own copy key, so you can't use it here.", 'Bu, oyunun kopyalama tuşu; değiştirilemez.')
  if (ctrl && alt && letter) return T("Ctrl+Alt is the same as AltGr, so you couldn't type characters like @ anymore. Try just Alt or just Ctrl.", 'Ctrl+Alt, AltGr ile aynıdır; @ gibi işaretleri yazamazsın. Yalnızca Alt veya yalnızca Ctrl dene.')
  if (needsItem(action) && !ctrl && !alt) return T("On its own this key can't copy an item. Press it together with Ctrl or Alt.", 'Bu tuş tek başına item kopyalayamaz. Ctrl veya Alt ile birlikte bas.')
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
const name = (keys: string): string => caps(keys).join('+')
/** The skills on the game's second bar, unless the player changed them. A shortcut on one of these takes the key away from the game, in the middle of a fight too, so it is only saved if the player says so. */
const SKILLS = /^Ctrl\+[QWERTDF]$/
/** Next to the button that takes a skill key anyway, and once it is saved. */
export const skillOffer = (): string => T("No skill on that key? You can use it anyway. The game won't see it while the app is running.", 'O tuşta skill yok mu? Yine de kullanabilirsin. Uygulama çalışırken oyun bu tuşu görmez.')
export const skillNote = (keys: string): string => T(`Saved. While the app is running, the game won't see ${name(keys)}, so a skill on that key won't work.`, `Kaydedildi. Uygulama çalışırken oyun ${name(keys)} tuşunu görmez, o tuştaki skill çalışmaz.`)
/** Said when a key that copies gets Alt: what the app does for it. */
export const altNote = (): string => T('With Alt, the app presses Ctrl in the game for a moment, because the game only copies with Ctrl. It does that only while you hold Alt and no mouse button is down. Still, don\'t click in a shop at that very moment. It also lets go of your Alt for a moment, so that the item\'s description doesn\'t get in the way.', "Alt'lı tuşta uygulama oyuna bir anlığına Ctrl basar, çünkü oyun yalnızca Ctrl ile kopyalıyor. Bunu yalnızca sen Alt'ı tutarken ve fare tuşu basılı değilken yapar. Yine de dükkânda tam o anda tıklama. Bir de Alt'ını bir an bırakır, itemin açıklama kutusu araya girmesin diye.")
/** The same key with Ctrl instead of Alt, or Alt instead of Ctrl. A single F key gets Ctrl, if it needs that. */
export function swapped(keys: string, action: KeyAction): string | null {
  const s = split(keys)
  if (!s) return null
  const ctrl = s.mods.includes('Ctrl'), alt = s.mods.includes('Alt'), rest = s.mods.filter((m) => m === 'Shift')
  if (ctrl === alt) return !ctrl && needsItem(action) && /^F\d+$/.test(s.key) ? ['Ctrl', ...rest, s.key].join('+') : null
  return [ctrl ? 'Alt' : 'Ctrl', ...rest, s.key].join('+')
}
export interface Picked { /** The key to save; null: none. */ keys: string | null; /** What the player has to know: another key was saved, or why none was. */ note: string | null; /** The key that was pressed, if nothing speaks against it but the skill in the game: the player can take it anyway. */ skill?: string }
/**
 * A key was pressed in the settings. One that is in use, belongs to a skill or can't copy isn't saved: the same key with Ctrl instead of Alt
 * (or the other way round) takes its place if that one works, and if it doesn't either, nothing changes and the reason is shown.
 * free: no other program has registered the key in Windows; anyway: the player wants this one even though it is a skill key. Nothing else gives way to that.
 */
export function pickKey(keys: string, action: KeyAction, all: Keys, free: (keys: string) => boolean, anyway = false): Picked {
  const forSkill = (k: string): boolean => SKILLS.test(k) && !(anyway && k === keys)
  const why = (k: string): string | null => keyProblem(k, action, all)
    ?? (forSkill(k) ? T(`${name(k)} is a skill key in the game.`, `${name(k)} oyunda skill tuşudur.`) : free(k) ? null : T(`Another program is using ${name(k)}.`, `${name(k)} tuşunu başka bir program kullanıyor.`))
  const bad = why(keys), about = (k: string): string => (needsItem(action) && holdsOf(k) === 'alt' ? altNote() : '')
  if (!bad) return { keys, note: SKILLS.test(keys) ? skillNote(keys) : about(keys) || null }
  const skill = forSkill(keys) && !keyProblem(keys, action, all) && free(keys) ? { skill: keys } : {}
  const other = swapped(keys, action), worse = other && why(other), alt = other && !worse && about(other)
  // Never Alt on its own for a key that copies: the app presses Ctrl for that, so the player has to pick it
  if (other && !worse && !alt) return { keys: other, note: `${bad} ${T(`${name(other)} was saved instead of ${name(keys)}.`, `${name(keys)} yerine ${name(other)} kaydedildi.`)}`, ...skill }
  const hint = ['Ctrl+G', 'Ctrl+H', 'Ctrl+B', 'Ctrl+N', 'Ctrl+J'].find((k) => !why(k)), also = worse && worse !== bad ? ` ${worse}` : ''
  const like = [hint, alt ? other : null].filter((k) => !!k).map((k) => name(k!)).join(T(' or ', ' ya da '))
  return { keys: null, note: `${bad}${also} ${like ? T(`Nothing was saved. Pick another key, like ${like}.`, `Kaydedilmedi, ${like} gibi başka bir tuş seç.`) : T('Nothing was saved. Pick another key.', 'Kaydedilmedi, başka bir tuş seç.')}`, ...skill }
}
/** A shortcut that changed with an update: what it was and what it is now; null: it has no key anymore. */
export type Moved = [action: KeyAction, from: string, to: string | null]
/**
 * Reads the keys on disk. Up to 0.20.1 a key for an item could do without Ctrl, and then it copied nothing. Such a key gets Ctrl instead of
 * Alt if that's free, otherwise the default. The window says what changed. alt: the player has picked a price key with Alt since it copies
 * (0.22.0) and was told what the app does for it; without that it doesn't start pressing Ctrl for anyone.
 */
export function upgradeKeys(raw: unknown, alt = false): { keys: Keys; moved: Moved[] } {
  const keys = readKeys(raw), moved: Moved[] = [], was = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  for (const [id] of KEY_ACTIONS()) {
    const from = was[id], s = typeof from === 'string' ? split(from) : null
    if (typeof from !== 'string' || !s || !needsItem(id) || s.mods.includes('Ctrl') || (alt && s.mods.includes('Alt'))) continue
    delete keys[id]
    const to = [swapped(from, id), id === 'search' ? DEFAULT_SEARCH : null].find((k) => k && !SKILLS.test(k) && !keyProblem(k, id, keys)) ?? null
    if (to) keys[id] = to
    moved.push([id, from, to])
  }
  return { keys, moved }
}
/** What is still to be said about an update, from the settings on disk. */
export const readMoved = (raw: unknown): Moved[] => (Array.isArray(raw) ? raw : []).filter((m): m is Moved => Array.isArray(m) && m.length === 3 && isAction(m[0]) && typeof m[1] === 'string' && !!split(m[1]) && (m[2] === null || (typeof m[2] === 'string' && !!split(m[2]))))
