import type { KeyAction, Keys } from '../core/keys.ts'

/**
 * Registers the picked keys in Windows as shortcuts, only while the game or this window is in front. That way the same key stays free in other
 * programs and doesn't reach the game and open a panel there. A key that can't be registered belongs to another program.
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
    for (const a of taken) d.log(`${keys[a]} is taken by another program`)
    d.onTaken()
  }
  return {
    tick,
    state: (): { keys: Keys; taken: KeyAction[] } => ({ keys: { ...keys }, taken: [...taken] }),
    set(next: Keys): void { release(); taken = []; keys = next; tick() },
    /** While the settings page waits for a new key, the old ones shouldn't fire. */
    pause(p: boolean): void { paused = p; tick() },
    paused: () => paused,
    /** Can this key be registered, or does another program have it? Tried for a moment, while the settings page waits for a key. */
    free(k: string): boolean {
      if (on && list().some(([a, x]) => x === k && !taken.includes(a))) return true
      if (!d.register(k, () => {})) return false
      d.unregister(k)
      return true
    },
  }
}
