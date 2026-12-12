# Skyhold Isles · Altı düzeltme ve ilk üç pilot

**12 Aralık 2026** · `codex/qa-fixes` · Başlangıç `526b6a0e`

**Güncel durum** · [Yayın incelemesi sonrasındaki altı düzeltme](codex-qa-kapanis.md) · [Android boyutu, menü ve görev tablosu](codex-qa-son-kontroller.md)

**İlk turun sonucu** — 2.912 test geçti, 2 beklenen hata var, atlanan test yok. İki derleme de geçti. Üç denge simülasyonunun çıktıları başlangıç sürümüyle bayt bayt aynı. 55 adadaki 110 meydan okumanın her biri Normal’de tek başına kazanıldı. [Görev sonuçlarını aç](codex-qa/gorevler.csv).

Codex Desktop’ın yönettiği ayrı çalışma ağacında ilk on ada yamasını 18 dosyayla birlikte ilk commit olarak aldım (`e4c3dc2a`). Ana çalışma klasöründeki değişiklikleri korudum. Canlı sürüme yayın, birleştirme veya ücretli üretim yapılmadı.

## Faz 1

| Değişiklik | Oyuncuya etkisi ve doğrulama |
| --- | --- |
| 1 · Kayıt · `9eb2172a` | Ödüllerin eklendiği kayıt bellekte ve izin varsa sekmenin oturum deposunda bekliyor. Oyuncu düğmeyle tekrar deneyebiliyor. Odak geri geldiğinde ve kayıt okunurken de yazma deneniyor. Yazmanın engellendiği testte modülü yeniden yükleyip iki kez denedim. Bir sonraki açılışta 3 yıldız, 46 kristallik artış, Bran’ın 100 TP’si ve sonraki adanın kilidi korundu. Ödüller ikiye katlanmadı. |
| 2 · Dokunma · `47486f93` | Kamera düğmeyle çakışma olursa haritanın sınırları içinde kayıyor. Arsa koordinatları ve yakınlaştırma değişmedi. 55 ada için 667×375, 844×390 ve 932×430 ölçülerinde görünür arsa merkezlerinde 0 çakışma. i03 ve i04’te arsa 10 menüyü açtı. Hız, duraklatma ve boru da kendi konumlarında çalıştı. |
| 3 · Öğretici · `73293ea6` | Çayır Geçidi’nde Zor modda 0 altınla önce kahraman ve boru gösteriliyor. Bir kule satın alınabildiğinde inşa adımı açılıyor. Altın eşiğini birim testiyle kontrol ettim. Telefon testinde sonraki adım için test altını verdim. Normal’de Tesla, Zor’da Top Burcu seçilince ok ve metin seçimi izledi. Başlangıç ekonomisi değişmedi. |
| 4 · Uçuş rotası · `10d0d1ff` | Uçuş yolunun her parçası menzil ve kör noktayla karşılaştırılıyor. Kısa kesişimlere de işaret geliyor. i08 dalga 12’de arsa 20 Okçu ve 23 Tesla, i09 dalga 11’de arsa 15 Balista doğrulandı. Yalnızca hava hedeflerine saldırabilen kuleler kapsama gösteriyor. |
| 5 · Zor kartı · `75642a9c` | Kart ve simülasyon aynı hesaplamayı kullanıyor. i23’te 1,1881 çarpanı ekranda +%19, diğer 54 adada 1,09 çarpanı +%9 olarak gösteriliyor. |
| 6 · Meydan okumalar · `384aef87` | 55 güncel ada kimliğine 30 farklı ikili dağıtıldı. Önceki kayıtla yapılan testte ada rozetleri, genel rozetler, ustalık ve mevcut yıldız bakiyesi korundu. Yeni görevlerin rozetleri kazanılmadan verilmedi. |

**Kayıt sınırı** — Cihaz kalıcı depoyu ve oturum deposunu birlikte engellerse yalnızca bellekteki kopya kalır. Başarılı denemeden önce sekme kapatılırsa kurtarma garantisi yok. Türkçe ve İngilizce telefon testlerinde kayıt düğmesiyle ilerleme kurtarıldı.

## Faz 2

