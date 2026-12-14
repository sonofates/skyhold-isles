# Skyhold Isles · Ortak kule kuralları ve ada dengesi

14–15 Aralık 2026 · `feat/deterministic-sim` · Karşılaştırma sürümü `4557dc5c`

## Sonuç

- Demo 41/50’den **47/50**’ye çıktı. Her eski galibiyet aynı ada ve aynı stratejide korundu. En düşük sonuç i03, i05 ve i09’da 4/5. İlk 10 adada Normal 48/50 kazandı ve demoda kazanılan 47 koşunun hepsini geçti.
- Normal 162/275’ten **175/275**’e çıktı. 46 eski yenilgi galibiyete, 33 eski galibiyet yenilgiye döndü. Beş strateji de 35/55 ile hedefin üst sınırında. Bir ek galibiyet bile mevcut CI sınırını aşar.
- i10–i18, i20, i23, i25, i26, i28, i29, i32, i33, i37 ve i43’ün her biri **2/5**. Bu 19 adadan 16’sı ipucu turunun ardından eşik altındaydı. i17, i33 ve i37’nin dalgaları aynı kaldı.
- **Kalan risk** üç adada tek stratejiye bağımlılık. i35 ve i39 2/5’ten 1/5’e geriledi, yalnız Top kazandı. i44 3/5’ten 1/5’e geriledi, yalnız Tesla kazandı. Bu adaların dalgalarına dokunulmadı. Hiçbir ada 0/5 kalmadı.
- **İkinci bölüm** i10–i18 ile i25 ve i26’da toplam 17/55 → 22/55. Okçu 2/11, Top 4/11, Tesla 6/11, Havan 5/11, Balista 5/11 kazandı. i11 3/5’ten, i15 ise 4/5’ten 2/5’e düştü. İki ada da ipucu aşamasında hedefin altındaydı. Okçu ağırlıklı oyuncu için ikinci bölüm hâlâ riskli.
- 175 Normal zaferinin 13’ünde yalnız bir, 31’inde en fazla üç can kaldı. i39 ve i44’te kaybeden dört stratejinin hepsi sırasıyla 17. ve 19. dalgada yenildi. i35’te kayıplar 9, 11, 14 ve 16. dalgalara yayıldı.
- Bot her adada aynı sabit tohumla beş farklı harcama önceliği deniyor. Hepsi tercih ettiği kuleyi her adada satın aldı ve diğer kuleleri de kullanabildi. Tek bir tohum ve beş bot insan kazanma oranını ölçemez.

| Ölçüm | Okçu | Top | Tesla | Havan | Balista | Toplam |
| --- | --- | --- | --- | --- | --- | --- |
| Normal · 4557dc5c | 24 | 35 | 34 | 35 | 34 | 162 |
| Ortak değerler · f6668276 | 27 | 31 | 22 | 34 | 30 | 144 |
| Havan · 97242c98 | 27 | 31 | 22 | 33 | 28 | 141 |
| Yalnız ipuçları | 27 | 31 | 22 | 33 | 28 | 141 |
| Normal · son | 35 | 35 | 35 | 35 | 35 | 175 |
| Demo · 4557dc5c | 8 | 8 | 9 | 9 | 7 | 41 |
| Demo · son | 9 | 10 | 9 | 9 | 10 | 47 |

## Ortak kule değerleri

Normal, Kolay, Zor, günlük, meydan okuma, sonsuz, Uzun Sefer ve demo aynı temel kule tablosunu kullanır. Mod seçimi kuleye çarpan eklemez. Zor modun yetenek beklemesine ve kahraman dönüşüne eklediği %25 süre kaldırıldı. Can, altın ve eşya kullanımı kaynak kuralları kapsamında kaldı. Kazanılmış Atölye yükseltmeleri ve savaş içinde etkinleştirilen yetenekler etkilerini korur. İstemci ve doğrulayıcı `skyhold-demo-4` kullanır. Eski v2 ve ara v3 kayıtları bu sürümle uyumlu değildir.

Aşağıdaki sayılar I / II / III kademeleridir. Dakikadaki atışlar 60 Hz’de ilk atış hariç tamamlanan dolumları sayar. Okçu, Top ve Tesla’da eski Normal hızı tüm modlara taşındı. Eski ortak sütunu önceki demo ve Normal dışı modları gösterir.

