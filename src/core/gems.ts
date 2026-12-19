import { T } from './lang.ts'
import type { Recipe, RecipeState } from './recipes.ts'
import type { Dataset } from './types.ts'

/**
 * Crafting on things that aren't gear: skill gems, Soul Cores and the ores that forge a Unique. The app has no item to work on here,
 * so these are plain instructions. What an item does comes from its own description in the game; where a guide is the source, the text says so.
 */
export interface Gem { /** null: the copied text doesn't say. */ level: number | null; quality: number; /** Support gem sockets. */ sockets: number; corrupted: boolean }
export type Stuff = 'gem' | 'uncut' | 'core' | 'ore'

type Craft = Omit<Recipe, 'covers' | 'first' | 'section'> & { for: Stuff; /** Why it can't be done on this gem right now. */ shut?: (g: Gem) => string | null }

/** Highest level an uncut gem, a Flux or leveling can reach. */
export const TOP_LEVEL = 20
const top = (g: Gem) => ((g.level ?? 0) >= TOP_LEVEL ? T(`the gem is already level ${g.level}`, `gem zaten level ${g.level}`) : null)
const closed = (g: Gem) => (g.corrupted ? T('the gem is Corrupted', 'gem Corrupted') : null)
const ORES: [ore: string, unique: string][] = [['Starlit Ore', "Serle's Grit"], ['Venerable Starlit Ore', 'Eyes of the Runefather'], ['Warding Starlit Ore', 'Duality'], ['Revered Starlit Ore', 'The Unleashed'], ['Veridical Starlit Ore', 'Eventide Petals']]

