import type { KeyAction } from '../core/keys.ts'

export interface KeyEvent { keycode: number; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }
export interface Deps {
  keyC: number
  isGameFront: () => boolean
  isSelfFront: () => boolean
  isVisible: () => boolean
  /** "Ctrl+C ile otomatik aç" ayarı. */
  openOnCopy: () => boolean
  counter: () => number
  readText: () => Promise<string>
  wait: (ms: number) => Promise<void>
  now: () => number
  /** Alt+C'yi bu dinleyici de "itemi göster" saysın mı; kullanıcı başka tuş seçtiyse hayır. */
  altCOpens: () => boolean
  /** Ctrl+Alt+C yeni item getirince yapılacak iş; null: yalnızca gösterilir. */
  copyThen: () => KeyAction | null
  /** asked: oyuncu pencereyi özellikle istedi; item yoksa nedeni de yazılmalı. then: item okunduktan sonra ne yapılacağı. */
  onItemText: (text: string, asked: boolean, then: KeyAction | null) => void
  /** Panoda yeni bir şey yok; iş eldeki itemle yapılır. */
  onAction: (a: KeyAction) => void
  /** Oyun penceresinin tek karesi istenir; kare alınınca pencere açılır. */
  onShoot: () => void
  /** Klavye bizim pencerede kalmış: bırakılır. */
  release: () => void
  /** Ctrl+Alt+C yeni item getirmedi; ekranda eski item kalacağı için nedeni yazılır. */
  onMissed: (why: Missed) => void
  open: () => void
  hide: () => void
  /** Yalnızca ne olduğunu yazar, pano içeriğini asla. */
  log: (what: string) => void
}

/** self: tuşa basılınca klavye bizim penceredeydi; away: başka bir programdaydı; empty: oyun bir şey kopyalamadı; same: pencere açıldı ama yeni kopya yok. */
export type Missed = 'self' | 'away' | 'empty' | 'same'

const STEP_MS = 15
const MAX_WAIT_MS = 400
/** Aynı Alt+C basışı iki yoldan (pasif dinleyici + Windows kısayolu) gelebilir; bu süre içindeki ikincisi sayılmaz. */
const SAME_PRESS_MS = 300
/** Tuş basılı tutulunca Windows kısayolu yaklaşık yarım saniye sonra tekrarlayabilir. */
const REPEAT_MS = 600

/**
 * Oyuncunun kendi bastığı tuşları dinler:
 *  - Alt+C: pencereyi panodaki itemle açar; yeni bir kopya yoksa gizler,
 *  - Ctrl+Alt+C: oyun itemi kopyalar, pencere aynı basışta açılır,
 *  - Ctrl+C: pencere zaten açıksa (ya da ayar açıksa) itemi yeniler,
 *  - kullanıcının seçtiği diğer tuşlar (core/keys.ts): pencereyi ilgili sekmede açar.
 * GGG kuralı: pano, her elle tuş basışında en fazla bir kez okunabilir. Bu yüzden
 *  - tuş basılı tutulunca gelen tekrarlar yok sayılır,
 *  - oyun metni yazana kadar içerik değil yalnızca değişim sayacı izlenir, sonra tek okuma yapılır,
 *  - oyun ya da bu pencere önde değilken pano hiç okunmaz.
 */
