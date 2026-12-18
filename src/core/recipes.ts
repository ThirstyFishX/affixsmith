import type { Action } from './actions.ts'
import { boneOf } from './sources.ts'
import type { Dataset, Item } from './types.ts'

/** Adı olan craft yolları: tek eşyalık olanlar da birkaç eşyanın birlikte kullanıldığı olanlar da. */
export interface RecipeStep { /** Seçenekler: biri kullanılır. Boşsa yalnızca metin. */ use: string[]; /** Aynı anda açık olacak omenler. */ omens?: string[]; text: string }
export interface Recipe {
  id: string
  section: Section
  name: string
  /** Ne işe yarar, tek cümle. */
  what: string
  /** Ne zaman seçilir. */
  when: string
  steps: RecipeStep[]
  risk: 'none' | 'low' | 'medium' | 'high'
  /** Bu yola ait eşyalar; ilk adımda kullanılanlar `first`. */
  covers: (a: Action) => boolean
  first: (a: Action) => boolean
  planner?: 'abyss' | 'vaal' | 'socket'
}
export const SECTIONS = ['Make it Rare', 'Add a mod', 'Replace a bad mod', 'Abyss', 'Guarantee and lock', 'Sockets, runes, quality', 'Last step, risky'] as const
export type Section = (typeof SECTIONS)[number]

/** Seçilen modu Reforging Bench'te bir kademe yükselten Forgemark eşyaları: silah, zırh, takı. */
const UPGRADERS = ['Sanguar Resin', 'Sanguar Thread', 'Sanguar Oil']
const named = (...l: string[]) => { const s = new Set(l); return (a: Action) => s.has(a.name) }
const graded = (n: string) => named(n, `Greater ${n}`, `Perfect ${n}`)
const group = (g: Action['group']) => (a: Action) => a.group === g
const any = (...f: ((a: Action) => boolean)[]) => (a: Action) => f.some((x) => x(a))

