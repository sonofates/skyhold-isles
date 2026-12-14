# Skyhold Isles · Normal kampanya ve paket denetimi

14 Aralık 2026 · `feat/deterministic-sim` · `df0eea34` → `f8da5f11`

**Tam kampanyada 162/275 galibiyet, önceki sürümde 129/275.** En güçlü ve en zayıf tercih arasındaki fark 33 adadan 11 adaya indi. İlk on adada 25/50 olan tam sürüm skoru 44/50 oldu. Demodaki 41 galibiyetin her biri aynı tercihle tam oyunda tekrarlandı. Kalan can birebir eşit olmayabiliyor.

**En belirgin risk hâlâ Okçu.** 24/55 ile hedef aralığında, diğer dört tercihin 10–11 galibiyet gerisinde. 55 adanın tümünde en az bir rota kazandı. Tek rotanın geçtiği 16 ada arasında `i10`, `i12`, `i14`, `i25`, `i26`, `i16`, `i17`, `i18`, `i20`, `i23`, `i28`, `i29`, `i32`, `i33`, `i37` ve `i43` var. Özellikle i10’da yalnız Tesla rotası 7 canla geçiyor. i29’da tek kazanan Top rotası 1 canla bitiriyor. Bu sayılar oyuncu kazanma olasılığını ölçmüyor.

## Kuleler

| Tercih | Önce /55 | Yalnız kule /55 | İlk bölüm sonrası /55 | Son /55 | Demo /10 | Hız çarpanı | Önce → sonra, dakikada atış I/II/III |
|---|---:|---:|---:|---:|---:|---:|---|
| Okçu | 12 | 21 | 23 | 24 | 8 | 1,16 | 97/116/138 → 112/133/156 |
| Top | 28 | 29 | 30 | 35 | 8 | 0,85 | 42/48/56 → 36/41/48 |
| Tesla | 21 | 27 | 31 | 34 | 9 | 1,08 | 56/63/70 → 61/67/75 |
| Havan | 45 | 30 | 36 | 35 | 9 | 0,535 | 22/25/29 → 12/13/16 |
| Balista | 23 | 23 | 28 | 34 | 7 | 1,00 | 31/33/37 → 31/33/37 |

Önceki turun `runs.csv` dosyasında Havan için `before_win` 43, `final_win` 45. Top için aynı sütunlar 26 ve 28. Karşılaştırma son teslim edilen sürümü esas alıyor. 325 başlangıç kaydının galibiyet, can, dalga ve altın alanları önceki CSV ile eşleşti.

Normal hikâye modunda yalnız dört ailenin atış hızı değişti. Tablo atölye, geçici yetenekler ve destek bonusları olmadan 60 Hz’de bir dakikaya sığan tam yeniden yükleme sayısını gösteriyor. Havan ilk turda ×0,55, son ayarda ×0,535. Menzil, hasar, maliyet ve yükseltme fiyatları aynı. Balista, Ayaz, Kışla, Fener ve Güneş Merceği değişmedi. Savaş içindeki bilgi kartları etkin hız ve atölye katsayılarını kullanıyor. Kolay, Zor, günlük, mücadele, sonsuz mod, Uzun Sefer ve demo bu Normal ayarını almıyor.

## İlk on ada

Hücrelerde galibiyette kalan can, yenilgide **D** ile başlayan kayıp dalgası var. Beş tercih de aynı sıra ile gösteriliyor. Demo 41/50 kaldı. Tam oyunda ek üç galibiyet i07’de Balista, i09’da Tesla ve Balista ile geldi.

| Ada | Demo Okçu | Top | Tesla | Havan | Balista | Demo /5 | Tam önce /5 | Tam son /5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| l1c | 20 | 20 | 20 | 20 | 20 | 5 | 5 | 5 |
| i01 | 16 | 16 | 16 | 18 | 18 | 5 | 5 | 5 |
| i02 | 15 | 3 | 13 | 1 | 14 | 5 | 4 | 5 |
| i03 | 4 | D11 | 6 | D11 | 12 | 3 | 2 | 3 |
| i04 | 10 | 15 | 10 | 20 | 8 | 5 | 4 | 5 |
| i05 | D9 | 5 | 8 | 20 | D9 | 3 | 1 | 3 |
| i06 | 9 | D11 | 20 | 7 | 20 | 4 | 2 | 4 |
| i07 | 4 | 15 | 8 | 2 | D13 | 4 | 0 | 5 |
| i08 | D11 | 1 | 6 | 13 | 20 | 4 | 0 | 4 |
| i09 | 3 | 8 | D14 | 17 | D14 | 3 | 2 | 5 |

