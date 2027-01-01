<p align="center"><a href="../README.tr.md"><img src="logo.png" alt="Affixsmith" width="320"></a></p>

# Affixsmith neler yapar

[Ana sayfaya dön](../README.tr.md) · [English](features.md)

- [Fiyat kontrolü](#fiyat-kontrolü)
- [Craft yardımı](#craft-yardımı)
- [Kendin craft et](#kendin-craft-et)
- [Loot filter](#loot-filter)
- [Stash'inde](#stashinde): arama, itemlerin üstünde fiyat, açılmamış uniqueler
- [Conquerors'ta ordun (prototip)](#conquerorsta-ordun-prototip)
- [Temple boss rush (prototip)](#temple-boss-rush-prototip)
- [Campaign rehberi](#campaign-rehberi)
- [Türkçe, İngilizce ya da ikisi birden](#türkçe-i̇ngilizce-ya-da-ikisi-birden)
- [Tuşlar ve pencere](#tuşlar-ve-pencere)

## Fiyat kontrolü

![Üç ekran: itemin modları ve yanlarında işaret kutuları, senin değerlerinle karşılaştırılan açık bir ilan, fiyat listesi](price.tr.png)

İtemin üstünde **Ctrl+G**'ye bas. Önemli modları uygulama seçer, en ucuz ilanları bulur ve değerlerini seninkiyle yan yana yazar. Bir mod daha işaretler ya da bir sayıyı kaydırırsan eldeki ilanlar ayıklanır, siteye yeniden sorulmaz. Yanında "bu da iyi" yazan mod, hepsi birden aranınca neredeyse hiç ilan çıkmayacağı için dışarıda kalmıştır. Hep açıp kapattığın modları da hatırlar.

**Toplamlar.** Sayfada birkaç modun toplamı da yazar, pazar sitesi nasıl sayıyorsa öyle: bütün attribute'lar, Strength, life, mana, her resistance ve ötekiler. Life'a her Strength puanı 2, mana'ya her Intelligence puanı 2 ekler. Toplam elemental resistance dışındakiler işaretsiz gelir. Iteminde olmayan bir toplamı **Başka bir mod ara**'dan eklersin.

Fiyat listesinin kendi tuşu var (Ayarlar > Tuşlar). En üstünde Divine, Chaos ve Exalted'ın birbirine kaçtan takas edildiği ve bunun bir günde nasıl değiştiği yazar.

Arama itemin tam kendi değerleriyle başlar. Ekrandaki item için gevşetebilir, bütün aramaların başlangıcını **Ayarlar > Fiyatlar**'dan değiştirebilirsin.

**İki görünüm.** *Ayrıntılı* her ilanı senin değerlerinle yan yana koyar. *Basit*'te yalnızca modların, her birinin altında roll çubuğu, onların altında da fiyatlar ve ne zamandır ilanda oldukları vardır; kalan filtreler modların üstündeki küçük düğmededir. Uygulama bir kez sorar, **Ayarlar > Fiyatlar**'dan değiştirirsin. Arama ikisinde de aynıdır.

**Item kopyalamadan.** **+ Araçlar**'daki **Pazarda ara**, elinde olmayan bir itemi arar: Unique, base, item türü, gem ya da orb yaz, istediğin modları ekle ve arama düğmesine bas. Seçtiğin orada açılır; **Geri** listeye ve yazdığına döner, **Fiyat** son kopyaladığın itemi geri getirir. Oyundaki Market penceresinin bölümleri burada da var: type, equipment, requirements, endgame, miscellaneous ve trade filters. Modların yanında implicit, enchant, rune ve skill satırları da eklenir; Unique'e pazar sitesinin tanıdığı her satırı ekleyebilirsin. Her zaman anında satın alınabilen ilanlara bakar, satıcı hesabıyla aramaz.

**Son baktıkların.** Ayrıntılı görünümdeki bir satır son baktığın altı şeyi fiyatlarıyla tutar. Üstüne gelince modlarını ve neyi aradığını görürsün. Tıklayınca ilanları ve filtreleriyle geri gelir, yeniden aranmaz. Sağındaki ok satırı kapatır. Yalnızca bellekte durur, uygulamayı kapatınca silinir.

**Boss anahtarları.** Birinin fiyatına bakınca soldaki ikinci pencere o boss'tan neler düşebileceğini fiyatlarıyla gösterir, en değerlisi üstte. Birine tıklayınca kendi fiyat sayfası açılır; pencerenin kendisi arama yapmaz. Listeler PoE2DB ve Maxroll'a bakılarak elle yazıldı, eksiği olabilir. Reliquary Key'lerin listesi yok.

**Itemin verdiği skill.** Oyun, o skillin kaç support gem aldığını kopyalamaz. Oyunda skillin adının üstünde Alt'ı basılı tutup sayıyı gör, uygulamada o kadar yuvarlağa tıkla: yalnızca aynı sayıda olan ilanlar kalır, siteye yeniden sorulmaz.

**Skills penceresindeki support gem'ler.** Oyun bunları da kopyalamaz. **Ayarlar > Tuşlar**'dan *Fiyat tuşu support gem'leri ekrandan okusun* seçeneğini aç, fiyat tuşun onlarda da çalışsın. Basışta hiçbir şey kopyalanmazsa uygulama oyun penceresinin tek bir resmini alır, gem'in adını bilgisayarında okur ve resmi atar.

**Prospero's Coin.** Fiyat tuşun bunlarda da çalışır, coin'in modlarıyla arar. Corrupted geldikleri için craft yardımı yoktur.

## Craft yardımı

![Üç ekran: itemin nasıl yapıldığı ve aynısını yapmanın yolları, üstüne gelebilecek modlar, adımlarıyla bir craft yolu](craft.tr.png)

İtemin üstünde **Ctrl+Alt+C**'ye bas. En olası yapılışını, aynısını yapmanın bütün yollarını ucuzdan pahalıya, her adımın masrafını, şansını ve olmazsa ne yapacağını görürsün. Orb ve essence'tan Abyss'e, rünlere, Forgemaster's Bench'e ve Verisium Anvil'e kadar bütün yollar içinde.

**Bütün prefix ve suffix'ler.** **Ayarlar > Tuşlar**'dan *Bu iteme ne gelebilir?* için bir tuş seç, itemin üstüne gel ve bas. Önce bütün prefix'ler, sonra bütün suffix'ler gelir: kademeleri, şansları ve en ucuz yollarıyla. Itemin üstündeki modlar işaretlidir ve başta gelir. **PoE2DB modlar** o türe gelebilecek bütün modların sayfasını, **PoE2DB item** ve **Wiki** tabanın sayfasını açar. Hiç arama yapmaz.

## Kendin craft et

![Üç ekran: bir modun üstünde Kaldır ve Değiştir düğmeleri, yeni modların listesi, oraya götüren adımlar](make.tr.png)

İtemi kendi kartının üstünde değiştir; yapılıp yapılamayacağını, nasıl yapılacağını ve ortalama masrafını uygulama söyler. Her adımı önce bir kopyada deneyebilirsin. Ekipman, jewel, flask, charm, Tablet, Waystone ve Relic'te çalışır.

> [!NOTE]
> Craft yardımı başlangıç seviyesi için hazırlandı. Eksiği olabilir; şanslar ve masraflar tahminidir. Değerli bir şey harcamadan önce adımı oyunda kontrol et, pahalı craftlar için oyunu çok iyi bilen oyunculardan yardım al.

## Loot filter

![Üç ekran: fiyata göre gizlenen ve öne çıkan currency, kendi rengi ve sesi olan bir Divine Orb, bir filtrenin grupları ve açılmış bir grup](loot.tr.png)

Oynadığın filtreyi al, istediğin grubunu değiştir: sesi, renkleri, boyutu, ışını, haritadaki simgesi, hiç görünüp görünmeyeceği. Kendi seslerini mp3, wav ya da ogg olarak ekle. İstersen ucuz currency maplerde kaybolur, değerli düşenler öne çıkar; fiyatlar oynadığın ligden gelir. Kendi filtre dosyan hiç değişmez, uygulama bir kopya kaydeder.

**FilterBlade filtreleri.** Oyunun sitesinde bir filtreyi takip ediyorsan (FilterBlade'dekiler de buna girer), oyun onu bilgisayarında tutar ve günceller. Uygulama bu filtreleri listeler, seninkini tek tıkla seçersin. Yeni sürüm gelince ilk sayfada yazar: **Filtreyi kaydet**'e bir kez bas, yeni sürüm senin değişikliklerinle birlikte girer. Sonra filtreyi oyunda yenile. Bunun için giriş gerekmez, hiçbir siteye sorulmaz.

## Stash'inde

![Dört resim: seçilen modlardan oyunun arama kutusu için yazılmış metin, açılmamış bir itemin olabileceği uniqueler, her yığının değeri yazan bir stash sekmesi, fiyatlarıyla Runeshape ödülleri](find.tr.png)

- **Stash araması:** istediğin ve istemediğin modları seç, çıkan kısa metni kopyalayıp stashin ya da bir dükkânın arama kutusuna yapıştır.
- **Fiyatlar itemlerin üstünde:** stash sekmesi, envanterin, Ritual'daki Favours ya da War Spoils açıkken tuşuna bas. Runeshape listesinin ayrı bir tuşu var. Her yığının değeri üstünde, sekmenin ve envanterin toplamı sol üstte yazar. Liste fiyatı olan her şeyde çalışır. Uncut Gem kendi seviyesinin fiyatını alır, uygulama seviyeyi köşedeki rakamdan okur. Unique'leri resminden tanır; toplamları ayrı ve başında ~ ile yazar, çünkü fiyatı roll'ları değiştirir. Loreweave ve Caged Mammoth sıradan bir tabanla tıpatıp aynı göründüğü için bu yolla fiyat almaz. Tablet, waystone, Rare ve Magic ekipman gibi liste fiyatı olmayanlarda **?** çıkar: üstüne gel ve fiyat tuşuna bas.
- **Ritual'daki Favours** fiyatların yanında bir liste de alır: liste fiyatı olan her şey, en değerlisinden başlayarak, ve toplamı. Henüz paran yetmediği için gri duranlar da içindedir. Bir item alınca listeden çıkar; pencereyi kapatınca ya da yürüyünce fiyatlar gider. Fareyi itemlerin üstünden çek: altındaki item örtülür, küçükler o zaman okunmaz.
- **Açılmamış uniqueler:** üstünde fiyat tuşuna bas, hangi uniqueler olabileceğini gör.

![Her unique'in ve her currency yığınının üstünde fiyatı yazan bir envanter, üstünde yığınların toplamı ve unique'lerin toplamı](uniques.tr.jpg)

<sub>Örnek bir envanter, bu sayfa için çizildi. Fiyatları, onu okuyan uygulama yazdı. Üstünde ? olan eldiven rare, ona tek tek bakılır.</sub>

## Conquerors'ta ordun (prototip)

> [!WARNING]
> **Bu bölüm yeni ve henüz tam verimli değil.** Önerdiği diziliş her zaman en iyisi olmayabilir, bir asker yanlış okunabilir. Tavsiye olarak gör, savaşa girmeden kendin de kontrol et. Yanlış bir şey görürsen uygulamadaki **Sorun bildir**'e bas.

Bunun için bir tuş seç ve bir kez ordu pencerende bas ki uygulama askerlerini tanısın. Sonra üç yerde yardım eder:

**1. Haritada.** Bir göreve tıkla ve tuşa bas. Ordun o rakiple karşılaştırılır: iki tarafın Güç'ü, kazanma ve kaybetme oranı, ne kadar asker kaybedeceğin, önce kimi öldüreceğin ve yedekten birinin gelmesi gerekip gerekmediği yazar.

![Bir görev kartı, yanında iki ordunun Güç'ünü, kazanma oranını çubuk olarak, gidecek sekiz askeri ve yapılacak iki değişikliği gösteren kutu](army-mission.tr.jpg)

**2. Ordu pencerende.** Yeniden bas, o görevin düşmanlarını kendi askerlerinin yanında gör. Yedekten kimin geleceğini ve kimin çıkacağını kartların üstündeki çerçeveler ve oklar gösterir.

![Her kartında kendi renginde bir numara olan ordu penceresi, yedekten yerlerine giden iki ok, sağdaki kutuda rakip, oranlar ve plan](army-window.tr.jpg)

**3. Savaş alanında.** Kimseyi koymadan önce bas. Yerdeki her yerin bir numarası ve rengi olur, oraya gidecek kartta da aynısı yazar.

![Sekiz renkli yeri olan savaş alanı, her yerde bir numara, askerin resmi ve adı, köşedeki kartlarda aynı numaralar ve renkler](army.tr.jpg)

<sub>Üç örnek. Ekranlar bu sayfa için çizildi, etiketler uygulamanın oyunun üstüne yazdıklarıdır.</sub>

- Sen tıklarken, kart taşırken ve asker koyarken hepsi yerinde kalır. O ekranı kapatınca, savaşı başlatınca ya da tuşa yeniden basınca gider. O sırada başka bir ekran açıksa onun planı gelir.
- Plan kutusu önünü kapatıyorsa üst kısmından tutup sürükle. Bir dahaki sefere orada açılır. × planı kaldırır.
- Bazı görevler mancınık ister. Plan ona bir yer ayırır ve yedi birlik kullanır. Önce mancınığı koy, sonra tuşa yeniden bas.
- Askerleri sen koyarsın. Uygulama oyunda hiçbir şeye tıklamaz, hiçbir şeyi taşımaz.

> [!NOTE]
> Oran bir tahmindir, hiçbir zaman %100 yazmaz. Oyun askerlerin ne hızda vurduğunu ve kime saldırdığını söylemiyor. Uygulama bu yüzden savaşı farklı tahminlerle 160 kez oynatır ve askerlerinin kaçında tek başına kazandığını sayar. Savaşta senin yaptıkların bunun üstüne eklenir.

## Temple boss rush (prototip)

Atziri's Temple için bir planlayıcı, uygulamanın kendi penceresinde.

![Uygulamadaki sayfa: dört hedef, eldeki kartlar numaralarıyla, her kartın en iyi yeri işaretli tapınak ve seçilen kartın orada ne kazandırdığı](temple.tr.jpg)

> [!IMPORTANT]
> Bu bir prototip ve hâlâ deneme aşamasında. Oyunun resimleriyle denendi, ama oyunda henüz baştan sona bir turda denenmedi. Bir kart yanlış okunabilir ya da önerilen yer iyi olmayabilir. Ekranındakiyle karşılaştır, uymayan bir şey görürsen **Sorun bildir**'e bas.

1. **Tuşa bas.** Önce ona bir tuş seç, sonra Temple Console'u açıp o tuşa bas. Uygulama tapınağını, odaların kademelerini ve elindeki kartları okur. Yanlış ya da eksik bir şey varsa tıklayarak düzeltirsin. Sayfayı üstteki **+ Araçlar**'dan açıp tapınağını elle de kurabilirsin.
2. **Numaralara bak.** Her kart bir sıra numarası ve tahtada en iyi yerini alır. Bir yerin üstüne gelince orada ne kazanıp ne kaybedeceğin yazar: boss'a giden yol, kademesi yükselen odalar, temizlemen gereken odalar ve tapınağın bonuslarının öncesi ile sonrası.
3. **Koy.** Sol tık kartı sayfada koyar, sağ tık geri alır. Aynısını oyunda sen yaparsın.

Dört hedef var. **Boss rush** Architect'e yol yapar, onun konsolundan çıkan Royal Access Chamber'ın nereye konacağını ve sıra Atziri'ye gelince onu söyler. **Para odaları** ile **Smithy**, III ve üstü kademedeki odalar içindir. **Kasalar**, Architect'in konsolundan çıkan odalar içindir: birkaçı birikene kadar onları yolundan uzak tutar, sonra yolu onlara uzatır.

Oyun, Architect'in konsolundan çıkan odalar için yalnız birkaç yeri yeşil yakar, çoğu zaman üç. Oyunda böyle bir kartı seç, fareyi tahtanın üstünden çek ve tuşa bas: uygulama o yerleri okumayı dener. Okuyamazsa bütün yerlere numara yazar, sen yeşil olanlardan numarası en küçüğünü seçersin.

- Oyuna tıklarken pencere açık kalır.
- Her basışta oyun penceresinin tek resmi alınır, bilgisayarında okunur ve atılır. Uygulama oyuna bir şey göndermez, kartları sen koyarsın. Tahta yalnızca bellekte durur, uygulama kapanınca gider.

> [!NOTE]
> Odaların adları ve sayıları oyunun verisinden gelir ve onunla birlikte yenilenir. Hangi odanın nereye konabildiği ve neyin değdiği ise rehberlerden ve oyuna bakılarak yazıldı, yani yanlışı olabilir. Bu bir planlayıcıdır, kâr sözü değildir.

## Campaign rehberi

![Üç bölgede campaign rehberi: kalıcı bonusu olan, atlanabilen ve act 4'te bir town; her birinde yoldaki sıradaki duraklar](guide.tr.png)

Act 1'den 6'ya kadar her bölgede sırayla ne yapacağını ve sıradaki üç durağı küçük bir pencere gösterir. Passive puanı, Spirit ve öbür kalıcı bonuslarda **Önemli** yazar; gitmeden geçtiğin durak, oraya gidene ya da act bitene kadar başta kalır. Her karakterin ilerlemesi ayrı tutulur. **Ayarlar > Genel**'den açarsın.

## Türkçe, İngilizce ya da ikisi birden

![Aynı item üç kez: her şey Türkçe, arayüz Türkçe ve terimler İngilizce, arayüz İngilizce ve terimler Türkçe](languages.tr.png)

Arayüzün dili ile oyun terimlerinin dilini **Ayarlar > Genel**'den ayrı ayrı seçersin. Türkçe bir adın üstüne gelince İngilizcesi çıkar. Oyunun kendisi Türkçe de olsa İngilizce de olsa itemini okur.

## Tuşlar ve pencere

| Ne istiyorsun | Ne yapacaksın |
|---|---|
| Bir itemin fiyatını görmek | Üstüne gel, **Ctrl+G**'ye bas |
| Nasıl craft edileceğini görmek | Üstüne gel, **Ctrl+Alt+C**'ye bas; oyunun kendi kopyalama tuşudur |
| Gelebilecek bütün prefix ve suffix'leri görmek | Üstüne gel, *seçtiğin tuşa* bas |
| Pencereyi gizlemek, geri getirmek | **Alt+H**'ye bas |
| Stash sekmesini, envanterini, Favours'u ya da War Spoils'u fiyatlamak | Onu aç, *seçtiğin tuşa* bas |
| Runeshape ödüllerini fiyatlamak | Listeyi aç, *seçtiğin başka bir tuşa* bas |
| Conquerors savaşında ordunu nereye koyacağını görmek (prototip) | Bir görevi, ordunu ya da savaş alanını aç, *seçtiğin tuşa* bas |
| Temple boss rush planı yapmak (prototip) | Temple Console'u açıp *seçtiğin tuşa* bas ya da üstteki **+ Araçlar**'dan **Temple boss rush**'ı aç |
| Elinde olmayan bir itemi aramak | *Seçtiğin tuşa* bas ya da **+ Araçlar**'dan **Pazarda ara**'yı aç |
| Hideout'una gitmek | *Seçtiğin tuşa* bas |
| Loot filter'ını değiştirmek, stashinde bir şey bulmak | Pencerenin üstündeki **+ Araçlar**'a bas |

Pencerenin üstündeki **+ Araçlar** uygulamanın yaptığı her şeyi açar. Bir aracın yanındaki +'ya basınca üstte kendi düğmesi olur. Düğmeye sağ tıklayınca ya da üstünde çıkan ×'e basınca kalkar. Tuşlar her durumda çalışır.

Tuşları giriş ekranından ya da **Ayarlar > Tuşlar** bölümünden seçer ve değiştirirsin. İşaret tuşları da olur, örneğin 1'in solundaki `"`; yanında Ctrl ya da Alt ister. Tuş doluysa ya da oyunun kendi tuşuysa uygulama Alt yerine Ctrl'li, Ctrl yerine Alt'lı halini dener, o da olmazsa söyler. Item kopyalayan iki tuşta Alt'ı kendiliğinden seçmez. Ctrl+D gibi bir skill tuşunda **Yine de Ctrl+D kullan** diyebilirsin; uygulama çalışırken oyun o tuşu görmez. Pencere açıkken oynamaya devam edebilirsin: klavyeyi oyundan yalnızca bir yazı kutusuna yazmak alır.

Oyuna tıklayınca pencere gizlenir, tuşun olduğu gibi geri getirir. Oyunda takip ettiklerin açık kalır: craft planı, ordun, tapınağın, Runeshape ödülleri ve stash araması. Bunu **Ayarlar > Genel**'den değiştirirsin: her zaman gizlensin ya da hiç gizlenmesin.

Yazılar küçük mü geliyor? Yazı boyutu **Ayarlar > Genel**'de. Pencere yazıyla birlikte büyür. Oyunun üstündeki etiketler ve campaign rehberi aynı kalır.

> [!IMPORTANT]
> Dükkânda ve ödül pencerelerinde oyun **Ctrl+tık**ı satın alma sayar, stashta da itemi taşır. Tıklamadan önce Ctrl'yi bırak. Bu seni rahatsız ediyorsa fiyat tuşunu Alt'lı seç, Alt+E gibi: Alt+tık satın almaz.

Uygulamanın oyunda neye bastığı ve bunun kurallara nasıl uyduğu ana sayfada: [İzin var mı?](../README.tr.md#i̇zin-var-mı)
