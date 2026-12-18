/**
 * Kullanıcının seçtiği tuşlar. Hepsi yalnızca bu pencereyi yönetir; hiçbiri oyuna tuş, tıklama veya sohbet komutu göndermez.
 * Ctrl+Alt+C burada yoktur: o oyunun kendi kopyalama tuşudur ve değişmez.
 */
export const KEY_ACTIONS = [
  ['open', 'Itemi göster, tekrar basınca gizle', 'Kopyaladığın itemi açar.'],
  ['toggle', 'Pencereyi göster / gizle', 'Panoya bakmaz, son hali açar.'],
  ['search', 'Itemin fiyatına bak', 'Üstünde durduğun itemin benzerlerini arayıp ilanları listeler.'],
  ['prices', 'Fiyat listesini aç', 'Orb, omen, rün ve unique fiyatları.'],
  ['runes', 'Runeshape ödüllerini fiyatla', 'Expedition\'daki Runeshape Combinations listesi açıkken bas. Oyun penceresinin tek bir resmini alır, ödülleri okuyup fiyatlarını yazar. Resim saklanmaz ve bilgisayarından çıkmaz.'],
  ['advice', 'Öneri sekmesini aç', ''],
  ['how', 'Nasıl yapılır? sekmesini aç', ''],
  ['mods', 'Ne gelebilir? sekmesini aç', ''],
  ['ways', 'Craft yolları sekmesini aç', ''],
  ['market', 'Fiyat sekmesini aç', ''],
] as const
/** Ctrl+Alt+C yeni bir item getirince açılacak yer. */
export const COPY_THEN = [['stay', 'Kaldığım sekme'], ['market', 'Fiyat sekmesi'], ['search', 'Fiyat sekmesi, ilanları da ara']] as const
export type CopyThen = (typeof COPY_THEN)[number][0]
export const isCopyThen = (x: unknown): x is CopyThen => COPY_THEN.some(([id]) => id === x)
export type KeyAction = (typeof KEY_ACTIONS)[number][0]
export type Keys = Partial<Record<KeyAction, string>>
export const isAction = (x: unknown): x is KeyAction => KEY_ACTIONS.some(([id]) => id === x)
export const DEFAULT_OPEN = 'Alt+C'
/** Diğerleri boş gelir: aynı bilgisayardaki başka programların tuşlarıyla çakışmasın. */
export const DEFAULT_KEYS: Keys = { open: DEFAULT_OPEN }

/** Windows tuş kodu -> [Electron adı, ekrandaki ad]. Listede olmayan tuş seçilemez. */
const NAMED: Record<number, [string, string]> = {
  32: ['Space', 'Boşluk'], 33: ['PageUp', 'Page Up'], 34: ['PageDown', 'Page Down'], 35: ['End', 'End'], 36: ['Home', 'Home'], 37: ['Left', '←'], 38: ['Up', '↑'], 39: ['Right', '→'], 40: ['Down', '↓'],
  45: ['Insert', 'Insert'], 46: ['Delete', 'Delete'], 106: ['nummult', 'Num *'], 107: ['numadd', 'Num +'], 109: ['numsub', 'Num -'], 110: ['numdec', 'Num ,'], 111: ['numdiv', 'Num /'],
}
for (let i = 0; i < 10; i++) { NAMED[48 + i] = [String(i), String(i)]; NAMED[96 + i] = [`num${i}`, `Num ${i}`] }
for (let i = 0; i < 26; i++) { const c = String.fromCharCode(65 + i); NAMED[65 + i] = [c, c] }
for (let i = 1; i <= 24; i++) NAMED[111 + i] = [`F${i}`, `F${i}`]
const LABEL = new Map(Object.values(NAMED)), MODS = ['Ctrl', 'Alt', 'Shift'] as const

export interface Press { keyCode: number; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }
/** Basılan tuşların adı; henüz yalnızca Ctrl/Alt/Shift basılıysa null, kullanılamayan tuşsa ''. */
export function fromPress(e: Press): string | null {
  if ([16, 17, 18].includes(e.keyCode)) return null
  const key = NAMED[e.keyCode]
  return !key || e.metaKey ? '' : [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', key[0]].filter(Boolean).join('+')
}
export function split(keys: string): { mods: string[]; key: string } | null {
  const parts = keys.split('+'), key = parts.pop()!, ok = LABEL.has(key) && parts.every((m, i) => MODS.indexOf(m as 'Ctrl') > (i ? MODS.indexOf(parts[i - 1] as 'Ctrl') : -1))
  return ok ? { mods: parts, key } : null
}
export const caps = (keys: string): string[] => { const s = split(keys); return s ? [...s.mods, LABEL.get(s.key)!] : [keys] }

/** Bu tuş neden seçilemez; seçilebiliyorsa null. */
export function keyProblem(keys: string, action: KeyAction, all: Keys): string | null {
  const s = split(keys)
  if (!s) return 'Bu tuş kullanılamıyor. Harf, rakam, F tuşu, ok veya numara tuşu seç.'
  const f = /^F\d+$/.test(s.key), ctrl = s.mods.includes('Ctrl'), alt = s.mods.includes('Alt'), letter = /^[A-Z0-9]$/.test(s.key)
  if (keys === 'Ctrl+Alt+C' || (ctrl && !alt && s.key === 'C')) return 'Bu, oyunun kopyalama tuşu; değiştirilemez.'
  if (ctrl && alt && letter) return 'Ctrl+Alt, AltGr ile aynıdır; @ gibi işaretleri yazamazsın. Yalnızca Alt veya yalnızca Ctrl dene.'
  if (!f && !ctrl && !alt) return 'Tek başına bu tuş sohbette yazmanı bozar. Ctrl veya Alt ile birlikte bas.'
  if (['Alt+F4', 'Ctrl+V', 'Ctrl+X', 'Ctrl+A', 'Ctrl+Z', 'Alt+Space'].includes(keys)) return 'Bu tuşu Windows kullanıyor.'
  const other = KEY_ACTIONS.find(([id]) => id !== action && all[id] === keys)
  return other ? `Bu tuş zaten kullanılıyor: ${other[1]}.` : null
}
/** Diskteki ayarı denetler: bozuk, yasak veya yinelenen tuş atılır. Ayar hiç yoksa varsayılan gelir. */
export function readKeys(raw: unknown): Keys {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_KEYS }
  const out: Keys = {}
  for (const [id] of KEY_ACTIONS) { const k = (raw as Record<string, unknown>)[id]; if (typeof k === 'string' && !keyProblem(k, id, out)) out[id] = k }
  return out
}
