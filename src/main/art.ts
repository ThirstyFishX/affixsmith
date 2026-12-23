import { app, protocol } from 'electron'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Send } from './wire.ts'

/**
 * art://i/<path> : pictures of items and runes. They don't come with the app; each is downloaded from RePoE-fork when it is first needed
 * and kept on disk. It can only go to this one address. The stash key compares what it sees with these pictures (ui/stash.tsx).
 */
const SOURCE = 'https://repoe-fork.github.io/poe2/Art/'
const SAFE = /^[\w '()&,.-]+(?:\/[\w '()&,.-]+)*$/
const MAX_BYTES = 3_000_000

export const registerArtScheme = (): void => protocol.registerSchemesAsPrivileged([{ scheme: 'art', privileges: { standard: true, secure: true, corsEnabled: true } }])

export function serveArt(send: Send): void {
  const dir = path.join(app.getPath('userData'), 'art')
  const missing = new Set<string>()
  let nth = 0
  const isPicture = (b: Buffer) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.length >= b.readUInt32LE(4) + 8
  const none = () => new Response(null, { status: 404 })
  const image = (b: Buffer) => new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=86400', 'Access-Control-Allow-Origin': '*' } })
  protocol.handle('art', async (req) => {
    const name = decodeURIComponent(new URL(req.url).pathname.slice(1))
    if (!SAFE.test(name) || name.includes('..') || missing.has(name)) return none()
    const file = path.join(dir, `${createHash('sha1').update(name).digest('hex')}.webp`)
    try { const b = await fs.promises.readFile(file); if (isPicture(b)) return image(b) } catch { /* not in the cache */ }
    try {
      const r = await send(SOURCE + (/^(?:Skill|Buff)Icons\//.test(name) ? '2DArt/' : '2DItems/') + name.split('/').map(encodeURIComponent).join('/') + '.webp', { signal: AbortSignal.timeout(15_000) })
      if (r.status === 404) { missing.add(name); return none() }
      const body = Buffer.from(await r.arrayBuffer())
      if (!r.ok || body.length > MAX_BYTES || !isPicture(body)) return none()
      await fs.promises.mkdir(dir, { recursive: true })
      // Under its name only once it is complete: a half one would stay forever
      const part = `${file}.${++nth}.tmp`
      try { await fs.promises.writeFile(part, body); await fs.promises.rename(part, file) } catch { await fs.promises.rm(part, { force: true }).catch(() => {}) } // a full disk: it is downloaded again next time
      return image(body)
    } catch { return none() } // no internet: the window works without pictures
  })
}
