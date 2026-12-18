import type { Action } from './actions.ts'
import type { Dataset } from './types.ts'

/**
 * Yöntem listesinde bilerek olmayan eşyalar ve nedenleri (iç kimliğe göre).
 *
 * Kaynak veri PoE1'den kalan eşyaları da "çıkmış" diye veriyor; hangisinin PoE2'de gerçekten var olduğunu söylemiyor.
 * Ayrım GGG'nin takas geçmişinden: 17 Aralık 2026'ya kadarki 22 saatte 693 eşya türü el değiştirdi, PoE1 grubundakilerin
 * hiçbiri yoktu. Takas edilip de yöntemlerde olmayanlar yalnızca gem, harita, savaş ve sandık eşyalarıydı.
 */
export const OUT_OF_SCOPE: readonly { why: string; ids: RegExp }[] = [
  { why: 'PoE1\'den kalma, PoE2\'de takası yok', ids: new RegExp(`^(${[
    'Currency(Delve|Incubation|Hellscape|Eldritch|Harbinger|BreachUpgradeUnique|Seal|Heist|Strongbox|Itemise|Imprint)\\w*', 'CurrencyAddAtlasMod\\w*', 'CurrencyAddGemExperience', 'CurrencyReroll(Magic|SocketColours|SocketLinks|Implicit|Defences|SkillQualityType|SupportQualityType|MapType|Unique)',
    'CurrencyConvert(ToNormal|StrongboxToNormal)', 'CurrencyUpgrade(ToRareAndSetSockets|MapTier|InfluenceMod)', 'Currency(MapQuality|RespecShapersOrb|RitualStone|ConflictOrb|EnkindlingOrb|InstillingOrb|ExtractOil)', 'AddModToRare\\w+', 'ApplyInfluence', 'BestiaryNet\\d+', 'AtlasScoutingReport\\w+', 'HeistCoin', 'MicrotransactionTencent\\w+',
  ].join('|')})$`) },
  { why: 'Gem içindir', ids: /^Currency(GemQuality|AddSkillGemSocket\d|IncursionDoubleCorruptGem|SetKalguuranSkillGemLevel\d+)$/ },
  { why: 'Soul Core içindir, iteme uygulanmaz', ids: /^CurrencyIncursionModifySoulCore$/ },
  { why: 'Itemi ya da karakteri değiştirmez', ids: /^(Currency(Identification|Portal|PassiveRefund|AtlasPassiveRefund|RerollRemnant)|GoldCoin|Sanctum(Bronze|Silver|Gold)Key|StrongboxKey|ConquerorsBloodmoon|Expedition2Logbook\w+)$/ },
  { why: 'Savaş, vendor ya da sandık omeni', ids: /^Omen(OnLowLife\w+|OnDeath\w+|Shrine\w+|Strongbox\w+|TormentedMonster\w+|RogueExile\w+|Gamble\w+|SellVendor\w+)$/ },
]

/** Veride olup ne yöntemlerde ne de kapsam dışı listesinde geçen eşyalar: yeni gelmiş demektir, uygulama onları henüz önermez. */
export function unknownItems(ds: Dataset, actions: Action[]): string[] {
  const used = new Set(actions.flatMap((a) => [a.name, ...a.omens]))
  return Object.entries(ds.currencies).filter(([n, c]) => !used.has(n) && !OUT_OF_SCOPE.some((x) => x.ids.test(c.id))).map(([n]) => n)
}

/**
 * Oyun bir eşyanın adını değiştirirse (1.0.0.5.2'de Crimson Copper -> Sanguar Resin) yöntem kodu onu tanımaz olur.
 * İç kimlik aynı kaldığı için eşya, uygulamayla gelen verideki adına geri bağlanır; ekranda yine yeni adı görünür.
 */
export function adoptNames(shipped: Dataset, text: string): string {
  const next: Dataset = JSON.parse(text), was = new Map(Object.entries(shipped.currencies).map(([n, c]) => [c.id, n])), renamed: Record<string, string> = {}
  for (const [n, c] of Object.entries(next.currencies)) { const old = was.get(c.id); if (old && old !== n && !(old in next.currencies)) renamed[old] = n }
  if (!Object.keys(renamed).length) return text
  let out = text
  for (const [old, n] of Object.entries(renamed)) out = out.split(JSON.stringify(n)).join(JSON.stringify(old))
  return JSON.stringify({ ...JSON.parse(out), renamed })
}