| Kule | Önceki ortak atış/dk | Önceki Normal atış/dk | Yeni tüm modlar atış/dk | Yeni temel hız (Hz) |
| --- | --- | --- | --- | --- |
| Okçu | 97 / 116 / 138 | 112 / 133 / 156 | 112 / 133 / 156 | 1.914 / 2.262 / 2.6912 |
| Top | 42 / 48 / 56 | 36 / 41 / 48 | 36 / 41 / 48 | 0.612 / 0.697 / 0.8075 |
| Tesla | 56 / 63 / 70 | 61 / 67 / 75 | 61 / 67 / 75 | 1.026 / 1.1448 / 1.2744 |
| Havan | 22 / 25 / 29 | 12 / 13 / 16 | 22 / 25 / 29 | 0.38 / 0.43 / 0.50 |

- Havan I 158 adımda, yaklaşık 2,63 saniyede bir ateş ediyor. Hasar 82 / 116 / 160 → **72 / 87 / 102**, patlama yarıçapı 2,75 / 3,10 / 3,50 → **1,60 / 1,85 / 2,10**. Yapım ve yükseltme maliyetleri 110 / 120 / 195 olarak kaldı.
- Hızı ayrıca tanımlanan uzmanlıklar da aynı oranı aldı. Farwatch 94 → 109, Swallow 150 → 171 ve Bellfoundry 48 → 41 atış/dk.
- Ayaz, Balista, Beacon, Barracks ve Sun Lens değerleri aynı kaldı. Menziller ve fiyatlar değişmedi. Simülasyon çekirdeği değişmedi.

## Dalgalar ve ilk karşılaşma

Demoda sıradan birliklerin can çarpanı i02’de 6. dalgadan itibaren 1 → 0,94, i05’te 3. dalgadan itibaren 0,80 → 0,64, i08’de 4. dalgadan itibaren 0,72 → 0,68 ve i09’da 6. dalgadan itibaren 0,80 → 0,62 oldu.

Her adada bir düşman ilk kez dalga grubunda göründüğünde kısa ve kapatılabilir bir öneri çıkıyor. 31 düşman türü için TR/EN karşılıkları var. Öneri açık kulelerden seçiliyor. Çağrılan düşmanların mekaniği onları çağıran düşmanla birlikte açıklanıyor. İpucu eklendikten sonra dalga ayarlarına geçmeden 325 koşu tekrarlandı. Bot metin okumadığı için hamleler dahil sonuçlar birebir aynı çıktı.

Normal’de i05, i08 ve i09 demo galibiyetlerini korumak için, i31 ise 0/5 kaldığı için listeye eklendi. Aşağıdaki can çarpanları belirtilen dalgada başlar. Altın ilk dalga sonundaki ek ödüldür. Uçan sayıları ilk iki dalgayı gösterir. Uçan eklenen dalgada mevcut grup sayıları yarıya indirilip yukarı yuvarlanır. Çarpan ek uçanların canına uygulanır. i43’ün ikinci dalgası değişmedi.

| Normal | Başlangıç dalgası | Birlik canı × | Açılış değişikliği |
| --- | --- | --- | --- |
| i05 | 3 | 0.66 | — |
| i08 | 4 | 0.64 | — |
| i09 | 4 | 0.61 | — |
| i10 | 8 | 0.69 | +50 altın |
| i11 | 8 | 0.79 | +35 altın |
| i12 | 3 | 0.54 | 12 / 6 uçan ×2.8 |
| i13 | 3 | 0.77 | 13 / 3 uçan ×2.3 |
| i14 | 10 | 0.62 | — |
| i15 | 7 | 0.74 | +35 altın |
| i16 | 9 | 0.74 | +35 altın |
| i18 | 3 | 0.60 | 13 / 3 uçan ×4 |
| i20 | 3 | 0.81 | 13 / 3 uçan ×3.3 |
| i23 | 3 | 0.78 | 14 / 4 uçan ×3 |
| i25 | 5 | 0.93 | +50 altın |
| i26 | 7 | 0.89 | — |
| i28 | 13 | 0.96 | +150 altın |
| i29 | 3 | 0.72 | 13 / 5 uçan ×2.3 |
| i31 | 10 | 0.90 | — |
| i32 | 3 | 0.76 | 12 / 6 uçan ×3 |
| i43 | 3 | 0.55 | 18 / 0 uçan ×2.3 |

## Ada sonuçları

Sayı galibiyette kalan canı, D ve yanındaki sayı kaybedilen dalgayı gösterir. Son üç sütun sırasıyla önceki sürümde, ortak kuleler ve ipuçlarından sonra, son dalga ayarlarından sonra kazanan strateji sayısını verir. Sıralama gerçek sefer sırasıdır.

