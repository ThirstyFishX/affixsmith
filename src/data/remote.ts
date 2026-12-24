import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import type { Dataset } from '../core/types.ts'
import { SCHEMA } from './build.ts'
import { changesOf, rejectReason, sameData, type Changes } from './compare.ts'

/**
 * Craft data is built once for everybody by the repository's workflow (scripts/publish-data.mjs) and fetched from there,
 * so thousands of copies of the app never ask poe2db for its pages. Every data format has its own folder: an old version of
 * the app keeps reading the format it knows.
 */
export const FOLDER = `v${SCHEMA}/`
export const DATA_FILE = `${FOLDER}craft-data.json.gz`, VERSION_FILE = `${FOLDER}version.json`
export const MAX_PACKED = 5_000_000
const MAX_UNPACKED = 40_000_000

export interface Version { schema: number; builtAt: string; /** See MADE in build.ts; 0 if the file doesn't say. */ made: number; gameVersion: string; /** Of the packed data file. */ sha256: string; /** Latest released version of the app. */ app: string | null }
export const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')
export function readVersion(text: string): Version {
  const v = JSON.parse(text) as Version
  if (v?.schema !== SCHEMA || Number.isNaN(Date.parse(v.builtAt)) || typeof v.gameVersion !== 'string' || !/^[0-9a-f]{64}$/.test(v.sha256)) throw new Error('unexpected version file')
  return { schema: v.schema, builtAt: v.builtAt, made: Number(v.made) || 0, gameVersion: v.gameVersion, sha256: v.sha256, app: typeof v.app === 'string' && /^\d+\.\d+\.\d+$/.test(v.app) ? v.app : null }
}

/** Was this built by older code than that? Then something may be missing, however new it is. */
export const isOlder = (a: { made?: number }, b: { made?: number }): boolean => (a.made ?? 0) < (b.made ?? 0)
/** Is this data to be used over that? */
export const isBetter = (a: Pick<Dataset, 'builtAt' | 'made'>, b: Pick<Dataset, 'builtAt' | 'made'>): boolean => !isOlder(a, b) && Date.parse(a.builtAt) > Date.parse(b.builtAt)

/** Checks the downloaded file before it may replace the data in use. null: nothing changed for the user. */
export function accept(current: Dataset, packed: Uint8Array, hash: string): { text: string; changes: Changes | null } {
  if (packed.length > MAX_PACKED || sha256(packed) !== hash) throw new Error('the file does not match its checksum')
  const text = gunzipSync(packed, { maxOutputLength: MAX_UNPACKED }).toString('utf8'), next = JSON.parse(text) as Dataset
  if (next.schema !== SCHEMA) throw new Error(`data format ${next.schema}`)
  if (isOlder(next, current)) throw new Error('built by older code')
  const bad = rejectReason(current, next)
  if (bad) throw new Error(`incomplete data (${bad})`)
  return { text, changes: sameData(current, next) ? null : changesOf(current, next) }
}
