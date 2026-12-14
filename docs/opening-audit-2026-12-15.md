# Açılıştaki uçanlar · Sekiz adada eşleştirilmiş deney

> Arşiv kaydı. Bu karşılaştırmanın ardından sekiz adanın özgün açılışlarına dönüldü. Aşağıdaki deney komutları `56c5c2d3` sürümüne aittir.

15 Aralık 2026 · `bc2d21b4` · Normal · Oyun verisi değişmedi.

**Önerim bu dondurulmuş sürümde mevcut açılışları korumak.** Eski grupları geri getirip üçüncü dalgadan itibaren can çarpanlarını korumak 160/400 galibiyeti 350/400’e yükseltiyor. Ancak i12, i18, i29, i32 ve i43’te beş stratejinin tümü bütün tohumlarda kazanıyor. Önceki 35/55 tavanı da beş stratejinin hepsinde aşılıyor. Aynı giriş bütçeleriyle diğer 47 adayı sabit tutunca Okçu 37, Top 43, Tesla 36, Havan 40 ve Balista 38 adaya çıkıyor. Bu son hesap yeni bir seferin ilerlemesini modellemiyor.

## Neden eklendi?

Önceki denge turunda aynı anda iki hedef vardı. Her sorunlu adada en az iki strateji kazanmalı ve hiçbir strateji toplamda 35 adayı aşmamalıydı. Geç dalga canını düşürmek çok sayıda stratejiye birden avantaj veriyordu. Önceki deneme kayıtlarında ilk iki dalgada uçan sayısı, canı ve kara grubu yoğunluğu tarandı. Bu düzen, alan hasarıyla kara yolunu tutan stratejilerin erken avantajını sınırlamak ve hava savunmasına ağırlık vermek için seçilmişti. Belirli tohum ve botların sonuçlarına göre seçildi. Oyuncu testiyle doğrulanmadı.

İlk iki dalgada mevcut grupların sayıları yarıya indirilip yukarı yuvarlanıyor. Ek uçanlar sırasıyla i12’de 12+6 (×2,8), i13’te 13+3 (×2,3), i18’de 13+3 (×4), i20’de 13+3 (×3,3), i23’te 14+4 (×3), i29’da 13+5 (×2,3), i32’de 12+6 (×3) ve i43’te yalnız ilk dalgada 18 (×2,3). Bu özel can çarpanları sadece ek sürüye ait.

## Sonuç

| Ada | Mevcut | Eski açılış | Sadece ek sürü çıkarıldı | Eski açılış farkı |
| --- | --- | --- | --- | --- |
| i12 | 20/50 | 50/50 | 40/50 | 60 puan |
| i13 | 20/50 | 40/50 | 40/50 | 40 puan |
| i18 | 20/50 | 50/50 | 50/50 | 60 puan |
| i20 | 20/50 | 30/50 | 40/50 | 20 puan |
| i23 | 20/50 | 30/50 | 40/50 | 20 puan |
| i29 | 20/50 | 50/50 | 50/50 | 60 puan |
| i32 | 20/50 | 50/50 | 40/50 | 60 puan |
| i43 | 20/50 | 50/50 | 50/50 | 60 puan |

Mevcut açılışta sekiz adada Top 0/80, Havan 30/80 kazanıyor. Eski gruplarla ikisi de 80/80. Ayrıca yeni uçanlar varken en erken yenilgi 7. dalgada, eski açılışlarla 14. dalgada. Etki ilk iki dalgada doğrudan yenilgiden çok daha sonraki savunmaya yansıyor. Bu deney tek başına hangi satın almanın veya kaybedilen canın belirleyici olduğunu göstermiyor.

**Oyuncu açısından risk** aynı ağır hava açılışı sekiz kez yineleniyor. Okçu da yalnız 40/80 kazanıyor. Bu kurgu botların toplamını eşitlerken bazı adalarda strateji çeşitliliğini daraltıyor. İleride yeniden denenecek ilk geri alma adayları i13 (40/50), i20 ve i23 (30/50). Bu üçü eski açılışla %90’ı geçmiyor. Mevcut durumda değişiklik yapılmadı.

## Deney tasarımı

- Adalar, Bran, başlangıç deneyimi, Atölye yıldızları ve 10 tohum ana denetimle birebir aynı. Sekiz adadaki 400 mevcut koşuya 800 ek koşu karşılaştırıldı. Bran’ın sonucu tohumlar arasında değişmediği için ada başına beş farklı karar stratejisi var.
- Eski açılış, `campaignLevel` öncesindeki özgün grupları geri getirir. Yalnız ek sürüyü çıkarma deneyi azaltılmış özgün grupları korur. İki seçenekte de `withCampaignTuning` ile mevcut üçüncü dalga ve sonrası can çarpanları kullanıldı. Önceden var olan uçanlar silinmedi.
- İki alternatifin toplamı aynı olsa da adalar ve hangi stratejinin kazandığı değişiyor. Her hücre on denemedeki galibiyet sayısıdır.

| Ada | Açılış | Okçu | Top | Tesla | Havan | Balista |
| --- | --- | --- | --- | --- | --- | --- |
| i12 | Mevcut | 0 | 0 | 10 | 0 | 10 |
| i12 | Eski açılış | 10 | 10 | 10 | 10 | 10 |
| i12 | Yalnız ek sürü çıkarıldı | 0 | 10 | 10 | 10 | 10 |
| i13 | Mevcut | 0 | 0 | 10 | 10 | 0 |
| i13 | Eski açılış | 10 | 10 | 0 | 10 | 10 |
| i13 | Yalnız ek sürü çıkarıldı | 0 | 10 | 10 | 10 | 10 |
| i18 | Mevcut | 0 | 0 | 10 | 0 | 10 |
| i18 | Eski açılış | 10 | 10 | 10 | 10 | 10 |
| i18 | Yalnız ek sürü çıkarıldı | 10 | 10 | 10 | 10 | 10 |
| i20 | Mevcut | 10 | 0 | 10 | 0 | 0 |
| i20 | Eski açılış | 0 | 10 | 10 | 10 | 0 |
| i20 | Yalnız ek sürü çıkarıldı | 10 | 0 | 10 | 10 | 10 |
| i23 | Mevcut | 10 | 0 | 0 | 10 | 0 |
| i23 | Eski açılış | 0 | 10 | 10 | 10 | 0 |
| i23 | Yalnız ek sürü çıkarıldı | 10 | 10 | 0 | 10 | 10 |
| i29 | Mevcut | 0 | 0 | 10 | 10 | 0 |
| i29 | Eski açılış | 10 | 10 | 10 | 10 | 10 |
| i29 | Yalnız ek sürü çıkarıldı | 10 | 10 | 10 | 10 | 10 |
| i32 | Mevcut | 10 | 0 | 0 | 0 | 10 |
| i32 | Eski açılış | 10 | 10 | 10 | 10 | 10 |
| i32 | Yalnız ek sürü çıkarıldı | 0 | 10 | 10 | 10 | 10 |
| i43 | Mevcut | 10 | 0 | 10 | 0 | 0 |
| i43 | Eski açılış | 10 | 10 | 10 | 10 | 10 |
| i43 | Yalnız ek sürü çıkarıldı | 10 | 10 | 10 | 10 | 10 |

```sh
node --import tsx scripts/perception.mjs both reference.json
node --import tsx scripts/seedAudit.mjs reference.json current.json
node --import tsx scripts/seedAudit.mjs reference.json openings.json --openings
```

Ham dosyada `full` mevcut, `original` eski açılış, `remove-only` yalnız ek sürüyü çıkartan deneydir.
