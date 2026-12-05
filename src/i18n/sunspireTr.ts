// [codex-ch6-isles] Data-table translations follow the existing DATA_TR lookup.
const beats = ['Güney Gözcüleri', 'Pirinç Kalkanlar', 'Çarklardaki Kum', 'Yüksek Yelkenler', 'Sessiz Bir Dev',
  'İki Toz Bulutu', 'Kervan Muhafızı', 'Kumulların Altında', 'Sıcak Taşlar', 'Gökteki Yük',
  'Kayan Kumlar', 'Örtülü Aynalar', 'İkinci Çan', 'Taş Alayı', 'Öğle Kanatları',
  'Uzun Gölgeler', 'Su Kervanı', 'Serap Nöbeti', 'Son Alize', 'Tapınak Közleri', 'Güneşe Hücum'];
const waves = (count: number) => [...beats.slice(0, count - 1), 'Gün Batımına Kadar Dayan'];

export const SUNSPIRE_ISLANDS_TR = {
  i46: { name: 'Yelken İskelesi', subtitle: 'Kervan iskelesini güvene al. Kıvrımlı yol, Güneş Merceği’nin ışınını hedefte tutmasına zaman kazandırır.', waves: waves(18) },
  i47: { name: 'Rüzgâr Oyuğu Basamakları', subtitle: 'İki merdiven kapısını gözetle. Rüzgârın oyduğu çanaklar birlikleri iç kaleye getirir.', waves: waves(18) },
  i48: { name: 'Üç Kuyu Vahası', subtitle: 'Kuyulara üç kervan yaklaşıyor. Dış kapıları bırakmadan ortak su kemeri yolunu savun.', waves: waves(19) },
  i49: { name: 'Ayna Kavşağı', subtitle: 'Kesişen yolu iki kez gören kuleler kur. Aynaların arasındaki son dönüşü açık bırakma.', waves: waves(19) },
  i50: { name: 'Kervan Tacı', subtitle: 'Yelkenli arabalar yük indirirken avlunun iki yanını tut. İç kıvrım son savunma hattın.', waves: waves(20) },
  i51: { name: 'Asma Sarnıç', subtitle: 'Sarnıç kapısını gözetle. Geniş su avlusunu dolanan yolu iç kaleye kadar savun.', waves: waves(20) },
  i52: { name: 'İğne Rüzgârı Sırtı', subtitle: 'Sivri kayaların çevresindeki uzun dolambaçta savunmanı yay. Yelkenlerin gölgesindeki dönüşleri kullan.', waves: waves(21) },
  i53: { name: 'Şafak Camhanesi', subtitle: 'Sıcak cam yollarına gelen iki kolu durdur. Son mercek soğuyana dek ocağı savun.', waves: waves(21) },
  i54: { name: 'Güneş Kulesi Tapınağı', subtitle: 'Üç tören kapısını ve tapınağın uzun yaklaşımını tut. Güneş avlusunda savunmanı son kez kur.', waves: waves(22) },
};
