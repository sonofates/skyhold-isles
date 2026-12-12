# Skyhold Isles · Android, görevler ve yükleme

**12 Aralık 2026** · `codex/qa-fixes` · [İlk üç pilot](codex-qa-fixes.md) · [Pilot 4–7](codex-qa-pilots-4-7.md)

## Üç adada ikinci zafer

Kampanyada dalga, düşman, altın, kule gücü ve yıldız gereksinimleri aynı kaldı. Üç adada ilk zaferden sonra sunulan ikişer görevden birini değiştirdim. Eski görev çiftlerinden birini bitiren oyuncunun tacı, rozetleri ve yıldızları korunuyor. Ayrı dönemlerin birer rozetini birleştirmek taç kazandırmıyor. Yeni görev otomatik olarak bitmiş sayılmıyor.

| Ada | Eski görev | Yeni görev | Bran ile kalan can | İlk zaferden hemen sonra yeni görevde kalan can |
| --- | --- | --- | --- | --- |
| i44 | İnce Kese | Şampiyon Ordu | 1 → 7 | 7 |
| i48 | İnce Kese | Şampiyon Ordu | 1 → 10 | 10 |
| i53 | Durgun Hava | Yaysız | 1 → 4 | 4 |

[110 koşunun sonuçları](codex-son/gorevler.csv) · Normal zorluk, her seferinde tek görev, 20. seviye kahraman, 165 yıldızlık atölye, eşya yok. Sabit kule dizilimiyle i03 Çözülme için Wren, diğer 109 koşu için Bran kullanıldı. 110 zaferin tamamında en az iki can kaldı. Aynı anda iki görev seçimi bu taramanın dışında.

Sağdaki sütunda simülasyonun o adaya kadar kazandığı yıldız ve deneyimi kullandım. Üç adada atölye bütçeleri sırasıyla 87, 94 ve 101 yıldızdı. Beş kahramanla ek denemede i53 Yaysız’ı Tobb aynı dizilimle kazanamadı. Bu ölçümler oyuncuların başarı oranını göstermiyor.

## Dokunma ve dalga sayacı

İnşa ve yükseltme menüleri ile bilgi kartları, yerleşim hesabında dalga sayacının gerçek konumunu kullanıyor. Harita boyutu veya kamera değiştiğinde konum yeniden hesaplanıyor.

| Yayla Hisarı, arsa 10 | Önce | Sonra |
| --- | --- | --- |
| Türkçe · 844×390 | [Eski menü](codex-qa/tr-i03-ring.jpg) | [Yeni menü](codex-son/tr-844-ring.jpg) |
| İngilizce · 844×390 | [Eski menü](codex-qa/en-i03-ring.jpg) | [Yeni menü](codex-son/en-844-ring.jpg) |

![Yayla Hisarı’nda açık kule menüsü ve görünür dalga sayacı](codex-son/tr-844-ring.jpg)

Dokunma denemelerinde arsa 10 seçildi, kule önizlemesi açıldı, ikinci dokunuşta kule kuruldu. Dalga, oyuncu boruya dokunana kadar başlamadı. Girişteki düşman sayısı artık menünün konumuna göre yer değiştiriyor. 667×375 ölçüsünde arsa ilk kadrajın dışında olduğu için önce harita parmak hareketiyle kaydırıldı.

Diğer ekran görüntüleri · [Pixel 7](codex-son/tr-pixel-7-ring.jpg) · [Galaxy S24](codex-son/en-galaxy-s24-ring.jpg) · [Galaxy A55](codex-son/tr-galaxy-a55-ring.jpg) · [Galaxy S8](codex-son/en-galaxy-s8-ring.jpg) · [667×375](codex-son/tr-667-ring.jpg) · [3D giriş](codex-son/desktop-3d.jpg)

Playwright cihaz profilleri Linux üzerinde Chromium’da çalıştı. Yedi senaryoda da dalga sayacı ve düşman sayısı menünün dışında kaldı. Pixel 7 ve Galaxy S24 profillerinde başlıktan ayarlar ile haritadaki atölye de açıldı.

## Android’e kopyalanan dosyalar

`cap copy android` sonrasında Android’in oluşturulan varlık dizininden yalnızca masaüstü için hazırlanan 55 harita ve 150 kapı görseli ayrılıyor. Her biri için normal sürümün mevcut olduğu doğrulanıyor. Oyunun dokunmatik istemcide kullandığı en yüksek harita çözünürlüğü 2× olarak kaldı. Kaynak çizimleri, web, masaüstü ve iOS dosyaları korunuyor.

| Ölçüm | Web derlemesi | Android kopyası |
| --- | ---: | ---: |
| Harita ve kapı dosyaları | 521 | 316 |
| 3× dosyalar | 205 | 0 |
| `art2d` toplam boyutu | 304.014.107 bayt | 211.609.987 bayt |

Android kopyasında listelenen 316 dosyanın tamamını doğruladım. Görseller ve dosya listesi toplam **92,4 MB (%30,4)** küçüldü. Bu değer sıkıştırılmamış varlık dizininde ölçüldü. APK boyutunu veya telefondaki bellek tüketimini göstermiyor.

