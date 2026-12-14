# Skyhold Isles · Dondurulan denge

15 Aralık 2026 · `feat/deterministic-sim` · Referans `978a3043` · Açılış düzeltmesi `d71de5b1`

Normal sefer **193/275**, demo **47/50** galibiyetle tamamlandı. Önceki sürümde bu değerler 175/275 ve 47/50 idi. İlk on adanın demo sonuçları, satın alma sırası ve kalan can dahil önceki kayıtlarla aynı.

| Strateji | Önce / 55 | Şimdi / 55 | Sekiz adada önce | Sekiz adada şimdi | Demo / 10 |
| --- | --- | --- | --- | --- | --- |
| Okçu | 35 | 37 | 4 | 6 | 9 |
| Top | 35 | 43 | 0 | 8 | 10 |
| Tesla | 35 | 35 | 6 | 7 | 9 |
| Havan | 35 | 40 | 3 | 8 | 9 |
| Balista | 35 | 38 | 3 | 6 | 10 |

## CI koşulları

| Kontrol | Eşik | Sonuç |
| --- | --- | --- |
| En düşük strateji toplamı | En az 20/55 | 35/55 |
| En yüksek ve en düşük toplam arasındaki fark | En çok 12 ada | 8 ada |
| Bir Normal adadaki en az galibiyet | En az 1/5 | 1/5 |
| Bir demo adasındaki en az galibiyet | En az 3/5 | 4/5 |

35 galibiyet tavanı kaldırıldı. Önceki demo galibiyetlerinin birebir korunması, tek tek demo ve Normal eşleşmeleri ve bazı adalara özel 2/5 sınırı artık CI koşulu değil. Bu turda demoda kazanılıp Normal’de kaybedilen eşleşme sayısı 0.

## Açılışlar

i12, i13, i18, i20, i23, i29, i32 ve i43 kendi özgün dalga gruplarını ve sayılarını kullanıyor. Ek uçanlar kaldırıldı. Üçüncü dalgadan başlayan can çarpanları aynı sırayla 0,54 / 0,77 / 0,60 / 0,81 / 0,78 / 0,72 / 0,76 / 0,55. Diğer adaların verileri, kule değerleri, demo kuralları ve simülasyon çekirdeği aynı kaldı.

- Sekiz adadaki galibiyet sayısı 16/40 → 35/40.
- Sekiz ada dışında kazanan stratejileri değişen adalar — i16.
- Yalnız bir stratejinin kazandığı Normal adalar — i16, i35, i39, i44.
- Açılışı geri alınan ve beş stratejinin de kazandığı adalar — i12, i18, i29, i32, i43.

### İlerleme farkı

Top bu sekiz adada 0/8’den 8/8’e çıktı. Önceki on tohumlu deneyde her adaya giriş deneyimi ve yıldızları sabitti. Bu sefer referans koşusu ödülleri yeniden kazandı. i16’ya girişte Bran 11.232 deneyim puanıyla 17. seviyeden 11.292 puanla 18. seviyeye geçti. Önceki sabit bütçeli tahminde Tesla 36/55 kazanıyordu. i16’daki kayıpla gerçek sefer koşusu 35/55’e indi.

i16’da aynı tohumla iki deneyim düzeyini hem 46 hem 48 yıldızla birer kez denedim. Atölye rütbeleri dört koşuda da aynıydı. Tesla stratejisi 17. seviyede iki kez 11 canla kazandı, 18. seviyede iki kez 15. dalgada kaybetti. Havan kazanmaya devam etti ve ada 2/5’ten 1/5’e indi. Bu gözlem bu bot ve tohumla sınırlı. i16’ya ek ayar uygulanmadı.

## Tablolar

Sayı galibiyette kalan canı gösterir. D13 gibi bir hücre 13. dalgada yenilgi anlamına gelir. Son iki sütun adayı kazanan strateji sayısıdır. Her satırda beş strateji aynı tohumu kullanır. Bunlar insan oyuncuların kazanma oranını göstermez.

### Normal · 5 × 55

