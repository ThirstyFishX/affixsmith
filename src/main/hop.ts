import { net } from 'electron'

/**
 * GitHub keeps the files of a release at another address and sends a redirect there. This asks for that address without following it;
 * wire.ts then decides whether it's one the app may go to. (net.fetch can only follow a redirect or fail.)
 */
export const hop = (url: string, headers: Record<string, string>): Promise<string> => new Promise((ok, no) => {
  const q = net.request({ url, redirect: 'manual', credentials: 'omit', useSessionCookies: false, cache: 'no-store' })
  const late = setTimeout(() => { no(new Error('no answer')); q.abort() }, 30_000)
  for (const [name, value] of Object.entries(headers)) q.setHeader(name, value)
  q.on('redirect', (_status, _method, to) => { clearTimeout(late); ok(to); q.abort() })
  q.on('response', (r) => { clearTimeout(late); no(new Error(`HTTP ${r.statusCode}`)); q.abort() })
  q.on('error', (e) => { clearTimeout(late); no(e) })
  q.end()
})
