/**
 * The app speaks English and Turkish. Both texts sit next to each other in the code: T('English', 'Türkçe').
 *
 * The main process reads the choice from its settings file and calls setLanguage. The window gets it from the preload
 * script before any other module runs, so constants can use T too; changing the language reloads the window.
 * Workers get it through their name.
 */
export type Lang = 'en' | 'tr'
export const LANGS: [Lang, string][] = [['en', 'English'], ['tr', 'Türkçe']]
export const isLang = (x: unknown): x is Lang => x === 'en' || x === 'tr'

const from = globalThis as { helper?: { lang?: unknown }; APP_LANG?: unknown; name?: unknown }
let lang: Lang = [from.helper?.lang, from.APP_LANG, from.name].find(isLang) ?? 'en'
export const language = (): Lang => lang
export const setLanguage = (l: Lang): void => { lang = l }

/**
 * The names, lines and terms of the game have a language of their own: an English app can show Turkish mods and the other way round.
 * null: the player hasn't picked one, so they follow the app. Up to 0.19.0 there was only a switch (turkish) that left them English in a Turkish app.
 */
export const termsFrom = (saved: { terms?: unknown; turkish?: unknown }): Lang | null => (isLang(saved.terms) ? saved.terms : saved.turkish === false ? 'en' : null)

export const T = <V>(en: V, tr: V): V => (lang === 'tr' ? tr : en)
/** For numbers, dates and upper/lower case. English uses the 24-hour clock. */
export const locale = (): string => T('en-GB', 'tr-TR')
/** "12%" or "%12". */
export const percent = (n: number | string): string => T(`${n}%`, `%${n}`)
/** Plural ending for English: `${n} mod${s(n)}`. */
export const s = (n: number): string => (n === 1 ? '' : 's')
/** "a, b or c" */
export const either = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${T('or', 'veya')} ${l.at(-1)}`)
/** First letter to upper case, by the rules of the current language (Turkish has its own i). */
export const capital = (t: string): string => t.slice(0, 1).toLocaleUpperCase(locale()) + t.slice(1)
