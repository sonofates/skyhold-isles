/**
 * The full story (Steam / desktop build only; loaded by `loadFullStory.ts`).
 *
 * Storyline: docs/story-bible.md ("The Borrowed Sun", owner-approved 2026-12-06). Written so far:
 * the Prologue (l1c) and Chapter 1 (i01–i09). Islands without an entry show their short beats.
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
    odo: { name: { en: 'Odo the Miller', tr: 'Değirmenci Odo' } },
    fen: { name: { en: 'Granny Fen', tr: 'Fen Nine' } },
    quill: { name: { en: 'Harbormaster Quill', tr: 'Liman Reisi Quill' } },
    hale: { name: { en: 'Captain Hale', tr: 'Yüzbaşı Hale' } },
    tamsin: { name: { en: 'Tamsin', tr: 'Tamsin' } },
    rook: { name: { en: 'Keeper Rook', tr: 'Fenerci Rook' } },
    moss: { name: { en: 'Sergeant Moss', tr: 'Çavuş Moss' } },
    corwin: { name: { en: 'Lord Marshal Corwin', tr: 'Mareşal Corwin' } },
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
  },
};