1. **Uçuş rotasındaki boşluklar** — İlk on adanın rota önizlemesinde soluk kanatlar açık alanı, mavi noktalı kanatlar mevcut savunmayı, altın artı işaretli kanatlar seçimin eklediği alanı gösterir. Kule kademesi, uzmanlık ve menzil etkileri hesaba katılır. Örtüşen alan yeni kapsama sayılmaz. İşaretler menzili gösterir, düşmanın durdurulacağını garanti etmez. Kule menüsü yolu örtebildiği için sonuç bilgi kartında da yazıyor.
2. **Yenilgiden sonra tek taktik** — Kart, `enemyLeaked` olaylarında en fazla can kaybettiren türü seçer. Kilitli veya yasaklı kule önermez. Sonsuz modun rekor kartı korunur. i03 dalga 11’de testi hızlandırmak için canı 6 yaptım. İki dilde de art arda iki denemede 6 Gök Süzücüsü, 6 can kaybı ve Okçu önerisi görüldü. Sayaç ikinci denemede sıfırlandı. Karşılaştırma 6 ve 6 olarak kaydedildi. Önerinin oyuncu performansına etkisi henüz ölçülmedi.
3. **Adaya özel ikinci zafer** — İlk zaferden sonra i02’de Top ve Havan kullanmadan kalabalık kontrolü, i03’te Ayaz olmadan geçit savunması, i04’te Tesla olmadan hava savunması öne çıkıyor. Kart kazanılmamış ilk rozeti öneriyor. Oyuncu başka kural seçince ipucu değişiyor. İki kuralı ayrı ayrı veya birlikte seçme özgürlüğü korundu.

## Test kanıtları

Hermes’te ağır işlemleri `sky-heavy` altında sırayla çalıştırdım. Test ortamında Node 22, happy-dom, Pillow ve NumPy kullanıldı. İlk çalıştırmada eksik Python bağımlılıkları nedeniyle atlanan 21 kontrol, kurulumdan sonra yeniden koşuldu. Test edilen 1.343 kaynak, test, betik ve yapılandırma dosyasının SHA-256 değerlerini dal ile karşılaştırdım. Tümü eşleşti.

| Kontrol | Sonuç |
| --- | --- |
| TypeScript ve ESLint | Geçti |
| Faz 1 Vitest | 242 dosya, 2.906 geçti, 2 beklenen hata, 0 atlandı |
| Son Vitest | 243 dosya, 2.912 geçti, 2 beklenen hata, 0 atlandı |
| `sim:balance` | Greedy 71/71, zayıf bot 6/71 |
| `sim:difficulty` | Kolay, Normal, Zor sırasıyla kampanya botu 55, 55, 23 ada kazandı. Zayıf bot 43, 5, 3 ve donanımsız bot 53, 6, 0 adayı geçti. |
| `sim:items` | Normal’de eşya kuşağıyla iki profilde 55/55. Seçili kuşakla zayıf bot Normal’de 5’ten 14’e, kampanya botu Zor’da 23’ten 40’a çıktı. |
| Web ve masaüstü | İki Vite derlemesi de geçti. Tam hikâye WebP sayısı webde 0, masaüstünde 37. Bu ilk derlemedeki büyük paket uyarıları [son turda giderildi](codex-qa-son-kontroller.md). |

Başlangıç, Faz 1 ve son sürüm için aynı sonucu veren simülasyon günlüklerinin SHA-256 değerleri aşağıda.

| Günlük | SHA-256 |
| --- | --- |
| Denge | `831338c972a33ac7cc5720aa8e637a98918758eac17f7fccd9962d57717ae9ca` |
| Zorluk | `fd299ef9760cf84a5898aa047ed39c4b773cdedcce5422f7c999b30f2a946f14` |
| Eşya | `6de38c588e96a41ff96c9a65df31deed27808b888b26c6467d7e791218e45d22` |

**Görev testi** — `node --import tsx scripts/qaChallengeSweep.ts` her adanın iki kuralını ayrı koşuyor. Normal zorluk, 20. seviye kahraman, 165 yıldızlık atölye bütçesi, eşya yok. 109 koşuda Bran, yalnızca i03 Çözülme’de Wren kullanıldı. Bran’ın sabit dizilimi bu kuralda kaybetti. Wren aynı dizilimle 10 canla bitirdi. İlk zaferden hemen sonra veya iki kural aynı anda açıkken kazanılabilirlik bu testin dışında.

**İlk tarama** — i44 ve i48’de İnce Kese, i53’te Durgun Hava yalnızca bir canla tamamlandı. [Son taramada](codex-son/gorevler.csv) üç görev değişti. Yeni görevlerde sırasıyla 7, 10 ve 4 can kaldı.

## Telefon görüntüleri

Chromium dokunma emülasyonu, 844×390, tek tarayıcı. İki ayrı çalıştırmada `python3 qa/withPreview.py --port=4693 node qa/qaFixes.mjs --workers=1` ve aynı komutla `qa/qaPilots.mjs` kullanıldı. Bu ilk görüntülerde i03’te açık inşa menüsü dalga etiketinin bir kısmını örtüyordu. [Düzeltilmiş menüyü aç](codex-son/tr-844-ring.jpg).