### Demo · 5 × 10

| Ada | Okçu | Top | Tesla | Havan | Balista | Önce | İpucu | Son |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| l1c | 20 | 20 | 20 | 20 | 20 | 5 | 5 | 5 |
| i01 | 16 | 18 | 16 | 20 | 18 | 5 | 5 | 5 |
| i02 | 20 | 1 | 15 | 15 | 20 | 5 | 5 | 5 |
| i03 | 6 | 8 | 15 | D11 | 20 | 3 | 4 | 4 |
| i04 | 10 | 3 | 8 | 5 | 9 | 5 | 5 | 5 |
| i05 | D13 | 13 | 7 | 10 | 13 | 3 | 4 | 4 |
| i06 | 8 | 18 | 15 | 12 | 15 | 4 | 5 | 5 |
| i07 | 11 | 18 | 15 | 13 | 3 | 4 | 5 | 5 |
| i08 | 13 | 20 | 5 | 20 | 5 | 4 | 5 | 5 |
| i09 | 15 | 13 | D13 | 15 | 20 | 3 | 4 | 4 |

### Normal · 5 × 55

| Ada | Okçu | Top | Tesla | Havan | Balista | Önce | İpucu | Son |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| l1c | 20 | 20 | 20 | 18 | 20 | 5 | 5 | 5 |
| i01 | 20 | 18 | 18 | 20 | 20 | 5 | 5 | 5 |
| i02 | 16 | 11 | 16 | 21 | 16 | 5 | 5 | 5 |
| i03 | 18 | 5 | 20 | D12 | 21 | 3 | 4 | 4 |
| i04 | 21 | 16 | 11 | 16 | 11 | 5 | 5 | 5 |
| i05 | 9 | 8 | 11 | 10 | 11 | 3 | 2 | 5 |
| i06 | 16 | 18 | 21 | 15 | 21 | 4 | 5 | 5 |
| i07 | 15 | 16 | 16 | 21 | 16 | 5 | 5 | 5 |
| i08 | 5 | 21 | 6 | 21 | 5 | 4 | 3 | 5 |
| i09 | 17 | 16 | D13 | 22 | 22 | 5 | 2 | 4 |
| i10 | D13 | 12 | 7 | D13 | D13 | 1 | 0 | 2 |
| i11 | D11 | D12 | D12 | 22 | 4 | 3 | 0 | 2 |
| i12 | D13 | D13 | 8 | D13 | 5 | 1 | 0 | 2 |
| i13 | D13 | D14 | 11 | 16 | D14 | 2 | 0 | 2 |
| i14 | D14 | 1 | D9 | 14 | D7 | 1 | 0 | 2 |
| i15 | D13 | D14 | D12 | 8 | 1 | 4 | 1 | 2 |
| i25 | D14 | D14 | 8 | D14 | 1 | 1 | 1 | 2 |
| i26 | 6 | 4 | D15 | D15 | D15 | 1 | 0 | 2 |
| i16 | D15 | D15 | 11 | 17 | D15 | 1 | 1 | 2 |
| i17 | 22 | 5 | D14 | D14 | D14 | 1 | 2 | 2 |
| i18 | D14 | D14 | 8 | D14 | 5 | 1 | 0 | 2 |
| i19 | 2 | 7 | 5 | 5 | 2 | 5 | 5 | 5 |
| i20 | 1 | D15 | 3 | D15 | D15 | 1 | 1 | 2 |
| i21 | D13 | 12 | D6 | 13 | 7 | 3 | 3 | 3 |
| i22 | 10 | 13 | 12 | 16 | 13 | 4 | 5 | 5 |
| i23 | 1 | D15 | D7 | 9 | D14 | 1 | 0 | 2 |
| i27 | 7 | 1 | 3 | 7 | 4 | 5 | 5 | 5 |
| i24 | 12 | 13 | 4 | 12 | 5 | 5 | 5 | 5 |
| i28 | D15 | 11 | 3 | D15 | D15 | 1 | 0 | 2 |
| i29 | D15 | D14 | 5 | 7 | D14 | 1 | 1 | 2 |
| i30 | 5 | 7 | D15 | D15 | D14 | 3 | 2 | 2 |
| i31 | D16 | 1 | 3 | D16 | D16 | 3 | 0 | 2 |
| i32 | 1 | D14 | D16 | D16 | 6 | 1 | 1 | 2 |
| i33 | D13 | 7 | D16 | 3 | D15 | 1 | 2 | 2 |
| i34 | 5 | D17 | D17 | 19 | D17 | 3 | 2 | 2 |
| i35 | D9 | 15 | D14 | D16 | D11 | 2 | 1 | 1 |
| i36 | 18 | 15 | 11 | 12 | 6 | 4 | 5 | 5 |
| i37 | D16 | 7 | D16 | D16 | 7 | 1 | 2 | 2 |
| i38 | 1 | D16 | D16 | 5 | 6 | 4 | 3 | 3 |
| i39 | D17 | 3 | D17 | D17 | D17 | 2 | 1 | 1 |
| i40 | 4 | 2 | 3 | 3 | D17 | 4 | 4 | 4 |
| i41 | 4 | 6 | 7 | 10 | D18 | 4 | 4 | 4 |
| i42 | 8 | D18 | D18 | 4 | 3 | 3 | 3 | 3 |
| i43 | 3 | D19 | 2 | D19 | D19 | 1 | 1 | 2 |
| i44 | D19 | D19 | 4 | D19 | D19 | 3 | 1 | 1 |
| i45 | 3 | D20 | D20 | 1 | 2 | 2 | 3 | 3 |
| i46 | 7 | 1 | D18 | D18 | 6 | 3 | 3 | 3 |
| i47 | D18 | 6 | 8 | 6 | 11 | 4 | 4 | 4 |
| i48 | 12 | 9 | 13 | 14 | 12 | 4 | 5 | 5 |
| i49 | 1 | 4 | 1 | D19 | 6 | 4 | 4 | 4 |
| i50 | D20 | D20 | 15 | 12 | 9 | 3 | 3 | 3 |
| i51 | 18 | 5 | 11 | 4 | 11 | 5 | 5 | 5 |
| i52 | 7 | D21 | D21 | 4 | 2 | 3 | 3 | 3 |
| i53 | 14 | 6 | 5 | D21 | 16 | 5 | 4 | 4 |
| i54 | 6 | D20 | 3 | 7 | 5 | 3 | 4 | 4 |

