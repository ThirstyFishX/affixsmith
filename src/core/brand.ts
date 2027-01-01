/** The name and the address of the project, in one place. */
export const NAME = 'Affixsmith'
/** Folder under %APPDATA% and the name sent with web requests. */
export const ID = 'affixsmith'
/** Windows knows the installed app by this; the same as build.appId in package.json. */
export const APP_ID = 'io.github.thirstyfishx.affixsmith'
export const REPO = 'ThirstyFishX/affixsmith'
/** The other edition, a program of its own with a login. */
export const PLUS = 'ThirstyFishX/affixsmith-plus'
export const REPO_URL = `https://github.com/${REPO}`
/** Craft data built by the repository's own workflow (scripts/publish-data.mjs). */
export const DATA_URL = `https://raw.githubusercontent.com/${REPO}/data/`
/** Sites can see which program is asking. Nothing about the user is sent. */
export const userAgent = (version: string): string => `${ID}/${version}`
/** Is version a ("1.10.0") newer than b? */
export const newer = (a: string, b: string): boolean => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (x[i] ?? 0) > (y[i] ?? 0); return false }
