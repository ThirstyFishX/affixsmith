#!/usr/bin/env node
/**
 * Builds data/troop-looks.json: what every troop of Conquerors of Wraeclast looks like when it is very small (28 pixels wide, 16 shades per color),
 * to recognize it in a picture of the game, and its name in a Turkish game. Run it when the data workflow says that a troop has no picture:
 *
 *   npm run data && npm run troops
 *
 * Only what isn't in .cache yet is downloaded from poe2db, one file at a time. Electron reads the pictures, so no image library is needed.
 */
import { spawnSync } from 'node:child_process'
import electron from 'electron'

if (!process.versions.electron) process.exit(spawnSync(electron, [import.meta.filename], { stdio: 'inherit' }).status ?? 1)
const { app, BrowserWindow } = (await import('node:module')).createRequire(import.meta.url)('electron')
const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), root = path.join(import.meta.dirname, '..'), cache = path.join(root, '.cache', 'troops')
const HEAD = { 'User-Agent': 'affixsmith-data (+https://github.com/ThirstyFishX/affixsmith)' }, PAGE = 'https://poe2db.tw/tr/Conquerors_of_Wraeclast_league', ART = 'https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Conquerors/Portraits/'
app.disableHardwareAcceleration()
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'troops-')))
app.whenReady().then(build).catch((e) => { console.error(e); app.exit(1) })
async function file(url, name) {
  const f = path.join(cache, name)
  if (!fs.existsSync(f)) {
    const r = await fetch(url, { headers: HEAD, signal: AbortSignal.timeout(60_000) })
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()))
    await new Promise((ok) => setTimeout(ok, 1000))
  }
  return fs.readFileSync(f)
}
async function build() {
  fs.mkdirSync(cache, { recursive: true })
  const { troops } = JSON.parse(fs.readFileSync(path.join(root, 'data', 'craft-data.json'), 'utf8')), page = (await file(PAGE, 'tr.html')).toString('utf8'), out = {}
  const win = new BrowserWindow({ show: false, width: 300, height: 300 })
  await win.loadURL('about:blank')
  /** The upper part of the picture at another size, two colors in a byte. */
  const small = async (webp, w, h, part) => win.webContents.executeJavaScript(`(async () => {
    const img = await createImageBitmap(await (await fetch('data:image/webp;base64,${webp.toString('base64')}')).blob()), H = Math.round(img.height * ${part}), full = new OffscreenCanvas(img.width, H), f = full.getContext('2d')
    f.fillStyle = '#000'; f.fillRect(0, 0, img.width, H); f.drawImage(img, 0, 0)
    const px = f.getImageData(0, 0, img.width, H).data, v = []
    // The average of what every small pixel covers
    for (let y = 0; y < ${h}; y++) for (let x = 0; x < ${w}; x++) { const s = [0, 0, 0]; let n = 0
      const xa = x * img.width / ${w}, xb = (x + 1) * img.width / ${w}, ya = y * H / ${h}, yb = (y + 1) * H / ${h}
      for (let j = Math.floor(ya); j < yb; j++) for (let i = Math.floor(xa); i < xb; i++) { const p = (Math.min(i + 1, xb) - Math.max(i, xa)) * (Math.min(j + 1, yb) - Math.max(j, ya)); if (p <= 0) continue; n += p; for (let c = 0; c < 3; c++) s[c] += p * (px[(j * img.width + i) * 4 + c] ?? 0) }
      for (const c of s) v.push(Math.min(15, Math.round(c / n / 17))) }
    const b = new Uint8Array(v.length / 2); for (let i = 0; i < b.length; i++) b[i] = v[2 * i] << 4 | v[2 * i + 1]
    return btoa(String.fromCharCode(...b))
  })()`)
  for (const t of troops) {
    const [group, name] = t.id.split('/'), tr = new RegExp(`Portraits/${group}/SmallPortrait${name}\\.webp"[^>]*>\\s*</div>\\s*<div[^>]*>\\s*<span[^>]*>([^<]+)</span>`).exec(page)?.[1]
    const get = (size) => file(`${ART}${group}/${size}Portrait${name}.webp`, `${group}_${size}Portrait${name}.webp`)
    // The card is 126 x 108 in the game and the number starts below 72 of them
    out[t.id] = { ...(tr && tr !== t.n ? { tr: tr.replace(/&#0?39;/g, "'") } : {}), card: await small(await get('Medium'), 28, 16, 72 / 108), round: await small(await get('Small'), 28, 28, 1) }
  }
  fs.writeFileSync(path.join(root, 'data', 'troop-looks.json'), `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`)
  console.log(`${Object.keys(out).length} troops, ${(fs.statSync(path.join(root, 'data', 'troop-looks.json')).size / 1024).toFixed(0)} KB`)
  app.exit(0)
}
