/**
 * The full story (Steam / desktop build only; loaded by `loadFullStory.ts`).
 *
 * Storyline: docs/story-bible.md ("The Borrowed Sun", owner-approved 2026-12-06). Written so far:
 * the Prologue (l1c), Chapter 1 (i01–i09) and Chapter 2 (i10–i15, i25, i26, i16). Islands without an entry show their short beats.
 *
 *   islands: {
 *     i01: {
 *       intro: [
 *         { speaker: 'pell', text: { en: '…', tr: '…' } },
 *         { text: { en: '…', tr: '…' }, art: '/art2d/story-full/i01-intro-2.webp' },
 *       ],
 *       outro: [ … ],
 *     },
 *   },
 *
 * Up to 8 beats per part (`FULL_MAX_BEATS`), shown one page at a time. Paintings go under
 * `public/art2d/story-full/`, which only the desktop build keeps (vite.config.ts strips it elsewhere).
 * Names stay as in the game; titles are translated (Warden Pell → Muhafız Pell). See docs/story-tiers.md.
 */
import type { FullStoryData } from '../fullStory.ts';

const hero = (id: string): string => `/art2d/heroes/${id}/portrait.webp`;

export const FULL_STORY: FullStoryData = {
  version: 'skyhold-full-story-v0',
  cast: {
    pell: { name: { en: 'Warden Pell', tr: 'Muhafız Pell' }, portrait: '/art2d/ui/portrait-pell.webp' },
    bran: { name: { en: 'Bran', tr: 'Bran' }, portrait: hero('bran') },
    wren: { name: { en: 'Wren', tr: 'Wren' }, portrait: hero('wren') },
    mira: { name: { en: 'Mira', tr: 'Mira' }, portrait: hero('mira') },
    tobb: { name: { en: 'Tobb', tr: 'Tobb' }, portrait: hero('tobb') },
    sela: { name: { en: 'Sela', tr: 'Sela' }, portrait: hero('sela') },
    odo: { name: { en: 'Odo the Miller', tr: 'Değirmenci Odo' } },
    fen: { name: { en: 'Granny Fen', tr: 'Fen Nine' } },
    quill: { name: { en: 'Harbormaster Quill', tr: 'Liman Reisi Quill' } },
    hale: { name: { en: 'Captain Hale', tr: 'Yüzbaşı Hale' } },
    tamsin: { name: { en: 'Tamsin', tr: 'Tamsin' } },
    rook: { name: { en: 'Keeper Rook', tr: 'Fenerci Rook' } },
    moss: { name: { en: 'Sergeant Moss', tr: 'Çavuş Moss' } },
    corwin: { name: { en: 'Lord Marshal Corwin', tr: 'Mareşal Corwin' } },
    ilse: { name: { en: 'Ilse the Chart-Keeper', tr: 'Harita Ustası Ilse' } },
    orla: { name: { en: 'Keeper Orla', tr: 'Gözlemci Orla' } },
    juno: { name: { en: 'Juno the Lift-Tender', tr: 'Asansörcü Juno' } },
    herald: { name: { en: 'The Ashen Herald', tr: 'Kül Habercisi' } },
  },
  islands: {
    // ---- Prologue -------------------------------------------------------------------------------
    l1c: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Two caves woke in the hills last night. I counted their torches until dawn. There were more of them than we have archers.',
          tr: 'Dün gece tepelerde iki mağara uyandı. Meşalelerini şafağa kadar saydım. Okçularımızdan fazlaydılar.',
        } },
        { speaker: 'bran', text: {
          en: 'Odo is still loading flour onto his cart, Pell. Shall I send him inside?',
          tr: 'Odo hâlâ arabasına un yüklüyor, Pell. İçeri göndereyim mi?',
        } },
        { speaker: 'pell', text: {
          en: 'Tell him the flour can wait until supper. Then come back. I need your shield on the road.',
          tr: 'Söyle ona, un akşam yemeğine kadar bekleyebilir. Sonra geri gel. Kalkanın yolda lazım.',
        } },
        { speaker: 'pell', focus: [0.45, 0.6], text: {
          en: 'Both trails twist down to the same road. Hold the bends and they cannot slip past.',
          tr: 'İki patika da aynı yola iner. Kıvrımları tutarsak yanımızdan sızamazlar.',
        } },
        { speaker: 'bran', text: {
          en: 'The stone rings are swept and ready. Archers first?',
          tr: 'Taş halkalar süpürüldü, hazır. Önce okçular mı?',
        } },
        { speaker: 'pell', focus: [0.85, 0.55], text: {
          en: 'Archers first, then whatever the gold allows. Our keep is the last door before the mill. Stand fast.',
          tr: 'Önce okçular, sonra altın neye yeterse. Kalemiz değirmenden önceki son kapı. Sağlam dur.',
        } },
      ],
      outro: [
        { speaker: 'odo', focus: [0.87, 0.24], text: {
          en: 'The caves have gone quiet! I am putting the sails back up, Pell. Fresh bread for everyone tonight!',
          tr: 'Mağaralar sustu! Kanatları yeniden açıyorum, Pell. Bu akşam herkese taze ekmek var!',
        } },
        { speaker: 'bran', text: {
          en: 'Those were no ordinary bandits. Their eyes were pale, like candles behind fog.',
          tr: 'Bunlar sıradan haydut değildi. Gözleri soluktu, sisin ardında yanan mumlar gibi.',
        } },
        { speaker: 'pell', focus: [0.15, 0.45], text: {
          en: 'And they came from somewhere. Sunlit Meadow sent no word this morning. Fetch the chart, Bran. We sail at first light.',
          tr: 'Bir yerden de geldiler. Güneşli Çayır bu sabah haber yollamadı. Haritayı getir, Bran. Şafakla yola çıkıyoruz.',
        } },
      ],
    },

    // ---- Chapter 1: Sunlit Meadows --------------------------------------------------------------
    i01: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Wildflowers, bees, one little cottage. Fen has kept hives on this meadow for sixty years. Today her door is barred.',
          tr: 'Kır çiçekleri, arılar, küçük bir kulübe. Fen altmış yıldır bu çayırda kovan besliyor. Bugün kapısı sürgülü.',
        } },
        { speaker: 'fen', text: {
          en: 'Warden! They came out of the fog with pale eyes, and the bees would not go near them. Then they went back for more of their friends.',
          tr: 'Muhafız! Sisin içinden soluk gözlerle çıktılar, arılar yanlarına bile yaklaşmadı. Sonra arkadaşlarını getirmeye geri döndüler.',
        } },
        { speaker: 'bran', text: {
          en: 'Some of them carry green lanterns on poles, Pell. Look, behind the hedge.',
          tr: 'Bazıları sırıklarda yeşil fenerler taşıyor, Pell. Bak, çitin arkasında.',
        } },
        { speaker: 'pell', text: {
          en: 'Menders. Their lanterns knit the wounds of every raider around them. Strike the lanterns first, or we will be fighting the same brutes all day.',
          tr: 'Şifacılar. Fenerleri çevrelerindeki her akıncının yarasını kapatır. Önce fenerleri vur, yoksa bütün gün aynı zorbalarla uğraşırız.',
        } },
      ],
      outro: [
        { speaker: 'fen', text: {
          en: 'My bees are humming again. Take a jar of honey, Warden. Take two. That iron giant shook every hive on the hill.',
          tr: 'Arılarım yeniden vızıldıyor. Bir kavanoz bal al, Muhafız. İki al. O demir dev tepedeki bütün kovanları salladı.',
        } },
        { speaker: 'bran', text: {
          en: 'That thing was built, not born. Rivets, plates, and a crown stamped on its chest. Our crown.',
          tr: 'O şey doğmamış, yapılmış. Perçinler, plakalar, göğsünde de bir taç damgası. Bizim tacımız.',
        } },
        { speaker: 'pell', text: {
          en: 'The old Skyhold crest. Nobody has forged that in a hundred years. We will ask about it at the harbor.',
          tr: 'Eski Skyhold arması. Yüz yıldır kimse onu dövmedi. Limanda soralım.',
        } },
      ],
    },
    i02: {
      intro: [
        { speaker: 'quill', text: {
          en: 'Two bridges, one channel, and a whole fleet of raiders sailing up it. Warden, you picked a fine morning to visit.',
          tr: 'İki köprü, bir kanal ve kanaldan yukarı süzülen koca bir akıncı filosu. Muhafız, ziyaret için ne güzel bir sabah seçmişsin.',
        } },
        { speaker: 'wren', text: {
          en: 'Fine morning for target practice, you mean. Hello! I am Wren. I watched you clear the meadow from the top of the mast.',
          tr: 'Atış talimi için güzel bir sabah demek istiyorsun. Merhaba! Ben Wren. Çayırı temizlemenizi direğin tepesinden izledim.',
        } },
        { speaker: 'pell', text: {
          en: 'A sky ranger. Can you hit a gull from the bridge?',
          tr: 'Bir gök korucusu. Köprüden bir martıyı vurabilir misin?',
        } },
        { speaker: 'wren', text: {
          en: 'I can hit the gull’s left eye. Put me where the flyers cross, and watch the glowing ones. Strike them and they burst into little embers that keep running.',
          tr: 'Martının sol gözünü vururum. Beni uçanların geçtiği yere koy. Bir de parlayanlara dikkat: vurunca küçük korlara bölünüp koşmaya devam ediyorlar.',
        } },
      ],
      outro: [
        { speaker: 'quill', text: {
          en: 'Not one boat sunk. I will write that in the harbor book in red ink.',
          tr: 'Tek bir tekne batmadı. Bunu liman defterine kırmızı mürekkeple yazacağım.',
        } },
        { speaker: 'wren', text: {
          en: 'Their sails came from the north, Pell, past the snow line. The highland keep should have seen them first. Why didn’t it ring the alarm?',
          tr: 'Yelkenleri kuzeyden geldi, Pell, kar çizgisinin ötesinden. Yayla hisarı onları ilk görmeliydi. Neden alarm vermedi?',
        } },
        { speaker: 'pell', text: {
          en: 'Then that is where we go next. Pack warm, Wren. You are coming with us.',
          tr: 'O zaman sıradaki durağımız orası. Kalın giyin, Wren. Bizimle geliyorsun.',
        } },
      ],
    },
    i03: {
      intro: [
        { speaker: 'hale', text: {
          en: 'Warden Pell? Thank the winds. We have been under siege for nine days. The alarm horn froze on the first night.',
          tr: 'Muhafız Pell? Rüzgârlara şükür. Dokuz gündür kuşatma altındayız. Alarm borusu ilk gece dondu.',
        } },
        { speaker: 'bran', text: {
          en: 'Nine days, and they still have not tired?',
          tr: 'Dokuz gün, ve hâlâ yorulmadılar mı?',
        } },
        { speaker: 'hale', text: {
          en: 'They have iron giants. Four of them came up the spiral in nine days. Every time one gets close, our towers stutter and go quiet.',
          tr: 'Demir devleri var. Dokuz günde dördü sarmaldan yukarı çıktı. Biri her yaklaştığında kulelerimiz tekliyor ve susuyor.',
        } },
        { speaker: 'pell', text: {
          en: 'A giant jams the towers near it. Spread yours along the spiral, so no single giant can silence them all. It will be a long day.',
          tr: 'Bir dev yakınındaki kuleleri susturur. Seninkileri sarmal boyunca dağıt ki tek bir dev hepsini susturamasın. Uzun bir gün olacak.',
        } },
      ],
      outro: [
        { speaker: 'hale', text: {
          en: 'The gates are ours again. I owe you a debt I cannot pay, Warden. But I can tell you something.',
          tr: 'Kapılar yeniden bizim. Sana ödeyemeyeceğim bir borcum var, Muhafız. Ama sana bir şey söyleyebilirim.',
        } },
        { speaker: 'hale', text: {
          en: 'On the ninth night a rider in grey came to the edge of their camp. He never fought. He only pointed at the sun and laughed.',
          tr: 'Dokuzuncu gece kampın kenarına griler içinde bir atlı geldi. Hiç savaşmadı. Yalnızca güneşi gösterip güldü.',
        } },
        { speaker: 'wren', text: {
          en: 'Charming. Which way did he ride?',
          tr: 'Ne hoş. Hangi yöne gitti?',
        } },
        { speaker: 'hale', text: {
          en: 'South, toward the crystal groves. The terraces there glow at night. Or they used to.',
          tr: 'Güneye, kristal korulara doğru. Oradaki teraslar geceleri ışıldar. Ya da eskiden ışıldardı.',
        } },
      ],
    },
    i04: {
      intro: [
        { speaker: 'wren', text: {
          en: 'Rope bridges, moss, crystals the size of houses… and someone is arguing with a crystal.',
          tr: 'Halat köprüler, yosun, ev büyüklüğünde kristaller… ve biri bir kristalle tartışıyor.',
        } },
        { speaker: 'mira', text: {
          en: 'I am not arguing. I am measuring. This grove is giving off a third less light than it did last spring. That should not be possible.',
          tr: 'Tartışmıyorum. Ölçüyorum. Bu koru geçen bahara göre üçte bir daha az ışık veriyor. Bu imkânsız olmalı.',
        } },
        { speaker: 'pell', text: {
          en: 'You are a long way from the academy, young lady.',
          tr: 'Akademiden epey uzaktasın, genç hanım.',
        } },
        { speaker: 'mira', text: {
          en: 'Mira Emberwisp, ember mage, second year. The academy is not interested in dim crystals. Apparently raiders are, because here they come.',
          tr: 'Mira Emberwisp, kor büyücüsü, ikinci sınıf. Akademi sönükleşen kristallerle ilgilenmiyor. Akıncılar ilgileniyor anlaşılan, çünkü işte geliyorlar.',
        } },
        { speaker: 'mira', text: {
          en: 'They bunch up on the stepping stones. One good blast where the terraces narrow will catch a whole crowd.',
          tr: 'Basamak taşlarında yığılıyorlar. Terasların daraldığı yere tek bir güçlü patlama koca bir kalabalığı yakalar.',
        } },
      ],
      outro: [
        { speaker: 'mira', text: {
          en: 'Did you see? When my embers flared, the raiders flinched. Not from the heat. From the light.',
          tr: 'Gördünüz mü? Korlarım parladığında akıncılar irkildi. Sıcaktan değil. Işıktan.',
        } },
        { speaker: 'pell', text: {
          en: 'Pale eyes, dim crystals, and a grey rider laughing at the sun. Come with us, Mira. You ask the right questions.',
          tr: 'Soluk gözler, sönen kristaller ve güneşe gülen gri bir atlı. Bizimle gel, Mira. Doğru soruları soruyorsun.',
        } },
        { speaker: 'mira', text: {
          en: 'Only if I can bring my notebooks. All eleven of them.',
          tr: 'Defterlerimi getirebilirsem. On birini de.',
        } },
      ],
    },
    i05: {
      intro: [
        { speaker: 'tamsin', text: {
          en: 'Harvest week, and they come now! Every windmill on the hill is full of grain. If they reach the barns, the whole island goes hungry this winter.',
          tr: 'Hasat haftası, ve şimdi mi geliyorlar! Tepedeki her değirmen tahılla dolu. Ambarlara ulaşırlarsa bütün ada bu kış aç kalır.',
        } },
        { speaker: 'bran', text: {
          en: 'Odo would never forgive us. Where does the road run?',
          tr: 'Odo bizi asla affetmez. Yol nereden geçiyor?',
        } },
        { speaker: 'tamsin', text: {
          en: 'Two hairpins, back and forth through the wheat. And the crows are on their side this year. Whole clouds of them.',
          tr: 'Buğdayın içinden bir o yana bir bu yana iki firkete. Kargalar da bu yıl onların tarafında. Bulut bulut.',
        } },
        { speaker: 'pell', text: {
          en: 'Towers in the bend of a hairpin reach both lanes of the road. And keep the sky in mind: flocks will cross the fields, and cannons cannot reach them.',
          tr: 'Firketenin dönemecindeki kuleler yolun iki şeridine de yetişir. Gökyüzünü de unutma: tarlaların üstünden sürüler geçecek ve toplar onlara yetişemez.',
        } },
      ],
      outro: [
        { speaker: 'tamsin', text: {
          en: 'Every sack saved! I will send Odo the first flour of the year, with a note that says “from the Warden”.',
          tr: 'Her çuval kurtuldu! Yılın ilk ununu “Muhafız’dan” yazan bir notla Odo’ya yollayacağım.',
        } },
        { speaker: 'wren', text: {
          en: 'Another iron giant, another crown stamped on its chest. Somebody is building those, Pell. Lots of them.',
          tr: 'Bir demir dev daha, göğsünde bir taç daha. Biri bunlardan yapıyor, Pell. Hem de çok.',
        } },
        { speaker: 'mira', text: {
          en: 'There is a lighthouse on the lagoon to the west. If the raiders fear light, I want to see how they behave around one.',
          tr: 'Batıdaki lagünde bir fener var. Akıncılar ışıktan korkuyorsa, bir fenerin yanında nasıl davrandıklarını görmek istiyorum.',
        } },
      ],
    },
    i06: {
      intro: [
        { speaker: 'rook', text: {
          en: 'They have been circling the atoll for three nights. They never come close while the lamp is lit. So last night they cut the oil barge loose.',
          tr: 'Üç gecedir mercan adasının çevresinde dolanıyorlar. Lamba yanarken hiç yaklaşmıyorlar. Dün gece de yağ mavnasının halatını kestiler.',
        } },
        { speaker: 'mira', text: {
          en: 'I knew it. They avoid the beam. Keeper, how much oil do you have left?',
          tr: 'Biliyordum. Işık huzmesinden kaçıyorlar. Fenerci, ne kadar yağın kaldı?',
        } },
        { speaker: 'rook', text: {
          en: 'Enough for tonight. Maybe. They are landing on the beach now, while it is still day.',
          tr: 'Bu geceye yeter. Belki. Şimdi, daha gündüzken kumsala çıkıyorlar.',
        } },
        { speaker: 'pell', text: {
          en: 'Then we hold the shore until the barge is towed back. The road rings the lagoon. They have a long walk, so make every step of it cost them.',
          tr: 'O zaman mavna geri çekilene kadar kıyıyı tutuyoruz. Yol lagünün çevresini dolanıyor. Uzun bir yürüyüşleri var, her adımı onlara pahalıya patlasın.',
        } },
      ],
      outro: [
        { speaker: 'rook', text: {
          en: 'The barge is tied and the lamp is full. She will burn till spring.',
          tr: 'Mavna bağlandı, lamba dolu. Bahara kadar yanar.',
        } },
        { speaker: 'mira', text: {
          en: 'When the beam swept the beach, the last raiders did not run. They faded, like frost on a warm window. Pell, they are made of shadow.',
          tr: 'Huzme kumsalı taradığında son akıncılar kaçmadı. Silindiler, sıcak bir camdaki kırağı gibi. Pell, bunlar gölgeden yapılmış.',
        } },
        { speaker: 'pell', text: {
          en: 'Gloam. My grandmother used to tell stories about them, where the light grows thin. I thought they were only stories.',
          tr: 'Gloam. Babaannem ışığın inceldiği yerlerdeki gölgecilerden bahsederdi. Masal sanırdım.',
        } },
      ],
    },
    i07: {
      intro: [
        { speaker: 'wren', text: {
          en: 'Two forts, one chasm, and bridges made of stone so old it is mostly moss. Who keeps all this standing?',
          tr: 'İki kale, bir uçurum ve o kadar eski taştan köprüler ki çoğu yosun. Bütün bunları kim ayakta tutuyor?',
        } },
        { speaker: 'tobb', text: {
          en: 'Me, mostly. And string. Mind the third span, it wobbles. Tobb Gearwright, at your service, if you are here to help and not to complain.',
          tr: 'Çoğunlukla ben. Bir de sicim. Üçüncü kemere dikkat, sallanıyor. Tobb Gearwright, hizmetinizdeyim, şikâyet etmeye değil de yardıma geldiyseniz.',
        } },
        { speaker: 'pell', text: {
          en: 'We are here to help. The raiders are already crossing.',
          tr: 'Yardıma geldik. Akıncılar karşıya geçmeye başladı bile.',
        } },
        { speaker: 'tobb', text: {
          en: 'Of course they are. Look, I cannot fight, but I can make your towers fight better. Oil the gears, tighten the strings. Put me between two of them.',
          tr: 'Tabii ki geçiyorlar. Bak, ben savaşamam, ama kulelerini daha iyi savaştırırım. Dişlileri yağlarım, kirişleri gererim. Beni ikisinin arasına koy.',
        } },
        { speaker: 'bran', text: {
          en: 'The road crosses the chasm more than once. Every bridge is a place to hold them.',
          tr: 'Yol uçurumu birden fazla kez geçiyor. Her köprü onları durdurmak için bir fırsat.',
        } },
      ],
      outro: [
        { speaker: 'tobb', text: {
          en: 'Hm. Not one span broken. That is a first. I suppose I could come along, to keep your towers from falling apart.',
          tr: 'Hım. Tek bir kemer kırılmadı. Bu bir ilk. Sanırım ben de gelebilirim, kuleleriniz dağılmasın diye.',
        } },
        { speaker: 'tobb', text: {
          en: 'And I want a look at those iron giants. Whoever riveted them knew old Skyhold work. My great-grandfather’s kind of work.',
          tr: 'Bir de o demir devlere bakmak istiyorum. Onları perçinleyen kişi eski Skyhold işçiliğini biliyormuş. Büyük dedemin işçiliği.',
        } },
        { speaker: 'pell', text: {
          en: 'Then you will want to see the sunken bastion. The old armories were there, before the sea came in.',
          tr: 'O zaman batık burcu görmek isteyeceksin. Deniz basmadan önce eski cephanelikler oradaydı.',
        } },
      ],
    },
    i08: {
      intro: [
        { speaker: 'moss', text: {
          en: 'Watch your step, Warden. Half this bastion is under the tide. The other half is where the raiders are digging.',
          tr: 'Adımına dikkat et, Muhafız. Bu burcun yarısı gelgitin altında. Öbür yarısı da akıncıların kazdığı yer.',
        } },
        { speaker: 'tobb', text: {
          en: 'Digging for the old armory. There are war engines down there. Plates, rivets, crown stamps. Somebody has been bringing them back up.',
          tr: 'Eski cephaneliği kazıyorlar. Aşağıda savaş makineleri var. Plakalar, perçinler, taç damgaları. Biri onları yukarı çıkarıyor.',
        } },
        { speaker: 'moss', text: {
          en: 'If they get past the moat, the inner keep falls. We have torches on every wall, but torches will not stop an iron giant.',
          tr: 'Hendeği geçerlerse iç kale düşer. Her duvarda meşalelerimiz var ama meşale bir demir devi durdurmaz.',
        } },
        { speaker: 'pell', text: {
          en: 'No, but we will. Hold the moat road, and keep some gold in hand. The giants will come more than once.',
          tr: 'Durdurmaz, ama biz durdururuz. Hendek yolunu tut, elinde biraz altın tut. Devler birden fazla kez gelecek.',
        } },
      ],
      outro: [
        { speaker: 'moss', text: {
          en: 'The keep still stands. First time in a month I can say that.',
          tr: 'İç kale hâlâ ayakta. Bir aydır ilk kez bunu söyleyebiliyorum.',
        } },
        { speaker: 'tobb', text: {
          en: 'I found the armory door. Pell, the lock was opened from the inside, with a key. A crown key.',
          tr: 'Cephanelik kapısını buldum. Pell, kilit içeriden açılmış, anahtarla. Taçlı bir anahtarla.',
        } },
        { speaker: 'pell', text: {
          en: 'Only the Grand Skyhold council holds those keys. We go to the capital. Whatever is happening, they must know.',
          tr: 'O anahtarlar yalnızca Büyük Skyhold konseyinde durur. Başkente gidiyoruz. Her ne oluyorsa, onların bilmesi gerek.',
        } },
      ],
    },
    i09: {
      intro: [
        { speaker: 'corwin', text: {
          en: 'Warden Pell, of the frontier mill? The council is not sitting. Half of them have fled to their summer isles.',
          tr: 'Sınır değirmeninin Muhafızı Pell mi? Konsey toplanmıyor. Yarısı yazlık adalarına kaçtı.',
        } },
        { speaker: 'pell', text: {
          en: 'Then you will listen, Lord Marshal. Someone is opening the old armories with a crown key and sending iron giants against every island we pass.',
          tr: 'O zaman sen dinleyeceksin, Mareşal. Biri eski cephanelikleri taçlı bir anahtarla açıyor ve geçtiğimiz her adaya demir devler yolluyor.',
        } },
        { speaker: 'corwin', text: {
          en: 'I know. Look below the walls. Grey banners, from every gate at once. They have come for the capital itself.',
          tr: 'Biliyorum. Surların altına bak. Gri sancaklar, bütün kapılardan birden. Başkentin kendisi için geldiler.',
        } },
        { speaker: 'mira', text: {
          en: 'There is a figure on the far tower, in grey ash. He is not fighting. He is watching us.',
          tr: 'Uzaktaki kulede, gri küller içinde biri var. Savaşmıyor. Bizi izliyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Let him watch. This is the longest road we have held, and it will bring more than one giant. Build wide, and keep building.',
          tr: 'Bıraksın izlesin. Bu, tuttuğumuz en uzun yol ve birden fazla dev getirecek. Geniş kur, kurmaya da devam et.',
        } },
      ],
      outro: [
        { speaker: 'herald', text: {
          en: 'Well held, Warden of the mill. But the sun you fight under was only lent to you. Its owner wants it back.',
          tr: 'İyi dayandın, değirmenin Muhafızı. Ama altında savaştığın güneş size yalnızca ödünç verildi. Sahibi onu geri istiyor.',
        } },
        { speaker: 'bran', text: {
          en: 'He is gone. Into the fog, like the others. Pell, what did he mean, lent?',
          tr: 'Gitti. Ötekiler gibi sise karıştı. Pell, ne demek istedi, ödünç mü?',
        } },
        { speaker: 'corwin', text: {
          en: 'I do not know. But news came while you fought. The storm towers in the north have gone silent, one by one.',
          tr: 'Bilmiyorum. Ama siz savaşırken haber geldi. Kuzeydeki fırtına kuleleri birer birer sustu.',
        } },
        { speaker: 'pell', text: {
          en: 'Then that is our next road. Wren, Mira, Tobb, Bran: rest tonight. Tomorrow we sail into the weather.',
          tr: 'O zaman sıradaki yolumuz orası. Wren, Mira, Tobb, Bran: bu gece dinlenin. Yarın fırtınanın içine yelken açıyoruz.',
        } },
      ],
    },

    // ---- Chapter 2: Stormcrown Reach ---------------------------------------------------------
    i10: {
      intro: [
        { speaker: 'pell', text: {
          en: 'North at last. The sky here is the colour of a bruise, and it is not even noon.',
          tr: 'Sonunda kuzeydeyiz. Gökyüzü çürük rengi, daha öğlen bile olmadı.',
        } },
        { speaker: 'sela', text: {
          en: 'It will rain at noon, hail at one and snow by supper. None of it is the season for it. I am Sela. I read the weather, and the weather is lying.',
          tr: 'Öğlen yağmur, saat birde dolu, akşam yemeğinde kar yağacak. Hiçbiri mevsimi değil. Ben Sela. Havayı okurum. Hava da yalan söylüyor.',
        } },
        { speaker: 'bran', text: {
          en: 'Two columns of raiders on the terraces, Pell. They will meet at the crossroads.',
          tr: 'Teraslarda iki akıncı kolu var, Pell. Kavşakta buluşacaklar.',
        } },
        { speaker: 'sela', text: {
          en: 'Some carry shimmering shields for the raiders around them. Others dig under the road. You cannot touch a burrower underground, so strike it when it surfaces.',
          tr: 'Bazıları çevresindekilere parıldayan kalkanlar taşıyor. Bazıları da yolun altını kazıyor. Kazıcıya toprak altındayken dokunamazsın, yüzeye çıktığında vur.',
        } },
        { speaker: 'pell', text: {
          en: 'Split our guard, or hold the place where they meet? Towers at the merge reach both roads. Hold it, and catch whatever slips past.',
          tr: 'Savunmayı mı bölelim, buluştukları yeri mi tutalım? Kavşaktaki kuleler iki yola da yetişir. Orayı tut, kaçanı da yakala.',
        } },
      ],
      outro: [
        { speaker: 'sela', text: {
          en: 'The wind just turned three times in one breath. Something in the north is pulling these storms like a bell rope.',
          tr: 'Rüzgâr bir nefeste üç kez döndü. Kuzeyde bir şey bu fırtınaları çan ipi gibi çekiyor.',
        } },
        { speaker: 'wren', text: {
          en: 'Then let us find the hand on the rope.',
          tr: 'O zaman ipi çeken eli bulalım.',
        } },
        { speaker: 'pell', text: {
          en: 'Come with us, Sela. The Galewatch spires keep the old weather charts. If this has happened before, it is written there.',
          tr: 'Bizimle gel, Sela. Rüzgârgözü Kuleleri eski hava haritalarını saklar. Bu daha önce olduysa orada yazılıdır.',
        } },
      ],
    },
    i11: {
      intro: [
        { speaker: 'ilse', text: {
          en: 'Careful on the stairs! I am Ilse, chart-keeper of Galewatch. Every storm for three hundred years is on these shelves. None of them looked like this.',
          tr: 'Merdivenlere dikkat! Ben Ilse, Rüzgârgözü’nün harita ustası. Üç yüz yılın bütün fırtınaları bu raflarda. Hiçbiri buna benzemiyordu.',
        } },
        { speaker: 'mira', text: {
          en: 'May I? These storm tracks all start from the same point. And they move against the wind.',
          tr: 'Bakabilir miyim? Bu fırtına izlerinin hepsi aynı noktadan başlıyor. Üstelik rüzgâra karşı ilerliyorlar.',
        } },
        { speaker: 'ilse', text: {
          en: 'Storms do not do that. And the sky lane above us is full of cloud haulers. Shoot one down and it drops its raiders onto the road.',
          tr: 'Fırtınalar böyle yapmaz. Üstümüzdeki gök yolu da bulut taşıyıcılarıyla dolu. Birini düşürürsen akıncılarını yola bırakır.',
        } },
        { speaker: 'pell', text: {
          en: 'Then the sky lane is half the fight. Keep towers that reach the air along it. And frost cracks the basalt golems’ shells, so give the road some cold.',
          tr: 'O zaman savaşın yarısı gök yolunda. Havaya yetişen kuleleri onun boyunca diz. Ayaz da bazalt golemlerin kabuğunu çatlatır, yola biraz soğuk ver.',
        } },
      ],
      outro: [
        { speaker: 'ilse', text: {
          en: 'I am coming with you. Do not argue, I have the charts.',
          tr: 'Sizinle geliyorum. Tartışmayın, haritalar bende.',
        } },
        { speaker: 'tobb', text: {
          en: 'Nobody was arguing.',
          tr: 'Kimse tartışmıyordu ki.',
        } },
        { speaker: 'ilse', text: {
          en: 'The storm tracks cross over Lanternfall Hollow, then over the citadel at Stormcrown. Whatever is stirring them, it is there.',
          tr: 'Fırtına izleri Fenerdüşü Vadisi’nin üstünden, sonra Fırtınataç Hisarı’nın üstünden geçiyor. Onları her ne karıştırıyorsa, orada.',
        } },
      ],
    },
    i12: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Lanternfall. They say travellers once read by the glow of this valley at midnight.',
          tr: 'Fenerdüşü. Eskiden yolcuların gece yarısı bu vadinin ışığında kitap okuduğu söylenir.',
        } },
        { speaker: 'mira', text: {
          en: 'Now it is dark at noon. Look: raiders with lanterns, but the lanterns give no light. They drink it.',
          tr: 'Şimdi öğlen karanlık. Bakın: fenerli akıncılar, ama fenerleri ışık vermiyor. Işığı içiyor.',
        } },
        { speaker: 'sela', text: {
          en: 'Hexers. When a tower stands close to the road, they stop, raise that lantern and hex the tower silent for a moment.',
          tr: 'Lanetçiler. Bir kule yola yakın durursa durup fenerini kaldırır ve o kuleyi bir süre susturur.',
        } },
        { speaker: 'pell', text: {
          en: 'Then do not crowd the road. Towers set back from the edge are safer, and something must strike the hexers before they choose a target.',
          tr: 'O zaman yolu kuleyle doldurma. Kenardan geride duran kuleler daha güvende. Lanetçiler de hedef seçmeden vurulmalı.',
        } },
      ],
      outro: [
        { speaker: 'mira', text: {
          en: 'I caught one of their lanterns. It is cold. Cold light, Pell. Somebody made these on purpose.',
          tr: 'Fenerlerinden birini yakaladım. Soğuk. Soğuk ışık, Pell. Biri bunları bilerek yapmış.',
        } },
        { speaker: 'ilse', text: {
          en: 'The old records mention cold lanterns once. In the year the first Skyhold was abandoned.',
          tr: 'Eski kayıtlar soğuk fenerlerden bir kez bahseder. İlk Skyhold’un terk edildiği yıl.',
        } },
        { speaker: 'pell', text: {
          en: 'Abandoned… Then the storms are only the beginning. On to Stormcrown.',
          tr: 'Terk edildiği… O zaman fırtınalar yalnızca başlangıç. Fırtınataç’a gidiyoruz.',
        } },
      ],
    },
    i13: {
      intro: [
        { speaker: 'sela', text: {
          en: 'We are in the eye of the storm. Listen. The storm towers are silent. Their weather bells are gone.',
          tr: 'Fırtınanın gözündeyiz. Dinleyin. Fırtına kuleleri sessiz. Hava çanları yok.',
        } },
        { speaker: 'ilse', text: {
          en: 'Those bells keep the storms in their lanes. Without them the weather goes wherever it is pulled.',
          tr: 'O çanlar fırtınaları kendi yollarında tutar. Onlar olmadan hava nereye çekilirse oraya gider.',
        } },
        { speaker: 'wren', text: {
          en: 'Pulled by that, I think. On the spiral. Storm cloud and iron, and there are bells ringing inside its chest.',
          tr: 'Sanırım onu şu çekiyor. Sarmalın üstünde. Fırtına bulutu ve demir, göğsünde de çanlar çalıyor.',
        } },
        { speaker: 'pell', text: {
          en: 'The Herald built a giant out of our weather bells. Wounded, it raises a storm wall over itself and its escort. Near the end it charges and jams our towers. Spread the guard along the spiral.',
          tr: 'Haberci bizim hava çanlarımızdan bir dev yapmış. Yaralanınca kendisinin ve yanındakilerin üstüne bir fırtına duvarı örer. Sona doğru hücum edip kulelerimizi susturur. Savunmayı sarmal boyunca yay.',
        } },
        { speaker: 'bran', text: {
          en: 'And the hares with bells on their harness need an open road to sprint. Block them, and they are only hares.',
          tr: 'Koşumlarında çan taşıyan tavşanlar da hızlanmak için açık yol ister. Önlerini kes, sıradan tavşandan farkları kalmaz.',
        } },
      ],
      outro: [
        { speaker: 'sela', text: {
          en: 'The colossus broke, and the bells spilled out of it. Hear that? Three of them still ring true.',
          tr: 'Dev parçalandı, çanlar içinden döküldü. Duyuyor musunuz? Üçü hâlâ doğru çalıyor.',
        } },
        { speaker: 'tobb', text: {
          en: 'I can hang those three again. The rest were carried south, to the mesa. I can see the drag marks.',
          tr: 'O üçünü yeniden asarım. Kalanlar güneye, yaylaya taşınmış. Sürükleme izlerini görüyorum.',
        } },
        { speaker: 'pell', text: {
          en: 'Then the Herald is moving the storm south. We follow the bells.',
          tr: 'O zaman Haberci fırtınayı güneye taşıyor. Çanların peşinden gidiyoruz.',
        } },
      ],
    },
    i14: {
      intro: [
        { speaker: 'wren', text: {
          en: 'Three gates, one road, and every raider on the mesa heading for the same plaza. At least they are tidy.',
          tr: 'Üç kapı, tek yol. Yayladaki bütün akıncılar aynı meydana gidiyor. En azından düzenliler.',
        } },
        { speaker: 'sela', text: {
          en: 'The stolen bells are here. Hear the pipers? They play to the bells, and the sand rises with every tune.',
          tr: 'Çalınan çanlar burada. Kavalcıları duyuyor musunuz? Çanların başında çalıyorlar, her ezgiyle kum yükseliyor.',
        } },
        { speaker: 'pell', text: {
          en: 'A piper’s last note lifts the frost off every raider near it. Stun it while it plays, or wait for the tune to end before you freeze them.',
          tr: 'Kavalcının son notası yakınındaki bütün akıncıların buzunu çözer. Çalarken sersemlet, ya da dondurmadan önce ezginin bitmesini bekle.',
        } },
        { speaker: 'bran', text: {
          en: 'Three roads feed the plaza. Towers there see all of them at once.',
          tr: 'Üç yol da meydana akıyor. Oradaki kuleler hepsini birden görür.',
        } },
      ],
      outro: [
        { speaker: 'tobb', text: {
          en: 'Two more bells. Dented, but they will sing.',
          tr: 'İki çan daha. Ezik ama hâlâ çalıyorlar.',
        } },
        { speaker: 'ilse', text: {
          en: 'And look what is scratched into the plaza floor: a road that loops back over itself, beside a round well. That is Moonwell Crossing.',
          tr: 'Bir de meydanın taşına kazınmış şuna bakın: kendi üstünden geçen bir yol, yanında yuvarlak bir kuyu. Ayçeşmesi Geçidi bu.',
        } },
        { speaker: 'bran', text: {
          en: 'He leaves a trail as if he wants us to follow. Then we follow carefully.',
          tr: 'İzini, peşinden gelelim diye bırakıyor gibi. O zaman dikkatle izleriz.',
        } },
      ],
    },
    i15: {
      intro: [
        { speaker: 'ilse', text: {
          en: 'The Moonwell. Pilgrims used to walk this knot of a road all night and drink at dawn. The water still shines, a little.',
          tr: 'Ayçeşmesi. Hacılar bu düğüm gibi yolu bütün gece yürür, şafakta suyundan içerdi. Su hâlâ parlıyor, biraz.',
        } },
        { speaker: 'mira', text: {
          en: 'Less than it should. Everything bright is growing dim. The crystals, the lanterns, and now this.',
          tr: 'Olması gerekenden az. Parlak olan her şey sönükleşiyor. Kristaller, fenerler, şimdi de bu.',
        } },
        { speaker: 'sela', text: {
          en: 'Moths on the sky lane, each one riding the wake of the one ahead. Lightning that jumps from moth to moth will tear the flock apart.',
          tr: 'Gök yolunda güveler, her biri öndekinin rüzgârına binmiş. Güveden güveye sıçrayan yıldırım sürüyü dağıtır.',
        } },
        { speaker: 'pell', text: {
          en: 'The road crosses itself at the well, so a tower there guards it twice. And watch the late gate. It skips the knot entirely.',
          tr: 'Yol kuyunun yanında kendi üstünden geçiyor, oradaki bir kule onu iki kez korur. Geç açılan kapıya da dikkat et. Düğümü tamamen atlıyor.',
        } },
      ],
      outro: [
        { speaker: 'sela', text: {
          en: 'The last of the stolen bells. Tobb, can you…',
          tr: 'Çalınan çanların sonuncusu. Tobb, sen…',
        } },
        { speaker: 'tobb', text: {
          en: 'Already wrapping them.',
          tr: 'Çoktan sarıyorum.',
        } },
        { speaker: 'ilse', text: {
          en: 'One more thing. The great orrery at Galeglass has slipped its rings. Until it hangs true, nobody can chart a safe road through this storm.',
          tr: 'Bir şey daha. Rüzgârcam Gözlemevi’ndeki büyük gök küresi halkalarından kurtulmuş. O düzelene kadar kimse bu fırtınadan geçen güvenli bir yol çizemez.',
        } },
      ],
    },
    i25: {
      intro: [
        { speaker: 'pell', text: {
          en: 'A gust has knocked the blue bob clean out of its rings. Until it hangs true, every chart we send the sanctum points into the storm.',
          tr: 'Bir rüzgâr mavi çekülü halkalarından fırlatmış. O düz asılana kadar tapınağa yolladığımız her harita bizi fırtınanın içine yollar.',
        } },
        { speaker: 'orla', text: {
          en: 'Ilse! You brought help. I must sight the bob on the storm’s heart while it swings. Two survey roads lead up here. Keep them both clear.',
          tr: 'Ilse! Yardım getirmişsin. Çekül sallanırken onu fırtınanın kalbine nişanlamam gerek. Buraya iki ölçüm yolu çıkıyor. İkisini de açık tutun.',
        } },
        { speaker: 'ilse', text: {
          en: 'Keeper Orla taught me every chart I know.',
          tr: 'Gözlemci Orla bildiğim her haritayı bana öğretti.',
        } },
        { speaker: 'orla', text: {
          en: 'And I would like to draw a few more. Here they come, every kind of raider at once.',
          tr: 'Ben de birkaç tane daha çizmek isterim. İşte geliyorlar, her türden akıncı bir arada.',
        } },
        { speaker: 'pell', text: {
          en: 'No iron giants today, but a little of everything. Mix your towers.',
          tr: 'Bugün demir dev yok, ama her şeyden biraz var. Kulelerini karıştır.',
        } },
      ],
      outro: [
        { speaker: 'orla', text: {
          en: 'One pin of blue light, right in my palm. There: a safe line through the clouds, straight to the Emberglass Sanctum.',
          tr: 'Avucumun tam ortasında tek bir mavi ışık noktası. İşte: bulutların içinden, doğruca Közcam Tapınağı’na giden güvenli bir çizgi.',
        } },
        { speaker: 'orla', text: {
          en: 'But look where the storm’s heart sits on the glass. Not over the north at all. Over the sanctum.',
          tr: 'Ama fırtınanın kalbinin camda nerede durduğuna bakın. Kuzeyde değil. Tapınağın üstünde.',
        } },
        { speaker: 'mira', text: {
          en: 'The sanctum keeps the sun-glass. If the Herald is there, he is not after the bells. He wants the light itself.',
          tr: 'Tapınak güneş camını saklıyor. Haberci oradaysa çanların peşinde değil. Işığın kendisini istiyor.',
        } },
      ],
    },
    i26: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Listen to that cable. One strand has gone, and the glassworkers’ last load of sand is still swinging over the drop.',
          tr: 'Şu halatı dinle. Bir teli kopmuş, camcıların son kum yükü hâlâ uçurumun üstünde sallanıyor.',
        } },
        { speaker: 'juno', text: {
          en: 'That sand is for the sanctum windows. Without new glass, the sun-glass has nothing to hold its light.',
          tr: 'O kum tapınağın pencereleri için. Yeni cam olmazsa güneş camının ışığını tutacak bir şeyi kalmaz.',
        } },
        { speaker: 'tobb', text: {
          en: 'I can splice a cable. Give me time, and keep the haul road clear.',
          tr: 'Halat eklerim. Bana zaman verin, yük yolunu da açık tutun.',
        } },
        { speaker: 'pell', text: {
          en: 'The road climbs in steps. Every terrace is a place to hold them. Do not let them reach the lift.',
          tr: 'Yol basamak basamak tırmanıyor. Her seki onları durdurmak için bir yer. Asansöre ulaşmalarına izin verme.',
        } },
      ],
      outro: [
        { speaker: 'juno', text: {
          en: 'The brake catches! I tip a river of gold into the crucible. There will be glass in the sanctum windows by morning.',
          tr: 'Fren tuttu! Potaya altın bir nehir döküyorum. Sabaha tapınağın pencerelerinde cam olacak.',
        } },
        { speaker: 'tobb', text: {
          en: 'Spliced, greased and better than new. You are welcome.',
          tr: 'Eklendi, yağlandı, yenisinden iyi. Rica ederim.',
        } },
        { speaker: 'sela', text: {
          en: 'The storm is gathering over the sanctum now. Every cloud in the north is turning toward it.',
          tr: 'Fırtına şimdi tapınağın üstünde toplanıyor. Kuzeydeki bütün bulutlar ona dönüyor.',
        } },
      ],
    },
    i16: {
      intro: [
        { speaker: 'ilse', text: {
          en: 'The Emberglass Sanctum. The sun-glass here has caught the first light of every morning for a thousand years.',
          tr: 'Közcam Tapınağı. Buradaki güneş camı bin yıldır her sabahın ilk ışığını yakaladı.',
        } },
        { speaker: 'mira', text: {
          en: 'And every year it remembers a little less. The keepers’ logs say it lost a third of its glow since last spring. Just like my crystals.',
          tr: 'Ve her yıl biraz daha az hatırlıyor. Bekçilerin kayıtlarına göre geçen bahardan beri ışığının üçte birini kaybetmiş. Tıpkı kristallerim gibi.',
        } },
        { speaker: 'bran', text: {
          en: 'The north gate is already open. Two armies are circling the ring, one each way.',
          tr: 'Kuzey kapısı çoktan açık. İki ordu halkanın çevresinde dönüyor, biri bir yöne, öbürü öbür yöne.',
        } },
        { speaker: 'sela', text: {
          en: 'And the storm’s heart is right above us. Another colossus is coming, Pell, and an iron giant with it.',
          tr: 'Fırtınanın kalbi de tam üstümüzde. Bir dev daha geliyor, Pell, yanında da bir demir dev.',
        } },
        { speaker: 'pell', text: {
          en: 'Then this is the stand. Watch both ways round the ring, keep gold for the giants, and do not let them reach the glass.',
          tr: 'O zaman direniş burada. Halkanın iki yönünü de izle, devler için altın sakla, cama ulaşmalarına izin verme.',
        } },
      ],
      outro: [
        { speaker: 'herald', text: {
          en: 'You mended the bells and fed the glass. Brave, and useless. Glass cannot remember a sun that is going home.',
          tr: 'Çanları onardınız, camı beslediniz. Cesurca. Ve boşuna. Cam, evine dönen bir güneşi hatırlayamaz.',
        } },
        { speaker: 'mira', text: {
          en: 'Going home? Where is home for the sun?',
          tr: 'Evine mi? Güneşin evi neresi?',
        } },
        { speaker: 'herald', text: {
          en: 'Ask the lanterns while they still burn.',
          tr: 'Fenerlere sorun, hâlâ yanarken.',
        } },
        { speaker: 'pell', text: {
          en: 'He is gone again. The ferries of the Bell and Lantern Isles carry light from island to island. If those lanterns go out… We sail at dawn.',
          tr: 'Yine gitti. Çan ve Fener Adaları’nın feribotları ışığı adadan adaya taşır. O fenerler sönerse… Şafakta yola çıkıyoruz.',
        } },
      ],
    },
  },
};