Normal kampanyada sıradan grupların can çarpanı, belirtilen dalgadan başlayarak uygulanıyor. i02’de 6. dalga ×0,91, i03’te 5. dalga ×0,68, i05’te 3. dalga ×0,80, i06’da 6. dalga ×0,68, i07’de 5. dalga ×0,64, i08’de 4. dalga ×0,72, i09’da 6. dalga ×0,78. Son Havan ayarı sonrası i09’da Okçu’yu tekrar geçirebilmek için ×0,80’den ×0,78’e indirdim. l1c, i01 ve i04’te dalga ayarı gerekmedi.

## Dördüncü bölüm ve gerilemeler

| Ada ve aşama | Okçu | Top | Tesla | Havan | Balista | Kazanan /5 |
|---|---:|---:|---:|---:|---:|---:|
| i35 · önce | D13 | D17 | D11 | 1 | D11 | 1 |
| i35 · yalnız kule | D9 | D11 | D12 | D16 | D12 | 0 |
| i35 · ilk bölüm sonrası | D9 | D11 | D12 | D16 | D12 | 0 |
| i35 · son | D9 | 7 | D16 | D16 | 2 | 2 |
| i36 · önce | D14 | 7 | D17 | 2 | D14 | 2 |
| i36 · yalnız kule | D13 | 7 | D17 | 4 | D17 | 2 |
| i36 · ilk bölüm sonrası | D13 | 7 | D17 | 4 | D17 | 2 |
| i36 · son | D13 | 15 | 1 | 16 | 1 | 4 |

- **i35** için 11–13. dalgalardaki grupların canı ×0,78. Yalnız canı azaltınca savunma 16. dalgada çöktü. Bu üç dalganın her birine 150 ek bitirme altını verildi. Okçu 9. dalgada, Tesla ve Havan 16. dalgada eleniyor.
- **i36** için kayıplar 17. dalgada yoğunlaştı. Yalnız bu dalganın grup canı ×0,55. 14–16 aynı kaldı. Okçu 13. dalgada eleniyor. Tesla ve Balista tek canla kazanıyor.
- i35’in 17. ve i36’nın 18. dalgası ile önceden var olan final çarpanları korundu. Uygulama, bot, tekrar ve sunucu denetimi aynı Normal ada verisini çözümlüyor.
- **Ek kapsam** · Kule ayarıyla önceki sürüme göre 0/5’e gerileyen sekiz adayı da düzelttim. Ortak ada dosyaları aynı kaldı. Yalnız Normal kampanyanın grup canı değişti.

| Ada | Başlangıç dalgası | Çarpan | Önce /5 | Telafi öncesi /5 | Son /5 |
|---|---:|---:|---:|---:|---:|
| i10 | 8 | 0,83 | 1 | 0 | 1 |
| i12 | 12 | 0,90 | 1 | 0 | 1 |
| i25 | 10 | 0,85 | 1 | 0 | 1 |
| i16 | 11 | 0,80 | 2 | 0 | 1 |
| i17 | 11 | 0,98 | 2 | 0 | 1 |
| i18 | 10 | 0,90 | 1 | 0 | 1 |
| i29 | 13 | 0,75 | 1 | 0 | 1 |
| i33 | 13 | 0,96 | 2 | 0 | 1 |

## Normal kampanya · 55 ada × 5 tercih

**D12** 12. dalgada kayıp anlamına gelir. Sayılar galibiyette kalan canı gösterir. Sıra oyun içindeki ada sırasıdır.