const crafts = (): Craft[] => [
  { id: 'gem20', for: 'gem', name: T('Level a gem to 20', "Gem'i level 20 yap"), risk: 'none', shut: top,
    what: T('An uncut gem raises a gem you already have straight to the level written on it.', "Uncut gem, elindeki gem'i doğrudan üstünde yazan level'a çıkarır."), when: T('Your character can already use a gem of that level. Every level from 2 up has its own uncut gem, and the lower ones are cheaper.', "Karakterin o level'daki gem'i kullanabiliyorsa. 2'den itibaren her level'ın ayrı uncut gem'i var; düşükleri daha ucuz."), steps: [
      { use: ['Uncut Skill Gem (Level 20)'], text: T('For a skill gem: right click the uncut gem, then pick the gem you want to level.', "Skill gem için: uncut gem'e sağ tıkla, yükselteceğin gem'i seç.") },
      { use: ['Uncut Spirit Gem (Level 20)'], text: T('For a persistent skill (the ones that reserve Spirit), you need an Uncut Spirit Gem instead.', 'Spirit ayıran sürekli skill\'ler için Uncut Spirit Gem gerekir.') }] },
  { id: 'flux20', for: 'gem', name: T('Level a Kalguuran gem to 20', "Kalguuran gem'ini level 20 yap"), risk: 'none', shut: top,
    what: T('Thaumaturgic Flux raises a Kalguuran skill gem to the level written on it.', "Thaumaturgic Flux, Kalguuran skill gem'ini üstünde yazan level'a çıkarır."), when: T('The skill costs Runic Ward. According to guides, these gems level up in no other way.', "Skill Runic Ward harcıyorsa. Rehberlere göre bu gem'ler başka yolla level atlamıyor."), steps: [{ use: ['Thaumaturgic Flux (Level 20)'], text: T('Right click it, then left click the Kalguuran gem.', "Sağ tıkla, sonra Kalguuran gem'ine sol tıkla.") }] },
  { id: 'itemskill20', for: 'gem', name: T("Level an item's skill to 20", 'Itemin verdiği skill\'i level 20 yap'), risk: 'none',
    what: T('Perfect Flux raises the skills an item gives you (Grants Skill) to level 20.', "Perfect Flux, itemin verdiği skill'leri (Grants Skill) level 20'ye çıkarır."), when: T('The skill comes from a wand, a staff, a sceptre or another item, not from a gem.', "Skill, gem'den değil de wand, staff, sceptre gibi bir itemden geliyorsa."), steps: [{ use: ['Perfect Flux'], text: T('Right click it, then left click the item.', 'Sağ tıkla, sonra iteme sol tıkla.') }] },
  { id: 'gemsockets', for: 'gem', name: T('More support gem sockets', "Destek gem'i için socket aç"), risk: 'none', shut: (g) => closed(g) ?? (g.sockets >= 5 ? T('it already has 5 sockets', 'zaten 5 socket\'li') : null),
    what: T("A Jeweller's Orb sets how many support gems fit into the skill: 3, 4 or 5.", "Jeweller's Orb, skill'e kaç destek gem'i takılacağını belirler: 3, 4 ya da 5."), when: T("It's a skill you use all the time. You can go straight to Perfect, the smaller ones aren't needed first.", "Sürekli kullandığın skill'de. Doğrudan Perfect atabilirsin, önce küçükleri gerekmez."), steps: [{ use: ["Lesser Jeweller's Orb", "Greater Jeweller's Orb", "Perfect Jeweller's Orb"], text: T('Lesser sets 3 sockets, Greater 4 and Perfect 5. It only works on a gem with fewer sockets than that.', "Lesser 3, Greater 4, Perfect 5 socket yapar. Yalnızca daha az socket'i olan gem'e atılır.") }] },
  { id: 'gemquality', for: 'gem', name: T("Raise a gem's quality", "Gem'in quality'sini yükselt"), risk: 'none', shut: (g) => closed(g) ?? (g.quality >= 20 ? T(`quality is already ${g.quality}%`, `quality zaten %${g.quality}`) : null),
    what: T('Quality gives every skill its own small bonus, which is written on the gem.', "Quality her skill'e kendine özgü küçük bir bonus verir; gem'in üstünde yazar."), when: T('Do it before you corrupt the gem. Afterwards it no longer works.', "Gem'i corrupt etmeden önce; sonra atılamaz."), steps: [{ use: ["Gemcutter's Prism"], text: T('Right click it, then left click the gem.', "Sağ tıkla, sonra gem'e sol tıkla.") }] },
  { id: 'gemvaal', for: 'gem', name: T('Try for level 21', "Level 21'i dene"), risk: 'high', shut: closed,
    what: T("A Vaal Orb corrupts the gem with one result: nothing, 1 level more or less, 1 socket more or less, or quality changed by −7% to +3% (the list is Maxroll's, for 1.0).", "Vaal Orb gem'i corrupt eder, tek sonuç gelir: hiçbir şey, 1 level fazla ya da eksik, 1 socket fazla ya da eksik, quality'de −%7 ile +%3 arası değişim (liste Maxroll'un, 1.0 için)."), when: T('Sockets and quality are done. You can still level a Corrupted gem to 20 afterwards, so the orb works on a low level gem too.', "Socket ve quality bittiyse. Corrupted gem sonradan yine 20'ye kadar yükseltilebilir; yani düşük level gem'de de denenir."), steps: [
      { use: ['Vaal Orb'], omens: ['Omen of Corruption'], text: T('With the omen, something always changes. That can be for the worse too.', 'Omenle kesin bir değişiklik olur; kötüye de gidebilir.') }] },
  { id: 'gemtwice', for: 'gem', name: T('Corrupt a gem a second time', "Gem'i ikinci kez corrupt et"), risk: 'high', shut: (g) => (g.corrupted ? null : T('Corrupted gems only', "yalnızca Corrupted gem")),
    what: T('Changes a Corrupted gem once more, or destroys it. Maxroll puts the risk at 50% and says the same result never comes twice.', "Corrupted gem'i bir kez daha değiştirir ya da yok eder. Maxroll'a göre yok olma ihtimali %50, aynı sonuç ikinci kez gelmez."), when: T("You have a spare and can afford to lose this one.", 'Yedeğin varsa ve bunu kaybetmeyi göze alıyorsan.'), steps: [{ use: ['Crystallised Corruption'], text: T('Comes from Atziri\'s Temple. Right click it, then left click the Corrupted gem.', "Atziri's Temple'dan gelir. Sağ tıkla, sonra Corrupted gem'e sol tıkla.") }] },
  { id: 'gemreset', for: 'gem', name: T('Empty a Spectre or Companion gem', "Spectre ya da Companion gem'ini boşalt"), risk: 'none',
    what: T('The Forgemaster\'s Bench turns a Spectre gem back into Bind Spectre and a Companion gem back into Tame Beast.', "Forgemaster's Bench, Spectre gem'ini Bind Spectre'a, Companion gem'ini Tame Beast'e geri çevirir."), when: T('You caught the wrong monster.', 'Yanlış canavarı yakaladıysan.'), steps: [{ use: [], text: T('Put the gem into the bench on its own.', "Gem'i tek başına bench'e koy.") }] },
  { id: 'core', for: 'core', name: T('Gamble with a Soul Core', 'Soul Core ile şansını dene'), risk: 'high',
    what: T('Core Destabiliser gives one result: two Soul Cores instead of one, another random core of the same kind, one of the four Thesis cores, or the core is destroyed (from the poe2db wiki; the odds aren\'t known).', "Core Destabiliser'ın tek sonucu olur: Soul Core ikiye çıkar, aynı türden rastgele birine dönüşür, dört Thesis'ten birine dönüşür ya da yok olur (poe2db wiki'sinden; şansları bilinmiyor)."), when: T('You have cheap Soul Cores left over.', 'Elinde ucuz Soul Core birikmişse.'), steps: [{ use: ['Core Destabiliser'], text: T('Right click it, then left click the Soul Core.', "Sağ tıkla, sonra Soul Core'a sol tıkla.") }] },
  { id: 'ore', for: 'ore', name: T('Forge a Unique from Starlit Ore', "Starlit Ore'dan Unique döv"), risk: 'none',
    what: T('At the Verisium Anvil, each Starlit Ore becomes one particular Unique.', "Verisium Anvil'de her Starlit Ore belli bir Unique'e dönüşür."), when: T('Compare the prices first: sometimes the ore is worth more than the Unique.', "Önce fiyatlara bak: bazen ore, Unique'ten pahalıdır."), steps: ORES.map(([ore, unique]) => ({ use: [ore], text: T(`Becomes ${unique}.`, `${unique} olur.`) })) },
]

