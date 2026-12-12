# Skyhold Isles · Pilot 4–7

**12 Aralık 2026** · `codex/qa-fixes` · [Önceki aşama ve altı düzeltme](codex-qa-fixes.md)

Kum Ejderi’nin kalan zırhı artık can çubuğunda görünüyor. İki kalabalık savaşta hasar sayılarının çakışması ölçülen karelerde sıfıra indi. Oyuncu üç kayıpsız dalgayla adayı süslüyor. Toplam yıldızlarıyla kazandığı üç görünüm otomatik olarak uygulanıyor.

## 4 · Kum Ejderi

Can çubuğunda üç pul var. Her dolu pul, başa gelen hasarı %25 azaltan canlı bir halkayı temsil ediyor. Pul boşalınca koyu bir oyuk kalıyor. Çentik, ejderin deri değiştirdiği can eşiğini gösteriyor. Hem bu eşik hem de zırh oyunun mevcut verilerinden okunuyor.

i54’te 22. dalgayı açtım. Testte halkaları sırayla kırıp ejderin canını %49’a indirdim. Oyunun geri getirdiği halka dahil canlı halka ve dolu pul sayıları her adımda eşleşti. Dolu pul sayısı **3 → 2 → 1 → 0 → 1** olarak değişti. Yeni düşman kartıyla çubuk arasında üç telefon boyutunda da en az 12 piksel boşluk kaldı.

[667 × 375](codex-pilots/i54-667.jpg) · [844 × 390](codex-pilots/i54-844.jpg) · [932 × 430](codex-pilots/i54-932.jpg) · [Deri değişimi](codex-pilots/i54-molt.jpg)

![Kum Ejderi’nde geri gelen tek halka ve iki boş pul](codex-pilots/i54-molt.jpg)

## 5 · Hasar sayıları

Aynı düşmana hızla gelen dört adet 17 hasar yine tek 68 olarak gösteriliyor. Ayrı hedeflerin sayıları iki satıra dağılıyor. Elebaşı ve direnç etiketleri önce yerleşiyor. Telefonlarda rakamlar harita ölçeğine göre büyüyor.

| Ada | Eski konumlarda çakışan çift | Yeni konumlarda | Toplam hasar | Sonuç | Son durum özeti |
| --- | ---: | ---: | ---: | --- | --- |
| [i31](codex-pilots/i31-lanes.jpg) | 860 | 0 | 56.913 | 3 yıldız, 60 can | `b4ccb1f5996111ea` |
| [i38](codex-pilots/i38-lanes.jpg) | 342 | 0 | 76.614 | 3 yıldız, 91 can | `c1af01b904490316` |

Her adada 12. dalgadan itibaren 130 kare örnekledim. Aynı karedeki aynı etiketleri eski boy ve konumlarıyla, ardından yeni yerlerinde karşılaştırdım. Ölçü, rakamların kapladığı dikdörtgenlerin kesişim sayısı. Üst üste kalmaya devam eden bir çift her karede tekrar sayılıyor. Hedef en az %80 azalmaydı. Ölçülen azalma iki örnekte de %100. Ön ölçümde i38 için 358 çift sayılmıştı. Bu son karşılaştırmada eski sayıların animasyondaki boyutunu da hesaba kattım.

Ayrıca aynı kule komutlarını sayılar açık ve kapalıyken savaş bitene kadar çalıştırdım. Başlangıçta 9.000 altın ve 120 can verdim. Bu düzenek kalabalık savaş üretmek için kullanıldı. İlk denemede aynı tarayıcı kaydını kullanan iki koşu farklı sonuç verdi. Her koşu için kaydı baştan kurduğumda kahraman, başlangıç tohumu, örnek sonundaki durum, toplam hasar, son oyun adımı ve sonuç iki adada da eşleşti.

## 6 · Kayıpsız savunma

Üst üste üç kayıpsız dalgadan sonra [Çayır Geçidi’nde çiçekler](codex-pilots/l1c-streak.jpg) açılıyor ve [Büyük Skyhold’da sancaklar](codex-pilots/i09-streak.jpg) yükseliyor. Sonraki dalgada can kaybı olsa da süsler kalıyor. Yeniden başlatma süsleri temizliyor. Azaltılmış harekette doğrudan son görünüm çiziliyor.

