# Affixsmith hakkında bir şey topluyor mu?

Hayır. Giriş yok, hesap yok, bize ait bir sunucu yok. Sözüme güvenmek zorunda değilsin, bu sayfa nasıl kontrol edeceğini gösteriyor. [English](privacy.md)

<p align="center"><img src="privacy.tr.png" alt="Uygulamanın gidebildiği altı adres, her birine ne sorduğu ve ne zaman sorduğu, bir de hiç gönderilmeyen ve kaydedilmeyenler" width="820"></p>

## Kendin kontrol et

**GitHub'da.** Kod her değiştiğinde GitHub uygulamayı temiz bir bilgisayarda açar ve bağlandığı bütün adresleri yazar. Listede olmayan bir adres varsa ya da uygulama çerez veya giriş bilgisi gönderirse kontrol başarısız olur. [Sonuçlara bak](https://github.com/ThirstyFishX/affixsmith/actions/workflows/privacy.yml): bir çalıştırmayı aç, özetini oku.

**Bilgisayarında.** Windows'un kendi Kaynak İzleyicisi'ni aç (`resmon`), **Ağ** sekmesinde `Affixsmith.exe`'yi işaretle. Konuştuğu bütün adresleri görürsün. Tam kayıt için uygulamayı kapat ve şöyle başlat. Her isteği dosyaya yazar, dosyayı [NetLog görüntüleyicide](https://netlog-viewer.appspot.com/) açabilirsin:

```powershell
& "$env:LOCALAPPDATA\Programs\Affixsmith\Affixsmith.exe" --log-net-log="$env:USERPROFILE\Desktop\net.json"
```

Bu dosyada ağ ayarların da olur. Kimseyle paylaşma.

**Kodda.** Bütün istekler [src/main/wire.ts](../src/main/wire.ts) dosyasından geçer. Adres listesi en üstte durur, başka her adres orada geri çevrilir. Hiçbir istekte çerez yoktur. [Testler](../test/rules.test.ts) başka hiçbir dosyanın bağlantı açmadığını denetler.

