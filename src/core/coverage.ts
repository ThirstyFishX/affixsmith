import type { Action } from './actions.ts'
import type { Dataset } from './types.ts'

/**
 * Items that are left out of the methods on purpose, and why (by internal id).
 *
 * The source data also marks PoE1 leftovers as released and doesn't say which items really exist in PoE2.
 * GGG's trade history tells them apart: in the 22 hours up to 17 December 2026, 693 kinds of items were traded and none
 * of the PoE1 group was among them. The only traded items missing from the item methods were for gems, Soul Cores, maps, fights and strongboxes; the ones that
 * craft something are in gems.ts.
 */
export const OUT_OF_SCOPE: readonly { why: string; ids: RegExp }[] = [
  { why: 'left over from PoE1, not traded in PoE2', ids: new RegExp(`^(${[
    'Currency(Delve|Incubation|Hellscape|Eldritch|Harbinger|BreachUpgradeUnique|Seal|Heist|Strongbox|Itemise|Imprint)\\w*', 'CurrencyAddAtlasMod\\w*', 'CurrencyAddGemExperience', 'CurrencyReroll(Magic|SocketColours|SocketLinks|Implicit|Defences|SkillQualityType|SupportQualityType|MapType|Unique)',
    'CurrencyConvert(ToNormal|StrongboxToNormal)', 'CurrencyUpgrade(ToRareAndSetSockets|MapTier|InfluenceMod)', 'Currency(MapQuality|RespecShapersOrb|RitualStone|ConflictOrb|EnkindlingOrb|InstillingOrb|ExtractOil)', 'AddModToRare\\w+', 'ApplyInfluence', 'BestiaryNet\\d+', 'AtlasScoutingReport\\w+', 'HeistCoin', 'MicrotransactionTencent\\w+',
  ].join('|')})$`) },
  { why: 'for gems (see gems.ts)', ids: /^(Currency(GemQuality|AddSkillGemSocket\d|IncursionDoubleCorruptGem|SetKalguuranSkillGemLevel\d+)|(Skill|Support|Reservation)GemUncut\w*)$/ },
  { why: 'for Soul Cores (see gems.ts)', ids: /^CurrencyIncursionModifySoulCore$/ },
  { why: 'forges a Unique of its own (see gems.ts)', ids: /^CurrencyVerisiumOreUnique\w+$/ },
  { why: 'Verisium the game data has no Anvil recipe for', ids: /^CurrencyVerisiumMetal(Breach|Vaal|Kalguur)\d+$/ },
  { why: "doesn't change an item or the character", ids: /^(Currency(Identification|Portal|PassiveRefund|AtlasPassiveRefund|RerollRemnant)|GoldCoin|Sanctum(Bronze|Silver|Gold)Key|StrongboxKey|ConquerorsBloodmoon|ExpeditionPinnacleKeyShard|Expedition2Logbook\w+)$/ },
  { why: 'omen for fights, vendors or strongboxes', ids: /^Omen(OnLowLife\w+|OnDeath\w+|Shrine\w+|Strongbox\w+|TormentedMonster\w+|RogueExile\w+|Gamble\w+|SellVendor\w+)$/ },
]

/** Items in the data that are neither in the methods nor on the list above: they are new, and the app doesn't suggest them yet. */
export function unknownItems(ds: Dataset, actions: Action[]): string[] {
  const used = new Set([...actions.flatMap((a) => [a.name, ...a.omens]), ...ds.forge.flatMap((f) => f.c.map(([n]) => n))])
  return Object.entries(ds.currencies).filter(([n, c]) => !used.has(n) && !OUT_OF_SCOPE.some((x) => x.ids.test(c.id))).map(([n]) => n)
}

/**
 * If the game renames an item (Crimson Copper -> Sanguar Resin in 1.0.0.5.2), the methods no longer recognize it.
 * The internal id stays the same, so the item is linked back to its name in the data that ships with the app; the window still shows the new name.
 */
export function adoptNames(shipped: Dataset, text: string): string {
  const next: Dataset = JSON.parse(text)
  if ((!next.uniques && shipped.uniques) || (!next.guide && shipped.guide) || (!next.troops && shipped.troops)) { next.uniques ??= shipped.uniques!; next.guide ??= shipped.guide!; next.troops ??= shipped.troops!; text = JSON.stringify(next) } // made by an older version
  const was = new Map(Object.entries(shipped.currencies).map(([n, c]) => [c.id, n])), renamed: Record<string, string> = {}
  for (const [n, c] of Object.entries(next.currencies)) { const old = was.get(c.id); if (old && old !== n && !(old in next.currencies)) renamed[old] = n }
  if (!Object.keys(renamed).length) return text
  let out = text
  for (const [old, n] of Object.entries(renamed)) out = out.split(JSON.stringify(n)).join(JSON.stringify(old))
  return JSON.stringify({ ...JSON.parse(out), renamed })
}