export function createCopyListener(d: Deps) {
  let held = false
  let busy = false
  /** Son okumadaki sayaç: değişmediyse panoda yeni bir şey yoktur. */
  let seen = -1
  /** Pencerenin en son istendiği andaki sayaç: aynıysa Alt+C "gizle" demektir. */
  let shownAt = -1
  let last: KeyAction | null = null
  const lastAt = new Map<KeyAction, number>()
  const samePress = (within: number, a: KeyAction = 'open'): boolean => { const t = d.now(), same = t - (lastAt.get(a) ?? -Infinity) < within; lastAt.set(a, t); return same }

  async function readOnce(asked: boolean, then: KeyAction | null = null, tell = asked): Promise<string> {
    if (d.counter() === seen) { if (then) d.onAction(then); if (tell && (!then || then === 'search' || then === 'market')) d.onMissed('same'); return 'panoda yeni bir şey yok' }
    seen = d.counter()
    d.onItemText(await d.readText(), asked, then)
    return 'pano bir kez okundu'
  }

  /** Runeshape tuşu: pano okunmaz, oyun öndeyken bir basış bir resim. */
  function shoot(): void {
    if (!d.isGameFront()) { d.log('tuş runes: yok sayıldı (oyun önde değil)'); return }
    last = 'runes'
    d.log('tuş runes: oyun penceresinin bir resmi istendi')
    d.onShoot()
  }

  /** Seçilen tuş: en çok bir pano okuması, sonra pencere. Aynı tuşa yeniden basmak gizler; "pazarda ara" gizlemez. */
  async function act(a: KeyAction): Promise<void> {
    if (busy || !(d.isGameFront() || d.isSelfFront())) return
    busy = true
    try {
      const again = d.isVisible() && (a === 'toggle' || (a !== 'search' && last === a && d.counter() === shownAt))
      last = a
      if (again) { d.hide(); d.log(`tuş ${a}: gizlendi`); return }
      d.log(`tuş ${a}: ${a === 'toggle' || a === 'prices' ? 'pano okunmadı' : await readOnce(true, a)}`)
      if (a === 'prices') d.onAction(a)
      d.open()
      shownAt = d.counter()
    } finally { busy = false }
  }

  async function pressed(e: Pick<KeyEvent, 'ctrlKey' | 'altKey'>): Promise<void> {
    const keys = `${e.ctrlKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}C`
    const game = d.isGameFront()
    if (busy || !(game || (d.isSelfFront() && !e.ctrlKey))) {
      const self = !busy && d.isSelfFront()
      d.log(`${keys}: yok sayıldı (${busy ? 'önceki basış sürüyor' : self ? 'klavye bu penceredeydi' : 'oyun önde değil'})`)
      if (!busy && e.altKey && d.isVisible()) { if (self) d.release(); d.onMissed(self ? 'self' : 'away') }
      return
    }
    if (!e.altKey && !d.isVisible() && !d.openOnCopy()) { d.log(`${keys}: pencere kapalı, pano okunmadı`); return }
    busy = true
    let missed = false
    try {
      if (!e.ctrlKey) {
        if (d.isVisible() && d.counter() === shownAt) { d.hide(); d.log(`${keys}: gizlendi`); return }
      } else {
        const before = d.counter()
        for (let t = 0; t < MAX_WAIT_MS && d.counter() === before; t += STEP_MS) await d.wait(STEP_MS)
        // Oyun panoyu birkaç adımda yazar; yarım metin okunmasın
        for (let n = d.counter(), i = 0; n !== before && i < 4; i++) { await d.wait(STEP_MS); if (d.counter() === n) break; n = d.counter() }
        missed = e.altKey && d.counter() === before
      }
      d.log(`${keys}: ${await readOnce(e.altKey, e.ctrlKey && e.altKey && !missed ? d.copyThen() : null, e.altKey && !missed)}`)
      if (missed) d.onMissed('empty') // okumadan sonra: panoda kalmış eski bir item ekrana gelse bile uyarı silinmesin
      if (e.altKey) { d.open(); last = 'open' }
      if (e.altKey || d.openOnCopy()) shownAt = seen
    } finally {
      busy = false
    }
  }

  return {
    async keydown(e: KeyEvent): Promise<void> {
      if (e.keycode !== d.keyC || held) return
      held = true
      if (e.shiftKey || !(e.ctrlKey || e.altKey)) return
      if (!e.ctrlKey && (!d.altCOpens() || samePress(SAME_PRESS_MS))) return
      await pressed(e)
    },
    /** Windows'un kayıtlı kısayolu bildirdi. "open" aynı basışta dinleyiciden de gelebilir; basılı tutma tekrarı sayılmaz. */
    async press(a: KeyAction): Promise<void> {
      if ((a === 'open' && held) || samePress(REPEAT_MS, a)) return
      if (a === 'runes') { shoot(); return }
      await (a === 'open' ? pressed({ ctrlKey: false, altKey: true }) : act(a))
    },
    /** Panoya uygulamanın kendisi yazdı (satıcı mesajı): sıradaki basış bunu item sanıp okumasın. */
    skip(): void { seen = shownAt = d.counter() },
    keyup(e: KeyEvent): void {
      if (e.keycode === d.keyC) held = false
    },
  }
}
