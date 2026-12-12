# Skyhold Isles · Faz 1–2 için altı düzeltme

**12 Aralık 2026 · Yayın öncesi inceleme** · `codex/qa-fixes` dalında `99138b16` sonrasındaki altı düzeltmeyi kapsar. Test edilen son kod sürümü [`864acd71`](https://github.com/sonofates/skyhold-isles/compare/99138b16...864acd71).

## Oyuncu açısından değişenler

| Konu | Yeni davranış | Kontrol |
| --- | --- | --- |
| Yeni Oyun | Başka sekmede kaydedilmeyi bekleyen eski bir galibiyet, başarılı sıfırlamadan sonra geçersiz kalıyor. | Chromium’da iki sekme ve yapay kota hatasıyla tekrarlandı. Önceden 3 yıldız, açık ada indeksi 1, Bran 200 XP geri geliyordu. Şimdi üçü de 0. |
| İlk kule | Yalnız seçilmiş ve gerçekten kurulabilen kule için ikinci dokunuş isteniyor. | 49 altınla kahramana geçiliyor. 50 ve 74 altınla öneri Okçu. 75’te Top Burcu doğrulanıp kuruluyor, 0 altın kalıyor. |
| Görevler | Seyir Defteri aynı döneme ait tek bir geçerli çiftteki en iyi sonucu sayıyor. | i44, i48 ve i53’te geçerli eski ve yeni çiftler tam sayılıyor. İki dönemden birer farklı rozet tek ilerleme sayılıyor. Kayıttaki kazanımlar korunuyor. |
| Hava yolu | Menzil çemberi, yol işaretleri ve önizleme, menzili kapsayan etkin destek kulelerinin en güçlü bonusunu kullanıyor. | i02’de 6 numaralı arsada III. seviye destekle 5 numaralı arsada Tesla 4,70 → 5,17 menzile ulaşıyor. Destek sersemlediğinde veya satıldığında önizleme 4,70’e dönüyor. Testler sıfır tabanlı arsa numaralarını kullanıyor. |
| Hikâye çizimleri | Web derlemesi yalnız kendi çıktı klasöründeki tam hikâye resimlerini ayırıyor. | Masaüstü → özel çıktı dizinine web raporu → varsayılan web derlemesi. Rapordan sonra masaüstünde 37 çizim korundu. İki web çıktısında da 0. |
| Dosya boyutu | Paket raporu diske yazılan son JS ve CSS dosyalarını ölçüyor. | 193 JavaScript dosyası, toplam bayt sayısı ve en büyük 12 dosya kontrol edildi. En büyük dosya 472.133 bayt. Sınır 500.000 bayt. |

## Birlikte inceleme

**Öğretici, 844×390** · 50 altınla 75 altınlık Top Burcu seçildi. Kart fiyatı belirtirken ok kurulabilen Okçu’ya yöneliyor. Bu denemede önce 49 altınla kahraman adımı da tetiklendi.

[Türkçe önce](codex-inceleme/tr-coach-50.jpg) · [Türkçe sonra](codex-alti-duzeltme/tr-coach-50.jpg) · [İngilizce önce](codex-inceleme/en-coach-50.jpg) · [İngilizce sonra](codex-alti-duzeltme/en-coach-50.jpg)

![Öğretici 50 altınla Okçu’yu öneriyor](codex-alti-duzeltme/tr-coach-50.jpg)

**i02, 1366×768** · Altın ve dalga durumu test için ayarlandı. Altıncı dalga öncesinde köprülerin solunda beliren iki altın işaret, Tesla kurulduktan sonra aynı yerlerde maviye dönüyor. Masaüstü öğreticisinde fareyi Top Burcu’nun üzerine getirmek ikinci tıklama uyarısını tetiklemedi. İlk tıklamayla seçtikten sonra onay metni geldi.

[Tesla önizlemesi](codex-alti-duzeltme/i02-tesla-preview.jpg) · [Tesla kurulduktan sonra](codex-alti-duzeltme/i02-tesla-built.jpg)

**Eski kayıt** · Önceki deneyi tekrarlamak için 54 adası tamamlanmış bir test kaydı kullanıldı. i44’te Sessiz Toplar ile eski İnce Kese veya yeni Şampiyon Ordu birlikteyse sayaç 110/110 ve oyun içindeki `CHALLENGE_ALL_BADGES` koşulu sağlanıyor. Yalnızca İnce Kese ile Şampiyon Ordu varsa sayaç 109/110 ve koşul sağlanmıyor. Bu deneme Steam istemcisine bağlanmıyor.

## Teknik doğrulama

- Hermes ve yerel çalışma ağacı arasında seçili 1.364 dosyanın SHA-256 değeri eşleşti. Kaynak, test, betik, masaüstü ve seçili varlık dosyaları karşılaştırıldı.
- TypeScript, ESLint, masaüstü ve web derlemeleri geçti. Yeni paket denetimindeki iki Node içe aktarımı düzeltildi. Son lint ve iki derleme yeniden geçti. Web çıktısındaki JavaScript toplamı 4.022.363 bayt.
- Tam Vitest taramasında 247 dosyada 2.944 test geçti. Atlanan test yok. [Önceki taramada](codex-qa-son-kontroller.md) da yer alan iki beklenen atış hızı hatası sürüyor. Tekrar oynatma testleri geçti.
- Kampanya, zorluk ve eşya simülasyonları `526b6a0e` çıktılarıyla bayt bayt aynı. 110 görev ayrı ayrı tamamlandı. Tarama Normal’de, 20. seviye kahraman ve 165 yıldızlık atölyeyle yapıldı. Yeni oyuncu zorluğu ayrıca ele alınacak.
- Playwright Chromium ile Türkçe ve İngilizce ilk savaş, telefon menüleri, hız, duraklatma, dalga başlatma, Tesla seçimi ve kayıt hatasının ardından ödülü yeniden kaydetme akışları geçti. İki sekme denemesi gerçek tarayıcı depolamasında oyun kayıt fonksiyonlarını doğrudan çağırdı.

**Tekrar sınama** — [Sekme senaryoları](../tests/platform/pendingRun.test.ts), [görevler](../tests/render/modifiers2d.test.ts), [menzil](../tests/render/routePlan.test.ts), [tarayıcı akışı](../qa/qaFixes.mjs) ve [paket kontrolü](../scripts/qaBuildOutputs.mjs). Hermes’te aynı QA kopyasında ağır işler sırayla çalıştırılır. Paket kontrolü masaüstü derlemesinden hemen sonra yapılır.

```sh
npm run lint
node_modules/.bin/vitest run --maxWorkers=3
npm run build:desktop
node scripts/qaBuildOutputs.mjs
npm run build
python3 qa/withPreview.py --stream --port=4693 node qa/qaFixes.mjs --workers=1
npm run sim:balance
npm run sim:difficulty
npm run sim:items
node --import tsx scripts/qaChallengeSweep.ts
```

## Yayın kararı

**Altı teknik bulgu için tekrar kontrolleri geçti.** Zorluk ayarları ve Faz 3 kapsamı bu değişikliğe girmedi. Steam istemcisi, fiziksel Android, iPhone ve gerçek oyuncu denemesi yapılmadı. İnceleme sırasında doğrulanan canlı sürüm ve geri dönüş noktası `526b6a0e`. Bu çalışma canlı sürümü değiştirmedi. Açık onaydan sonra canlıda sürüm, mevcut kaydı açma, ilk savaş ve yeniden yükleme kontrolleri yapılmalı. Yeni Oyun denemesinde yalnızca ayrı bir test profili kullanılmalı.