| Ada | Okçu | Top | Tesla | Havan | Balista | Önce | Şimdi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| l1c | 20 | 20 | 20 | 18 | 20 | 5 | 5 |
| i01 | 20 | 18 | 18 | 20 | 20 | 5 | 5 |
| i02 | 16 | 11 | 16 | 21 | 16 | 5 | 5 |
| i03 | 18 | 5 | 20 | D12 | 21 | 4 | 4 |
| i04 | 21 | 16 | 11 | 16 | 11 | 5 | 5 |
| i05 | 9 | 8 | 11 | 10 | 11 | 5 | 5 |
| i06 | 16 | 18 | 21 | 15 | 21 | 5 | 5 |
| i07 | 15 | 16 | 16 | 21 | 16 | 5 | 5 |
| i08 | 5 | 21 | 6 | 21 | 5 | 5 | 5 |
| i09 | 17 | 16 | D13 | 22 | 22 | 4 | 4 |
| i10 | D13 | 12 | 7 | D13 | D13 | 2 | 2 |
| i11 | D11 | D12 | D12 | 22 | 4 | 2 | 2 |
| i12 | 4 | 18 | 7 | 22 | 14 | 2 | 5 |
| i13 | 2 | 14 | D14 | 8 | 13 | 2 | 4 |
| i14 | D14 | 17 | D7 | 13 | D7 | 2 | 2 |
| i15 | D13 | D14 | D12 | 8 | 1 | 2 | 2 |
| i25 | D14 | D14 | 8 | D14 | 1 | 2 | 2 |
| i26 | 6 | 4 | D15 | D15 | D15 | 2 | 2 |
| i16 | D14 | D15 | D15 | 22 | D15 | 2 | 1 |
| i17 | 22 | 5 | D14 | D14 | D14 | 2 | 2 |
| i18 | 10 | 22 | 22 | 22 | 13 | 2 | 5 |
| i19 | 2 | 7 | 5 | 5 | 2 | 5 | 5 |
| i20 | D15 | 10 | 5 | 7 | D15 | 2 | 3 |
| i21 | D13 | 12 | D6 | 13 | 7 | 3 | 3 |
| i22 | 10 | 13 | 12 | 16 | 13 | 5 | 5 |
| i23 | D15 | 21 | 19 | 22 | D15 | 2 | 3 |
| i27 | 7 | 1 | 3 | 7 | 4 | 5 | 5 |
| i24 | 12 | 13 | 4 | 12 | 5 | 5 | 5 |
| i28 | D15 | 11 | 3 | D15 | D15 | 2 | 2 |
| i29 | 1 | 11 | 8 | 14 | 2 | 2 | 5 |
| i30 | 5 | 7 | D15 | D15 | D14 | 2 | 2 |
| i31 | D16 | 1 | 3 | D16 | D16 | 2 | 2 |
| i32 | 13 | 8 | 1 | 18 | 11 | 2 | 5 |
| i33 | D13 | 7 | D16 | 3 | D15 | 2 | 2 |
| i34 | 5 | D17 | D17 | 19 | D17 | 2 | 2 |
| i35 | D9 | 15 | D14 | D16 | D11 | 1 | 1 |
| i36 | 18 | 15 | 11 | 12 | 6 | 5 | 5 |
| i37 | D16 | 7 | D16 | D16 | 7 | 2 | 2 |
| i38 | 1 | D16 | D16 | 5 | 6 | 3 | 3 |
| i39 | D17 | 3 | D17 | D17 | D17 | 1 | 1 |
| i40 | 4 | 2 | 3 | 3 | D17 | 4 | 4 |
| i41 | 4 | 6 | 7 | 10 | D18 | 4 | 4 |
| i42 | 8 | D18 | D18 | 4 | 3 | 3 | 3 |
| i43 | 14 | 16 | 14 | 18 | 14 | 2 | 5 |
| i44 | D19 | D19 | 4 | D19 | D19 | 1 | 1 |
| i45 | 3 | D20 | D20 | 1 | 2 | 3 | 3 |
| i46 | 7 | 1 | D18 | D18 | 6 | 3 | 3 |
| i47 | D18 | 6 | 8 | 6 | 11 | 4 | 4 |
| i48 | 12 | 9 | 13 | 14 | 12 | 5 | 5 |
| i49 | 1 | 4 | 1 | D19 | 6 | 4 | 4 |
| i50 | D20 | D20 | 15 | 12 | 9 | 3 | 3 |
| i51 | 18 | 5 | 11 | 4 | 11 | 5 | 5 |
| i52 | 7 | D21 | D21 | 4 | 2 | 3 | 3 |
| i53 | 14 | 6 | 5 | D21 | 16 | 4 | 4 |
| i54 | 6 | D20 | 3 | 7 | 5 | 4 | 4 |

### Demo · 5 × 10

| Ada | Okçu | Top | Tesla | Havan | Balista | Önce | Şimdi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| l1c | 20 | 20 | 20 | 20 | 20 | 5 | 5 |
| i01 | 16 | 18 | 16 | 20 | 18 | 5 | 5 |
| i02 | 20 | 1 | 15 | 15 | 20 | 5 | 5 |
| i03 | 6 | 8 | 15 | D11 | 20 | 4 | 4 |
| i04 | 10 | 3 | 8 | 5 | 9 | 5 | 5 |
| i05 | D13 | 13 | 7 | 10 | 13 | 4 | 4 |
| i06 | 8 | 18 | 15 | 12 | 15 | 5 | 5 |
| i07 | 11 | 18 | 15 | 13 | 3 | 5 | 5 |
| i08 | 13 | 20 | 5 | 20 | 5 | 5 | 5 |
| i09 | 15 | 13 | D13 | 15 | 20 | 4 | 4 |

## Doğrulama

- `npm run ci` geçti. 259 dosyada 3048 test, lint, OG ve üç paket kontrol edildi.
- Node, Chromium, WebKit ve Firefox’ta son durum ve kurtarma anından devam ayrı ayrı 120/120 eşleşti. 775674 adım, 7931 komut ve 2647 ara kontrol kaydedildi.
- 120 senaryonun başlangıç ayarları ve tohumları aynı kaldı. Sadece sekiz adanın Normal ve stres senaryolarında komut dizisi değişti. Güncel girdi özeti `1c7a424fc9e673311b1313aa5930d25b803c3fb2e39f59d4f3e8508723e721ff`.
- Sunucu 120/120 savaşı ve i54’te tek canla biten zaferi yeniden doğruladı. `npm run test:postgres` izole PostgreSQL’de geçti.
- `node --import tsx scripts/perception.mjs both results.json` ile tablolar tekrarlanabilir. Normal seferde önceki adalardan kazanılan deneyim ve yıldızlar referans koşusuyla baştan hesaplandı. Demo 1. seviye Wren ile çalıştı. Her hücre için bir savaş oynandı.
