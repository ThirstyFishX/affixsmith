import { Menu } from './parts.tsx'

/** Takas verisi henüz inmediyse gösterilenler. */
const KNOWN = ['Conquerors of Wraeclast', 'HC Conquerors of Wraeclast', 'Standard']
/** Bütün fiyatların ligi. Liste GGG'nin saatlik takas verisinden gelir; yeni lig açılınca kendiliğinden eklenir. */
export interface League { name: string; set: (l: string) => void; /** Fiyat verisindeki ligler, en kalabalıktan aza. */ all: string[]; /** Verideki yerini kaybettiği için bırakılan lig. */ gone: string | null }
export function LeagueBar({ league, title = 'Fiyat kontrolü' }: { league: League; title?: string }) {
  const names = league.all.length ? league.all : [...new Set([...KNOWN, league.name])]
  return <div class="leaguebar">{title && <b>{title}</b>}
    <Menu name="Lig: bütün fiyatlar bu ligden gelir" value={league.name} list={names.map((l) => [l, l] as const)} on={league.set} />
    {league.gone && <p class="hint">“{league.gone}” takas verisinde yok, {league.name} seçildi.</p>}
  </div>
}
