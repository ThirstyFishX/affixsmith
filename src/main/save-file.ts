import fs from 'node:fs'

/**
 * Writes a file in one go: the new text goes next to it first and then takes its place. So if the computer loses power in the middle,
 * the old file is still whole. While a virus scanner holds the old file open it can't be replaced; then it is written over as usual.
 */
export function saveFile(file: string, text: string): void {
  const part = `${file}.tmp`
  fs.writeFileSync(part, text)
  try { fs.renameSync(part, file) } catch { fs.writeFileSync(file, text); fs.rmSync(part, { force: true }) }
}
