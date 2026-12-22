import { REPO_URL } from '../core/brand.ts'
import { isTurkishCopy } from '../core/from-turkish.ts'
import type { Lang } from '../core/lang.ts'
import { MAX_URL } from './site.ts'

/**
 * "Report a problem": fills in the form for bugs on GitHub and opens it in the user's own browser. The app itself sends nothing: the
 * user sees the form, writes what happened and submits it, or closes the page. The log is left out, a line of it could hold the path
 * of a folder with the user's name in it.
 */
export interface About { version: string; /** Installed by the setup, not an unpacked zip. */ setup: boolean; /** Version of the game the data is from. */ data: unknown; lang: Lang; terms: Lang; game: Lang }
export interface Report { url: string; /** Everything the form gets, for the user to read first, or to paste somewhere else. */ text: string; /** There is an item in it. */ item: boolean; /** The item had to stay out of the address, because it's too long. */ cut: boolean }

/** The fields of .github/ISSUE_TEMPLATE/bug.yml that are filled in. Versions that are out already ask for these names. */
export const FORM = { template: 'bug.yml', version: 'version', item: 'item' } as const
const aboutOf = (a: About): string => [`${a.version} (${a.setup ? 'setup' : 'zip'})`, `game data ${typeof a.data === 'string' && /^[\d.]{1,20}$/.test(a.data) ? a.data : 'unknown'}`, `app ${a.lang}`, `terms ${a.terms}`, `game ${a.game}`].join(', ')
/** Shorter than URLSearchParams: a space is one character, and what may stand in a query as it is stays. */
const enc = (s: string): string => encodeURIComponent(s).replace(/%20/g, '+').replace(/%3A/g, ':').replace(/%2C/g, ',').replace(/%2F/g, '/')

/** item: the text as the game copied it. Anything that isn't an item is left out, whoever asks. */
export function reportOf(about: About, item: unknown): Report {
  const own = aboutOf(about), text = typeof item === 'string' && (/^\s*(?:Item Class|Rarity): /.test(item) || isTurkishCopy(item)) ? item.replace(/\r/g, '').trim() : null
  const short = `${REPO_URL}/issues/new?template=${FORM.template}&${FORM.version}=${enc(own)}`, full = text === null ? short : `${short}&${FORM.item}=${enc(text)}`, cut = full.length > MAX_URL
  return { url: cut ? short : full, text: text === null ? own : `${own}\n\n${text}`, item: text !== null, cut }
}
