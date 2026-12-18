/** Ayarlar > Yenilikler. Kullanıcının göreceği değişiklikler yazılır; kod ayrıntısı yazılmaz. En yeni sürüm en üsttedir ve package.json ile aynı olmalıdır. */
export interface Release { version: string; date: string; items: string[] }
export const CHANGELOG: Release[] = [
  { version: '0.12.0', date: '18 Aralık 2026', items: [
    'İlandaki göz simgesine basınca ilandaki item ve senin itemin ayrı bir pencerede yan yana açılır; aradaki fark satır satır yazar. Pencereyi istediğin yere sürükleyebilirsin.',
    'Runeshape Combinations: Expedition listesi açıkken seçtiğin tuşa bas, her ödülün fiyatı listelenir. Tuşu Ayarlar > Tuşlar bölümünden seç.',
    'Desecrated modların arkasında oyundaki gibi yeşil iz var. Fractured, Crafted ve Enchant modlar da kendi renginde.',
    'Fiyat kartında itemin resmi, soketleri ve takılı rünleri görünür.',
    'Modu iteme ne eklediyse onun resmi satırın sağında durur: rün, kemik, Essence ve benzerleri. Solda kademesi ve değerin ne kadar yüksek geldiği yazar.',
    'Grants Skill satırı belirginleşti: yeteneğin resmi, seviyesi ve kaç destek taşı soketi olduğu görünür.',
    'Arama hakkı: 10 hakkın var, her 30 saniyede biri geri gelir. Hak biterse ya da site ara isterse fiyat ekranı 10 dakika kilitlenir ve geri sayar.',
    'Arama sürerken ve ilan çıkmadığında bunu açıkça yazan bir kutu görünür.',
    'Düzeltildi: yazı yazdıktan veya pencereyi sürükledikten sonra kısayollar bazen çalışmıyor, pencere eski itemde kalıyordu.',
    'Ctrl+Alt+C yeni item getirince hangi ekranın açılacağını seçebilirsin; fiyatı tek basışta da arayabilir.',
    'İlana bakarken açılan karşılaştırmayı kapatabilirsin.',
    'Lig listesi kendini günceller: yeni lig açılınca eklenir, biten lig seçiliyse en kalabalık lige geçilir. Elle lig adı yazma kaldırıldı.',
    '“Ne gelebilir?” ve “Craft yolları” başlıkları daha okunur.',
    'Yeni Ayarlar sayfası: lig, tuşlar, açılış seçenekleri ve bu liste tek yerde.',
  ] },
  { version: '0.11.0', date: '18 Aralık 2026', items: [
    'Fiyat ekranı yenilendi: itemin kartındaki modlara basarak neyin aranacağını seçersin.',
    'Tahmini değer, fiyat aralığı ve güvenilirlik gösterilir.',
    'Orb, omen, rün ve diğer yığınların fiyatı, yedi günlük grafiği ve satıcıları eklendi.',
    'Bütün fiyatlar seçtiğin lige göre gelir.',
  ] },
  { version: '0.10.0', date: '18 Aralık 2026', items: [
    'Benzer itemlerin ilanları uygulamanın içinde listelenir. Arama yalnızca sen basınca yapılır; site yorulmasın diye sınırı vardır.',
    'Kendi tuşlarını seçebilirsin.',
    'Unique itemlerin ve diğer eşyaların fiyatları eklendi.',
    'Ctrl+Alt+C yeni item getirmediğinde nedeni yazılır.',
  ] },
  { version: '0.9.0', date: '18 Aralık 2026', items: ['Uygulama hafifledi: ekran kartını kullanmaz, gereksiz dosya biriktirmez.', 'Son aramalar diske yazılmaz, uygulama kapanınca silinir.'] },
  { version: '0.8.0', date: '18 Aralık 2026', items: ['Daha sade görünüm.', '“Nasıl yapılır?”, “Ne gelebilir?” ve “Craft yolları” sekmeleri.', 'Oyun güncellenince yeni veriler kendiliğinden gelir, neyin değiştiği yazılır.'] },
]
