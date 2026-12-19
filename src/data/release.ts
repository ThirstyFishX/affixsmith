/**
 * The newest version of the app, told by one small file on the "data" branch (.github/workflows/announce.yml writes it).
 * It sits outside the folders of the data formats, so a copy of the app finds it however old its data format is.
 */
export const RELEASE_FILE = 'app.json'
export const SETUP = 'Affixsmith-Setup.exe'
export interface Release {
  version: string
  /** Checksum and size of the setup. null: this version isn't installed by the app, it only says that it's out. */
  setup: { sha256: string; size: number } | null
}
const MIN = 1_000_000, MAX = 400_000_000

export function readRelease(text: string): Release {
  const r = JSON.parse(text) as Release | null, s = r?.setup
  if (typeof r?.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(r.version)) throw new Error('unexpected release file')
  const good = !!s && typeof s.sha256 === 'string' && /^[0-9a-f]{64}$/.test(s.sha256) && Number.isSafeInteger(s.size) && s.size >= MIN && s.size <= MAX
  return { version: r.version, setup: good ? { sha256: s.sha256, size: s.size } : null }
}
