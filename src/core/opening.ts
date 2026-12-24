/**
 * When the window may be seen. Its page needs a moment, and much longer on a computer that is busy or out of memory, for example while the
 * game loads. An empty window looks broken, so it waits until the page is there, whoever asked for it: the start, a second start, a key or the tray.
 */
export const SLOW = 8000
export function createOpening(d: { show: () => void; /** It takes long: say so once, or the player starts the app again and again. */ slow: () => void; later: (f: () => void, ms: number) => void }) {
  let ready = false, wanted = false, told = false
  return {
    want(): void {
      if (ready) return d.show()
      if (wanted) return
      wanted = true
      d.later(() => { if (wanted && !ready && !told) { told = true; d.slow() } }, SLOW)
    },
    /** The player hid it before it was there. */
    drop(): void { wanted = false },
    /** The page is there. */
    drawn(): void { ready = true; if (wanted) { wanted = false; d.show() } },
    /** The page broke down and starts over. true: somebody still waits for the window. */
    gone(): boolean { ready = false; return wanted },
  }
}
