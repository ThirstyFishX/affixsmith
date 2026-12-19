#!/usr/bin/env node
/**
 * Draws assets/icon.ico and the picture at the side of the setup window (assets/setup.bmp) from the logo drawings: npm run icons
 * Electron itself does the drawing (a hidden window), so no image library is needed. Small sizes have their own drawing.
 */
import { spawnSync } from 'node:child_process'
import electron from 'electron'

if (!process.versions.electron) {
  process.exit(spawnSync(electron, [import.meta.filename], { stdio: 'inherit' }).status ?? 1)
}
const { app, BrowserWindow } = (await import('node:module')).createRequire(import.meta.url)('electron')
const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), at = (f) => new URL(`../assets/${f}`, import.meta.url)
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256], SMALL = 24
app.disableHardwareAcceleration()
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'icons-')))
app.whenReady().then(draw).catch((e) => { console.error(e); app.exit(1) }) // not awaited here: Electron only gets ready after this file has run
/** The setup only takes a BMP of 164x314. */
async function side(win) {
  const W = 164, H = 314, svg = Buffer.from(fs.readFileSync(at('logo.svg'), 'utf8')).toString('base64')
  const px = Buffer.from(await win.webContents.executeJavaScript(`(async () => {
    const img = new Image(), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = ${W}; c.height = ${H}
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(Error('cannot draw')); img.src = 'data:image/svg+xml;base64,${svg}' })
    const g = x.createRadialGradient(82, 120, 10, 82, 120, 210); g.addColorStop(0, '#33291a'); g.addColorStop(1, '#100e0b'); x.fillStyle = g; x.fillRect(0, 0, ${W}, ${H})
    x.drawImage(img, 34, 72, 96, 96)
    x.fillStyle = '#d9b36c'; x.font = '600 19px Georgia, serif'; x.textAlign = 'center'; x.fillText('Affixsmith', 82, 202)
    x.fillStyle = '#7d6a45'; x.fillRect(52, 218, 60, 1); x.fillRect(${W} - 1, 0, 1, ${H})
    return btoa(Array.from(x.getImageData(0, 0, ${W}, ${H}).data, (b) => String.fromCharCode(b)).join(''))
  })()`), 'base64')
  const row = Math.ceil((W * 3) / 4) * 4, bmp = Buffer.alloc(54 + row * H)
  bmp.write('BM'); bmp.writeUInt32LE(bmp.length, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14); bmp.writeInt32LE(W, 18); bmp.writeInt32LE(H, 22); bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28); bmp.writeUInt32LE(row * H, 34)
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const a = (y * W + i) * 4, b = 54 + (H - 1 - y) * row + i * 3; bmp[b] = px[a + 2]; bmp[b + 1] = px[a + 1]; bmp[b + 2] = px[a] } // from the bottom row up, blue first
  return bmp
}
async function draw() {
  const win = new BrowserWindow({ show: false, width: 300, height: 300 })
  await win.loadURL('about:blank')
  const pngs = []
  for (const size of SIZES) {
    const svg = fs.readFileSync(at(size <= SMALL ? 'logo-small.svg' : 'logo.svg'), 'utf8')
    pngs.push(Buffer.from(await win.webContents.executeJavaScript(`(async () => {
      const img = new Image(), c = document.createElement('canvas')
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(Error('cannot draw')); img.src = 'data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}' })
      c.width = c.height = ${size}; c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size})
      return c.toDataURL('image/png').split(',')[1]
    })()`), 'base64'))
  }
  const head = Buffer.alloc(6 + 16 * SIZES.length)
  head.writeUInt16LE(1, 2); head.writeUInt16LE(SIZES.length, 4)
  let offset = head.length
  SIZES.forEach((size, i) => {
    const e = 6 + 16 * i
    head[e] = head[e + 1] = size % 256 // 256 is written as 0
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12)
    offset += pngs[i].length
  })
  fs.writeFileSync(at('icon.ico'), Buffer.concat([head, ...pngs]))
  fs.writeFileSync(at('icon.png'), pngs.at(-1))
  fs.writeFileSync(at('setup.bmp'), await side(win))
  console.log(`assets/icon.ico: ${SIZES.join(', ')} px, assets/setup.bmp`)
  app.exit(0)
}
