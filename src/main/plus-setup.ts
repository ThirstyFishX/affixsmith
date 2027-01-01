import { createPublicKey, verify, type KeyObject } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { PLUS } from '../core/brand.ts'
import { readRelease, type Release } from '../data/release.ts'
import { createUpgrade, type UpgradeState } from './upgrade.ts'

/**
 * "Switch to Plus+": gets the Setup of the other program and starts it, after the player has read about the risk and agreed. It takes the same way as a new
 * version of this app: size and checksum have to be the announced ones, and the announcement has to be signed. Nothing here knows an account or a key.
 */
const NOTE = 'https://raw.githubusercontent.com/ThirstyFishX/app-updates/main/plus.txt', PUBLIC = 'MCowBQYDK2VwAyEA9zIUzVvAfa+f/Vq655iexwFpoX57N9fCJf1mQzZAgOI='
/** Where its Setup puts it if nobody picks another folder. */
export const plusExe = (local: string): string => path.join(local, 'Programs', 'Affixsmith Plus', 'Affixsmith Plus.exe')
export function readPlus(text: string, key: KeyObject | string = PUBLIC): Release {
  const [body = '', sig = ''] = text.trim().split('.'), pub = typeof key === 'string' ? createPublicKey({ key: Buffer.from(key, 'base64'), format: 'der', type: 'spki' }) : key
  if (!verify(null, Buffer.from(`affixsmith-plus update 2\n${body}`), pub, Buffer.from(sig, 'base64url'))) throw new Error('the note is not signed by us')
  return readRelease(Buffer.from(body, 'base64url').toString('utf8'))
}
type Parts = Parameters<typeof createUpgrade>[0]
/** ok: this app closes and the other one opens. page: it can't be done from here. */
export type Switched = 'ok' | 'page' | 'failed'
export function createPlusSetup(d: Pick<Parts, 'wire' | 'now' | 'log' | 'run' | 'quit'> & {
  /** The folder in which Plus+ keeps its own new versions; it clears away the Setup at its first start. */ dir: string
  exe: string; able: boolean; /** Opens the program once this app has closed. */ open: (exe: string) => void; onState: (s: UpgradeState) => void; key?: KeyObject
}) {
  let getting: ReturnType<typeof createUpgrade> | null = null, running: Promise<Switched> | null = null
  async function go(): Promise<Switched> {
    if (!d.able) return 'page'
    if (fs.existsSync(d.exe)) { d.open(d.exe); return 'ok' }
    // A Setup that was started and didn't finish gets another try, because the player asks for it again
    try { if ((JSON.parse(fs.readFileSync(path.join(d.dir, 'update.json'), 'utf8')) as { tried?: unknown }).tried === true) { fs.rmSync(d.dir, { recursive: true, force: true }); getting = null } } catch { /* the first time */ }
    getting ??= createUpgrade({ wire: d.wire, dir: d.dir, version: '0.0.0', now: d.now, log: (s) => d.log(`Plus+: ${s}`), installed: () => true, on: () => false, gameOpen: () => false, away: () => false, run: d.run, quit: d.quit, onState: d.onState,
      from: { note: NOTE, file: (v) => `https://github.com/${PLUS}/releases/download/v${v}/Affixsmith-Plus-Setup.exe`, read: (t) => readPlus(t, d.key), long: 2_000_000 } })
    return getting.press()
  }
  return { press: (): Promise<Switched> => (running ??= go().catch((): Switched => 'failed').finally(() => { running = null })) }
}
