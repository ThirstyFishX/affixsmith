// Opens the packaged app, leaves it alone and lists every address it connected to, as written down by the browser engine inside it.
// Fails if there is an address that src/main/wire.ts doesn't allow, or if a request carried a cookie or a login.
// Usage: node scripts/watch-network.mjs <Affixsmith.exe> [seconds]   or, for a recording that exists already: --read <net.json>
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const [exe, arg] = process.argv.slice(2), reading = exe === '--read'
if (!exe || (reading && !arg)) { console.error('Usage: node scripts/watch-network.mjs <Affixsmith.exe> [seconds]'); process.exit(2) }
const file = reading ? arg : path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'net-')), 'net.json')
if (!reading) {
  const app = spawn(exe, [`--log-net-log=${file}`], { stdio: 'ignore' }); let gone = false
  app.on('error', (e) => { console.error(String(e)); process.exit(1) }); app.on('exit', () => { gone = true })
  await new Promise((r) => setTimeout(r, (Number(arg) || 75) * 1000))
  if (gone) { console.error('The app closed by itself'); process.exit(1) }
  spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' })
  await new Promise((r) => setTimeout(r, 1500))
}

/** One event per line. The file of an app that was stopped has no end, so it isn't read as one piece. */
const lines = fs.readFileSync(file, 'utf8').split('\n'), at = lines.findIndex((l) => l.startsWith('"events"')), json = (l) => { try { return JSON.parse(l.replace(/,\s*$/, '')) } catch { return null } }
const names = json(`${lines.slice(0, at).join('\n').replace(/,\s*$/, '')}}`)?.constants?.logEventTypes
if (!names) { console.error("The recording can't be read"); process.exit(1) }
const type = (n) => names[n], seen = new Map(), secrets = new Set()
for (const e of lines.slice(at + 1).map(json)) {
  if (!e) continue
  if (e.type === type('URL_REQUEST_START_JOB') && /^(https?|wss?):/.test(e.params?.url ?? '')) { const h = new URL(e.params.url).host; seen.set(h, (seen.get(h) ?? 0) + 1) }
  for (const h of Array.isArray(e.params?.headers) ? e.params.headers : []) if (/SEND_REQUEST.*HEADERS/.test(Object.keys(names).find((k) => names[k] === e.type) ?? '') && /^(cookie|authorization)\s*:/i.test(h)) secrets.add(h.split(':')[0].toLowerCase())
}
const allowed = new Set([...fs.readFileSync(new URL('../src/main/wire.ts', import.meta.url), 'utf8').matchAll(/^ {2}'([\w.-]+)': \[\[/gm)].map((m) => m[1]))
const strange = [...seen.keys()].filter((h) => !allowed.has(h))
const out = [reading ? '' : `The app was opened on a clean computer and left alone for ${Number(arg) || 75} seconds. Nobody pressed a key, so there was no price search.`, '',
  '| Address | Requests | On the list in src/main/wire.ts |', '|---|---|---|', ...[...seen].sort().map(([h, n]) => `| \`${h}\` | ${n} | ${allowed.has(h) ? 'yes' : '**no**'} |`), '', `Cookies or logins sent: **${secrets.size ? [...secrets].join(', ') : 'none'}**`]
if (!reading) { const home = path.join(process.env.APPDATA ?? '', 'affixsmith'); if (fs.existsSync(home)) out.push('', `Files the app itself wrote: ${fs.readdirSync(home, { withFileTypes: true }).filter((f) => f.isFile() && /\.(json|txt)$/.test(f.name)).map((f) => `\`${f.name}\``).join(', ')}`) }
console.log(out.join('\n').trim())
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## What the app connects to\n\n${out.join('\n').trim()}\n`)
if (!seen.size) { console.error('Nothing was recorded'); process.exit(1) }
if (strange.length || secrets.size) process.exit(1)
