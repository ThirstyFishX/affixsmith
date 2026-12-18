import type { KeyAction, Keys } from '../core/keys.ts'

/**
 * Seçilen tuşları Windows'a kısayol olarak kaydeder; yalnızca oyun ya da bu pencere öndeyken. Böylece aynı tuş başka
 * programlarda serbest kalır ve oyuna gidip bir panel açmaz. Kaydedilemeyen tuş başka bir programdadır.
 */
export interface ShortcutDeps {
  front: () => boolean
  register: (keys: string, press: () => void) => boolean
  unregister: (keys: string) => void
  press: (a: KeyAction) => void
  log: (s: string) => void
  onTaken: () => void
}
export function createShortcuts(d: ShortcutDeps, start: Keys) {
  let keys = start, on = false, paused = false, taken: KeyAction[] = []
  const list = () => Object.entries(keys) as [KeyAction, string][]
  function release(): void { if (on) for (const [a, k] of list()) if (!taken.includes(a)) d.unregister(k); on = false }
  function tick(): void {
    const want = !paused && d.front()
    if (want === on) return
    if (!want) { release(); return }
    on = true
    const before = taken.join()
    taken = list().filter(([a, k]) => !d.register(k, () => d.press(a))).map(([a]) => a)
    if (taken.join() === before) return
    for (const a of taken) d.log(`${keys[a]} başka bir programda kayıtlı`)
    d.onTaken()
  }
  return {
    tick,
    state: (): { keys: Keys; taken: KeyAction[] } => ({ keys: { ...keys }, taken: [...taken] }),
    set(next: Keys): void { release(); taken = []; keys = next; tick() },
    /** Ayar penceresinde yeni tuş beklenirken eski tuşlar tetiklenmesin. */
    pause(p: boolean): void { paused = p; tick() },
    paused: () => paused,
  }
}