**İndirdiğin dosya gerçekten bu koddan mı yapıldı?** Her sürümü GitHub kendisi üretir ve imzalar. [GitHub'ın komut satırı aracıyla](https://cli.github.com/) dosyanı denetleyebilirsin:

```powershell
gh attestation verify Affixsmith-Setup.exe -R ThirstyFishX/affixsmith
```

## Fiyata bakınca ne gönderilir

Rare bir bot için pazar sitesine giden her şey bu, yanında bir de lig ve uygulamanın sürümü. Uzun numaralar sitenin movement speed, life, rarity ve resistance için kullandığı adlar.

```json
{ "query": {
    "status": { "option": "securable" },
    "stats": [ { "type": "count", "value": { "min": 3 }, "filters": [
      { "id": "explicit.stat_2250533757", "value": { "min": 32 } },
      { "id": "explicit.stat_3299347043", "value": { "min": 99 } },
      { "id": "explicit.stat_3917489142", "value": { "min": 16 } },
      { "id": "pseudo.pseudo_total_elemental_resistance", "value": { "min": 55 } } ] } ],
    "filters": {
      "type_filters": { "filters": { "category": { "option": "armour.boots" }, "rarity": { "option": "nonunique" } } },
      "misc_filters": { "filters": { "mirrored": { "option": "false" }, "corrupted": { "option": "false" } } } } },
  "sort": { "price": "asc" } }
```

Yalnızca sen fiyata bakınca gider. İçinde hesabın ya da karakterin yok, çünkü uygulama onları bilmez.

## Bilgisayarında ne durur

<kbd>Win</kbd>+<kbd>R</kbd>'ye bas, `%APPDATA%\affixsmith` klasörünü aç. İçinde yazı olan dosyalar Not Defteri'yle açılır:

| Dosya | İçinde ne var |
|---|---|
| `config.json` | ayarların, kısayolların, pencerelerin yeri ve seçtiysen kendi loot filterının ve seslerinin nerede durduğu |
| `trade-limit.json` | aramalarının saatleri ve pazar sitesinin birini ne zaman geri çevirdiği; sitenin sınırı, uygulama yeniden açılınca da sayılmaya devam etsin diye. Ne aradığın yazmaz |
| `craft-data.json`, `data-check.json`, `market-prices.json`, `prices`, `art` | oyun verisi, herkese açık fiyatlar ve item resimleri |
| `update` | uygulamanın yeni sürümü, kurulana kadar |
| `Local Storage` ve öbür klasörler | uygulamanın penceresi küçük bir tarayıcıdır, bunları burada tutar: arama ayarların, bir item türünde hep açıp kapattığın modlar, stash araması için seçtiklerin, loot filter için sınırların, görünüm ve ses ayarların, filtrende yaptığın değişiklikler, kendi yazdığın fiyatlar ve karakterlerinin campaign rehberinde nerede kaldığı, adları olmadan |

Klasörü silersen hepsi gider.

Bu klasörün dışında tek bir dosya var, o da yalnızca **Filtreyi kaydet**'e basarsan: oyunun loot filter klasöründeki (`Documents\My Games\Path of Exile 2`) `Affixsmith.filter`. İçinde seçtiğin filtrenin bir kopyası, uygulamada yaptığın değişikliklerle birlikte durur. Kendi filtren ve ses dosyaların yalnızca okunur, hiç değiştirilmez. Oyunun sitesinde takip ettiğin filtreler oyunun `OnlineFilters` klasöründen okunur: listelemek ve yeni sürümü fark etmek için. **Kaldır** düğmesi kendi dosyasını Geri Dönüşüm Kutusu'na taşır. Bunların hiçbiri bir yere gönderilmez. Kodda bunların hepsini [tek bir dosya](../src/main/loot-file.ts) yapar, bir test de uygulamanın kendi klasörü dışına başka hiçbir yerden yazılmadığını denetler.

Ne yaptığının günlüğü tutulmaz. Uygulama kısayollarını fark etmek için açıkken klavyeyi ve fareyi dinler. Basılanın Ctrl+C ya da kendi tuşlarından biri olup olmadığına, tıklamanın da oyuna gidip gitmediğine bakar. Başka bir tuş yalnızca oyunun üstündeki bir mesajı kapatır. Yazdıkların hiç kaydedilmez, hiçbir yere gönderilmez.

Ne aradığın, ilanlar ve satıcı adları yalnızca bellekte durur, uygulamayı kapatınca kaybolur.

## Neden giriş yok

Giriş olsaydı uygulama hesabını kullanabilirdi ve bunun anahtarı bilgisayarında dururdu. GGG böyle bir anahtarın [sitedeki hesabına neredeyse tam erişim](https://www.pathofexile.com/forum/view-thread/3328601) verdiğini söylüyor. Fiyata bakan bir programın buna ihtiyacı yok. GGG'nin [kullanım koşulları](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) da yazılı izni olmadan hesabına başkasının erişmesine izin vermiyor; bundan, böyle bir uygulamanın da buna girdiğini anlıyoruz. Uygulamada **Ayarlar > Genel > Hesap > Neden?** sayfası, girişsiz neyin eksik kaldığını ve ona resmi sitede nasıl ulaşacağını anlatır. Girişini isteyen hiçbir programa verme.

[Affixsmith Plus+](https://github.com/ThirstyFishX/affixsmith-plus/blob/main/README.tr.md), hesabını yine de kullanmak isteyen ve bu riski kendisi üstlenen oyuncular için başka bir program. [Kendi gizlilik sayfası](https://github.com/ThirstyFishX/affixsmith-plus/blob/main/docs/privacy.tr.md) var. Bu uygulama yalnız onun kurulum dosyasını indirir, o da üç kutuyu işaretleyip düğmesine basarsan.

## Söz veremediklerim

- Listedeki her adres IP adresini görür, açtığın her sitede olduğu gibi.
- GitHub bana bir sürümün kaç kez indirildiğini gösterir. Kimin indirdiğini değil.
- **Sitede aç**'a basarsan sayfayı kendi tarayıcın açar, orada hangi hesaba girdiysen onunla. **Wiki** ve **PoE2DB** düğmeleri de öyledir: uygulamanın kendisi bu iki siteye istek göndermez.
- **Sorun bildir** tarayıcında GitHub'daki bir formu açar; içinde sürüm, diller ve açık bırakırsan son itemin metni hazır gelir. Hepsini form açılmadan önce görürsün. GitHub bu metni sayfanın adresiyle birlikte alır, ama ancak formu gönderirsen herkese açık olur.