| Ada | Okçu | Top | Tesla | Havan | Balista | Önce /5 | Son /5 |
|---|---:|---:|---:|---:|---:|---:|---:|
| l1c | 20 | 16 | 20 | 20 | 20 | 5 | 5 |
| i01 | 20 | 18 | 18 | 20 | 20 | 5 | 5 |
| i02 | 16 | 16 | 16 | 13 | 16 | 4 | 5 |
| i03 | 1 | D11 | 12 | D12 | 21 | 2 | 3 |
| i04 | 11 | 11 | 11 | 16 | 10 | 4 | 5 |
| i05 | D13 | 8 | 3 | 8 | D13 | 1 | 3 |
| i06 | 7 | D11 | 21 | 11 | 20 | 2 | 4 |
| i07 | 6 | 21 | 21 | 12 | 21 | 0 | 5 |
| i08 | D13 | 10 | 21 | 13 | 21 | 0 | 4 |
| i09 | 8 | 10 | 2 | 7 | 22 | 2 | 5 |
| i10 | D12 | D13 | 7 | D13 | D13 | 1 | 1 |
| i11 | D11 | 4 | D12 | 14 | 22 | 3 | 3 |
| i12 | D13 | D13 | D13 | 5 | D13 | 1 | 1 |
| i13 | D12 | D13 | 4 | 14 | D13 | 3 | 2 |
| i14 | D14 | 22 | D13 | D13 | D13 | 2 | 1 |
| i15 | 3 | D8 | 6 | 1 | 10 | 2 | 4 |
| i25 | D14 | 15 | D14 | D14 | D13 | 1 | 1 |
| i26 | D15 | 10 | D13 | D15 | D15 | 1 | 1 |
| i16 | D15 | D15 | D10 | D15 | 5 | 2 | 1 |
| i17 | D14 | D14 | D14 | D14 | 2 | 2 | 1 |
| i18 | D14 | D14 | D14 | D14 | 13 | 1 | 1 |
| i19 | 14 | 10 | 22 | 13 | 12 | 5 | 5 |
| i20 | D15 | D15 | D15 | 9 | D15 | 2 | 1 |
| i21 | D6 | 12 | D6 | 11 | 9 | 3 | 3 |
| i22 | D15 | 14 | 14 | 13 | 16 | 4 | 4 |
| i23 | D7 | 13 | D14 | D15 | D14 | 2 | 1 |
| i27 | 7 | 4 | 3 | 10 | 7 | 4 | 5 |
| i24 | 2 | 6 | 7 | 14 | 12 | 3 | 5 |
| i28 | D14 | 7 | D14 | D15 | D11 | 2 | 1 |
| i29 | D15 | 1 | D11 | D15 | D14 | 1 | 1 |
| i30 | D15 | 9 | 5 | 4 | D15 | 1 | 3 |
| i31 | D13 | 9 | 4 | D16 | 6 | 2 | 3 |
| i32 | D14 | D16 | 3 | D16 | D16 | 1 | 1 |
| i33 | D16 | D16 | D16 | D16 | 6 | 2 | 1 |
| i34 | D17 | 5 | 1 | 7 | D17 | 2 | 3 |
| i35 | D9 | 7 | D16 | D16 | 2 | 1 | 2 |
| i36 | D13 | 15 | 1 | 16 | 1 | 2 | 4 |
| i37 | D16 | D16 | 1 | D16 | D16 | 2 | 1 |
| i38 | 1 | D16 | 4 | 6 | 2 | 3 | 4 |
| i39 | D17 | 9 | D17 | 4 | D17 | 1 | 2 |
| i40 | 3 | 4 | 1 | D17 | 2 | 2 | 4 |
| i41 | 1 | 11 | 10 | 6 | D18 | 3 | 4 |
| i42 | D18 | 3 | D18 | 2 | 6 | 2 | 3 |
| i43 | D19 | D19 | D19 | 5 | D19 | 2 | 1 |
| i44 | D19 | D19 | 4 | 4 | 6 | 3 | 3 |
| i45 | 3 | D20 | D20 | 1 | D20 | 1 | 2 |
| i46 | 7 | D18 | 2 | D18 | 4 | 3 | 3 |
| i47 | D18 | 8 | 8 | 2 | 1 | 3 | 4 |
| i48 | 10 | 5 | 5 | 17 | D19 | 2 | 4 |
| i49 | 1 | 6 | D19 | 10 | 10 | 2 | 4 |
| i50 | 14 | D20 | 12 | 12 | D20 | 4 | 3 |
| i51 | 15 | 7 | 8 | 8 | 14 | 5 | 5 |
| i52 | 7 | D20 | 7 | D21 | 1 | 2 | 3 |
| i53 | 14 | 4 | 4 | 8 | 4 | 5 | 5 |
| i54 | 6 | 1 | D20 | D20 | 6 | 3 | 3 |

## Yöntem ve sınırlar

