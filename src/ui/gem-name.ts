import { gemNamed, linesOf, supportGems } from '../core/gem-line.ts'
import { namesInGame } from '../core/game-names.ts'
import type { Dataset } from '../core/types.ts'
import { shoot } from './shoot.ts'

/**
 * The support gem the game describes right now, by its English name; null if there is none. One frame is taken for one press of the price key. Only the
 * few lines that could be a name are read, then the picture is dropped. With two gems on the screen none is taken: a wrong price is worse than none.
 */
export async function readGem(ds: Dataset, source: string): Promise<string | null> {
  const [picture] = await shoot(source, 1440, (w) => [{ x: 0, w }]).catch(() => []), { lines, tiers } = picture ? linesOf(picture) : { lines: [], tiers: [] }, names = supportGems(ds.others)
  if (!lines.length) return null
  // Read in the language the game is known to have, and once more in the other one if that gives no gem
  for (const again of [false, true]) {
    const r = await window.helper.readLines(lines, again), read = 'texts' in r ? r.texts.map((text, i) => ({ text, tier: tiers[i]! })) : [], here = gemNamed(names, read), found = here.length ? here : gemNamed(names, read, namesInGame(await window.helper.gameNames()))
    if (found.length) return found.length === 1 ? found[0]! : null
  }
  return null
}
