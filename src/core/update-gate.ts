/**
 * A new version is out: the window shows only that until it is installed, because many players never notice a small link and stay on
 * old versions. Nobody may be shut out by it, though: whoever can't update from here can always go on with the version they have.
 */
export interface UpdateGate {
  version: string
  /** 'go': the button installs it. 'page': this copy can't do that, the button opens the download page. */
  view: 'go' | 'getting' | 'starting' | 'page'
  /** Going on without it is offered. */ skip: boolean
}
export function updateGate(s: { version: string | null; step: string; self: boolean } | null, o: { /** The button was pressed and it didn't work. */ failed: boolean; /** The version the player goes on without, until the app is started again. */ skipped: string | null; /** Installing by itself is switched on. */ auto: boolean }): UpdateGate | null {
  if (!s?.version) return null
  if (s.step === 'starting') return { version: s.version, view: 'starting', skip: false }
  if (o.skipped === s.version) return null
  return { version: s.version, view: !s.self ? 'page' : s.step === 'getting' ? 'getting' : 'go', skip: !s.self || o.failed || !o.auto }
}
