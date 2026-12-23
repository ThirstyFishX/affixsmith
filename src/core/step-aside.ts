/**
 * After a click on the game the window gets out of the way. Coming from another program, a browser for example, that click is what brings the game
 * to the front, and Windows needs a moment for it: until then it is asked again a few times. Nothing is hidden while the game isn't in front.
 */
export const TRIES = [0, 150, 400, 1000] as const
export function createStepAside(d: { /** The game is in front. */ front: () => boolean; hide: () => void; later: (f: () => void, ms: number) => void }) {
  let nth = 0
  return {
    clicked(): void {
      const mine = ++nth, look = (i: number): void => {
        if (mine !== nth) return
        if (d.front()) { nth++; d.hide(); return }
        if (i + 1 < TRIES.length) d.later(() => look(i + 1), TRIES[i + 1]! - TRIES[i]!)
      }
      look(0)
    },
    /** The player wants the window after all: a key was pressed, or the next click was somewhere else. */
    stay(): void { nth++ },
  }
}
