# Sınıf Nabzı

Derste anlatılan konunun **sınıf genelinde yüzde kaç anlaşıldığını** anında ölçen, ücretsiz ve açık kaynak canlı quiz uygulaması. Sınav yapmak için değil, öğretmenin dersin nabzını tutması için tasarlandı.

Öğretmen projektöre bir karekod yansıtır, öğrenciler telefonlarıyla okutup katılır. Soru başlayınca herkesin telefonunda soru ve A/B/C/D şıkları çıkar, geri sayım başlar. Herkes cevap verince ya da süre dolunca sonuç gelir: **%X doğru, %Y yanlış, %Z boş**. Ders sonunda genel anlaşılma yüzdesi ve her sorunun ayrı yüzdesi gösterilir.

**Canlı örnek:** [sinif-nabzi.netlify.app](https://sinif-nabzi.netlify.app)  
**Proje sitesi:** [mehmet375.github.io/sinif-nabzi](https://mehmet375.github.io/sinif-nabzi/)

**Proje web sitesi:** [docs/index.html](docs/index.html) (GitHub Pages ile yayınlanır)

> Bu depo, Kahramanmaraş Sütçü İmam Üniversitesi BİL401 Bitirme Çalışması I kapsamında geliştirilmektedir. İş paketleri ve yol haritası [Issues](../../issues) sayfasında izlenir.

## Güncel durum (Aralık 2026)

| Sürüm | Tarih | Kapsam | Durum |
| --- | --- | --- | --- |
| v1.0 | 21 Ekim 2026 | Karekodla katılım, soru akışı, sonuçlar, güvenlik kuralları, canlı yayın | Tamamlandı |
| v1.1 | 3 Kasım 2026 | LaTeX, soru bazlı süre, imza satırı | Tamamlandı |
| v1.2 | Ocak 2027 | Resimli soru (yapıştırma veya dosya seçme, otomatik sıkıştırma) | Tamamlandı |
| v1.3 | Ocak 2027 | İsteğe bağlı takma adla katılım, küfür filtresi, öğretmenin adı gizlemesi | Tamamlandı |
| Vize | 15 Aralık 2026 | Öneri ve tasarım raporu, aylık raporlar, proje web sitesi | Tamamlandı |
| Final | 10 Ocak 2027 | Danışman geri bildirimine göre iyileştirmeler, resimli soru, güvenlik kuralı birim testleri, takma adla katılım, gerçek ders pilotu, sürüm 2.0, final raporu | Planlandı |

| Öğrenci: bekleme | Öğrenci: soru | Öğrenci: sonuç |
| --- | --- | --- |
| ![Öğrenci bekleme ekranı](docs/ekran-goruntuleri/ogrenci-bekleme.png) | ![Öğrenci soru ekranı](docs/ekran-goruntuleri/ogrenci-soru.png) | ![Öğrenci sonuç ekranı](docs/ekran-goruntuleri/ogrenci-sonuc.png) |

| Projektör: karekod | Projektör: soru |
| --- | --- |
| ![Karekod ekranı](docs/ekran-goruntuleri/projektor-karekod.png) | ![Projektörde soru](docs/ekran-goruntuleri/projektor-soru.png) |

| Projektör: soru sonucu | Projektör: ders sonucu |
| --- | --- |
| ![Soru sonucu](docs/ekran-goruntuleri/projektor-sonuc.png) | ![Genel sonuç](docs/ekran-goruntuleri/projektor-genel-sonuc.png) |

![Soru düzenleme ve formül önizlemesi](docs/ekran-goruntuleri/soru-duzenleme.png)

## Özellikler

- **Uygulama indirmeden:** Telefonun tarayıcısında çalışır, istenirse ana ekrana eklenebilir (PWA).
- **İsim istemez:** Öğrenciler anonim katılır; cevaplar kişiye bağlanmaz.
- **Karekod ya da 6 haneli kod** ile katılım.
- **Matematik (LaTeX):** Soru ve şıklarda `$...$` (satır içi) ve `$$...$$` (ayrı satır) formülleri. Yazarken önizleme gösterilir; hatalı formül sayfayı bozmaz, düz metin olarak görünür. Formül kütüphanesi (KaTeX) siteye gömülüdür.
- **Resimli soru:** Soru metnine bir resim eklenebilir (dosya seçerek ya da Ctrl+V ile yapıştırarak). Resim tarayıcıda yaklaşık 150 KB'a küçültülür ve Firestore'da saklanır (ücretsiz planda Cloud Storage gerekmez). Projektörde ve telefonlarda soru ve sonuç ekranında görünür; öğrenci resmi her soru için yalnızca bir kez indirir.
- **Takma ad (isteğe bağlı):** Öğrenci bekleme ekranında en fazla 16 karakterlik bir takma ad yazabilir; ad yalnızca projektördeki bekleme ekranında görünür ve cevaplarla hiçbir yerde birleştirilmez. Harf, rakam ve boşluk dışındaki karakterler güvenlik kurallarıyla, küfür ve argo ise kelime filtresiyle engellenir; filtreden kaçan bir adı öğretmen projektörden tek tıkla gizleyebilir.
- **Her soruya ayrı süre** (5–300 saniye, varsayılan 30).
- **Herkes cevaplayınca soru kendiliğinden kapanır**, süre beklenmez.
- **Toplu soru ekleme:** Soruları düz metin olarak yapıştırma.
- **Hile korumalı süre:** Süre, telefonların saatine göre değil sunucu saatine göre hesaplanır; süre dolduktan sonra gelen cevaplar sunucu tarafından reddedilir.
- **Doğru cevap gizli:** Doğru cevap, soru kapanana kadar öğrencilerin okuyabildiği hiçbir yerde durmaz.
- **Ücretsiz:** Firebase Spark ve Netlify ücretsiz planlarıyla çalışır.

## Kullanılan teknolojiler

| Alan | Teknoloji |
| --- | --- |
| Arayüz | HTML, CSS, JavaScript (framework yok) |
| Mobil | PWA (Web App Manifest + Service Worker) |
| Veritabanı | Firebase Cloud Firestore (anlık güncelleme) |
| Giriş | Firebase Authentication (anonim + e-posta/şifre) |
| Güvenlik | Firestore Security Rules |
| Matematik | KaTeX |
| Karekod | qrcode |
| Paketleme | Node.js, npm, esbuild |
| Yayın | Netlify (statik site) |

## Klasörler

| Yol | İçerik |
| --- | --- |
| `yayin/` | Yayınlanacak sitenin tamamı (hazır derlenmiş). Netlify'a bu klasör yüklenir. |
| `yayin/firebase-config.js` | Firebase bağlantı ayarı ve varsayılan soru süresi. Kurulumda doldurulur. |
| `firestore.rules` | Firestore güvenlik kuralları. |
| `kaynak/src/` | Okunabilir kaynak kod (`ogrenci.js`, `yonetici.js`, `ortak.js`). |
| `kaynak/build.mjs` | Kaynak kodu `yayin/js/` içine paketler, KaTeX dosyalarını kopyalar. |
| `ornek-sorular.txt` | Toplu ekleme için örnek sorular. |

## Kendi hesabınızda kurulum

Yaklaşık 45 dakika sürer, programlama bilgisi gerekmez. Kredi kartı istenmez.

### 1. Firebase projesi

1. [console.firebase.google.com](https://console.firebase.google.com) → **Create a project**. Google Analytics'i kapatabilirsiniz. Plan **Spark** (ücretsiz) kalsın.
2. **Authentication** → **Get started** → **Sign-in method**:
   - **Anonymous** → Enable → Save
   - **Email/Password** → yalnızca ilk anahtar → Save
3. **Authentication → Users → Add user** ile kendinize yönetici e-postası ve şifresi oluşturun. **User UID** değerini not edin.
4. **Firestore** → **Create database** → Standard edition → size yakın bir konum (ör. `europe-west1`) → **Start in production mode**.
5. **Firestore → Rules** sekmesindeki metni silin, `firestore.rules` dosyasının tamamını yapıştırıp **Publish** deyin.
6. **Firestore → Data → Start collection** → koleksiyon adı `admins` → **Document ID** olarak 3. adımdaki UID → bir alan ekleyin (ör. `ad` = adınız) → **Save**. Bu belge sizi yönetici yapar.
7. **Project settings → Your apps → Web (`</>`)** → uygulama adı verin → **Register app**. Gösterilen `const firebaseConfig = { ... };` bloğunu kopyalayın.

### 2. Ayar dosyası

`yayin/firebase-config.js` dosyasını bir metin düzenleyiciyle açın ve örnek `firebaseConfig` bloğunun yerine kendi bloğunuzu yapıştırın. Bu bilgiler gizli değildir; veriyi güvenlik kuralları korur.

### 3. Netlify'da yayın

1. [app.netlify.com](https://app.netlify.com) adresinde ücretsiz hesap açın.
2. **Projects** sayfasındaki sürükle-bırak alanına (ya da [app.netlify.com/drop](https://app.netlify.com/drop) adresine) `yayin` klasörünü bırakın. Proje sayfasında "Project has not yet been deployed" yazıyorsa klasörü aynı sayfadaki **Already built it?** alanına bir kez daha bırakın.
3. **Project configuration → General → Project details** bölümünden adresi değiştirebilir, **Visitor access** bölümünde projenin **Public** olduğundan emin olun.
4. Firebase → **Authentication → Settings → Authorized domains** listesine site adresinizi (`....netlify.app`) ekleyin.

### 4. Kullanım

- Öğrenci sayfası: `https://SITENIZ.netlify.app`
- Yönetici paneli: `https://SITENIZ.netlify.app/admin.html`

Panelden soru seti oluşturun, **Derste başlat** deyin ve projektörde **Tam ekran** açın. Ders boyunca yönetici sekmesi açık kalmalıdır; sonuçları o hesaplar.

Başka bir yönetici eklemek için Authentication'da kullanıcı oluşturup UID'sini `admins` koleksiyonuna ekleyin.

## Soru yazma biçimi (toplu ekleme)

Sorular arasında bir boş satır bırakın. `Cevap:` satırı ya da doğru şıkkın başına konan `*` doğru cevabı belirtir. `Süre:` satırı isteğe bağlıdır (saniye). C ve D şıkları isteğe bağlıdır.

```text
$x^2 - 5x + 6 = 0$ denkleminin kökleri toplamı kaçtır?
A) $-5$
B) $5$
C) $6$
D) $\frac{5}{2}$
Cevap: B
Süre: 60

Aşağıdaki integralin değeri kaçtır?
$$\int_0^1 x\,dx$$
A) $\frac{1}{2}$
*B) $1$
C) $\frac{1}{3}$
```

Formül kuralları: satır içi `$...$`, ayrı satır `$$...$$` (ya da `\(...\)` ve `\[...\]`). Düz dolar işareti için `\$` yazın. `$` işaretinin hemen içinde boşluk varsa (ör. `$5 ve $10`) formül sayılmaz.

## Ücretsiz kotalar

Firestore Spark planı günde 50.000 okuma ve 20.000 yazma içerir ve her gün sıfırlanır. Bir öğrencinin bir soruyu cevaplaması yaklaşık 7 okuma tutar. Örneğin 60 öğrenci × 30 soruluk bir ders, günlük okuma kotasının yaklaşık dörtte birini kullanır. Kota dolarsa ücret çıkmaz, uygulama ertesi güne kadar durur.

Firebase, aynı internet adresinden saatte en fazla 100 yeni anonim hesap açılmasına izin verir. Tek seferde 100'den fazla öğrencinin aynı Wi-Fi'den ilk kez katıldığı çok kalabalık sınıflarda bir kısmının mobil veriyle girmesi önerilir.

## Geliştirme

```bash
cd kaynak
npm install
npm run build   # yayin/js ve yayin/katex klasörlerini yeniden üretir
```

`yayin/` klasörü herhangi bir statik dosya sunucusuyla açılabilir (ör. `npx serve yayin`).

## Bilinen sınırlar

- Anonim katılım nedeniyle aynı kişinin farklı cihazlardan iki kez katılması tamamen engellenemez.
- Sonuçlar yönetici sekmesi açıkken hesaplanır.
- Resimli soru henüz yok (Firebase Storage ücretsiz planda kullanılamıyor).

## Lisans

[MIT](LICENSE). Özgürce kullanabilir, değiştirebilir ve paylaşabilirsiniz.

## Yapımcı

**Mehmet Okur** · [okurm196@gmail.com](mailto:okurm196@gmail.com)
