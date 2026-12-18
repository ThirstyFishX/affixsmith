import { Worker } from 'node:worker_threads'

/** lines: yukarıdan aşağı ödül satırlarının yazısı; liste ekranda değilse boş. */
export type Reading = { lines: string[] } | { error: string }
const MAX_SIDE = 1440, WAIT = 15_000

/** Penceredeki yakalamadan gelen tek kareyi ayrı bir iş parçacığında okutur. Resim hiçbir yere yazılmaz. */
export function readPicture(file: string, dir: string, raw: unknown): Promise<Reading> {
  const p = raw as { width?: unknown; height?: unknown; data?: unknown } | null, { width, height, data } = p ?? {}
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || !Number.isInteger(width) || !Number.isInteger(height) || (width as number) < 200 || (height as number) < 200 || (width as number) > MAX_SIDE || (height as number) > MAX_SIDE || data.length !== (width as number) * (height as number) * 4) return Promise.resolve({ error: 'resim okunamadı' })
  return new Promise((done) => {
    const worker = new Worker(file, { workerData: { dir, picture: { width, height, data } } }), end = (r: Reading) => { clearTimeout(timer); done(r); void worker.terminate() }
    const timer = setTimeout(() => end({ error: 'okuma uzun sürdü' }), WAIT)
    worker.on('message', end)
    worker.on('error', (e) => end({ error: String(e) }))
    worker.on('exit', () => end({ error: 'okuma yarıda kaldı' }))
  })
}
