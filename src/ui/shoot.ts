import type { Picture } from '../core/plates.ts'

/**
 * A single frame of the game window. Only called when the player presses the Runeshape or the stash key; the main process gives a permit for one use (main.ts).
 * Capture stops after the first frame. The picture is not written to disk and does not leave the computer. It is dropped from memory once its text is read.
 */
export async function shoot(source: string, most = 1440): Promise<Picture> {
  const desktop = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: source, maxWidth: 7680, maxHeight: 4320 } } as unknown as MediaTrackConstraints
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: desktop }), track = stream.getVideoTracks()[0]!
  try {
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader()
    const { value: frame } = await Promise.race([reader.read(), new Promise<never>((_, no) => setTimeout(() => no(new Error('no frame arrived')), 4000))])
    if (!frame) throw new Error('no frame arrived')
    // The list is on the left of the screen: a square as wide as the height is enough. Screens taller than `most` are scaled down to 1440.
    const k = frame.displayHeight <= most ? 1 : 1440 / frame.displayHeight, height = Math.round(frame.displayHeight * k), width = Math.min(height, Math.round(frame.displayWidth * k))
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(frame, 0, 0, Math.round(frame.displayWidth * k), height)
    frame.close()
    return { width, height, data: ctx.getImageData(0, 0, width, height).data }
  } finally { track.stop() }
}
declare class MediaStreamTrackProcessor { constructor(o: { track: MediaStreamTrack }); readable: ReadableStream<VideoFrame> }