/** Adımlardaki kemik adı item türüne göre değişir. */
export function recipes(ds: Dataset, item: Item): Recipe[] {
  const k = item.baseDef!.k, bone = boneOf(k), bones = k === 'Jewel' || k === 'Map' ? [`Preserved ${bone}`] : [...(item.ilvl <= 64 ? [`Gnawed ${bone}`] : []), `Preserved ${bone}`, `Ancient ${bone}`]
  const upgrade = (a: Action) => a.group === 'Essence' && !!ds.currencies[a.name]?.d.startsWith('Upgrades a Magic'), swap = (a: Action) => a.group === 'Essence' && !upgrade(a) && a.name !== 'Essence of the Abyss'
  const isBone = (a: Action) => a.group === 'Abyss (Desecration)', sacrifice = (a: Action) => a.name.includes('Orb of Sacrifice'), forgemark = (a: Action) => a.group === 'Forgemark' && !a.name.startsWith('Bloodvial') && !a.name.startsWith('Bloodstone') && !UPGRADERS.includes(a.name)
  const anoint = (a: Action) => a.id === 'bench:anoint', emotion = (a: Action) => a.group === 'Delirium (Emotion)' && !anoint(a), catalyst = (a: Action) => / Catalyst$/.test(a.name), rune = (a: Action) => a.id.startsWith('rune:')
  const make = (r: Omit<Recipe, 'covers'> & { covers?: Recipe['covers'] }): Recipe => ({ covers: r.first, ...r })
  return [
    make({ id: 'white', section: 'Make it Rare', name: 'Beyaz itemden adım adım Rare', risk: 'none', first: any(graded('Orb of Transmutation'), graded('Orb of Augmentation'), graded('Regal Orb')),
      what: 'En ucuz başlangıç: modları tek tek ekleyerek Rare yaparsın.', when: 'Elinde beyaz ya da Magic bir taban varsa. Kötü mod gelirse tabanı bırakıp yenisini almak genelde daha ucuzdur.', steps: [
        { use: ['Orb of Transmutation', 'Greater Orb of Transmutation', 'Perfect Orb of Transmutation'], text: 'Beyaz itemi Magic yapar, 1 mod gelir.' },
        { use: ['Orb of Augmentation', 'Greater Orb of Augmentation', 'Perfect Orb of Augmentation'], text: 'Boş kalan tarafa ikinci modu ekler.' },
        { use: ['Regal Orb', 'Greater Regal Orb', 'Perfect Regal Orb'], text: 'Rare yapar, üçüncü modu ekler.' },
        { use: ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb'], text: 'Kalan boş yerleri doldurur.' }] }),
    make({ id: 'essence', section: 'Make it Rare', name: 'Essence ile garanti mod', risk: 'none', first: upgrade,
      what: 'Magic itemi Rare yaparken istediğin bir modu kesin getirir; mevcut modlar kalır.', when: 'Magic itemde zaten iyi bir mod tutturduysan. Magic itemde prefix ve suffix dolu olsa bile çalışır: item Rare olunca yer açılır.', steps: [
        { use: ['Orb of Transmutation'], text: 'Itemi Magic yap; iyi bir mod gelene kadar ucuz tabanlarla dene.' },
        { use: [], text: 'İstediğin modu veren Lesser, normal ya da Greater Essence\'i at.' }] }),
    make({ id: 'alchemy', section: 'Make it Rare', name: 'Tek tıkla 4 mod', risk: 'none', first: named('Orb of Alchemy'),
      what: 'Beyaz ya da Magic itemi 4 rastgele modla Rare yapar.', when: 'Çok sayıda tabanı hızlıca denemek ya da üstüne Chaos, Essence, kemik atacağın bir zemin hazırlamak için.', steps: [{ use: ['Orb of Alchemy'], text: 'Magic itemdeki eski modlar gider.' }] }),
    make({ id: 'chance', section: 'Make it Rare', name: 'Unique dene', risk: 'high', first: named('Orb of Chance'),
      what: 'Beyaz item ya Unique olur ya da yok olur.', when: 'Aynı tabanın pahalı bir Unique\'i varsa, ucuz beyaz tabanlarla.', steps: [{ use: ['Orb of Chance'], omens: ['Omen of Chance', 'Omen of the Ancients'], text: 'Omen of Chance ile item yok olmaz; Omen of the Ancients ile aynı sınıftan rastgele bir Unique olur.' }] }),

    make({ id: 'exalt', section: 'Add a mod', name: 'Boş yere mod ekle', risk: 'none', first: graded('Exalted Orb'),
      what: 'Rare itemin boş yerine rastgele mod ekler, hiçbir şey silmez.', when: 'Itemde boş prefix ya da suffix varken. Greater ve Perfect olanlar düşük kademeleri eler.', steps: [
        { use: ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb'], text: '1 mod ekler.' },
        { use: [], omens: ['Omen of Sinistral Exaltation', 'Omen of Dextral Exaltation', 'Omen of Greater Exaltation'], text: 'Sinistral yalnız prefix, Dextral yalnız suffix, Greater Exaltation tek seferde 2 mod.' }] }),
    make({ id: 'catalyst', section: 'Add a mod', name: 'Catalyst ile şansı bir türe kaydır', risk: 'none', first: catalyst,
      what: 'Catalyst kalitesini harcayıp Exalted\'ın o türden mod getirme şansını artırır.', when: 'Ring ya da amulette belli bir türü (life, attack, caster…) arıyorsan. Jewel\'de de kalite, türüne uyan modları güçlendirir.', steps: [
        { use: ['Flesh Catalyst', 'Reaver Catalyst', 'Sibilant Catalyst'], text: 'Aradığın türün Catalyst\'iyle kaliteyi doldur.' },
        { use: ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb'], omens: ['Omen of Catalysing Exaltation'], text: 'Kaliteyi harcar, o türün şansı artar. Artışın miktarını oyun söylemiyor.' }] }),
    make({ id: 'theme', section: 'Add a mod', name: 'Rünle özel mod havuzu aç', risk: 'low', first: (a) => rune(a) && a.run(item).options.length > 0,
      what: '"Can roll … modifiers" yazan rünler, itemde normalde çıkmayan modları havuza ekler.', when: 'O özel modlardan biri lazımsa. Hangileri olduğu "Ne gelebilir?" listesinde yazar.', steps: [
        { use: ["Artificer's Orb"], text: 'Soket yoksa aç.' }, { use: [], text: 'Havuzu açan rünü tak.' }, { use: ['Exalted Orb', 'Chaos Orb'], text: 'Artık özel modlar da gelebilir; şansını oyun söylemiyor.' }] }),
    make({ id: 'breach', section: 'Add a mod', name: 'Altered Collarbone ile Breach modu', risk: 'low', first: named('Altered Collarbone'),
      what: 'Takıda, başka yolla gelmeyen otherworldly (Breach) modları açabilir.', when: 'Ring, amulet ya da beltte o özel modlar için.', steps: [{ use: ['Altered Collarbone'], text: 'Kemik gibi atılır; Well of Souls\'ta seçersin.' }], planner: 'abyss' }),

    make({ id: 'whittle', section: 'Replace a bad mod', name: 'En düşük modu değiştir', risk: 'low', first: graded('Chaos Orb'),
      what: 'Chaos Orb, en düşük seviyeli modu siler ve yerine yenisini koyar.', when: 'İyi modların yüksek, kötü modun düşük seviyeliyse. Hangi modun gideceğini önceden bilirsin.', steps: [{ use: ['Chaos Orb', 'Greater Chaos Orb', 'Perfect Chaos Orb'], omens: ['Omen of Whittling'], text: 'Omen açıkken Chaos at. Perfect Chaos yeni modu da yüksek kademeden getirir.' }] }),
    make({ id: 'erase', section: 'Replace a bad mod', name: 'Yalnız prefix ya da yalnız suffix değiştir', risk: 'medium', first: graded('Chaos Orb'),
      what: 'Chaos Orb\'un sileceği tarafı seçersin.', when: 'Bir taraf bitmiş, diğer tarafta kötü mod varsa.', steps: [{ use: ['Chaos Orb', 'Greater Chaos Orb', 'Perfect Chaos Orb'], omens: ['Omen of Sinistral Erasure', 'Omen of Dextral Erasure'], text: 'Sinistral prefix, Dextral suffix siler. Yeni mod boş olan herhangi bir tarafa gelebilir.' }] }),
    make({ id: 'annul', section: 'Replace a bad mod', name: 'Fazla modu sil', risk: 'high', first: named('Orb of Annulment'),
      what: 'Bir modu siler, yerine bir şey koymaz; sonra o yere istediğini eklersin.', when: 'Kötü mod az, iyi mod çoksa tehlikelidir: iyi mod da gidebilir. Omenle tarafı sınırla.', steps: [
        { use: ['Orb of Annulment'], omens: ['Omen of Sinistral Annulment', 'Omen of Dextral Annulment'], text: 'Sinistral yalnız prefix, Dextral yalnız suffix siler.' }, { use: ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb'], text: 'Açılan yere yeni mod ekle.' }] }),
    make({ id: 'perfect', section: 'Replace a bad mod', name: 'Bir modu garanti modla değiştir', risk: 'medium', first: any(swap, group('Alloy')),
      what: 'Perfect ya da Corrupted Essence ve Alloy, rastgele bir modu silip istediğin modu kesin koyar.', when: 'Rare itemde tek bir güçlü mod eksikse. Dolu itemde de çalışır; yeri kendisi açar.', steps: [
        { use: [], omens: ['Omen of Sinistral Crystallisation', 'Omen of Dextral Crystallisation'], text: 'Silinecek tarafı seç: kötü modun hangi taraftaysa.' }, { use: [], text: 'İstediğin modu veren Essence ya da Alloy\'u at.' }] }),
    make({ id: 'emotion', section: 'Replace a bad mod', name: 'Jewel\'e Delirium modu', risk: 'medium', first: emotion,
      what: 'Liquid Emotion, jewel\'deki rastgele bir modu silip belli bir modu kesin koyar (Crafted).', when: 'Jewel\'de en çok aranan modların çoğu bu yolla gelir. Bir jewel\'de yalnızca 1 Crafted mod olur.', steps: [{ use: [], text: '"Ne gelebilir?" listesinden modu seç, yanında yazan Emotion\'ı at.' }] }),
    make({ id: 'flux', section: 'Replace a bad mod', name: 'Direncin türünü çevir', risk: 'none', first: (a) => / Flux$/.test(a.name) && a.name !== 'Perfect Flux',
      what: 'Bir Fire, Cold ya da Lightning Resistance modunu eşdeğer kademede başka bir dirence çevirir.', when: 'Direnç iyi ama türü yanlışsa.', steps: [{ use: ['Blazing Flux', 'Chilling Flux', 'Crackling Flux', 'Void Flux'], text: 'İstediğin dirence göre seç: Blazing Fire, Chilling Cold, Crackling Lightning, Void Chaos. Itemde birden çok direnç varsa hangisinin çevrileceği rastgeledir.' }] }),
    make({ id: 'waystone', section: 'Replace a bad mod', name: 'Waystone modlarını yenile', risk: 'none', first: (a) => k === 'Map' && graded('Chaos Orb')(a),
      what: 'Waystone\'un bütün modlarını, istemediğin bir etkiyi vermeyenlerle değiştirir.', when: 'Waystone\'da belli bir etkiyi istemiyorsan.', steps: [{ use: ['Chaos Orb'], omens: ['Omen of Chaotic Rarity', 'Omen of Chaotic Quantity', 'Omen of Chaotic Monsters', 'Omen of Chaotic Effectiveness'], text: 'Rarity, Pack Size, Monster Rarity ya da Monster Effectiveness vermeyen modlar gelir.' }] }),

    make({ id: 'abyss', section: 'Abyss', name: 'Kemik: üç seçenekten birini seç', risk: 'low', first: isBone, planner: 'abyss',
      what: 'Kapalı bir Desecrated mod ekler; Well of Souls\'ta üç seçenekten birini sen seçersin.', when: 'Son eksik mod için en güçlü yollardan biri: rastgele değil, seçerek alırsın. Itemde 1 tane olabilir.', steps: [
        { use: [], omens: ['Omen of Sinistral Necromancy', 'Omen of Dextral Necromancy'], text: 'Modun prefix mi suffix mi geleceğini seç.' },
        { use: bones, text: 'Kemiği at. Ancient, düşük kademeleri eler. Item doluysa bir mod silinir.' },
        { use: [], omens: ['Omen of Abyssal Echoes'], text: 'Well of Souls\'ta seçenekleri beğenmezsen bir kez yeniletir.' }] }),
    make({ id: 'lord', section: 'Abyss', name: 'Lord modu iste', risk: 'low', first: (a) => isBone(a) && a.omens.includes('Omen of the Liege'), planner: 'abyss',
      what: 'Seçeneklerden birinin Ulaman, Amanamu ya da Kurgal modu olmasını garantiler.', when: 'Silah ve takıda, yalnızca Abyss\'te çıkan bir mod istiyorsan.', steps: [
        { use: [], omens: ['Omen of the Sovereign', 'Omen of the Liege', 'Omen of the Blackblooded'], text: 'Sovereign Ulaman, Liege Amanamu, Blackblooded Kurgal.' }, { use: bones, text: 'Kemiği at, Well of Souls\'ta aç.' }] }),
    make({ id: 'light', section: 'Abyss', name: 'Beğenmediğin Abyss modunu geri al', risk: 'none', first: named('Orb of Annulment'), planner: 'abyss',
      what: 'Yalnızca Desecrated modu siler; diğer modlara dokunmaz, yeniden kemik atabilirsin.', when: 'Itemin geri kalanı çok iyiyse. Omen of Light pahalıdır.', steps: [{ use: ['Orb of Annulment'], omens: ['Omen of Light'], text: 'Desecrated mod silinir.' }, { use: bones, text: 'Yeniden kemik at.' }] }),
    make({ id: 'mark', section: 'Abyss', name: 'İşaretle, sonra kemik at', risk: 'medium', first: named('Essence of the Abyss'), planner: 'abyss',
      what: 'Essence of the Abyss işe yaramayan bir işaret koyar; sonraki kemik yalnızca o işareti siler ve daha yüksek kademeli Desecrated mod getirir.', when: 'Dolu bir itemde kemiğin iyi bir modu silmesini istemiyorsan.', steps: [
        { use: ['Essence of the Abyss'], omens: ['Omen of Sinistral Crystallisation', 'Omen of Dextral Crystallisation'], text: 'Seçtiğin taraftan bir modu siler, işareti koyar.' }, { use: bones, text: 'Kemik işareti siler, yerine mod gelir.' }] }),
    make({ id: 'putrefaction', section: 'Abyss', name: 'Bütün modları yeniden seç', risk: 'high', first: isBone, planner: 'abyss',
      what: 'Itemin bütün modlarını siler, 6\'ya kadar kapalı mod koyar; hepsini tek tek sen seçersin. Item Corrupted olur.', when: 'Modları kötü ama tabanı değerli bir itemde son çare. Geri dönüşü yok.', steps: [{ use: bones, omens: ['Omen of Putrefaction'], text: 'Her kapalı mod için üç seçenekten birini seçersin.' }] }),

    make({ id: 'fracture', section: 'Guarantee and lock', name: 'Bir modu kalıcı kilitle', risk: 'high', first: named('Fracturing Orb'),
      what: 'En az 4 modlu Rare itemde rastgele bir modu kilitler; artık silinemez.', when: 'En zor modu tutturduktan sonra. Kilitlenince kalan modları korkmadan yenileyebilirsin. Yanlış mod kilitlenirse item genelde biter.', steps: [
        { use: ['Fracturing Orb'], text: '4 modda istediğin modun kilitlenme şansı %25.' }, { use: ['Chaos Orb', 'Orb of Annulment', 'Exalted Orb'], text: 'Diğer modları yenile; kilitli mod kalır.' }] }),
    make({ id: 'forgemark', section: 'Guarantee and lock', name: 'Forgemark: seçtiğin modu kilitli modla değiştir', risk: 'medium', first: forgemark,
      what: 'Seçtiğin modun yerine işaret koyar; Reforging Bench\'te rastgele bir Fractured moda dönüşür.', when: 'Itemde Fractured mod yoksa ve bir modu gözden çıkarabiliyorsan.', steps: [{ use: [], text: 'Forgemark\'ı gözden çıkardığın modun üstüne uygula.' }, { use: [], text: 'Reforging Bench\'te işle.' }] }),
    make({ id: 'forgeup', section: 'Guarantee and lock', name: 'Düşük seviyeli itemde modu bir kademe yükselt', risk: 'none', first: named(...UPGRADERS),
      what: 'Seçtiğin modu Reforging Bench\'te 1 kademe yükseltir; yalnızca item level 35\'e kadar.', when: 'Leveling sırasında.', steps: [{ use: UPGRADERS, text: 'Silah ve quiver Resin, zırh ve belt Thread, amulet ve ring Oil.' }] }),
    make({ id: 'bloodmark', section: 'Guarantee and lock', name: 'Bloodmark: özel suffix', risk: 'medium', first: (a) => a.name.startsWith('Bloodvial') || a.name.startsWith('Bloodstone'),
      what: 'Seçtiğin suffix\'in yerine, başka yolla gelmeyen Bloodforged bir mod getirir.', when: 'O özel modlardan birini istiyorsan. Bir itemde 1 tane olur; şansını oyun söylemiyor.', steps: [{ use: [], text: 'Item türüne uyan Bloodvial\'ı gözden çıkardığın suffix\'e uygula.' }, { use: [], text: 'Reforging Bench\'te işle.' }] }),
    make({ id: 'lock', section: 'Guarantee and lock', name: 'Sonucu önceden gör', risk: 'none', first: named("Hinekora's Lock"),
      what: 'Atacağın bir sonraki eşyanın sonucunu atmadan önce gösterir.', when: 'Çok pahalı bir itemde tek bir riskli adımdan önce.', steps: [{ use: ["Hinekora's Lock"], text: 'Sonra eşyayı itemin üstünde tut, sonucu gör; beğenmezsen atma.' }] }),
    make({ id: 'mirror', section: 'Guarantee and lock', name: 'Itemi kopyala', risk: 'none', first: named('Mirror of Kalandra'),
      what: 'Itemin birebir kopyasını yapar; kopya bir daha craftlanamaz.', when: 'Yalnızca kusursuz itemlerde anlamlı; en pahalı eşyalardan biri.', steps: [{ use: ['Mirror of Kalandra'], text: 'Kopya Mirrored olur.' }] }),

    make({ id: 'socket', section: 'Sockets, runes, quality', name: 'Soket aç, rün tak', risk: 'none', first: any(named("Artificer's Orb"), rune), covers: any(named("Artificer's Orb", 'Orb of Extraction'), rune), planner: 'socket',
      what: 'Soket açıp rünle kesin bir etki eklersin; mod yeri harcamaz.', when: 'Her itemde yapılır. Boş soket, kullanılmamış güçtür.', steps: [{ use: ["Artificer's Orb"], text: 'Sınıra kadar soket açar.' }, { use: [], text: 'Rün, soul core ya da idol tak. Takılan geri alınamaz, yalnızca üstüne yenisi takılır. Orb of Extraction rünü kurtarır ama itemi yok eder.' }] }),
    make({ id: 'quality', section: 'Sockets, runes, quality', name: 'Kaliteyi yükselt', risk: 'none', first: (a) => a.group === 'Breach and quality' && !catalyst(a),
      what: 'Silahın hasarını, zırhın savunmasını ya da itemin yeteneğini güçlendirir.', when: 'Satmadan ya da giymeden önce; ucuz ve risksiz. Vaal Infuser\'lar sınırı aşar ama itemi corrupt edebilir.', steps: [{ use: ["Blacksmith's Whetstone", "Arcanist's Etcher", "Armourer's Scrap"], text: 'Silaha Whetstone, wand ve staff\'a Etcher, zırha Scrap.' }] }),
    make({ id: 'divine', section: 'Sockets, runes, quality', name: 'Değerleri yeniden at', risk: 'none', first: named('Divine Orb'),
      what: 'Modlar aynı kalır, sayıları kendi aralıklarında yeniden gelir.', when: 'Modların hepsi doğru, değerleri düşükse. Omen of the Blessed yalnızca implicit\'i yeniler.', steps: [{ use: ['Divine Orb'], text: 'Bütün modların değeri değişir; kötüye de gidebilir.' }] }),
    make({ id: 'anoint', section: 'Sockets, runes, quality', name: 'Amulete Notable işle', risk: 'none', first: anoint,
      what: 'Withered Willow\'da 3 Liquid Emotion karşılığında pasif ağaçtan bir Notable ekler.', when: 'Amulet bittiğinde. Mod yeri harcamaz.', steps: [{ use: [], text: 'Tarifler "Ne gelebilir?" sekmesinde, Anoint listesinde.' }] }),
    make({ id: 'perfectflux', section: 'Sockets, runes, quality', name: 'Itemin yeteneğini level 20 yap', risk: 'none', first: named('Perfect Flux'),
      what: 'Itemin verdiği yeteneği (Grants Skill) level 20\'ye çıkarır.', when: 'Yetenek veren wand, staff ve sceptre\'de.', steps: [{ use: ['Perfect Flux'], text: 'Bir kez kullanılır.' }] }),
    make({ id: 'bench', section: 'Sockets, runes, quality', name: 'Reforging Bench ve Verisium Anvil', risk: 'low', first: group('Bench and Anvil'),
      what: 'Bench, aynı itemlerden birkaçını başka bir şeye çevirir. Anvil, tabanı Runeforged ya da Runemastered haline getirir.', when: 'Fazlalık itemleri değerlendirmek ya da zırha Runic Ward eklemek için.', steps: [{ use: [], text: 'Bu itemin tarifleri aşağıdaki eşya listesinde, "Bench" altında.' }] }),

    make({ id: 'sanctify', section: 'Last step, risky', name: 'Sanctify: değerleri sınırın dışına at', risk: 'high', first: named('Divine Orb'),
      what: 'Her modun değerini %78 ile %122 arasında çarpar; item bir daha craftlanamaz.', when: 'Bütün craft bittikten sonra, en son adım olarak.', steps: [{ use: ['Divine Orb'], omens: ['Omen of Sanctification'], text: 'Geri dönüşü yok.' }] }),
    make({ id: 'vaal', section: 'Last step, risky', name: 'Vaal Orb: enchant ya da ek soket', risk: 'high', first: named('Vaal Orb'), planner: 'vaal',
      what: 'Tek sonuç gelir: hiçbir şey, modların değişmesi, corruption enchantment ya da sınırın üstünde +1 soket. Item Corrupted olur.', when: 'En son adım. Bozulursa kabul edeceğin itemde yap.', steps: [{ use: ['Vaal Orb'], text: 'Sonrasında normal craft kapalı.' }] }),
    make({ id: 'sacrifice', section: 'Last step, risky', name: 'Corruption enchantment\'ı güçlendir', risk: 'high', first: sacrifice, planner: 'vaal',
      what: 'Corrupted itemdeki enchantment\'ı yükseltir, karşılığında rastgele bir modu siler.', when: 'Enchantment, kaybedeceğin moddan değerliyse.', steps: [{ use: ["Yaomac's Orb of Sacrifice", "Kopec's Orb of Sacrifice", "Kamasa's Orb of Sacrifice", "Yugul's Orb of Sacrifice"], text: 'Silah Yaomac, zırh Kopec, takı Kamasa, jewel Yugul.' }] }),
    make({ id: 'architect', section: 'Last step, risky', name: 'Corrupted itemi bir kez daha değiştir', risk: 'high', first: named("Architect's Orb", 'Vaal Siphoner', 'Vaal Cultivation Orb'), planner: 'vaal',
      what: 'Corrupted iteme ikinci bir değişiklik yapan özel Vaal eşyaları; Architect\'s Orb itemi yok edebilir.', when: 'Kaybetmeyi göze aldığın corrupted itemde.', steps: [{ use: ["Architect's Orb", 'Vaal Siphoner', 'Vaal Cultivation Orb'], text: 'Architect herkese, Siphoner takıya, Cultivation Vaal Unique\'lere.' }] }),
    make({ id: 'tablet', section: 'Last step, risky', name: 'Tableti corrupt et', risk: 'high', first: named('Ancient Infuser'),
      what: 'Tableti öngörülemez biçimde değiştirir ve Corrupted yapar.', when: 'Yalnızca tabletlerde, son adım olarak.', steps: [{ use: ['Ancient Infuser'], text: 'Sonrasında craft kapalı.' }] }),
  ]
}

export interface RecipeState { recipe: Recipe; /** null: şu an yapılabilir. */ blocked: string | null; actions: Action[] }
/** Bu item türünde anlamı olan yollar; yapılabilenler önce değil, bölüm sırasında. */
export function recipeStates(ds: Dataset, item: Item, actions: Action[]): RecipeState[] {
  return recipes(ds, item).flatMap((recipe): RecipeState[] => {
    const omens = recipe.id === 'light' ? new Set(['Omen of Light']) : recipe.id === 'sanctify' ? new Set(['Omen of Sanctification']) : recipe.id === 'putrefaction' ? new Set(['Omen of Putrefaction']) : recipe.id === 'waystone' ? new Set(['Omen of Chaotic Rarity']) : new Set<string>()
    const list = actions.filter(recipe.first).map((a) => ({ a, o: a.run(item, omens) })).filter((x) => !x.o.irrelevant)
    if (!list.length) return []
    const free = list.filter((x) => !x.o.blocked), locked = item.corrupted ? 'corrupted' : item.mirrored ? 'mirrored' : item.sanctified ? 'sanctified' : null
    // Rün kilitli iteme de takılır ama açtığı havuzdan mod getirecek orb artık atılamaz
    if (recipe.id === 'theme' && locked) return [{ recipe, blocked: `item ${locked}`, actions: list.map((x) => x.a) }]
    return [{ recipe, blocked: free.length ? null : list[0]!.o.blocked, actions: list.map((x) => x.a) }]
  })
}