Tarayıcı testinde dalga bitişi ve can kaybı olaylarını test arayüzünden tetikledim. İkinci dalgada hiçbir süs yoktu. Üçüncüde Çayır Geçidi’nde sekiz çiçek kümesi, Büyük Skyhold’da dört sancak vardı. Can kaybı ve tekrar başlatma durumlarını ayrıca sınadım.

![Çayır Geçidi’nde çiçekler](codex-pilots/l1c-streak.jpg)

## 7 · Yıldız görünümleri

Atölye, oyuncunun kampanya, meydan okuma ve Günün Fırtınası zaferleriyle kazandığı toplamı kullanıyor. Yıldız harcamak veya iade almak bu toplamı değiştirmiyor. Görünümler için yeni bir kayıt alanı ya da ek ödeme yok. Atölyedeki küçük çizimler eşiğe kaç yıldız kaldığını veya hangi görünümlerin kullanımda olduğunu gösteriyor.

| Toplam | Atölye | Oyunda |
| ---: | --- | --- |
| 34 | [Bir yıldız kaldı](codex-pilots/workshop-34.jpg) | [Henüz sancak yok](codex-pilots/i01-stars-34.jpg) |
| 35 | [Yıldız sancağı](codex-pilots/workshop-35.jpg) | [Sancak](codex-pilots/i02-stars-35.jpg) |
| 60 | [Turkuaz çatı](codex-pilots/workshop-60.jpg) | [Kale](codex-pilots/i09-stars-60.jpg) |
| 90 | [Zafer mührü](codex-pilots/workshop-90.jpg) | [Kale](codex-pilots/i19-stars-90.jpg) · [Mühür](codex-pilots/victory-seal.jpg) |

Eski kayıt biçiminde hazırlanmış dört örnekte açılışları kontrol ettim. 90 yıldızda atölye iadesinden sonra üçü de açık kaldı. Yenilgi kartında mühür görünmedi. Masaüstündeki [i29 denemesinde](codex-pilots/i29-desktop.jpg) 89 yıldızla başladım. Test arayüzünden zaferi tetikledim. Toplam 90’a çıktığında [aynı sonuç kartında mühür açıldı](codex-pilots/victory-desktop.jpg).

55 adanın kale çizimlerini inceleyip kule konumlarını ayrı ayrı belirledim. İlk masaüstü kontrolünde i29 sancağının bir arsanın kenarını örttüğünü gördüm. Oyun artık gerekirse sancağı ana çatının başka bir noktasına bağlıyor. Otomatik testte 55 adada her iki çatı görünümüyle toplam 110 yerleşimi arsa yarıçaplarına karşı kontrol ettim. Görsel kontrolü tablodaki örnek adalarda ve i29’da yaptım.

![Üç görünümü de kazanmış oyuncunun Atölyesi](codex-pilots/workshop-90.jpg)

## Teknik doğrulama

Hermes’te kontrolleri `sky-heavy` ile sırayla çalıştırdım. Yerel dal ve test kopyasında 1.353 dosyanın SHA-256 değeri eşleşti. Tarayıcı senaryosu `qa/qaRewards.mjs` dosyasında.

| Kontrol | Sonuç |
| --- | --- |
| TypeScript ve ESLint | Geçti |
| Vitest | 246 dosyada 2.930 test geçti, 2 beklenen hata, 0 atlanan |
| Web ve masaüstü derlemeleri | İkisi de geçti. Tam hikâyeye ait WebP sayıları sırasıyla 0 ve 37. Bu derlemedeki boyut uyarısı [son turda giderildi](codex-qa-son-kontroller.md). |
| Denge, zorluk ve eşya simülasyonları | Üç simülasyonun çıktıları da başlangıç sürümü `526b6a0e` ile bayt bayt aynı. Sonrasında yalnızca sancak yerleşimi, tarayıcı senaryosu ve yerleşim testi güncellendi. [Günlüklerin SHA-256 değerleri](codex-qa-fixes.md) korunuyor. |
| Çizimler | ImageGen ile altı şeffaf WebP, toplam 47.212 bayt. Ham dosyalar yerelde kaldı. Flow ve Omni kullanılmadı. |

## Açık doğrulamalar

Telefon ölçüleri Chromium’da taklit edildi. Oyun içi otomatik zaferler ödül arayüzünü sınamak için kullanıldı. Fiziksel telefon ve Steam istemcisi henüz denenmedi. Beş oyuncudan en az dördünün ada değişikliğini yardım almadan fark etmesi ve oyuncuların geri gelen zırhı anlayabilmesi için kullanıcı testi gerekli. Canlı yayın ayrı onay bekliyor.