const none = () => false
/** The crafts for this kind of thing (all of them without one); on a copied gem, the ones that can't be done come last. */
export function stuffCrafts(kind: Stuff | null = null, gem: Gem | null = null): RecipeState[] {
  const own = kind === 'uncut' ? (c: Craft) => c.id === 'gem20' : (c: Craft) => !kind || c.for === kind
  return crafts().filter(own).map(({ for: _, shut, ...c }): RecipeState => ({ recipe: { ...c, section: 'Gems', covers: none, first: none }, blocked: (gem && shut?.(gem)) ?? null, actions: [] })).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked))
}
/** Every currency these crafts use. */
export const stuffNames = (): Set<string> => new Set(stuffCrafts().flatMap((r) => r.recipe.steps.flatMap((s) => [...s.use, ...(s.omens ?? [])])))

/** What the thing on screen is, if there is something to craft on it. */
export function stuffOf(ds: Dataset, names: string[], gem: Gem | null): Stuff | null {
  if (gem) return gem.level === null ? null : 'gem' // a support gem has no level, and none of this works on it
  const n = names[0] ?? ''
  return /^Uncut (Skill|Spirit) Gem/.test(n) ? 'uncut' : /Starlit Ore$/.test(n) ? 'ore' : ds.augments.some((a) => a.n === n && /Soul Core/.test(n)) ? 'core' : null
}
