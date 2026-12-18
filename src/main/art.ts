import { app, protocol } from 'electron'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Send } from './wire.ts'

/**
 * art://i/<yol> : item ve rün resimleri. Uygulamayla birlikte gelmez; ilk gerektiğinde RePoE-fork'tan
 * indirilir ve diskte saklanır. Yalnızca bu tek adrese gidebilir.
 */
const SOURCE = 'https://repoe-fork.github.io/poe2/Art/'
const SAFE = /^[\w '()&,.-]+(?:\/[\w '()&,.-]+)*$/
const MAX_BYTES = 3_000_000

export const registerArtScheme = (): void => protocol.registerSchemesAsPrivileged([{ scheme: 'art', privileges: { standard: true, secure: true } }])

export function serveArt(send: Send): void {
  const dir = path.join(app.getPath('userData'), 'art')
  const missing = new Set<string>()
  const none = () => new Response(null, { status: 404 })
  const image = (b: Buffer) => new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=86400' } })
  protocol.handle('art', async (req) => {
    const name = decodeURIComponent(new URL(req.url).pathname.slice(1))
    if (!SAFE.test(name) || name.includes('..') || missing.has(name)) return none()
    const file = path.join(dir, `${createHash('sha1').update(name).digest('hex')}.webp`)
    try { return image(await fs.promises.readFile(file)) } catch { /* önbellekte yok */ }
    try {
      const r = await send(SOURCE + (name.startsWith('SkillIcons/') ? '2DArt/' : '2DItems/') + name.split('/').map(encodeURIComponent).join('/') + '.webp', { signal: AbortSignal.timeout(15_000) })
      if (r.status === 404) { missing.add(name); return none() }
      const body = Buffer.from(await r.arrayBuffer())
      if (!r.ok || body.length > MAX_BYTES || body.toString('latin1', 8, 12) !== 'WEBP') return none()
      await fs.promises.mkdir(dir, { recursive: true })
      await fs.promises.writeFile(file, body)
      return image(body)
    } catch { return none() } // internet yok: panel resimsiz çalışır
  })
}