| Sahne | Türkçe | İngilizce |
| --- | --- | --- |
| Yayla Hisarı · ilk kadraj | [TR](codex-qa/tr-i03-before.jpg) | [EN](codex-qa/en-i03-before.jpg) |
| Yayla Hisarı · arsa 10 | [TR](codex-qa/tr-i03-ring.jpg) | [EN](codex-qa/en-i03-ring.jpg) |
| Zümrüt Basamaklar · ilk kadraj | [TR](codex-qa/tr-i04-before.jpg) | [EN](codex-qa/en-i04-before.jpg) |
| Zümrüt Basamaklar · arsa 10 | [TR](codex-qa/tr-i04-ring.jpg) | [EN](codex-qa/en-i04-ring.jpg) |
| Zor · 0 altın ve kahraman | [TR](codex-qa/tr-hard-hero.jpg) | [EN](codex-qa/en-hard-hero.jpg) |
| Zor · boru | [TR](codex-qa/tr-hard-horn.jpg) | [EN](codex-qa/en-hard-horn.jpg) |
| Zor · yeterli altınla inşa | [TR](codex-qa/tr-hard-build.jpg) | [EN](codex-qa/en-hard-build.jpg) |
| Zor · Top Burcu seçimi | [TR](codex-qa/tr-hard-cannon.jpg) | [EN](codex-qa/en-hard-cannon.jpg) |
| Normal · Tesla seçimi | [TR](codex-qa/tr-normal-tesla.jpg) | [EN](codex-qa/en-normal-tesla.jpg) |
| Kayıt bekliyor | [TR](codex-qa/tr-save-pending.jpg) | [EN](codex-qa/en-save-pending.jpg) |
| 5. dalga · mevcut hava savunması | [TR](codex-qa/tr-air-current.jpg) | [EN](codex-qa/en-air-current.jpg) |
| 5. dalga · Okçu önizlemesi | [TR](codex-qa/tr-air-added.jpg) | [EN](codex-qa/en-air-added.jpg) |
| 11. dalga · ilk yenilgi | [TR](codex-qa/tr-defeat-1.jpg) | [EN](codex-qa/en-defeat-1.jpg) |
| 11. dalga · tekrar | [TR](codex-qa/tr-defeat-2.jpg) | [EN](codex-qa/en-defeat-2.jpg) |
| İkiz Köprü Adacığı · Sessiz Toplar | [TR](codex-qa/tr-i02-rematch.jpg) | [EN](codex-qa/en-i02-rematch.jpg) |
| Yayla Hisarı · Çözülme | [TR](codex-qa/tr-i03-rematch.jpg) | [EN](codex-qa/en-i03-rematch.jpg) |
| Zümrüt Basamaklar · Durgun Hava | [TR](codex-qa/tr-i04-rematch.jpg) | [EN](codex-qa/en-i04-rematch.jpg) |

## Açık doğrulamalar ve sonraki pilotlar

Fiziksel telefon ve Steam istemcisi bu çalışmaya dahil değildi. İlk hava dalgasından önce ek kapsama sağlayan arsayı yardımsız bulma hedefi 10 yeni oyuncuda en az 8 kişi. Bu deney ve ikinci denemede taktiğin etkisi gerçek oyuncularla ölçülmeli.

Bu dört pilot sonraki çalışmada uygulandı. [Sonuçları ve oyun içi görüntüleri aç](codex-qa-pilots-4-7.md). Aşağıdaki tablo ilk planı gösteriyor.

| Pilot | İlk deneme ve başarı ölçüsü | Görsel ihtiyacı |
| --- | --- | --- |
| 4 · Kum Ejderi | i54 dalga 22’de üç zırh pulu ve yarı can çentiği. Deri değişiminde geri gelen halka gösterilsin. Pul sayısı canlı halkalarla eşleşsin. Yeni düşman kartı çubuğu kapatmasın. | Mevcut çubuğun üzerine üç pul ve çentik kodla çizilebilir. |
| 5 · Hasar sayıları | i31 ve i38’de etiketler iki satıra ayrılsın. Elebaşı ve direnç bilgisi öncelikli olsun. Aynı tekrarda çakışmalar en az %80 azalsın. Toplam hasar ve sonuç değişmesin. | Mevcut sayı ve direnç işaretleri kullanılabilir. |
| 6 · Kayıpsız seri | Üç kayıpsız dalgadan sonra l1c’de çiçekler, i09’da sancaklar o koşu boyunca kalsın. Beş oyuncudan dördü değişimi fark etsin. | Yeni şeffaf çiçek kümeleri ve yükselmiş sancak WebP katmanları. Azaltılmış harekette son kare. |
| 7 · Yıldız görünümleri | 35, 60 ve 90 toplam yıldızda eski oyunculara da otomatik açılış. Harcanabilir yıldız, iade ve savaş özellikleri değişmesin. | Yeni sancak, kale çatısı, zafer mührü ve bunların küçük önizlemeleri. |

Bu plan için video gerekmiyor. Flow veya Omni kredisi harcanmadı.
