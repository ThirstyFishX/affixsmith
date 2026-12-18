import { T } from '../core/lang.ts'
import { Menu } from './parts.tsx'

/** Shown until the trade data has been downloaded. */
const KNOWN = ['Conquerors of Wraeclast', 'HC Conquerors of Wraeclast', 'Standard']
/** The league of all prices. The list comes from GGG's hourly trade data; a new league is added on its own. */
export interface League { name: string; set: (l: string) => void; /** Leagues in the price data, most populated first. */ all: string[]; /** The league that was dropped because it left the data. */ gone: string | null }
export function LeagueBar({ league, title = T('Price check', 'Fiyat kontrolü') }: { league: League; title?: string }) {
  const names = league.all.length ? league.all : [...new Set([...KNOWN, league.name])]
  return <div class="leaguebar">{title && <b>{title}</b>}
    <Menu name={T('League: all prices are for this league', 'Lig: bütün fiyatlar bu ligden gelir')} value={league.name} list={names.map((l) => [l, l] as const)} on={league.set} />
    {league.gone && T(<p class="hint">“{league.gone}” isn't in the trade data, switched to {league.name}.</p>, <p class="hint">“{league.gone}” takas verisinde yok, {league.name} seçildi.</p>)}
  </div>
}
