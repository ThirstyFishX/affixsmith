import { T } from '../core/lang.ts'
import { Menu } from './parts.tsx'

/** Shown until the trade data has been downloaded. */
const KNOWN = ['Conquerors of Wraeclast', 'HC Conquerors of Wraeclast', 'Standard']
/** The league of all prices. It's picked in the settings and only the player changes it. The list comes from GGG's hourly trade data; a new league is added on its own. */
export interface League { name: string; set: (l: string) => void; /** Leagues in the price data, most populated first. */ all: string[]; /** The picked league has left the data, for example because it ended. */ gone: boolean; toSettings: () => void }
/** The choice itself, in the settings. */
export function LeagueMenu({ league }: { league: League }) {
  const names = league.all.length ? league.all : [...new Set([...KNOWN, league.name])]
  return <div class="leaguebar">
    <Menu name={T('League: all prices are for this league', 'Lig: bütün fiyatlar bu ligden gelir')} value={league.name} list={names.map((l) => [l, l] as const)} on={league.set} />
  </div>
}
/** On the pages with prices: only there if the picked league has no prices any more. */
export const LeagueGone = ({ league }: { league: League }) => league.gone ? <p class="warn mid">{T(`${league.name} has no trade data any more, so there are no prices.`, `${league.name} liginin takas verisi artık yok, bu yüzden fiyat gelmiyor.`)} <button class="link" onClick={league.toSettings}>{T('Pick your league', 'Ligini seç')}</button></p> : null
