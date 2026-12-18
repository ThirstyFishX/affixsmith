import type { Picture } from '../core/plates.ts'

/**
 * Oyun penceresinin tek bir karesi. Yalnızca oyuncu Runeshape tuşuna basınca çağrılır; izin ana süreçte tek kullanımlıktır (main.ts).
 * İlk kareden sonra yakalama kapanır. Resim diske yazılmaz ve bilgisayardan çıkmaz, yazısı okununca bellekten silinir.
 */
export async function shoot(source: string): Promise<Picture> {
  const desktop = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: source, maxWidth: 7680, maxHeight: 4320 } } as unknown as MediaTrackConstraints
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: desktop }), track = stream.getVideoTracks()[0]!
  try {
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader()
    const { value: frame } = await Promise.race([reader.read(), new Promise<never>((_, no) => setTimeout(() => no(new Error('kare gelmedi')), 4000))])
    if (!frame) throw new Error('kare gelmedi')
    // Liste ekranın solundadır: yükseklik kadar geniş bir kare yeter. 1440'tan yüksek ekranlar küçültülür.
    const k = Math.min(1, 1440 / frame.displayHeight), height = Math.round(frame.displayHeight * k), width = Math.min(height, Math.round(frame.displayWidth * k))
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(frame, 0, 0, Math.round(frame.displayWidth * k), height)
    frame.close()
    return { width, height, data: ctx.getImageData(0, 0, width, height).data }
  } finally { track.stop() }
}
declare class MediaStreamTrackProcessor { constructor(o: { track: MediaStreamTrack }); readable: ReadableStream<VideoFrame> }
