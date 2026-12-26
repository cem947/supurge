# Süpürge: kurulum

Mac gerekmez. Gerekenler: Windows bilgisayar, USB kablosu, ücretsiz GitHub hesabı ve Apple hesabı.

## 1. Uygulamayı derlet (bilgisayarda)

1. github.com'da oturum aç, sağ üstten **+ › New repository** de, ad olarak `supurge` yaz, **Create repository**'ye bas.
2. **uploading an existing file** bağlantısına tıkla.
3. Bu zip'i aç. `supurge` klasörünün **içindeki her şeyi** (`.github` klasörü dahil) sayfaya sürükle, **Commit changes** de.
4. **Actions** sekmesinde "Uygulamayı derle" kendiliğinden başlar. iPhone derlemesinin 20-40 dakika sürmesini bekle.
5. Bitince işin sayfasındaki **Artifacts** bölümünden `Supurge-iPhone`'u indir ve aç. İçinden `Supurge.ipa` çıkar.

Actions boşsa `.github` klasörü yüklenmemiştir. **Add file › Create new file** de, ad kutusuna
`.github/workflows/derle.yml` yaz ve zip'teki aynı dosyanın içeriğini yapıştır.

Derleme kırmızı olursa `hata-kaydi` dosyasını indirip Claude'a gönder.

## 2. iPhone'a yükle

1. Bilgisayara Apple'ın sitesinden **iTunes** ve **iCloud** kur (Microsoft Store sürümü değil), sonra **sideloadly.io**'dan Sideloadly'yi kur.
2. iPhone'u kabloyla bağla, telefonda **Güven** de.
3. Sideloadly'ye `Supurge.ipa` dosyasını sürükle, Apple hesabını yaz, **Start**'a bas.
   Sideloadly, Apple'a ait olmayan bir programdır ve Apple hesabı parolanı ister. Asıl hesabın yerine bu iş için ayrı bir Apple hesabı açman daha güvenli.
4. iPhone'da **Ayarlar › Genel › VPN ve Aygıt Yönetimi**'nden hesabına güven.
5. **Ayarlar › Gizlilik ve Güvenlik › Geliştirici Modu**'nu aç. Telefon yeniden başlar.

Ücretsiz Apple hesabıyla uygulama **7 gün** çalışır. Sonra 3. adımı aynı hesapla yinele, uygulamayı silme.
Ücretli Apple Developer hesabıyla süre 1 yıldır.

## 3. Android'e yükle

Artifacts bölümünden `Supurge-Android`'i indir, `Supurge.apk`'yi telefonda aç ve bilinmeyen kaynağa izin ver.
Her derlemede imza anahtarı değişebilir; güncelleme yüklenmezse önce eski sürümü kaldır.

## 4. Gmail'i bağla (bir kez, bilgisayarda)

1. script.google.com'da **Yeni proje** aç, içindekileri sil, `mail/Kod.gs` dosyasını yapıştır, kaydet.
2. Üstteki işlev listesinden **onizle**'yi seçip **Çalıştır** de ve izin ver. "Google bu uygulamayı doğrulamadı" uyarısı çıkar, çünkü betik senin kendi betiğindir: **Gelişmiş**'ten devam et. Silinecek ilk 30 konuyu günlükte gör.
3. Liste uygunsa **kur**'u çalıştır. Günlük temizlik başlar, günlükte **anahtarın** yazar.
4. **Dağıt › Yeni dağıtım › Web uygulaması**: "Şu kullanıcı olarak yürüt" **Ben**, "Erişimi olanlar" **Herkes**. Çıkan adresi kopyala.
5. Telefonda **Süpürge › Reklam mailleri**'ne adresi ve anahtarı yaz.

Anahtarı kimseyle paylaşma. Anahtarı bilmeyen biri adresi açsa da hiçbir işlem yapamaz.
Korumak istediğin sözcükleri `KORU` listesine ekle. Tümden kapatmak için **durdur**'u çalıştır.

## Ne nasıl silinir?

| | Nasıl | Geri alma |
|---|---|---|
| Fotoğraf, video | Yalnızca içeriği birebir aynı olanlar | iPhone: Son Silinenler'de 30 gün. Android: kalıcı |
| Kişiler | Adı aynı, bütün bilgileri kalan kişide de olanlar | Uygulama içindeki yedek |
| Reklam mailleri | Gmail Tanıtımlar, 3 günden eski | Gmail Çöp Kutusu'nda 30 gün |
| Büyük video | 100 MB üstü, sen seçersin | Fotoğraflar ile aynı |
| Büyük dosya | 50 MB üstü, sen seçersin | Yok, kalıcı |

iPhone'da fotoğraf silmeden önce Apple'ın onay penceresi çıkar, bunu hiçbir uygulama kapatamaz.
