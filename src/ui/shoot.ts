import type { Picture } from '../core/plates.ts'

/** A part of the game window, over its whole height: where it starts and how wide it is. */
export interface Part { x: number; w: number }
/** The lists and the stash are on the left of the screen: a square as wide as the height is enough. */
const LEFT = (width: number, height: number): Part[] => [{ x: 0, w: Math.min(width, height) }]

/**
 * A single frame of the game window, cut into the parts that are asked for. Only called when the player presses the Runeshape, the stash or the army key, or when the price key copied nothing and the player has switched on reading support gems (gem-name.ts); the main process gives a permit for one use (main.ts).
 * Capture stops after the first frame. The picture is not written to disk and does not leave the computer. It is dropped from memory once its text is read.
 */
export async function shoot(source: string, most = 1440, parts = LEFT): Promise<Picture[]> {
  const desktop = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: source, maxWidth: 7680, maxHeight: 4320 } } as unknown as MediaTrackConstraints
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: desktop }), track = stream.getVideoTracks()[0]!, reader = new MediaStreamTrackProcessor({ track }).readable.getReader()
  try {
    const { value: frame } = await Promise.race([reader.read(), new Promise<never>((_, no) => setTimeout(() => no(new Error('no frame arrived')), 4000))])
    if (!frame) throw new Error('no frame arrived')
    // The pixels are copied, not drawn: a frame drawn on a canvas leaves about 14 MB behind every time
    const all = frame.visibleRect!, even = (n: number) => n - (n % 2), h = even(all.height)
    try {
      return await Promise.all(parts(all.width, h).map(async (p) => {
        const x = even(Math.round(p.x)), w = even(Math.min(Math.round(p.w), all.width - x)), data = new Uint8ClampedArray(w * h * 4)
        await frame.copyTo(data, { format: 'RGBA', colorSpace: 'srgb', rect: { x: all.x + x, y: all.y, width: w, height: h }, layout: [{ offset: 0, stride: w * 4 }] } as VideoFrameCopyToOptions)
        return h <= most ? { width: w, height: h, data } : smaller(data, w, h, 1440)
      }))
    } finally { frame.close() }
  } finally { track.stop(); void reader.cancel().catch(() => {}) } // without cancel, a frame that was waiting in line stays in memory
}
/** Screens taller than that are scaled down. */
function smaller(data: Uint8ClampedArray<ArrayBuffer>, w: number, h: number, height: number): Picture {
  const full = new OffscreenCanvas(w, h), width = Math.round(w * height / h), ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
  full.getContext('2d', { willReadFrequently: true })!.putImageData(new ImageData(data, w, h), 0, 0)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(full, 0, 0, width, height)
  return { width, height, data: ctx.getImageData(0, 0, width, height).data }
}
declare class MediaStreamTrackProcessor { constructor(o: { track: MediaStreamTrack }); readable: ReadableStream<VideoFrame> }