- Her ada için aynı sabit tohum ve aynı beş satın alma tercihi kullanıldı. Botlar bir kule tipine ağırlık veriyor, başka kuleler de satın alabiliyor. Harcama algoritması ve hedef ağırlıkları değişmedi. Tam sürümde Bran ve referans koşusundan kazanılan XP, yıldızlar ve atölye rütbeleri var. Demo kendi Wren donanımını kullanıyor. Aynı adadaki her rota aynı başlangıç donanımını alıyor. Tek bir oyuncunun kesintisiz kaydı modellenmiyor.
- `node --import tsx scripts/perception.mjs both results.json` ile iki koşunun çıktı dosyaları birebir eşleşti. Denetim her demo galibiyetini, 20–35 aralığını ve 0/5 adaları kontrol ediyor. Demo için önceki sürümdeki 50 koşunun can, dalga, sonuç, altın ve tüm satın alma kayıtları eşleşti. Demo ve çekirdek için `src/challenge` ve `src/sim` farkı yok.
- Gerçek oyuncu testi yapılmadı. Havan’ın ilk seviyede yaklaşık beş saniye süren atış aralığı ve Bölüm 2 girişindeki dar çözüm seçenekleri elle oynanırken özellikle izlenmeli.

## Paket ve CI

- Önizlemede yalnız demo sunuluyor. Önceki iki 404, ücretli içeriğin bulunmadığını sınayan doğrudan isteklerden kaynaklandı. i39 haritası tam web ve masaüstünde, `odo-cart.webp` yalnız masaüstünde bulunuyor. İkisini de demo dışı tuttum. Demoda eski sahne dosyalarına işaret eden 19 kullanılmayan URL’yi kaldırdım.
- Her derlemede çıktı klasörünün içindeki HTML, CSS, JS, manifest, önbellek, harita, katman ve öykü referansları ile ilgili sürümün varlık envanteri taranıyor. Eksik ve boş dosyalar derlemeyi durduruyor. Dinamik olarak üretilen her olası URL’nin statik analizi mümkün değil. Negatif testler iki hatalı yolu, boş betiği ve eksik CSS/JSON varlıklarını kapsıyor.
- Hermes üzerinde `npm run ci` başarılı. 256 dosyada 3.032 test geçti, 2 eski test atlandı, başarısız test yok. Normal mod URL testi yeni çarpanları denetliyor. İki eski test varsayılan Havan III ve Okçu I için kesirli bekleme süresi aktarımını öneriyor. Bugünkü motorun 29 ve 97 atış/dakika değerlerini ve Normal kampanyadaki gerçek atış hızlarını ayrı, etkin testler doğruluyor. `tsc --noEmit` geçti.
- Paket kontrollerinde demo 434, demo önizlemesi 436, tam web 1.792 ve masaüstü 1.831 varlık yolu doğrulandı. 20 paylaşım kartı 1200×630 JPEG olarak 131.020–189.834 bayt arasında kaldı.
- Chromium’da yerel paketlerden demo i07, tam web i39, masaüstü i39 ve masaüstü öykü ekranları açıldı. i39’un @1x haritası otomatik yüklendi, 3692×1704 ana dosya da tarayıcıda çözüldü. Masaüstü Çayır Geçidi öyküsünün ikinci sayfası Odo görselini HTTP 200 ile yükledi. Dosya 200.314 bayt, boyutu 960×600. Masaüstü kontrolleri Chromium’da yapıldı, yerel Electron kurucusu çalıştırılmadı.
- Tekrar ve kurtarma kontrollerinin her biri Node, Chromium, WebKit ve Firefox’ta **120/120**. Toplam 776.769 simülasyon adımı, 2.646 kontrol noktası ve 7.921 girdi doğrulandı. Sunucu 120/120 kaydı ve ek tek can senaryosunu kabul etti. Önceki iki girdi parmak izi korunuyor. Yeni kuralların girdi özeti `e6dd83065492dbf66088daa0798f17e3ab7e759a49b35ab4096173e7811f0850`.

## Değişiklik kayıtları

1. `bbf712f8` · Paket bağımlılıkları ve eski demo görsel yolları
2. `d1915934` · Normal kampanya kule hızları ve bilgi kartları
3. `3ca65877` · İlk on adada demo galibiyetlerinin korunması
4. `f8da5f11` · Dördüncü bölüm ve kule değişiminden sonra ortaya çıkan kayıplar
5. Bu rapor ve varsayılan Normal modun bağlantı testi