## Doğrulama ve tekrar üretim

- `npm run ci` ile lint, OG, demo, web, masaüstü, determinizm, testler ve bot denetimi geçti. 257 dosyada 3.038 test geçti. Paketlerde 434 demo, 1.792 web ve 1.831 masaüstü varlık yolu doğrulandı. 20 OG JPEG 1200×630 ve 131.177–189.792 bayt.
- Node, Chromium, WebKit, Firefox için savaş sonu ve kurtarma kaydından devam kontrolleri ayrı ayrı 120/120. 765.649 simülasyon adımı, 7.874 komut, 2.612 ara kontrol. Sunucu tüm 120 tekrarı ve i54’te tek canla biten ek galibiyeti doğruladı. Demo istemci ve doğrulayıcı eşleşmesi 10/10.
- `npm run test:postgres` izole PostgreSQL 17 üzerinde geçti. Kayıt sahipliği, değiştirilmiş özet, tekrar doğrulama, eşzamanlı gönderim, IP ve oyuncu kotaları ile davet ve skor akışı sınandı. Canlı Supabase kullanılmadı.
- Mobilde sayaç yerleşimi için i20 (915×412), i23 ve demo i05 (844×390), masaüstünde i12 (1280×720) görsel olarak incelendi. Son düzenlemeden sonra ilgili 51 test geçti.
- Yeni Zor zamanlamasında i15’in uzmanlık testinde 4. alana Tesla kuruldu. i16’da Wren kullanıldı. İki testte de dalgayı kayıpsız tutma, uzmanlık satın alma ve kazanma koşulları korundu. Bunlar 325 Normal ve demo koşusundan bağımsız test dizilimleridir.
- Eski dengeye özgü bazı kayıp aralıkları ve eski 3B senaryo geçmiş kule değerleriyle ayrı test ediliyor. Güncel sürümün ölçümü gerçek kule tablosuyla 325 savaş ve güncel dört motor denetiminden geliyor.
- `node --import tsx scripts/perception.mjs both results.json` aynı tabloları üretir. Sıfırdan başlayan ortak referans koşusunun kahraman deneyimi ve yıldızları bir sonraki adanın yükünü belirler. Demo 1. seviye Wren ile başlar. Tohum, sıfır tabanlı sefer sırası i için `(0xa5b30001 + 65537 * i) >>> 0` olarak belirlenir. İpuçlarından sonraki denemede botun karar kuralları değiştirilmedi.
