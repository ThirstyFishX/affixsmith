import { gzipSync } from 'node:zlib'
import { PLUS } from '../core/brand.ts'

/**
 * Addresses of the official trade site, for opening a search in the user's own browser. Since the 1.0 release PoE2 has its own site,
 * and there the end of the address is the search itself: the query as JSON, gzipped, in base64url. The site doesn't have to be asked
 * for anything to build such a link.
 */
export const TRADE_PAGE = 'https://pathofexile2.com/trade/search/poe2/'
export const BULK_PAGE = 'https://pathofexile2.com/trade/exchange/poe2/'
/** Pages the app can open in the browser from its pages about the login and about Plus+. Nothing is asked of them here. */
export const OFFICIAL = { sales: 'https://pathofexile2.com/trade/history', rules: 'https://www.pathofexile.com/developer/docs', terms: 'https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy', plus: `https://github.com/${PLUS}` } as const
export type Official = keyof typeof OFFICIAL
/** Windows can pass an address of up to 2081 characters to a program. */
export const MAX_URL = 2000

/** search: the search body; the site only takes its query from the address. */
export function tradeUrl(league: string, search: { query: unknown }): string {
  if (!search?.query || typeof search.query !== 'object') throw new Error('not a search')
  return `${TRADE_PAGE}${encodeURIComponent(league.trim() || 'Standard')}/${gzipSync(JSON.stringify(search.query)).toString('base64url')}`
}