## JavaScript boyutu

`f9aa3613` ve `e1669b91` sürümlerini aynı üretim ayarlarıyla derleyip sıkıştırılmamış boyutları karşılaştırdım. [Ölçüm verilerini aç](codex-son/olcumler.json). Kampanya verileri ihtiyaç anında yükleniyor. Test sahneleri yalnızca ilgili seçenekler açılırsa geliyor. Üç boyutlu motor, efektler ve savaş arayüzü ayrı dosyalara bölündü. Vite uyarı eşiği değişmedi.

| Yükleme adımı | Önce | Sonra |
| --- | ---: | ---: |
| 2D giriş ve statik bağımlılıklar | 736.294 | 541.634 |
| Başlık ve dünya haritası | 966.115 | 966.619 |
| Savaş | 2.281.704 | 2.072.211 |
| İki oyunun tüm JavaScript dosyaları | 3.999.623 | 4.011.044 |

Girişte %26,4, savaşta %9,2 daha az JavaScript gerekiyor. Başlık ve dünya haritası birlikte açılınca boyut hemen hemen aynı. Tüm JavaScript dosyalarının toplamı %0,29 büyüdü. Savaşta yüklenen JS ve CSS dosyalarının sayısı 27’den 45’e çıktı. İndirme süresi ağ koşullarına bağlı. `npm run perf:bundle -- --check` tek dosyada 500.000 bayt sınırını ve ertelenen modülleri denetliyor.

## Teknik kontroller

Hermes Linux üzerinde `sky-heavy` ile sırayla çalıştırdım. Yerel ve uzak kopyalarda karşılaştırılan 1.358 kaynak, betik, test ve varlık dosyasının SHA-256 değerleri eşleşti.

| Kontrol | Sonuç |
| --- | --- |
| TypeScript ve ESLint | Geçti |
| Vitest | 247 dosyada 2.937 test geçti, iki beklenen hata var ve atlanan test yok. Oyun içi atış sıklığına ait bu iki test (`sim-firerate-quantization.test.ts`) önceden de aynı durumdaydı. Kampanya dengesi ve tekrarların korunması için simülasyon zamanlamasını değiştirmedim. |
| Web ve masaüstü derlemesi | İkisinde de en büyük JavaScript dosyası 472.133 bayt. Tam hikâyeye ait WebP sayısı webde 0, masaüstünde 37. |
| Kampanya dengesi, zorluk, eşyalar | Üç çıktının da tamamı `526b6a0e` ile bayt bayt aynı. [Başlangıç değerleri](codex-qa-fixes.md) |
| Tarayıcı | Android’e kopyalanan dosyalardan yedi dokunma denemesi ve 3D açılış geçti. A/B, nişan, kuleler, düşmanlar, yakın dövüş ve otomatik oynatma sahneleri de hatasız açıldı. |

### Yük altında

i16, sonsuz mod, dalga 20, 26 kule ve yaklaşık 150 düşman. Ses açık, 915×412, cihaz piksel oranı 2,6. Chromium 159, SwiftShader, düşük kalite, 595×268 çizim çözünürlüğü. Her ölçüm 15 saniyelik tek bir örnek.

| Koşu | Kare örneği | Ortalama FPS | Kare süresi p95 | En uzun kare |
| --- | ---: | ---: | ---: | ---: |
| Önceki sürüm | 622 | 41,6 | 50,1 ms | 66,7 ms |
| Son sürüm | 618 | 41,2 | 50,0 ms | 66,7 ms |
| Son sürüm, işlemci 2 kat yavaşlatıldı | 596 | 39,7 | 50,1 ms | 83,4 ms |

Bu koşularda grafikler Linux üzerinde yazılımla çizildi. Ölçümler FPS artışı göstermiyor. Bir Android telefonun GPU ve ısınma davranışı için fiziksel cihazda ölçüm gerekiyor.

### Linux’ta yeniden çalıştırma

Node 22, oyun bağımlılıkları, Python 3 ve Chromium içeren Playwright 1.65.2 ile hazırlanan bir Linux ortamında aynı denemeler çalışır. Hermes’te kullandığım komutlar aşağıda. Playwright ve `happy-dom` test ortamında ayrıca kurulu.

```sh
npm run build
npm run perf:bundle -- --check
node_modules/.bin/cap copy android
python3 qa/withPreview.py --stream --port=4693 --outDir=android/app/src/main/assets/public node qa/qaAndroid.mjs --workers=1
BENCH_AUDIO=1 SECONDS_TO_SAMPLE=15 node qa/p6-bench.mjs
node --import tsx scripts/qaChallengeSweep.ts
```

### Kapsam

Android uygulamasının web dosyaları ve dokunma davranışı sınandı. Fiziksel Android telefon bağlı değildi. Hermes’te Android SDK ve KVM yoktu. APK kurulumu, gerçek WebView, GPU, ısınma ve pil etkisi henüz ölçülmedi. Devin’de erişilebilir oturum bulunamadı. Steam, iPhone ve gerçek oyuncu denemeleri kapsam dışında kaldı. Canlı sürüme yayın yapılmadı.
