#!/usr/bin/env node
/**
 * Draws assets/icon.ico from the two logo drawings: npm run icons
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
  console.log(`assets/icon.ico: ${SIZES.join(', ')} px`)
  app.exit(0)
}
