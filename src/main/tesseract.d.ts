declare module 'tesseract.js-core/tesseract-core-simd-lstm.js' {
  interface Api { Init(dir: null, lang: string, mode: number): number; SetVariable(name: string, value: string): void; SetImageFile(exif: number, angle: number): void; Recognize(monitor: null): number; GetUTF8Text(): string; /** 0 to 100 */ MeanTextConf(): number }
  interface Core { FS: { writeFile(name: string, data: Uint8Array): void }; TessBaseAPI: new () => Api }
  const create: (o: { wasmBinary: Uint8Array; print?: () => void; printErr?: () => void }) => Promise<Core>
  export default create
}
