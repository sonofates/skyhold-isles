/**
 * The full story (Steam / desktop build only; loaded by `loadFullStory.ts`).
 *
 * Storyline: docs/story-bible.md ("The Borrowed Sun", owner-approved 2026-12-06). Written so far:
 * the Prologue (l1c), Chapter 1 (i01–i09), Chapter 2 (i10–i15, i25, i26, i16)
 * Chapter 3 (i17–i23, i27, i24), Chapter 4 (i28–i36), Chapter 5 (i37–i45) and Chapter 6 (i46–i54),
 * plus the six chapter interludes and the epilogue. Islands without an entry show their short beats.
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
/** Story-only speakers: round portraits that ship with the full story (desktop build only). */
const npc = (id: string): string => `/art2d/story-full/portraits/${id}.webp`;

export const FULL_STORY: FullStoryData = {
  version: 'skyhold-full-story-v0',
  cast: {
    pell: { name: { en: 'Warden Pell', tr: 'Muhafız Pell' }, portrait: '/art2d/ui/portrait-pell.webp' },
    bran: { name: { en: 'Bran', tr: 'Bran' }, portrait: hero('bran') },
    wren: { name: { en: 'Wren', tr: 'Wren' }, portrait: hero('wren') },
    mira: { name: { en: 'Mira', tr: 'Mira' }, portrait: hero('mira') },
    tobb: { name: { en: 'Tobb', tr: 'Tobb' }, portrait: hero('tobb') },
    sela: { name: { en: 'Sela', tr: 'Sela' }, portrait: hero('sela') },
    odo: { name: { en: 'Odo the Miller', tr: 'Değirmenci Odo' }, portrait: npc('odo') },
    fen: { name: { en: 'Granny Fen', tr: 'Fen Nine' }, portrait: npc('fen') },
    quill: { name: { en: 'Harbormaster Quill', tr: 'Liman Reisi Quill' }, portrait: npc('quill') },
    hale: { name: { en: 'Captain Hale', tr: 'Yüzbaşı Hale' }, portrait: npc('hale') },
    tamsin: { name: { en: 'Tamsin', tr: 'Tamsin' }, portrait: npc('tamsin') },
    rook: { name: { en: 'Keeper Rook', tr: 'Fenerci Rook' }, portrait: npc('rook') },
    moss: { name: { en: 'Sergeant Moss', tr: 'Çavuş Moss' }, portrait: npc('moss') },
    corwin: { name: { en: 'Lord Marshal Corwin', tr: 'Mareşal Corwin' }, portrait: npc('corwin') },
    ilse: { name: { en: 'Ilse the Chart-Keeper', tr: 'Harita Ustası Ilse' }, portrait: npc('ilse') },
    orla: { name: { en: 'Keeper Orla', tr: 'Gözlemci Orla' }, portrait: npc('orla') },
    juno: { name: { en: 'Juno the Lift-Tender', tr: 'Asansörcü Juno' }, portrait: npc('juno') },
    agna: { name: { en: 'Sister Agna', tr: 'Rahibe Agna' }, portrait: npc('agna') },
    dunn: { name: { en: 'Ferrymaster Dunn', tr: 'Feribotçu Dunn' }, portrait: npc('dunn') },
    ottilie: { name: { en: 'Ottilie the Glassblower', tr: 'Camcı Ottilie' }, portrait: npc('ottilie') },
    pip: { name: { en: 'Pip the Seed-Picker', tr: 'Tohumcu Pip' }, portrait: npc('pip') },
    corra: { name: { en: 'Corra the Kitewright', tr: 'Uçurtmacı Corra' }, portrait: npc('corra') },
    hob: { name: { en: 'Hob the Chandler', tr: 'Mumcu Hob' }, portrait: npc('hob') },
    sabine: { name: { en: 'Sabine the Wickweaver', tr: 'Fitilci Sabine' }, portrait: npc('sabine') },
    ivar: { name: { en: 'Pilot Ivar', tr: 'Kılavuz Ivar' }, portrait: npc('ivar') },
    marit: { name: { en: 'Marit the Fisher', tr: 'Balıkçı Marit' }, portrait: npc('marit') },
    greta: { name: { en: 'Greta the Brakewoman', tr: 'Fren Ustası Greta' }, portrait: npc('greta') },
    hilde: { name: { en: 'Bridge-Keeper Hilde', tr: 'Köprü Bekçisi Hilde' }, portrait: npc('hilde') },
    solveig: { name: { en: 'Solveig the Lens-Grinder', tr: 'Mercekçi Solveig' }, portrait: npc('solveig') },
    tam: { name: { en: 'Tam the Sluice-Tender', tr: 'Bent Bekçisi Tam' }, portrait: npc('tam') },
    oskar: { name: { en: 'Oskar the Bath-Keeper', tr: 'Kaplıca Bekçisi Oskar' }, portrait: npc('oskar') },
    gerd: { name: { en: 'Gerd the Bell-Founder', tr: 'Çan Dökümcüsü Gerd' }, portrait: npc('gerd') },
    arlo: { name: { en: 'Arlo the Bridge-Tender', tr: 'Köprücü Arlo' }, portrait: npc('arlo') },
    nessa: { name: { en: 'Nessa the Grove-Keeper', tr: 'Koru Bekçisi Nessa' }, portrait: npc('nessa') },
    petra: { name: { en: 'Petra the Assayer', tr: 'Ayarcı Petra' }, portrait: npc('petra') },
    ambrose: { name: { en: 'Ambrose the Astronomer', tr: 'Gökbilimci Ambrose' }, portrait: npc('ambrose') },
    hollis: { name: { en: 'Hollis the Chain-Warden', tr: 'Zincir Bekçisi Hollis' }, portrait: npc('hollis') },
    sovereign: { name: { en: 'The Eclipse Sovereign', tr: 'Tutulma Hükümdarı' }, portrait: npc('sovereign') },
    naya: { name: { en: 'Captain Naya', tr: 'Kaptan Naya' }, portrait: npc('naya') },
    zahir: { name: { en: 'Zahir the Lens-Maker', tr: 'Mercekçi Zahir' }, portrait: npc('zahir') },
    idris: { name: { en: 'Idris the Well-Keeper', tr: 'Kuyucu İdris' }, portrait: npc('idris') },
    samira: { name: { en: 'Samira of the Temple', tr: 'Tapınaklı Samira' }, portrait: npc('samira') },
    herald: { name: { en: 'The Ashen Herald', tr: 'Kül Habercisi' }, portrait: npc('herald') },
  },
  islands: {
    // ---- Prologue -------------------------------------------------------------------------------
    l1c: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Two caves woke in the hills last night. I counted their torches until dawn. There were more of them than we have archers.',
          tr: 'Dün gece tepelerde iki mağara uyandı. Meşalelerini şafağa kadar saydım. Okçularımızdan fazlaydılar.',
        } },
        { speaker: 'bran', art: '/art2d/story-full/odo-cart.webp', text: {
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
        { speaker: 'pell', useIslandPainting: true, text: {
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
        { speaker: 'wren', useIslandPainting: true, text: {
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
        { speaker: 'hale', useIslandPainting: true, text: {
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
        { speaker: 'mira', useIslandPainting: true, text: {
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
        { speaker: 'tamsin', useIslandPainting: true, text: {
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
        { speaker: 'mira', useIslandPainting: true, text: {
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
        { speaker: 'moss', useIslandPainting: true, text: {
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
        { speaker: 'tobb', useIslandPainting: true, text: {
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
        { speaker: 'sela', useIslandPainting: true, text: {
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
        { speaker: 'mira', useIslandPainting: true, text: {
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
        { speaker: 'ilse', useIslandPainting: true, text: {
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
    // ---- Chapter 3: Bell & Lantern Isles ----
    i17: {
      intro: [
        { speaker: 'pell', text: {
          en: 'The Bell and Lantern Isles. Every ferry here steers by a bell in the fog and a lantern at night. Listen.',
          tr: 'Çan ve Fener Adaları. Buradaki her feribot siste çana, gece fenere bakarak yol bulur. Dinleyin.',
        } },
        { speaker: 'wren', text: {
          en: 'I hear nothing.',
          tr: 'Hiçbir şey duymuyorum.',
        } },
        { speaker: 'agna', text: {
          en: 'That is the trouble, ranger. Hares in bell harness broke into the belfry and ran off with every clapper. A bell without a tongue is only a big pot.',
          tr: 'Sorun da bu, korucu. Koşumunda çan taşıyan tavşanlar çan kulesine girip bütün tokmakları kaçırdı. Tokmağı olmayan çan, kocaman bir tencereden farksız.',
        } },
        { speaker: 'bran', text: {
          en: 'And behind the hares comes iron. An iron giant on the east road, Pell. A crown on its chest.',
          tr: 'Tavşanların ardından da demir geliyor. Doğu yolunda bir demir dev var, Pell. Göğsünde bir taç.',
        } },
        { speaker: 'pell', text: {
          en: 'We know this one. At half strength it calls for escorts, and when it gets close our towers stutter. Keep it at arm’s length.',
          tr: 'Bunu tanıyoruz. Canı yarıya inince yardım çağırır, yaklaşınca da kulelerimiz tekler. Onu uzakta tut.',
        } },
        { speaker: 'pell', text: {
          en: 'The west road curls round the fallen belfry, the east road is shorter, and both come down the same last switchback. Guard that turn, and stop the hares before they find open road.',
          tr: 'Batı yolu yıkık çan kulesinin çevresinden dolanıyor, doğu yolu daha kısa. İkisi de aynı son virajdan iniyor. O virajı tut, tavşanları da açık yol bulmadan durdur.',
        } },
      ],
      outro: [
        { speaker: 'agna', text: {
          en: 'Every hare is down, and not one clapper. Wherever they took them, it was not for ringing.',
          tr: 'Bütün tavşanlar düştü, tek bir tokmak yok. Onları nereye götürdülerse, çalmak için götürmediler.',
        } },
        { speaker: 'tobb', text: {
          en: 'I can cast you a spare tongue from scrap, Sister. It will ring a little flat, but it will ring.',
          tr: 'Hurdadan yedek bir tokmak dökerim, Rahibe. Biraz bozuk çalar ama çalar.',
        } },
        { speaker: 'dunn', text: {
          en: 'Is that a bell? Then the ferry runs again! Dunn, ferrymaster. Climb aboard. The glassworks have not answered our horn in three days.',
          tr: 'Bu çan sesi mi? O zaman feribot yeniden çalışıyor! Ben Dunn, feribotçuyum. Binin. Cam atölyeleri üç gündür boru sesimize cevap vermiyor.',
        } },
      ],
    },
    i18: {
      intro: [
        { speaker: 'ottilie', text: {
          en: 'Mind the broken glass, it is still sharp. Every lantern pane on the ferry routes is blown in these kilns. All four went dark at once.',
          tr: 'Cam kırıklarına dikkat, hâlâ keskin. Feribot yollarındaki her fener camı bu fırınlarda üflenir. Dördü de aynı anda söndü.',
        } },
        { speaker: 'mira', text: {
          en: 'Someone poured water down the flues. Look, there is frost on the bricks. In a glassworks!',
          tr: 'Biri bacalardan su dökmüş. Bakın, tuğlalarda kırağı var. Bir cam atölyesinde!',
        } },
        { speaker: 'ottilie', text: {
          en: 'And now there are tortoises on the ore road. Big ones, with shells of fired clay.',
          tr: 'Şimdi de cevher yolunda kaplumbağalar var. Kocaman, kabukları pişmiş kilden.',
        } },
        { speaker: 'pell', text: {
          en: 'Quick shots knock their plates loose. Then land a heavy blow before the plates settle back.',
          tr: 'Hızlı atışlar plakalarını gevşetir. Sonra plakalar yerine oturmadan ağır bir darbe indir.',
        } },
        { speaker: 'pell', text: {
          en: 'The ore road runs round the crystal vault, so towers on the inner curve see the train twice. Flyers cut straight across the loop above the keep.',
          tr: 'Cevher yolu kristal mahzenin çevresini dolanıyor, iç kıvrımdaki kuleler kafileyi iki kez görür. Uçanlar da kalenin üstünden halkayı kestirip geçer.',
        } },
      ],
      outro: [
        { speaker: 'ottilie', text: {
          en: 'The first kiln is roaring. By morning there will be new lantern glass for every isle on Dunn’s route.',
          tr: 'İlk fırın gürlüyor. Sabaha Dunn’ın yolundaki her ada için yeni fener camı olacak.',
        } },
        { speaker: 'mira', text: {
          en: 'Before you start, look at this. The cold lantern from Lanternfall, the one that drinks light. Its glass is not from here.',
          tr: 'Başlamadan önce şuna bak. Fenerdüşü’ndeki soğuk fener, ışığı içen. Camı buradan değil.',
        } },
        { speaker: 'ottilie', text: {
          en: 'No. That is old glass, older than these kilns. Nobody has blown glass that dark since the first Skyhold.',
          tr: 'Değil. Bu eski cam, bu fırınlardan da eski. İlk Skyhold’dan beri kimse bu kadar koyu cam üflemedi.',
        } },
      ],
    },
    i19: {
      intro: [
        { speaker: 'dunn', text: {
          en: 'Lanternseed Fig. The old tree drops seeds that glow for a month. Every lantern on the routes starts its night with one.',
          tr: 'Fener İnciri. Yaşlı ağaç bir ay boyunca parlayan tohumlar döker. Yollardaki her fener geceye bunlardan biriyle başlar.',
        } },
        { speaker: 'pip', text: {
          en: 'The baskets are falling! Something is chewing the ropes from under the roots!',
          tr: 'Sepetler düşüyor! Bir şey köklerin altından ipleri kemiriyor!',
        } },
        { speaker: 'sela', text: {
          en: 'Burrowers. They travel under the road and come up where you least expect. You cannot hit them while they are in the earth.',
          tr: 'Kazıcılar. Yolun altından ilerleyip hiç beklemediğin yerden çıkıyorlar. Toprağın içindeyken onlara vuramazsın.',
        } },
        { speaker: 'wren', text: {
          en: 'And moths over the crown, each riding the wind of the one ahead. I have seen this flock before.',
          tr: 'Bir de tepede güveler, her biri öndekinin rüzgârına binmiş. Bu sürüyü daha önce gördüm.',
        } },
        { speaker: 'pell', text: {
          en: 'Two root roads circle the tree. Cover the whole road and splash where the burrowers surface. Keep lightning ready at the eastern bend, where the moths rejoin the convoy.',
          tr: 'İki kök yolu ağacın çevresini dolanıyor. Yolun her yerini kapla, kazıcıların çıktığı yere alan hasarı ver. Güvelerin kafileye katıldığı doğu kıvrımında da yıldırım hazır olsun.',
        } },
      ],
      outro: [
        { speaker: 'pip', text: {
          en: 'Seeds for every lantern from here to Lastlight! Take a basket, Warden.',
          tr: 'Buradan Son Işık’a kadar her fenere yetecek tohum! Bir sepet al, Muhafız.',
        } },
        { speaker: 'mira', text: {
          en: 'Pell, look at the seeds. They glow brighter on one side. All of them, on the same side.',
          tr: 'Pell, tohumlara bak. Bir yanları daha parlak. Hepsinin aynı yanı.',
        } },
        { speaker: 'pell', text: {
          en: 'North. They lean north, like flowers toward a window.',
          tr: 'Kuzey. Pencereye dönen çiçekler gibi kuzeye eğiliyorlar.',
        } },
        { speaker: 'ilse', text: {
          en: '“Ask the lanterns,” the Herald said. Perhaps they are answering.',
          tr: 'Haberci “Fenerlere sorun” demişti. Belki de cevap veriyorlardır.',
        } },
      ],
    },
    i20: {
      intro: [
        { speaker: 'dunn', text: {
          en: 'The reef is the worst water on my route. Three storm pennants on the headland show the boats where the rocks are. All three have torn loose.',
          tr: 'Resif, yolumdaki en kötü su. Burundaki üç fırtına flaması teknelere kayaların yerini gösterir. Üçü de koptu.',
        } },
        { speaker: 'tobb', text: {
          en: 'Three new pennants, three new poles. Keep the raiders off me and I will have them up before the tide turns.',
          tr: 'Üç yeni flama, üç yeni direk. Akıncıları benden uzak tut, gelgit dönmeden hepsini dikerim.',
        } },
        { speaker: 'bran', text: {
          en: 'The second iron giant, Pell. It is coming the long way, from the east.',
          tr: 'İkinci demir dev, Pell. Uzun yoldan, doğudan geliyor.',
        } },
        { speaker: 'pell', text: {
          en: 'The south road is the shortest way in, so build heavy there. The giant takes the long hook inland from the east. That buys you time, so spend it lining that road.',
          tr: 'Güney yolu en kısa giriş, orayı sağlam kur. Dev ise doğudan, kara içinden uzun bir kanca çiziyor. Bu sana zaman kazandırır, o yolu da kulelerle doldur.',
        } },
        { speaker: 'pell', text: {
          en: 'If that giant reaches the keep it costs us five lives at once. Keep gold back for the moment it calls its escorts.',
          tr: 'O dev kaleye ulaşırsa bir anda beş can kaybederiz. Yardım çağırdığı an için altın sakla.',
        } },
      ],
      outro: [
        { speaker: 'dunn', text: {
          en: 'Red, white, red. Every boat behind us is threading the reef. Warden, I owe you a season of free crossings.',
          tr: 'Kırmızı, beyaz, kırmızı. Arkamızdaki bütün tekneler resiften geçiyor. Muhafız, sana bir mevsim bedava geçiş borçluyum.',
        } },
        { speaker: 'wren', text: {
          en: 'Dunn, the kite station on the chalk down. Is it still flying?',
          tr: 'Dunn, tebeşir yamacındaki uçurtma istasyonu. Hâlâ uçuyor mu?',
        } },
        { speaker: 'dunn', text: {
          en: 'The weather kite came down two nights ago. Why?',
          tr: 'Hava uçurtması iki gece önce düştü. Neden sordun?',
        } },
        { speaker: 'wren', text: {
          en: 'Because my old master flies it.',
          tr: 'Çünkü onu eski ustam uçuruyor.',
        } },
      ],
    },
    i21: {
      intro: [
        { speaker: 'wren', text: {
          en: 'Corra! You are on the ground. You are never on the ground.',
          tr: 'Corra! Yerdesin. Sen hiç yere inmezsin.',
        } },
        { speaker: 'corra', text: {
          en: 'Wren Skyfletch. You left without a map and you come back with an army. My line snapped and the kite fell across the down. I am winding it in by hand.',
          tr: 'Wren Skyfletch. Haritasız gittin, bir orduyla döndün. İpim koptu, uçurtma yamaca düştü. Elle sarıyorum.',
        } },
        { speaker: 'wren', text: {
          en: 'Your arm is hurt. Let me take the winch.',
          tr: 'Kolun yaralı. Makarayı ben alayım.',
        } },
        { speaker: 'corra', text: {
          en: 'You take the sky. That is what I taught you for.',
          tr: 'Sen göğü al. Seni bunun için yetiştirdim.',
        } },
        { speaker: 'pell', text: {
          en: 'The ground column passes the inside bends twice, so towers there do double work. The flyers cut straight across the fallen kite. Hold the chalk bends while Corra winds.',
          tr: 'Kara kolu iç kıvrımlardan iki kez geçiyor, oradaki kuleler iki kat iş görür. Uçanlar düşen uçurtmanın üstünden dümdüz geçiyor. Corra ipi sararken tebeşir kıvrımlarını tut.',
        } },
      ],
      outro: [
        { speaker: 'corra', text: {
          en: 'Up she goes. Look at the vane, Wren. For three weeks the wind has blown toward the north, never from it.',
          tr: 'İşte kalkıyor. Rüzgârgülüne bak, Wren. Üç haftadır rüzgâr hep kuzeye doğru esiyor, bir kez bile oradan esmedi.',
        } },
        { speaker: 'wren', text: {
          en: 'Come with us.',
          tr: 'Bizimle gel.',
        } },
        { speaker: 'corra', text: {
          en: 'Someone has to keep the kite up, or Dunn’s ferries sail blind. Go. And Wren, take a map this time.',
          tr: 'Biri uçurtmayı havada tutmalı, yoksa Dunn’ın feribotları kör yol alır. Git. Ve Wren, bu sefer bir harita al.',
        } },
        { speaker: 'wren', text: {
          en: '…Fine. One map.',
          tr: '…Peki. Tek bir harita.',
        } },
      ],
    },
    i22: {
      intro: [
        { speaker: 'dunn', text: {
          en: 'This one is mine. Brineglass, the biggest ferry on the route. The cable snapped mid-pool with the salt barge still out there.',
          tr: 'Burası benim. Tuzcam, yoldaki en büyük feribot. Halat havuzun ortasında koptu, tuz mavnası hâlâ orada.',
        } },
        { speaker: 'tobb', text: {
          en: 'Snapped? Look at the ends. Clean. Somebody cut it.',
          tr: 'Koptu mu? Uçlarına bak. Tertemiz. Biri kesmiş.',
        } },
        { speaker: 'bran', text: {
          en: 'The same somebody who sends the giants. The third one is on the mine road.',
          tr: 'Devleri yollayan biri. Üçüncüsü maden yolunda.',
        } },
        { speaker: 'pell', text: {
          en: 'The mine convoy circles the pool, and the giant with it. Porters from the lower landing have only a short run to the freight road, so do not leave that landing bare.',
          tr: 'Maden kafilesi havuzun çevresini dolanıyor, dev de onlarla. Alt iskeleden gelen hamalların yük yoluna kısacık bir yolu var, o iskeleyi boş bırakma.',
        } },
        { speaker: 'pell', text: {
          en: 'Two salt roads and one iron giant. Hold them both until the last load is across.',
          tr: 'İki tuz yolu, bir demir dev. Son yük karşıya geçene kadar ikisini de tut.',
        } },
      ],
      outro: [
        { speaker: 'dunn', text: {
          en: 'Spliced, hauled and across. Three iron giants in one month, Warden. I am too old for this.',
          tr: 'Eklendi, çekildi, karşıda. Bir ayda üç demir dev, Muhafız. Ben bunlar için fazla yaşlıyım.',
        } },
        { speaker: 'tobb', text: {
          en: 'This one had a key in its chest, not a crown. Look. Old Skyhold bronze.',
          tr: 'Bunun göğsünde taç değil, anahtar vardı. Bak. Eski Skyhold bronzu.',
        } },
        { speaker: 'pell', text: {
          en: 'The armory key. Without it he cannot wake any more giants on this side of the sea. Keep it safe, Tobb.',
          tr: 'Cephanelik anahtarı. Bu olmadan denizin bu yakasında başka dev uyandıramaz. İyi sakla, Tobb.',
        } },
        { speaker: 'dunn', text: {
          en: 'Lastlight is still dark. The beacon needs a flame, and a flame needs wax. Waxlight Orchard is next.',
          tr: 'Son Işık hâlâ karanlık. İşaret fenerine alev, aleve de balmumu lazım. Sıradaki durak Mum Işığı Bahçesi.',
        } },
      ],
    },
    i23: {
      intro: [
        { speaker: 'hob', text: {
          en: 'Hob, chandler. Forty hives, one cider press and the last cart of beeswax in the isles. Every raider in the orchard wants it.',
          tr: 'Ben Hob, mumcuyum. Kırk kovan, bir elma presi ve adalardaki son balmumu arabası. Bahçedeki bütün akıncılar onun peşinde.',
        } },
        { speaker: 'mira', text: {
          en: 'What would raiders want with wax?',
          tr: 'Akıncılar balmumunu ne yapsın?',
        } },
        { speaker: 'hob', text: {
          en: 'To keep it from burning. Every candle I do not pour is one more dark night for them.',
          tr: 'Yanmasın diye. Dökemediğim her mum onlara bir karanlık gece daha demek.',
        } },
        { speaker: 'sela', text: {
          en: 'There are menders in the ranks today. Their glow heals everyone around them.',
          tr: 'Bugün saflarında şifacılar var. Işıltıları çevrelerindeki herkesi iyileştiriyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Then strike the menders first. The cellar road circles the hives, but the cider press road runs straight to the packing yard. That road is the danger.',
          tr: 'O zaman önce şifacıları vur. Mahzen yolu kovanların çevresini dolanıyor, ama pres yolu dosdoğru paketleme avlusuna gidiyor. Asıl tehlike o yol.',
        } },
      ],
      outro: [
        { speaker: 'hob', text: {
          en: 'Every crate sealed and on the cart. Enough wax to keep a beacon burning all winter.',
          tr: 'Bütün sandıklar mühürlendi, arabada. Bir işaret fenerini bütün kış yakacak kadar balmumu.',
        } },
        { speaker: 'tobb', text: {
          en: 'Wax is no good without a wick. And Lastlight’s wick is as thick as my arm.',
          tr: 'Fitilsiz balmumu işe yaramaz. Son Işık’ın fitili de benim kolum kalınlığında.',
        } },
        { speaker: 'hob', text: {
          en: 'Then you want the weavers on the strand. Tell Sabine I sent you. She will grumble anyway.',
          tr: 'O zaman kumsaldaki fitilcilere git. Sabine’e beni Hob yolladı de. Yine de homurdanır.',
        } },
      ],
    },
    i27: {
      intro: [
        { speaker: 'sabine', text: {
          en: 'Hob sent you? Hmph. Three strands for the beacon wick. Two are on the hooks, and the third has washed halfway to the tide.',
          tr: 'Seni Hob mu yolladı? Hıh. İşaret fitili için üç kol. İkisi kancada, üçüncüsünü dalga yarı yola kadar sürükledi.',
        } },
        { speaker: 'wren', text: {
          en: 'I will fetch it. It is only a rope.',
          tr: 'Ben alırım. Alt tarafı bir ip.',
        } },
        { speaker: 'sabine', text: {
          en: 'It is a hundred yards of wet rope, and the raiders are already walking on it.',
          tr: 'Yüz metre ıslak ip o, üstünde de akıncılar yürüyor.',
        } },
        { speaker: 'pell', text: {
          en: 'The long towpath doubles back along the ropewalk, so towers between the two lengths cover both. The ferry landing joins at the third strand. Hold the towpaths until the braid is done.',
          tr: 'Uzun çekme yolu halat yolu boyunca geri dönüyor, iki kolun arasındaki kuleler ikisine de yetişir. Feribot iskelesi üçüncü kolda katılıyor. Örgü bitene kadar çekme yollarını tut.',
        } },
      ],
      outro: [
        { speaker: 'sabine', text: {
          en: 'Braided, waxed and coiled. That wick will drink the orchard wax and burn till dawn. And the dawn after that.',
          tr: 'Örüldü, mumlandı, sarıldı. Bu fitil bahçenin balmumunu içer ve şafağa kadar yanar. Ondan sonraki şafağa kadar da.',
        } },
        { speaker: 'dunn', text: {
          en: 'The tide is with us. We can make Lastlight tonight.',
          tr: 'Gelgit bizden yana. Son Işık’a bu gece varırız.',
        } },
        { speaker: 'sela', text: {
          en: 'So is the storm. I can hear it gathering over the headland, the way it gathered over the sanctum.',
          tr: 'Fırtına da öyle. Burnun üstünde toplandığını duyuyorum, tapınağın üstünde toplandığı gibi.',
        } },
      ],
    },
    i24: {
      intro: [
        { speaker: 'rook', text: {
          en: 'Warden! I came the moment I heard. I learned my trade at Lastlight. Its lens is the biggest in the isles, and it had never once gone dark.',
          tr: 'Muhafız! Duyar duymaz geldim. Fenerciliği Son Işık’ta öğrendim. Merceği adalardaki en büyüğüdür ve bir kez bile karanlık kalmamıştı.',
        } },
        { speaker: 'sela', text: {
          en: 'It is dark now. And there, coming out of the storm: another colossus.',
          tr: 'Şimdi karanlık. İşte orada, fırtınanın içinden çıkıyor: bir dev daha.',
        } },
        { speaker: 'tobb', text: {
          en: 'Built from the cloister clappers, I would bet my hammer on it. So that is where the hares took them.',
          tr: 'Manastırın tokmaklarından yapılmış, çekicime bahse girerim. Demek tavşanlar onları buraya getirmiş.',
        } },
        { speaker: 'pell', text: {
          en: 'At two-thirds it raises a storm wall. At one-third it charges and jams our towers. Save your burst for each turn, and Overcharge to clear the jams.',
          tr: 'Canı üçte ikiye inince fırtına duvarı örer. Üçte birde hücum edip kulelerimizi susturur. Her evre için gücünü sakla, susan kuleleri Aşırı Şarj ile aç.',
        } },
        { speaker: 'pell', text: {
          en: 'It takes the long fort road. The quay joins it first, then the boat road at the lower fork. Hold the fort and both landings while Rook lights the lens.',
          tr: 'Uzun kale yolunu izliyor. Önce iskele yolu ona katılıyor, sonra alt çatalda tekne yolu. Rook merceği yakarken kaleyi ve iki iskeleyi de tut.',
        } },
      ],
      outro: [
        { speaker: 'rook', text: {
          en: 'Wick, wax, a seed from the fig… there! Lastlight burns!',
          tr: 'Fitil, balmumu, incirden bir tohum… işte! Son Işık yanıyor!',
        } },
        { speaker: 'tobb', text: {
          en: 'And the clappers are coming home to Sister Agna. Every one of them. She will ring for a week.',
          tr: 'Tokmaklar da Rahibe Agna’ya dönüyor. Hepsi burada. Bir hafta boyunca çan çalar.',
        } },
        { speaker: 'mira', text: {
          en: 'Pell, the beam. It is not sweeping. It points north, all on its own.',
          tr: 'Pell, ışık. Dönmüyor. Kendiliğinden kuzeyi gösteriyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'There is a harbor up there that is on none of my charts. Ice, all of it. And a ship frozen in the middle.',
          tr: 'Orada hiçbir haritamda olmayan bir liman var. Baştan aşağı buz. Ortasında da donmuş bir gemi.',
        } },
        { speaker: 'pell', text: {
          en: 'Someone on that ship is swinging a lamp. Three times, then again. They are asking for help. Dunn, how far will your ferry go?',
          tr: 'O gemide biri fener sallıyor. Üç kez, sonra yine. Yardım istiyorlar. Dunn, feribotun ne kadar uzağa gider?',
        } },
        { speaker: 'dunn', text: {
          en: 'As far as the ice. After that, you are on your own.',
          tr: 'Buza kadar. Ondan sonrası size kalmış.',
        } },
      ],
    },
    // ---- Chapter 4: Frostveil Archipelago ----
    i28: {
      intro: [
        { speaker: 'dunn', text: {
          en: 'This is as far as the Brineglass goes. Past here the sea has turned to stone. Good luck, Warden.',
          tr: 'Tuzcam buraya kadar. Bunun ötesinde deniz taş kesmiş. Kolay gelsin, Muhafız.',
        } },
        { speaker: 'ivar', text: {
          en: 'You saw my lamp! Ivar, pilot of the Windlass. Snow came in midsummer, and we have been locked in the ice ever since.',
          tr: 'Fenerimi gördünüz! Ben Ivar, Windlass gemisinin kılavuzu. Kar yaz ortasında geldi, o günden beri buzun içinde kilitliyiz.',
        } },
        { speaker: 'sela', text: {
          en: 'Put your ear to the ice. Three knocks under the hull. That is the tide pushing up. It wants to lift her.',
          tr: 'Kulağını buza daya. Gövdenin altından üç vuruş. Bu gelgit, yukarı itiyor. Gemiyi kaldırmak istiyor.',
        } },
        { speaker: 'sela', text: {
          en: 'I can coax it one hand higher. Then the quay crew needs time to haul her clear.',
          tr: 'Gelgiti bir karış daha yükseltebilirim. Sonra rıhtım ekibine gemiyi çekip çıkaracak zaman lazım.',
        } },
        { speaker: 'pell', text: {
          en: 'The shield-bearers cover everyone around them, so drop them first. Splash and chain lightning pop many shields at once.',
          tr: 'Kalkan taşıyanlar çevrelerindeki herkesi korur, önce onları düşür. Alan hasarı ve zincir şimşek birçok kalkanı birden patlatır.',
        } },
        { speaker: 'pell', text: {
          en: 'Both ice caves join at the capstan bend before the road sweeps uphill round the quay. Hold that bend until the ice gives way.',
          tr: 'İki buz mağarası da ırgat kıvrımında birleşiyor, sonra yol rıhtımın çevresinden yokuş yukarı dönüyor. Buz çözülene kadar o kıvrımı tut.',
        } },
      ],
      outro: [
        { speaker: 'ivar', text: {
          en: 'There goes the stern! Free, after two months in the ice.',
          tr: 'İşte kıç kurtuldu! Buzda geçen iki aydan sonra serbestiz.',
        } },
        { speaker: 'ivar', text: {
          en: 'This came down the river while we were stuck. A copper tube from the fishers upstream. Their fires are going out.',
          tr: 'Biz buzdayken nehirden bu geldi. Yukarıdaki balıkçılardan bakır bir tüp. Ocakları sönüyor.',
        } },
        { speaker: 'mira', text: {
          en: 'Fires going out in the north, lanterns going cold in the south. It is the same thing, Pell. Something is drawing the warmth out of the world.',
          tr: 'Kuzeyde ocaklar sönüyor, güneyde fenerler soğuyor. İkisi aynı şey, Pell. Bir şey dünyadaki sıcaklığı çekip alıyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Then we go upstream. Ivar, will the Windlass take us?',
          tr: 'O zaman nehrin yukarısına çıkıyoruz. Ivar, Windlass bizi götürür mü?',
        } },
        { speaker: 'ivar', text: {
          en: 'As far as the ice allows. After that, sledges.',
          tr: 'Buz izin verdiği kadar. Sonrası kızak.',
        } },
      ],
    },
    i29: {
      intro: [
        { speaker: 'marit', text: {
          en: 'You came! Look, my last alder chips, a mittenful. Enough to light the smokehouse, and not a chip more.',
          tr: 'Geldiniz! Bak, son kızılağaç yongalarım, bir eldiven dolusu. Tütsühaneyi yakmaya yeter, fazlasına değil.',
        } },
        { speaker: 'marit', text: {
          en: 'The rest of the wood is out on the lake, between the two boathouses. Every time we go for it, the beetles come.',
          tr: 'Odunun kalanı gölde, iki kayıkhanenin arasında. Ne zaman almaya gitsek böcekler geliyor.',
        } },
        { speaker: 'sela', text: {
          en: 'Rime beetles. When one dies its shell bursts into frost, and any tower inside fires slower for a while.',
          tr: 'Kırağı böcekleri. Biri ölünce kabuğu kırağı olup dağılıyor, içinde kalan kuleler bir süre yavaş ateş ediyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Then kill them before they reach the towers. Ballistas and mortars can shoot from outside the frost.',
          tr: 'O zaman kulelere varmadan öldür. Balistalar ve havanlar kırağının dışından atış yapabilir.',
        } },
        { speaker: 'pell', text: {
          en: 'Both boathouses feed one hooked road back past the smoking sheds. Guard both landings while the fishers bring the fuel home.',
          tr: 'İki kayıkhane de tütsü kulübelerinin önünden geri dönen kancalı bir yola çıkıyor. Balıkçılar yakıtı eve getirirken iki iskeleyi de koru.',
        } },
      ],
      outro: [
        { speaker: 'marit', text: {
          en: 'Both chimneys are drawing! Sit down, all of you. Hot trout, and nobody leaves hungry.',
          tr: 'İki baca da çekiyor! Oturun, hepiniz. Sıcak alabalık var, kimse aç kalkmayacak.',
        } },
        { speaker: 'bran', text: {
          en: 'The sledge drivers cross Pinewhite before dawn with the freight. They will take us.',
          tr: 'Kızakçılar şafaktan önce yükle Akçam’ı aşıyor. Bizi de götürecekler.',
        } },
        { speaker: 'tobb', text: {
          en: 'They also say the bells at the citadel stopped a month ago. Bells do not just stop.',
          tr: 'Bir de kaledeki çanların bir ay önce sustuğunu söylüyorlar. Çanlar kendiliğinden susmaz.',
        } },
      ],
    },
    i30: {
      intro: [
        { speaker: 'greta', text: {
          en: 'Stand clear of the runner! The brake shoe sheared on the trestle, and I am splicing a new line by hand.',
          tr: 'Kızaktan uzak durun! Fren pabucu sehpada koptu, yeni fren halatını elle ekliyorum.',
        } },
        { speaker: 'greta', text: {
          en: 'No brake, no freight. There are twelve sledges waiting behind this one.',
          tr: 'Fren yoksa yük de yok. Bunun arkasında on iki kızak bekliyor.',
        } },
        { speaker: 'bran', text: {
          en: 'Beetles on both roads, Pell. And basalt golems.',
          tr: 'İki yolda da böcekler var, Pell. Bazalt golemler de.',
        } },
        { speaker: 'pell', text: {
          en: 'A golem drops its guard when it is slowed. Slow it first, then cut through the shell.',
          tr: 'Golem yavaşlayınca zırhı düşer. Önce yavaşlat, sonra kabuğunu del.',
        } },
        { speaker: 'pell', text: {
          en: 'The switchback from the trestle meets the low logging road below the saddle. Hold the saddle and give Greta room to work.',
          tr: 'Sehpadan inen viraj, eyerin altında alçak kereste yoluyla buluşuyor. Eyeri tut, Greta’ya çalışacak yer aç.',
        } },
      ],
      outro: [
        { speaker: 'greta', text: {
          en: 'Count the lamps below us. Every sledge made it down.',
          tr: 'Aşağıdaki fenerleri say. Bütün kızaklar indi.',
        } },
        { speaker: 'wren', text: {
          en: 'And across the ravine, two lanterns are answering the red pennant. The bridge keepers have seen us.',
          tr: 'Yarığın karşısında da iki fener kızıl flamaya cevap veriyor. Köprü bekçileri bizi gördü.',
        } },
      ],
    },
    i31: {
      intro: [
        { speaker: 'hilde', text: {
          en: 'Feel the rope kick? A shield sledge is already on the north span. And the glacier moves under these bridges every day.',
          tr: 'Halatın teptiğini hissettin mi? Kuzey köprüsünde şimdiden kalkanlı bir kızak var. Bu köprülerin altında buzul her gün kayıyor.',
        } },
        { speaker: 'sela', text: {
          en: 'Sledge wardens. Their ice shield takes every hit first, and it freezes back together if you give it a quiet moment.',
          tr: 'Kızak bekçileri. Buz kalkanları her darbeyi önce kendisi karşılar, bir an rahat bırakırsan yeniden donar.',
        } },
        { speaker: 'pell', text: {
          en: 'Then never give it a quiet moment. Keep up steady damage. Tesla chains and mortar blasts crack the shield twice as fast.',
          tr: 'O zaman hiç rahat bırakma. Sürekli vur. Tesla zincirleri ve havan patlamaları kalkanı iki kat hızlı kırar.',
        } },
        { speaker: 'pell', text: {
          en: 'Two bridges, one anchorage on the west side. Keep both spans clear until the last sledge is over.',
          tr: 'İki köprü, batı yakasında tek bir bağlama yeri. Son kızak geçene kadar iki köprüyü de açık tut.',
        } },
      ],
      outro: [
        { speaker: 'hilde', text: {
          en: 'The last runner is on firm snow. Now watch the ridge.',
          tr: 'Son kızak da sağlam kara bastı. Şimdi sırta bak.',
        } },
        { text: {
          en: 'Hilde lifts her signal mirror. High on the ridge, a green flash answers from the great lens.',
          tr: 'Hilde işaret aynasını kaldırıyor. Sırtın tepesinde dev mercekten yeşil bir ışık cevap veriyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'The Auroral Orrery. My teacher Orla always wanted to see it. They say its lens can draw a map in light.',
          tr: 'Kutupışığı Gözlemevi. Hocam Orla onu hep görmek isterdi. Merceğinin ışıkla harita çizebildiği söylenir.',
        } },
      ],
    },
    i32: {
      intro: [
        { speaker: 'solveig', text: {
          en: 'Set that smoked glass against the lens. See? The green line misses the meridian by a thumb.',
          tr: 'O isli camı merceğe tut. Gördün mü? Yeşil çizgi meridyeni bir parmak ıskalıyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'Orla told me about this. When the lens is true, it traces whatever is wrong in the north.',
          tr: 'Orla bunu anlatmıştı. Mercek doğru durunca kuzeyde neyin bozuk olduğunu çizer.',
        } },
        { speaker: 'solveig', text: {
          en: 'Then hold the court while I turn the wheel. It is slow work, and I will not rush it.',
          tr: 'O zaman ben çarkı çevirirken avluyu tut. Yavaş bir iş, acele de etmeyeceğim.',
        } },
        { speaker: 'pell', text: {
          en: 'There is only one road, and it winds all the way in from the vault. Line it from end to end. Every bend is one more chance.',
          tr: 'Tek bir yol var, mahzenden buraya kadar kıvrıla kıvrıla geliyor. Baştan sona kulelerle diz. Her kıvrım bir fırsat daha.',
        } },
      ],
      outro: [
        { speaker: 'solveig', text: {
          en: 'There, on the glass! A waterfall, with a crack straight through its foot.',
          tr: 'İşte, camın üstünde! Bir çağlayan, dibinden boydan boya bir çatlak geçiyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'Stillfall. If the water behind it breaks through, it will flood the whole valley.',
          tr: 'Durgun Çağlayan. Arkasındaki su yarıp geçerse bütün vadiyi basar.',
        } },
        { speaker: 'mira', text: {
          en: 'One more thing. The lens puts the sun lower than the tables say. A hand lower than last year.',
          tr: 'Bir şey daha. Mercek güneşi cetvellerin söylediğinden alçakta gösteriyor. Geçen yıldan bir karış aşağıda.',
        } },
        { speaker: 'pell', text: {
          en: 'One trouble at a time. We reach the fall before the thaw.',
          tr: 'Her derdin sırası var. Buz çözülmeden çağlayana yetişiyoruz.',
        } },
      ],
    },
    i33: {
      intro: [
        { speaker: 'tam', text: {
          en: 'The plumb bob came back wet. Water is rising behind the frozen fall.',
          tr: 'Çekül ıslak çıktı. Donmuş çağlayanın arkasında su yükseliyor.',
        } },
        { speaker: 'tam', text: {
          en: 'There is an old sluice behind the ice. I can open it, but that wheel has not turned in forty years.',
          tr: 'Buzun arkasında eski bir bent kapağı var. Açabilirim ama o çark kırk yıldır dönmedi.',
        } },
        { speaker: 'tobb', text: {
          en: 'Forty years? Give me a minute and a pot of grease.',
          tr: 'Kırk yıl mı? Bana bir dakika ve bir kap gres verin.',
        } },
        { speaker: 'pell', text: {
          en: 'Raiders are coming down from two cave shelves above the basin. Guard both shelves until Tam can drain it.',
          tr: 'Akıncılar havuzun üstündeki iki mağara rafından iniyor. Tam havuzu boşaltana kadar iki rafı da koru.',
        } },
      ],
      outro: [
        { speaker: 'tam', text: {
          en: 'Hear the trough filling? The ice caves can drain again.',
          tr: 'Oluğun dolduğunu duyuyor musun? Buz mağaraları yeniden boşalabilir.',
        } },
        { speaker: 'sela', text: {
          en: 'Follow that ribbon of water uphill. Steam is rising at its source.',
          tr: 'O su şeridini yukarı doğru izleyin. Kaynağından buhar yükseliyor.',
        } },
      ],
    },
    i34: {
      intro: [
        { speaker: 'oskar', text: {
          en: 'Welcome to the baths. Normally I would hand you a towel. Today the spouts are cold.',
          tr: 'Kaplıcalara hoş geldiniz. Normalde size havlu verirdim. Bugün oluklar soğuk.',
        } },
        { speaker: 'oskar', text: {
          en: 'Steam is trapped inside the hill. If I can reach the valve and bleed it, the hill can breathe again.',
          tr: 'Buhar tepenin içinde sıkışmış. Vanaya ulaşıp boşaltabilirsem tepe yeniden nefes alır.',
        } },
        { speaker: 'bran', text: {
          en: 'Beetles on the switchbacks, Pell. A whole swarm of them.',
          tr: 'Virajlarda böcekler var, Pell. Koca bir sürü.',
        } },
        { speaker: 'pell', text: {
          en: 'One long road of switchbacks. Do not bunch your towers where the beetles burst. Spread them out and strike from afar.',
          tr: 'Virajlarla dolu tek ve uzun bir yol. Kulelerini böceklerin patladığı yerde yığma. Dağıt, uzaktan vur.',
        } },
      ],
      outro: [
        { speaker: 'oskar', text: {
          en: 'Hear that hiss? The hill is breathing. Hot baths for everyone tonight.',
          tr: 'Şu tıslamayı duyuyor musun? Tepe nefes alıyor. Bu akşam herkese sıcak banyo.',
        } },
        { speaker: 'oskar', text: {
          en: 'And this came up in the strainer. Something blue, with chisel marks on it.',
          tr: 'Bir de süzgece bu takıldı. Mavi bir şey, üstünde keski izleri var.',
        } },
        { speaker: 'tobb', text: {
          en: 'That is a piece of a bell tongue. Frozen so hard it shattered.',
          tr: 'Bu bir çan dilinin parçası. O kadar sert donmuş ki parçalanmış.',
        } },
        { speaker: 'tobb', text: {
          en: 'And these chisel marks are my family’s. Coldforge Delve, up the hill. My great-grandfather cast bells there.',
          tr: 'Bu keski izleri de benim ailemin. Yukarıdaki Soğukocak Madeni. Büyük dedem orada çan dökerdi.',
        } },
      ],
    },
    i35: {
      intro: [
        { speaker: 'gerd', text: {
          en: 'Listen to the citadel bell. Just a scrape. The Glacier Warden froze its tongue until it cracked clean through.',
          tr: 'Kalenin çanını dinle. Sadece bir sürtünme sesi. Buzul Muhafızı çanın dilini dondurdu, dil ortadan çatladı.',
        } },
        { speaker: 'gerd', text: {
          en: 'A Gearwright? You have your great-grandfather’s nose. He taught me to pour bronze in this very forge.',
          tr: 'Bir Gearwright mı? Büyük dedenin burnu sende. Bana tunç dökmeyi bu ocakta o öğretti.',
        } },
        { speaker: 'tobb', text: {
          en: 'Then let us pour one he would be proud of. Is the mould ready?',
          tr: 'O zaman onun gurur duyacağı bir tane dökelim. Kalıp hazır mı?',
        } },
        { speaker: 'gerd', text: {
          en: 'Ready. But the ore comes up two galleries, and the beetles are in both.',
          tr: 'Hazır. Ama cevher iki galeriden geliyor, böcekler de ikisinde.',
        } },
        { speaker: 'pell', text: {
          en: 'Two haulage galleries feed the forge. Keep both rails clear long enough to cast the tongue, and keep hitting the sledge wardens so their shields never set.',
          tr: 'İki taşıma galerisi ocağa çıkıyor. Dil dökülene kadar iki rayı da açık tut. Kızak bekçilerine de vurmaya devam et ki kalkanları donmasın.',
        } },
      ],
      outro: [
        { speaker: 'gerd', text: {
          en: 'It rang true on the first strike. Your great-grandfather would have wept, Tobb. I did.',
          tr: 'İlk vuruşta doğru çaldı. Büyük deden ağlardı, Tobb. Ben ağladım.',
        } },
        { speaker: 'tobb', text: {
          en: 'Something in my eye. Forge smoke.',
          tr: 'Gözüme bir şey kaçtı. Ocak dumanı.',
        } },
        { speaker: 'pell', text: {
          en: 'The bell is on the last cart. We follow the rails up to the citadel.',
          tr: 'Çan son vagonda. Rayları izleyip kaleye çıkıyoruz.',
        } },
        { speaker: 'sela', text: {
          en: 'The Glacier Warden will be waiting at the ice gate. It will not let the bells ring again without a fight.',
          tr: 'Buzul Muhafızı buz kapısında bekliyor olacak. Çanların yeniden çalmasına savaşmadan izin vermez.',
        } },
      ],
    },
    i36: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Frostveil. Every island in the north listens for this bell. While it is silent, they cannot hear each other.',
          tr: 'Kırağı Kalesi. Kuzeydeki her ada bu çanı dinler. Çan sustukça birbirlerini duyamazlar.',
        } },
        { speaker: 'bran', text: {
          en: 'The ice gate is opening. There it is, Pell. The Glacier Warden.',
          tr: 'Buz kapısı açılıyor. İşte orada, Pell. Buzul Muhafızı.',
        } },
        { speaker: 'sela', text: {
          en: 'At two-thirds and again at one-third it freezes the nearest tower solid and wakes three rime beetles from the ice.',
          tr: 'Canı üçte ikiye ve üçte bire indiğinde en yakın kuleyi taş gibi dondurur, buzun içinden üç kırağı böceği uyandırır.',
        } },
        { speaker: 'pell', text: {
          en: 'Then plant the towers far apart along both sides of the road. When it freezes one, the next must keep the road. Overcharge thaws a frozen tower.',
          tr: 'O zaman kuleleri yolun iki yanına aralıklı dik. Biri donunca yolu öbürü tutsun. Aşırı Şarj donmuş kuleyi çözer.',
        } },
        { speaker: 'pell', text: {
          en: 'Three approaches. The Warden takes the long road from the arch, and the two sally ports come in fast. If it reaches the court it costs us six lives. Hold all three while the bell crew crosses.',
          tr: 'Üç giriş var. Muhafız kemerden gelen uzun yolu izliyor, iki baskın kapısından gelenler hızlı. Avluya ulaşırsa altı can kaybederiz. Çan ekibi geçerken üçünü de tut.',
        } },
      ],
      outro: [
        { speaker: 'tobb', text: {
          en: 'Ring it, Gerd!',
          tr: 'Çal, Gerd!',
        } },
        { text: {
          en: 'The new tongue strikes. The note rolls down the ramparts and out across the ice.',
          tr: 'Yeni dil vuruyor. Ses surlardan aşağı yuvarlanıp buzun üstüne yayılıyor.',
        } },
        { speaker: 'ivar', text: {
          en: 'There! That faint note is the harbor bell answering ours. And another. Every island is ringing!',
          tr: 'İşte! O ince ses liman çanı, bizimkine cevap veriyor. Bir tane daha. Bütün adalar çalıyor!',
        } },
        { speaker: 'mira', text: {
          en: 'Pell. Look at the sun.',
          tr: 'Pell. Güneşe bak.',
        } },
        { speaker: 'pell', text: {
          en: 'A sliver of shadow is creeping across it. In the middle of the day.',
          tr: 'Üstünde ince bir gölge ilerliyor. Güpegündüz.',
        } },
        { speaker: 'ilse', text: {
          en: 'An eclipse. None is due for a hundred years. I have checked every table I own.',
          tr: 'Bir tutulma. Yüz yıl boyunca hiç tutulma yok. Elimdeki bütün cetvellere baktım.',
        } },
        { speaker: 'pell', text: {
          en: '“A sun that is going home,” the Herald said. Ilse, where did the first Skyhold stand?',
          tr: 'Haberci “evine dönen bir güneş” demişti. Ilse, ilk Skyhold nerede kurulmuştu?',
        } },
        { speaker: 'ilse', text: {
          en: 'In the broken isles. Right under that shadow.',
          tr: 'Kırık adalarda. Tam o gölgenin altında.',
        } },
      ],
    },
    // ---- Chapter 5: Eclipse Skies ----
    i37: {
      intro: [
        { speaker: 'pell', text: {
          en: 'The broken isles. The bell is still ringing behind us, but out here even the quay is drifting.',
          tr: 'Kırık adalar. Arkamızda çan hâlâ çalıyor, ama burada rıhtım bile sürükleniyor.',
        } },
        { speaker: 'ivar', text: {
          en: 'The Windlass can take you no closer. That loose chain is the only thing holding the two decks together.',
          tr: 'Windlass sizi daha fazla yaklaştıramaz. İki iskeleyi bir arada tutan tek şey şu gevşek zincir.',
        } },
        { speaker: 'tobb', text: {
          en: 'Then I get a line across before they part. Nobody touches the capstan but me.',
          tr: 'O zaman ayrılmadan karşıya bir halat geçiririm. Irgata benden başka kimse dokunmasın.',
        } },
        { speaker: 'mira', text: {
          en: 'It is noon, and I can see the stars.',
          tr: 'Öğlen olmuş, yıldızları görebiliyorum.',
        } },
        { speaker: 'pell', text: {
          en: 'One road, curling in from the quay postern. Line the curl and hold it until the last ferry catches a line.',
          tr: 'Rıhtım kapısından kıvrılarak gelen tek bir yol. Kıvrımı kulelerle diz, son feribot halatı yakalayana kadar tut.',
        } },
      ],
      outro: [
        { speaker: 'tobb', text: {
          en: 'The capstan holds. Both decks, one quay again.',
          tr: 'Irgat tuttu. İki iskele yeniden tek rıhtım.',
        } },
        { speaker: 'wren', text: {
          en: 'Across the dark, a lamp is answering from a broken rock. And another, a bridge length farther on.',
          tr: 'Karanlığın ötesinde kırık bir kayadan bir fener cevap veriyor. Bir köprü boyu ötede bir tane daha.',
        } },
        { speaker: 'ilse', text: {
          en: 'Someone still lives out here. On every chart I own, these isles are marked empty.',
          tr: 'Burada hâlâ yaşayan biri var. Bütün haritalarımda bu adalar boş diye işaretli.',
        } },
      ],
    },
    i38: {
      intro: [
        { speaker: 'arlo', text: {
          en: 'Step where I step. The rocks move under their own weight now. Three shards, one cable, and every span has to reach the next lantern.',
          tr: 'Benim bastığım yere bas. Kayalar artık kendi ağırlıklarıyla kayıyor. Üç parça, tek halat, her köprü bir sonraki fenere ulaşmak zorunda.',
        } },
        { speaker: 'arlo', text: {
          en: 'I am Arlo. I tend the bridges, like my mother, and hers. We were told to keep the lamps lit until someone came.',
          tr: 'Ben Arlo, köprülere bakarım. Annem de bakardı, onun annesi de. Biri gelene kadar fenerleri yanık tutmamız söylendi.',
        } },
        { speaker: 'pell', text: {
          en: 'Who told you?',
          tr: 'Kim söyledi?',
        } },
        { speaker: 'arlo', text: {
          en: 'Nobody remembers. Look out, the hounds are coming.',
          tr: 'Kimse hatırlamıyor. Dikkat, tazılar geliyor.',
        } },
        { speaker: 'sela', text: {
          en: 'Dusk hounds hunt in packs. When one falls, the rest howl and run faster.',
          tr: 'Alacakaranlık tazıları sürüyle avlanır. Biri düşünce kalanlar uluyup daha hızlı koşar.',
        } },
        { speaker: 'pell', text: {
          en: 'Then hit the whole pack at once, with mortar splash, tesla chains or frost. Picking them off one by one only speeds the rest. Guard the bridgeheads while Arlo takes up the slack.',
          tr: 'O zaman bütün sürüyü birden vur: havan, Tesla zinciri ya da ayaz. Tek tek avlamak kalanları hızlandırır. Arlo halatı gererken köprü başlarını koru.',
        } },
      ],
      outro: [
        { speaker: 'arlo', text: {
          en: 'The last pin is home. Look, a basket is coming across the wire.',
          tr: 'Son pim yerine oturdu. Bak, telden bir sepet geliyor.',
        } },
        { speaker: 'mira', text: {
          en: 'Mushrooms! A dozen little lights. Someone is growing light in that black grove.',
          tr: 'Mantar! Bir düzine küçük ışık. Biri o kara koruda ışık yetiştiriyor.',
        } },
      ],
    },
    i39: {
      intro: [
        { speaker: 'nessa', text: {
          en: 'Mind the beds. Under these leaves I grow my own dawn, one bed of honeycaps at a time.',
          tr: 'Yataklara dikkat. Bu yaprakların altında kendi şafağımı yetiştiriyorum, yatak yatak bal mantarı.',
        } },
        { speaker: 'nessa', text: {
          en: 'There has been no real morning here since before my grandmother was born. The honeycaps are all the sun we have.',
          tr: 'Büyükannem doğmadan önceden beri burada gerçek bir sabah olmadı. Bal mantarları elimizdeki tek güneş.',
        } },
        { speaker: 'mira', text: {
          en: 'Pell, these isles have been dark for generations. The eclipse is not new out here. It is old.',
          tr: 'Pell, bu adalar kuşaklardır karanlık. Tutulma burada yeni değil. Çok eski.',
        } },
        { speaker: 'bran', text: {
          en: 'Rime beetles again, Pell. And sledge wardens behind them.',
          tr: 'Yine kırağı böcekleri, Pell. Arkalarında da kalkanlı kızakçılar.',
        } },
        { speaker: 'pell', text: {
          en: 'Two root cellars open on opposite sides of the grove. Watch both mouths, and keep the southern nursery lit until dawn.',
          tr: 'İki kök mahzeni korunun karşı uçlarında açılıyor. İki ağzı da izle, güney fidanlığını şafağa kadar ışıkta tut.',
        } },
      ],
      outro: [
        { speaker: 'nessa', text: {
          en: 'A breeze! There has not been a breeze in the grove for years.',
          tr: 'Bir esinti! Koruda yıllardır esinti olmamıştı.',
        } },
        { text: {
          en: 'Nessa cups her last ember, but the light on her face comes from farther off.',
          tr: 'Nessa son korunu avuçlarının arasına alıyor, ama yüzündeki ışık daha uzaktan geliyor.',
        } },
        { speaker: 'wren', text: {
          en: 'A star has fallen beyond the grove. I saw it come down.',
          tr: 'Korunun ötesine bir yıldız düştü. Düşerken gördüm.',
        } },
      ],
    },
    i40: {
      intro: [
        { speaker: 'petra', text: {
          en: 'A star, fallen into my crater! Petra, assayer. Every scrap of star-metal here is still warm.',
          tr: 'Kraterime bir yıldız düştü! Ben Petra, ayarcıyım. Buradaki yıldız metalinin her kırıntısı hâlâ sıcak.',
        } },
        { speaker: 'petra', text: {
          en: 'I need light to sort the filings, and that lamp was bright enough to read by a moment ago.',
          tr: 'Talaşları ayırmak için ışık lazım, o fener az önce kitap okunacak kadar parlaktı.',
        } },
        { speaker: 'sela', text: {
          en: 'Veilcasters. That figure with the dark gauze throws a veil over the nearest tower, and the tower cannot see as far.',
          tr: 'Örtü büyücüleri. Koyu tüllü şu figür en yakın kulenin üstüne örtü atar, kule o kadar uzağı göremez.',
        } },
        { speaker: 'pell', text: {
          en: 'Make them your first target. Ballistas, mortars and the hero can strike them from outside their reach. Hold the ash switchback while Petra sorts the star.',
          tr: 'Onları ilk hedefin yap. Balistalar, havanlar ve kahraman onları erişimlerinin dışından vurabilir. Petra yıldızı ayırırken kül virajını tut.',
        } },
      ],
      outro: [
        { speaker: 'petra', text: {
          en: 'There. Watch when I tip the pan.',
          tr: 'İşte. Tavayı eğdiğimde izle.',
        } },
        { text: {
          en: 'All the bright filings swing one way, toward the broken dial on the next isle.',
          tr: 'Bütün parlak talaşlar tek bir yöne dönüyor, sonraki adadaki kırık güneş saatine doğru.',
        } },
        { speaker: 'tobb', text: {
          en: 'Star-metal. The old smiths made sky-nails from it. That is what holds an island in the sky.',
          tr: 'Yıldız metali. Eski demirciler gök çivilerini bundan yapardı. Bir adayı gökte tutan şey bu.',
        } },
      ],
    },
    i41: {
      intro: [
        { speaker: 'ambrose', text: {
          en: 'Two hour roads, and neither tells the right time. This dial has stood at the same hour for a hundred years.',
          tr: 'İki saat yolu var, ikisi de doğru saati göstermiyor. Bu kadran yüz yıldır aynı saatte duruyor.',
        } },
        { speaker: 'ambrose', text: {
          en: 'Ambrose, the last of the astronomers. Give me Petra’s star splinter. Set in the sight, it will make the dial read true.',
          tr: 'Ben Ambrose, gökbilimcilerin sonuncusu. Petra’nın yıldız kıymığını ver. Nişangaha oturursa kadran yeniden doğruyu gösterir.',
        } },
        { speaker: 'bran', text: {
          en: 'Hounds and veilcasters on both roads, Pell.',
          tr: 'İki yolda da tazılar ve örtü büyücüleri var, Pell.',
        } },
        { speaker: 'pell', text: {
          en: 'The twin processions circle the broken dial and meet at the west arcade. Hold the arcade while Ambrose sets the splinter.',
          tr: 'İki kafile kırık kadranın çevresini dolanıp batı kemeraltında buluşuyor. Ambrose kıymığı yerleştirirken kemeraltını tut.',
        } },
      ],
      outro: [
        { speaker: 'ambrose', text: {
          en: 'It moves! The shadow moves for the first time in a hundred years.',
          tr: 'Kıpırdıyor! Gölge yüz yıldır ilk kez kıpırdıyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'And its tip rests on the mark of a chain link. The anchor chains. Chainward.',
          tr: 'Ucu da bir zincir halkası işaretinin üstünde duruyor. Çapa zincirleri. Zincirkale.',
        } },
        { speaker: 'tobb', text: {
          en: 'The chains that hold the isles together. If they are slipping, that is why the rocks drift.',
          tr: 'Adaları bir arada tutan zincirler. Kayıyorlarsa kayaların sürüklenmesinin sebebi bu.',
        } },
      ],
    },
    i42: {
      intro: [
        { speaker: 'hollis', text: {
          en: 'Listen between the hammer blows. That click is the last tooth holding the anchor wheel.',
          tr: 'Çekiç sesleri arasında dinle. O tık sesi çapa çarkını tutan son diş.',
        } },
        { speaker: 'hollis', text: {
          en: 'Hollis, chain-warden. When that tooth slips, this whole isle goes drifting, and every chain tied to it.',
          tr: 'Ben Hollis, zincir bekçisi. O diş kayarsa bütün ada sürüklenir, ona bağlı her zincirle birlikte.',
        } },
        { speaker: 'tobb', text: {
          en: 'A pin of Petra’s star-metal will take any load. My family made pins like that, once.',
          tr: 'Petra’nın yıldız metalinden bir pim her yükü kaldırır. Ailem bir zamanlar böyle pimler yapardı.',
        } },
        { speaker: 'pell', text: {
          en: 'Two posterns feed the anchor yard. Guard the turn uphill to the wheel until the pin is in.',
          tr: 'İki arka kapı çapa avlusuna açılıyor. Pim yerine oturana kadar çarka çıkan yokuşun dönemecini koru.',
        } },
      ],
      outro: [
        { speaker: 'hollis', text: {
          en: 'The star-metal pin takes the load! The wheel holds.',
          tr: 'Yıldız metali pim yükü aldı! Çark tutuyor.',
        } },
        { text: {
          en: 'Far along the taut chain, a furnace door opens and the first forge breathes again.',
          tr: 'Gerilen zincirin çok ötesinde bir ocak kapısı açılıyor, ilk demirhane yeniden nefes alıyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'So that is it. Chains held these isles together long before anyone took the sun. Somebody stopped trusting them.',
          tr: 'Demek mesele bu. Kimse güneşi almadan çok önce de bu adaları zincirler bir arada tutuyordu. Biri onlara güvenmeyi bırakmış.',
        } },
      ],
    },
    i43: {
      intro: [
        { speaker: 'tobb', text: {
          en: 'The First Forge. The old smiths cooled the first sky-nail here. I never thought I would stand in it.',
          tr: 'İlk Demirhane. Eski demirciler ilk gök çivisini burada soğuttu. Bir gün burada duracağım aklıma gelmezdi.',
        } },
        { speaker: 'tobb', text: {
          en: 'We cast a new nail for the chain. Listen to the hammer. On the third stroke, the ladle goes down the lower channel.',
          tr: 'Zincir için yeni bir çivi dökeceğiz. Çekici dinleyin. Üçüncü vuruşta kepçe alt kanaldan iner.',
        } },
        { speaker: 'bran', text: {
          en: 'The hounds are thick tonight, Pell.',
          tr: 'Bu gece tazılar çok kalabalık, Pell.',
        } },
        { speaker: 'pell', text: {
          en: 'The road follows the cooling channels round the first anvil. Hold the casting floor until the nail takes its shape.',
          tr: 'Yol soğutma kanallarını izleyerek ilk örsün çevresini dolanıyor. Çivi şeklini alana kadar döküm zeminini tut.',
        } },
      ],
      outro: [
        { speaker: 'tobb', text: {
          en: 'Hold it to the light. See the holes? The old smiths punched them into every nail.',
          tr: 'Işığa tut. Delikleri görüyor musun? Eski demirciler her çiviye bunları delermiş.',
        } },
        { speaker: 'mira', text: {
          en: 'They make a little constellation! It is a map.',
          tr: 'Küçük bir takımyıldız oluşturuyorlar! Bu bir harita.',
        } },
        { speaker: 'ilse', text: {
          en: 'And I know the lamp that reads it: the index lamp of the Lumen Archive. I have searched for that archive all my life.',
          tr: 'Onu okuyan feneri de biliyorum: Işık Arşivi’nin dizin feneri. Bütün hayatım boyunca o arşivi aradım.',
        } },
      ],
    },
    i44: {
      intro: [
        { speaker: 'ilse', text: {
          en: 'The Lumen Archive. Every chart of the first Skyhold, and I am standing among them.',
          tr: 'Işık Arşivi. İlk Skyhold’un bütün haritaları burada, ben de aralarında duruyorum.',
        } },
        { speaker: 'ilse', text: {
          en: 'Slip the nail under the index lamp. If both book lifts stay clear and the rings turn together, one page will come back to its shelf.',
          tr: 'Çiviyi dizin fenerinin altına koy. İki kitap asansörü de açık kalır ve halkalar birlikte dönerse bir sayfa rafına geri gelir.',
        } },
        { speaker: 'pell', text: {
          en: 'The lifts open at opposite ends of the stacks. Guard the west vault while the index finds the lost chart.',
          tr: 'Asansörler rafların karşı uçlarında açılıyor. Dizin kayıp haritayı bulurken batı mahzenini koru.',
        } },
      ],
      outro: [
        { speaker: 'ilse', text: {
          en: 'Here it is, still warm from the lamp. In the Sovereign’s own hand.',
          tr: 'İşte, fenerden hâlâ sıcak. Hükümdar’ın kendi el yazısıyla.',
        } },
        { speaker: 'ilse', text: {
          en: '“The isles drift apart. The chains will not hold forever. I will take the sun into my crown. The wind will die, and we will stay together.”',
          tr: '“Adalar birbirinden uzaklaşıyor. Zincirler sonsuza kadar tutmaz. Güneşi tacıma alacağım. Rüzgâr ölecek, biz de bir arada kalacağız.”',
        } },
        { speaker: 'mira', text: {
          en: 'He did not take the sun to hurt anyone. He was afraid. And all this dark is what his fear has cost.',
          tr: 'Güneşi kimseye zarar vermek için almamış. Korkmuş. Bütün bu karanlık da korkusunun bedeli.',
        } },
        { speaker: 'bran', text: {
          en: 'The old knights swore their oath to the Sovereign. My order still speaks it, word for word: “To guard the isles and their crown.”',
          tr: 'Eski şövalyeler yeminlerini Hükümdar’a etti. Benim tarikatım hâlâ kelimesi kelimesine aynı yemini eder: “Adaları ve taçlarını korumak için.”',
        } },
        { speaker: 'bran', text: {
          en: 'I have thought about it all night. The isles come first. My oath was always to the isles.',
          tr: 'Bütün gece düşündüm. Önce adalar gelir. Yeminim hep adalaraydı.',
        } },
        { speaker: 'ilse', text: {
          en: 'Three ways lead onto the throne terrace. Only one bears the mark of the crown.',
          tr: 'Taht terasına üç yol çıkıyor. Yalnızca birinde taç işareti var.',
        } },
      ],
    },
    i45: {
      intro: [
        { speaker: 'pell', text: {
          en: 'The Eclipse Throne. The sun is inside that crown, and the Sovereign has not let go of it in centuries.',
          tr: 'Tutulma Tahtı. Güneş o tacın içinde, Hükümdar onu yüzyıllardır bırakmadı.',
        } },
        { speaker: 'sovereign', text: {
          en: 'You mended my chains. You cast my nails. And still you want the light. Give it back, and the isles drift apart.',
          tr: 'Zincirlerimi onardınız. Çivilerimi döktünüz. Yine de ışığı istiyorsunuz. Geri verirseniz adalar dağılır.',
        } },
        { speaker: 'pell', text: {
          en: 'Not anymore. The chains are new and the nails are true. Let go.',
          tr: 'Artık dağılmaz. Zincirler yeni, çiviler sağlam. Bırak onu.',
        } },
        { speaker: 'sovereign', text: {
          en: 'I let go of nothing.',
          tr: 'Hiçbir şeyi bırakmam.',
        } },
        { speaker: 'sela', text: {
          en: 'At two-thirds it eclipses the sun and every tower sees less far. At two-fifths it splits into two shadow halves and calls the hounds.',
          tr: 'Canı üçte ikiye inince güneşi örter, bütün kuleler daha kısa görür. Beşte ikide iki gölge yarısına bölünür ve tazıları çağırır.',
        } },
        { speaker: 'pell', text: {
          en: 'Spread the towers along the road. Keep Overcharge for the eclipse and your burst for the split.',
          tr: 'Kuleleri yol boyunca dağıt. Aşırı Şarj’ı tutulmaya, en güçlü vuruşlarını bölünmeye sakla.',
        } },
        { speaker: 'pell', text: {
          en: 'It comes through the tall arch, but the other two gates must hold as well. When the crown divides, both halves must fall.',
          tr: 'Yüksek kemerden geliyor, ama öbür iki kapı da tutmalı. Taç bölününce iki yarısı da düşmeli.',
        } },
      ],
      outro: [
        { text: {
          en: 'The two halves of the crown strike the lowest step and lie still: two pieces of black iron.',
          tr: 'Tacın iki yarısı en alt basamağa çarpıp kıpırtısız kalıyor: iki parça kara demir.',
        } },
        { text: {
          en: 'Light pours out of them and climbs back into the sky.',
          tr: 'İçlerinden ışık taşıyor ve göğe geri tırmanıyor.',
        } },
        { speaker: 'mira', text: {
          en: 'Pell. I can see my hand in the sunlight.',
          tr: 'Pell. Elimi güneş ışığında görebiliyorum.',
        } },
        { text: {
          en: 'On the terrace wall a grey cloak hangs empty. The Ashen Herald is gone, and this time he is not coming back.',
          tr: 'Teras duvarında boş bir gri pelerin asılı. Kül Habercisi gitti, bu sefer geri dönmeyecek.',
        } },
        { speaker: 'bran', text: {
          en: 'The isles are not drifting. The chains are holding.',
          tr: 'Adalar sürüklenmiyor. Zincirler tutuyor.',
        } },
        { speaker: 'pell', text: {
          en: 'My family kept the last watch for this day. Help me carry this hammer home.',
          tr: 'Ailem son nöbeti bu gün için tuttu. Bu çekici eve taşımama yardım et.',
        } },
      ],
    },
    // ---- Chapter 6: Sunspire Dunes ----
    i46: {
      intro: [
        { speaker: 'pell', text: {
          en: 'Warm wind, at last. The eclipse is behind us, and the sand-sea runs south as far as I can see.',
          tr: 'Sonunda ılık bir rüzgâr. Tutulma geride kaldı, kum denizi gözün alabildiğine güneye uzanıyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'The archive chart shows a road of light running south, spire to spire. No Skyhold map has marked it since the first one.',
          tr: 'Arşivdeki harita güneye, kuleden kuleye uzanan bir ışık yolu gösteriyor. İlk Skyhold’dan beri hiçbir harita onu işaretlememiş.',
        } },
        { speaker: 'wren', text: {
          en: 'And I brought a map. Just the one, as promised.',
          tr: 'Ben de bir harita getirdim. Söz verdiğim gibi, tek bir tane.',
        } },
        { speaker: 'zahir', text: {
          en: 'Travellers from the north! I am Zahir. We lens makers bend the sun into a single beam. Let me raise one on your quay.',
          tr: 'Kuzeyden yolcular! Ben Zahir. Biz mercekçiler güneşi tek bir ışına bükeriz. Rıhtımınıza bir tane kurayım.',
        } },
        { speaker: 'mira', text: {
          en: 'One beam? All the light in a single line? I have read about it, but I have never seen it.',
          tr: 'Tek ışın mı? Bütün ışık tek bir çizgide mi? Okudum ama hiç görmedim.',
        } },
        { speaker: 'pell', text: {
          en: 'A Sun Lens holds its beam on one foe and burns hotter the longer it stays. The road curls in from the arch, which gives the beam time. Secure the quay.',
          tr: 'Güneş Merceği ışınını tek bir düşmanda tutar, ne kadar uzun tutarsa o kadar ısınır. Yol kemerden kıvrılarak geliyor, bu da ışına zaman tanır. Rıhtımı güvene al.',
        } },
      ],
      outro: [
        { speaker: 'mira', text: {
          en: 'It held! Pell, did you see? At the end the beam went white. White!',
          tr: 'Dayandı! Pell, gördün mü? Sonunda ışın bembeyaz oldu. Bembeyaz!',
        } },
        { speaker: 'naya', text: {
          en: 'Ho, the quay! Naya, captain of this caravan. My sails are patched, but they are full.',
          tr: 'Hey, rıhtımdakiler! Ben Naya, bu kervanın kaptanı. Yelkenlerim yamalı ama rüzgârla dolu.',
        } },
        { speaker: 'naya', text: {
          en: 'The wells to the south have gone quiet, and my people are thirsty. I could use someone who can hold a road.',
          tr: 'Güneydeki kuyular sustu, insanlarım susuz. Bir yolu tutabilen birine ihtiyacım var.',
        } },
        { speaker: 'pell', text: {
          en: 'Then we ride with you.',
          tr: 'O zaman seninle geliyoruz.',
        } },
      ],
    },
    i47: {
      intro: [
        { speaker: 'naya', text: {
          en: 'Heat is shimmering over the steps. Do not trust your eyes here.',
          tr: 'Basamakların üstünde sıcak titriyor. Burada gözüne güvenme.',
        } },
        { speaker: 'sela', text: {
          en: 'Some of those dancers are not really there. Each one dances a double onto the road ahead of itself, and towers waste their shots on it.',
          tr: 'O dansçıların bazıları gerçekte orada değil. Her biri önündeki yola kendi eşini dans ettiriyor, kuleler de atışlarını ona harcıyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Splash and chains hit a dancer and its mirage together. When the dancer falls, its mirages fade with it.',
          tr: 'Alan hasarı ve zincirler dansçıyı ve serabını birlikte vurur. Dansçı düşünce serapları da onunla söner.',
        } },
        { speaker: 'pell', text: {
          en: 'Two arches, two short roads, and both end at the same steps. Strike the dancers, not their mirages.',
          tr: 'İki kemer, iki kısa yol, ikisi de aynı basamaklarda bitiyor. Dansçıları vur, seraplarını değil.',
        } },
      ],
      outro: [
        { speaker: 'wren', text: {
          en: 'The shimmer is settling. And behind the last dune… water. Real water, with palms around it.',
          tr: 'Titreme duruluyor. Son kumulun ardında da… su. Gerçek su, çevresinde palmiyeler.',
        } },
        { speaker: 'naya', text: {
          en: 'Three Wells! Sing, all of you. We drink tonight.',
          tr: 'Üç Kuyu! Şarkı söyleyin, hepiniz. Bu gece su içiyoruz.',
        } },
      ],
    },
    i48: {
      intro: [
        { speaker: 'idris', text: {
          en: 'Every caravan in the dunes drinks here. Three of them are coming in, and the raiders know it.',
          tr: 'Kumullardaki her kervan buradan içer. Üç kervan geliyor, akıncılar da bunu biliyor.',
        } },
        { speaker: 'idris', text: {
          en: 'I am Idris. My family has kept these wells since before the eclipse. We never saw the sun go dark. We only saw the wind go still.',
          tr: 'Ben İdris. Ailem bu kuyuları tutulmadan önce de tutardı. Güneşin karardığını hiç görmedik. Yalnızca rüzgârın durduğunu gördük.',
        } },
        { speaker: 'bran', text: {
          en: 'Cloud haulers overhead, Pell.',
          tr: 'Tepede bulut taşıyıcıları var, Pell.',
        } },
        { speaker: 'pell', text: {
          en: 'Bring them down early, or they drop their raiders right by the wells. Three gates share one aqueduct road. Guard it without abandoning the outer gates.',
          tr: 'Erken düşür, yoksa akıncılarını kuyuların dibine bırakırlar. Üç kapı tek bir su kemeri yolunu paylaşıyor. Dış kapıları bırakmadan o yolu koru.',
        } },
      ],
      outro: [
        { speaker: 'idris', text: {
          en: 'The skins are full. Now let me show you something.',
          tr: 'Tulumlar doldu. Şimdi size bir şey göstereyim.',
        } },
        { text: {
          en: 'Idris draws in the wet sand: a row of stone spires, and lines of wind singing between them.',
          tr: 'İdris ıslak kuma çiziyor: bir sıra taş kule, aralarında şarkı söyleyen rüzgâr çizgileri.',
        } },
        { speaker: 'ilse', text: {
          en: 'The same spires as my chart. The road of light starts there.',
          tr: 'Haritamdaki kulelerin aynısı. Işık yolu orada başlıyor.',
        } },
      ],
    },
    i49: {
      intro: [
        { speaker: 'sela', text: {
          en: 'Listen. The spires hum when the wind runs through them. It is the first wind song I have heard since the storms.',
          tr: 'Dinleyin. Rüzgâr içlerinden geçince kuleler uğulduyor. Fırtınalardan beri duyduğum ilk rüzgâr şarkısı bu.',
        } },
        { speaker: 'naya', text: {
          en: 'And the raiders follow the sound. Every year they come when the spires sing.',
          tr: 'Akıncılar da sesin peşinden gelir. Kuleler her şarkı söylediğinde gelirler.',
        } },
        { speaker: 'pell', text: {
          en: 'Veilcasters again. Take them first, from long range.',
          tr: 'Yine örtü büyücüleri var. Önce onları al, uzaktan.',
        } },
        { speaker: 'pell', text: {
          en: 'One road, and it crosses between the mirrors twice. Use towers that see the crossing both times, and guard the last turn between the mirrors.',
          tr: 'Tek bir yol var, aynaların arasından iki kez geçiyor. Geçidi iki kez de gören kuleler kur, aynaların arasındaki son dönemeci koru.',
        } },
      ],
      outro: [
        { speaker: 'wren', text: {
          en: 'The wind has dropped. From the tallest spire I can see sails. A whole town of them, crossing the dunes.',
          tr: 'Rüzgâr dindi. En yüksek kuleden yelkenler görüyorum. Koca bir kasaba, kumulları geçiyor.',
        } },
        { speaker: 'naya', text: {
          en: 'The Caravan Crown. My mother’s town. If anyone knows where the road goes, they do.',
          tr: 'Kervan Tacı. Annemin kasabası. Yolun nereye gittiğini bilen biri varsa onlardır.',
        } },
      ],
    },
    i50: {
      intro: [
        { speaker: 'naya', text: {
          en: 'The town is dropping anchor in the sand. And look up! Glass kites.',
          tr: 'Kasaba kuma demir atıyor. Yukarı bakın! Cam uçurtmalar.',
        } },
        { speaker: 'wren', text: {
          en: 'Kites with wings of glass. Corra would want one. Then she would shoot it down.',
          tr: 'Kanatları camdan uçurtmalar. Corra bir tane isterdi. Sonra da vururdu.',
        } },
        { speaker: 'sela', text: {
          en: 'Heavy shots glance off them. No single hit takes more than a tenth of their strength.',
          tr: 'Ağır atışlar üstlerinden kayıp gidiyor. Hiçbir darbe güçlerinin onda birinden fazlasını alamıyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Then quick, steady shots and beams, and save the ballista bolts for something else.',
          tr: 'O zaman hızlı, sürekli atışlar ve ışınlar. Balista oklarını başka işe sakla.',
        } },
        { speaker: 'pell', text: {
          en: 'The long road comes from the east arch. The west arch is right beside the town, so do not leave it bare.',
          tr: 'Uzun yol doğu kemerinden geliyor. Batı kemeri kasabanın hemen yanında, onu boş bırakma.',
        } },
      ],
      outro: [
        { speaker: 'naya', text: {
          en: 'The children are already polishing the brass mirrors. For luck, they say.',
          tr: 'Çocuklar pirinç aynaları şimdiden parlatıyor. Uğur için, diyorlar.',
        } },
        { text: {
          en: 'The children point east, to a temple where the sun is kept.',
          tr: 'Çocuklar doğuyu, güneşin saklandığı bir tapınağı gösteriyor.',
        } },
        { speaker: 'pell', text: {
          en: 'Kept? We have had our fill of people keeping the sun.',
          tr: 'Saklanan mı? Güneşi saklayanlardan yeterince çektik.',
        } },
        { speaker: 'naya', text: {
          en: 'Not kept like that. Kept like a fire you share.',
          tr: 'Öyle saklanmıyor. Paylaşılan bir ateş gibi saklanıyor.',
        } },
      ],
    },
    i51: {
      intro: [
        { speaker: 'samira', text: {
          en: 'Welcome to the temple of the morning. I am Samira. Each dawn we turn the great mirror and send the sun across the dunes.',
          tr: 'Sabah tapınağına hoş geldiniz. Ben Samira. Her şafak büyük aynayı çevirip güneşi kumulların ötesine yollarız.',
        } },
        { speaker: 'samira', text: {
          en: 'For a hundred years there was no sun to send. Now the light is back, and the mirror is stiff.',
          tr: 'Yüz yıl boyunca yollayacak güneş yoktu. Şimdi ışık geri döndü, ayna da tutuk.',
        } },
        { speaker: 'bran', text: {
          en: 'Burrowers in the water court, Pell. And hounds.',
          tr: 'Su avlusunda kazıcılar var, Pell. Tazılar da.',
        } },
        { speaker: 'pell', text: {
          en: 'Watch the cistern gate. The road follows the broad water court round to the inner keep. Cover the whole court, and splash where the burrowers surface.',
          tr: 'Sarnıç kapısını izle. Yol geniş su avlusunu dolanıp iç kaleye varıyor. Bütün avluyu kapla, kazıcıların çıktığı yere alan hasarı ver.',
        } },
      ],
      outro: [
        { text: {
          en: 'The mirror catches the sun and throws it across the dunes.',
          tr: 'Ayna güneşi yakalayıp kumulların üstüne fırlatıyor.',
        } },
        { speaker: 'mira', text: {
          en: 'Far off, another mirror answers. Then another. Pell, they are building a road out of light.',
          tr: 'Uzakta başka bir ayna cevap veriyor. Sonra bir başkası. Pell, ışıktan bir yol yapıyorlar.',
        } },
        { speaker: 'samira', text: {
          en: 'The old road. It runs to the Sunspire, where the light was first gathered. Nobody has walked it in a lifetime.',
          tr: 'Eski yol. Işığın ilk toplandığı Güneş Kulesi’ne gider. Bir ömürdür kimse onu yürümedi.',
        } },
      ],
    },
    i52: {
      intro: [
        { speaker: 'samira', text: {
          en: 'Each mirror tower passes the light on to the next. If one stops turning, the road breaks.',
          tr: 'Her ayna kulesi ışığı bir sonrakine aktarır. Biri dönmeyi bırakırsa yol kopar.',
        } },
        { speaker: 'naya', text: {
          en: 'Raiders are climbing the needles to break the chain. Glasswings too, and moths.',
          tr: 'Akıncılar zinciri kırmak için iğne kayalara tırmanıyor. Camkanatlar da var, güveler de.',
        } },
        { speaker: 'pell', text: {
          en: 'Lightning for the moths, steady shots for the glass.',
          tr: 'Güvelere yıldırım, cama sürekli atış.',
        } },
        { speaker: 'pell', text: {
          en: 'One winding road between the sandstone needles. Spread your towers along it and use the turns beneath the sails. Keep every mirror turning.',
          tr: 'Kumtaşı iğneler arasında kıvrılan tek bir yol. Kulelerini boyunca dağıt, yelkenlerin altındaki dönemeçleri kullan. Her ayna dönmeye devam etsin.',
        } },
      ],
      outro: [
        { text: {
          en: 'The last mirror flashes on a sandstone gate, taller than the Skyhold mill.',
          tr: 'Son ayna, Skyhold değirmeninden de yüksek kumtaşı bir kapıya ışık çakıyor.',
        } },
        { speaker: 'wren', text: {
          en: 'Something huge is sleeping in the sand before it. I can see it breathing.',
          tr: 'Önünde kumda dev bir şey uyuyor. Nefes aldığını görebiliyorum.',
        } },
        { speaker: 'samira', text: {
          en: 'The wyrm. Our grandmothers’ grandmothers sang it to sleep. They said it would wake when the light came home.',
          tr: 'Ejder. Büyükannelerimizin büyükanneleri onu şarkıyla uyuttu. Işık eve dönünce uyanacağını söylerlerdi.',
        } },
      ],
    },
    i53: {
      intro: [
        { speaker: 'zahir', text: {
          en: 'Dawnglass Works, where we pour the great lenses. The last one for the Sunspire is cooling now.',
          tr: 'Şafakcam Atölyesi, büyük mercekleri burada dökeriz. Güneş Kulesi’nin son merceği şimdi soğuyor.',
        } },
        { speaker: 'zahir', text: {
          en: 'If it cracks while it cools, it is only sand again. Keep the raiders off the furnace.',
          tr: 'Soğurken çatlarsa yeniden kum olur. Akıncıları ocaktan uzak tut.',
        } },
        { speaker: 'sela', text: {
          en: 'The ground is trembling. Whatever sleeps beneath the gate is waking.',
          tr: 'Yer titriyor. Kapının altında uyuyan her neyse uyanıyor.',
        } },
        { speaker: 'tobb', text: {
          en: 'And there are clay-shelled tortoises on the hot roads.',
          tr: 'Sıcak yollarda da kil kabuklu kaplumbağalar var.',
        } },
        { speaker: 'pell', text: {
          en: 'Quick shots to loosen the plates, then a heavy blow. Two columns are coming along the hot glass roads. Stop both before they reach the furnace.',
          tr: 'Hızlı atışlarla plakaları gevşet, sonra ağır darbe. Sıcak cam yollarından iki kol geliyor. Ocağa varmadan ikisini de durdur.',
        } },
      ],
      outro: [
        { speaker: 'zahir', text: {
          en: 'Cooled, clear and whole. Carry it gently.',
          tr: 'Soğudu, berrak ve sağlam. Nazikçe taşıyın.',
        } },
        { text: {
          en: 'The lens is set. The light strikes the spire and the whole dune shivers. Rings of scale rise out of the sand.',
          tr: 'Mercek yerine oturuyor. Işık kuleye çarpıyor, bütün kumul ürperiyor. Kumun içinden pul halkaları yükseliyor.',
        } },
        { speaker: 'bran', text: {
          en: 'It is a wyrm, Pell. And it is coming.',
          tr: 'Bir ejder bu, Pell. Ve geliyor.',
        } },
      ],
    },
    i54: {
      intro: [
        { speaker: 'samira', text: {
          en: 'It is not wicked. It has guarded the south road in its sleep for centuries. Now it is awake, and the light frightens it.',
          tr: 'Kötü değil. Yüzyıllardır uykusunda güney yolunu korudu. Şimdi uyandı ve ışık onu korkutuyor.',
        } },
        { speaker: 'mira', text: {
          en: 'Then we do not have to destroy it. Only turn it back.',
          tr: 'O zaman onu yok etmek zorunda değiliz. Geri çevirmemiz yeter.',
        } },
        { speaker: 'sela', text: {
          en: 'Three coils trail behind it, and each one turns aside part of every blow to the head. At half strength it molts, grows a coil back and calls mirage dancers.',
          tr: 'Arkasında üç halka sürünüyor, her biri başa gelen her darbenin bir kısmını savuşturur. Gücü yarıya inince deri değiştirir, bir halkasını geri büyütür ve serap dansçılarını çağırır.',
        } },
        { speaker: 'pell', text: {
          en: 'Break the coils first, then burst the head. Keep something in reserve for the molt.',
          tr: 'Önce halkaları kır, sonra başa yüklen. Deri değiştirme için elinde bir şey sakla.',
        } },
        { speaker: 'pell', text: {
          en: 'It comes down the middle road, but the other two gates must hold as well. If the wyrm reaches the keep, Skyhold falls.',
          tr: 'Ortadaki yoldan iniyor, ama öbür iki kapı da tutmalı. Ejder kaleye ulaşırsa Skyhold düşer.',
        } },
      ],
      outro: [
        { text: {
          en: 'The wyrm lifts its head into the light, blinks once, and sinks back into the sand.',
          tr: 'Ejder başını ışığa kaldırıyor, bir kez gözünü kırpıyor ve kumun içine geri gömülüyor.',
        } },
        { speaker: 'samira', text: {
          en: 'It is going back to sleep. The road is safe while it dreams.',
          tr: 'Yeniden uykuya dalıyor. O rüya gördükçe yol güvende.',
        } },
        { text: {
          en: 'The Sunspire burns gold. One by one its mirrors turn, and point farther south than any chart.',
          tr: 'Güneş Kulesi altın gibi yanıyor. Aynaları teker teker dönüyor ve herhangi bir haritadan daha güneyi gösteriyor.',
        } },
        { speaker: 'ilse', text: {
          en: 'Past the edge of my chart. Past the edge of every chart.',
          tr: 'Haritamın kenarının ötesi. Bütün haritaların kenarının ötesi.',
        } },
        { speaker: 'wren', text: {
          en: 'I may need a second map.',
          tr: 'Bana ikinci bir harita lazım olabilir.',
        } },
        { speaker: 'pell', text: {
          en: 'The south is open. Wherever the light can reach, Skyhold can follow.',
          tr: 'Güney açık. Işığın ulaşabildiği her yere Skyhold da gidebilir.',
        } },
      ],
    },
  },
  // ---- Chapter interludes (after each chapter's title card) and the epilogue ----
  interludes: {
    ch1: [
      { text: {
        en: 'Dawn over the mill. The sails are turning, and Odo has packed enough bread for a week.',
        tr: 'Değirmenin üstünde şafak. Kanatlar dönüyor, Odo bir haftalık ekmek hazırlamış.',
      } },
      { speaker: 'odo', text: {
        en: 'Two loaves each, and honey for the road. Bring me back news, Warden. Good news, if you can find any.',
        tr: 'Herkese iki somun, yol için de bal. Bana haber getir, Muhafız. Bulabilirsen iyi haber.',
      } },
      { speaker: 'bran', text: {
        en: 'The raiders’ trail runs out over the sunlit isles. It is still fresh.',
        tr: 'Akıncıların izi güneşli adalara doğru uzanıyor. Hâlâ taze.',
      } },
      { speaker: 'pell', text: {
        en: 'Then we follow it, island by island, and we hold every road we cross. Whoever sent them will notice.',
        tr: 'O zaman ada ada izleriz, geçtiğimiz her yolu da tutarız. Onları yollayan her kimse fark edecektir.',
      } },
      { text: {
        en: 'Pell unrolls the old map on the cart and draws the first mark of the voyage.',
        tr: 'Pell eski haritayı arabanın üstüne seriyor ve yolculuğun ilk işaretini çiziyor.',
      } },
    ],
    ch2: [
      { text: {
        en: 'The road north climbs into the weather. Snow at noon, thunder at supper, and a wind that changes its mind every hour.',
        tr: 'Kuzey yolu havanın içine tırmanıyor. Öğlen kar, akşam yemeğinde gök gürültüsü, her saat fikir değiştiren bir rüzgâr.',
      } },
      { speaker: 'mira', text: {
        en: '“The sun was only lent to you,” the Herald said. Lent by whom? And who wants it back?',
        tr: 'Haberci “Güneş size yalnızca ödünç verildi” demişti. Kim verdi? Kim geri istiyor?',
      } },
      { speaker: 'tobb', text: {
        en: 'Whoever it is, they send iron giants with crowns on their chests. I would like a word with their smith.',
        tr: 'Her kimse, göğsünde taç olan demir devler yolluyor. Demircisiyle iki çift laf etmek isterdim.',
      } },
      { speaker: 'pell', text: {
        en: 'The storm towers of the north have gone quiet one by one. If the weather is broken, someone broke it. We find out who.',
        tr: 'Kuzeyin fırtına kuleleri birer birer sustu. Hava bozulduysa onu biri bozdu. Kim olduğunu bulacağız.',
      } },
    ],
    ch3: [
      { text: {
        en: 'A ferry carries the party through the fog. Somewhere ahead a bell should be ringing. None is.',
        tr: 'Bir feribot ekibi sisin içinden taşıyor. İleride bir yerde bir çan çalıyor olmalıydı. Hiçbiri çalmıyor.',
      } },
      { speaker: 'ilse', text: {
        en: 'On my charts the ferry routes are a necklace: a bell for every fog bank, a lantern for every night.',
        tr: 'Haritalarımda feribot yolları bir kolye gibidir: her sis için bir çan, her gece için bir fener.',
      } },
      { speaker: 'mira', text: {
        en: '“Ask the lanterns while they still burn.” I keep hearing it. As if he wanted us to ask.',
        tr: '“Fenerlere sorun, hâlâ yanarken.” Kulağımdan gitmiyor. Sanki sormamızı istiyormuş gibi.',
      } },
      { speaker: 'pell', text: {
        en: 'Then we ask them. And we keep every one of them burning while we do.',
        tr: 'O zaman soracağız. Sorarken de her birini yanık tutacağız.',
      } },
    ],
    ch4: [
      { text: {
        en: 'The ferry noses north until the water thickens to slush, then to ice. Dunn throws a rope ladder over the side.',
        tr: 'Feribot kuzeye ilerliyor, su önce bulamaca, sonra buza dönüyor. Dunn bordadan bir ip merdiven sarkıtıyor.',
      } },
      { speaker: 'dunn', text: {
        en: 'This is where I leave you. Bring that ship home, then come and tell me about it.',
        tr: 'Sizi burada bırakıyorum. O gemiyi kurtarın, sonra gelip bana anlatın.',
      } },
      { speaker: 'sela', text: {
        en: 'It is midsummer, Pell, and the sea is frozen. It is the same sickness as the storms, only colder.',
        tr: 'Yaz ortası, Pell, deniz donmuş. Fırtınalarla aynı hastalık, yalnızca daha soğuk.',
      } },
      { speaker: 'pell', text: {
        en: 'Somebody up there is swinging a lamp. That is reason enough.',
        tr: 'Yukarıda biri fener sallıyor. Gitmemiz için bu yeter.',
      } },
    ],
    ch5: [
      { text: {
        en: 'Every day the shadow eats a little more of the sun. By the time the Windlass reaches the broken isles, noon looks like dusk.',
        tr: 'Gölge her gün güneşten biraz daha yiyor. Windlass gemisi kırık adalara vardığında öğlen alacakaranlık gibi.',
      } },
      { speaker: 'ivar', text: {
        en: 'Nobody sails this way. Nobody has for a hundred years. The charts only say: here the sky is broken.',
        tr: 'Buraya kimse gelmez. Yüz yıldır kimse gelmedi. Haritalarda yalnızca şu yazar: burada gök kırık.',
      } },
      { speaker: 'bran', text: {
        en: 'My order speaks an old oath about this place. We swear it every year, and none of us knows what it means.',
        tr: 'Tarikatımın burayla ilgili eski bir yemini var. Her yıl ederiz, ne anlama geldiğini hiçbirimiz bilmeyiz.',
      } },
      { speaker: 'pell', text: {
        en: 'Then this is where we learn. Skyhold began here. Whatever is wrong with the sun began here too.',
        tr: 'O zaman burada öğreneceğiz. Skyhold burada başladı. Güneşteki bozukluk da burada başladı.',
      } },
    ],
    ch6: [
      { text: {
        en: 'The mill turns in full sunlight. A season passes, and isle by isle the sky knits itself back together.',
        tr: 'Değirmen tam güneşte dönüyor. Bir mevsim geçiyor, gök ada ada yeniden örülüyor.',
      } },
      { speaker: 'odo', text: {
        en: 'A letter from the Warden! She says she cannot sit still. She says the sand-sea in the south is calling.',
        tr: 'Muhafız’dan mektup var! Yerinde duramıyormuş. Güneydeki kum denizi onu çağırıyormuş.',
      } },
      { speaker: 'ilse', text: {
        en: 'I found one more chart in the archive. Mirror spires far to the south, and a note in the margin: “Where the light can go.”',
        tr: 'Arşivde bir harita daha buldum. Çok güneyde aynalı kuleler, kenarında da bir not: “Işığın gidebildiği yer.”',
      } },
      { speaker: 'mira', text: {
        en: 'They say the lens makers there can bend sunlight into a single beam. I have to see that.',
        tr: 'Oradaki mercekçilerin güneşi tek bir ışına bükebildiği söyleniyor. Bunu görmem lazım.',
      } },
      { speaker: 'pell', text: {
        en: 'The sun is home. Now let us see how far it can take us.',
        tr: 'Güneş evinde. Şimdi bizi ne kadar uzağa götürebileceğine bakalım.',
      } },
    ],
  },
  ending: [
    { text: {
      en: 'The Sovereign falls, and the dark disc over the throne cracks like old glass. A thin gold edge of sun slips through.',
      tr: 'Hükümdar düşüyor. Tahtın üstündeki kara disk eski bir cam gibi çatlıyor, aradan güneşin ince, altın kenarı sızıyor.',
    } },
    { text: {
      en: 'Far behind us, the first light reaches Skyhold. The windmill turns again, and the lanterns on the hill can finally rest.',
      tr: 'Çok gerimizde ilk ışık Skyhold’a varıyor. Yel değirmeni yeniden dönüyor, tepedeki fenerler sonunda dinlenebilir.',
    } },
    { speaker: 'bran', text: {
      en: 'My order has a new oath now. “To guard the isles.” Nothing more.',
      tr: 'Tarikatımın artık yeni bir yemini var. “Adaları korumak için.” O kadar.',
    } },
    { speaker: 'tobb', text: {
      en: 'I am going back to Coldforge. Gerd says the forge needs a Gearwright, and for once I agree with somebody.',
      tr: 'Soğukocak’a dönüyorum. Gerd ocağın bir Gearwright’a ihtiyacı olduğunu söylüyor, ilk defa birine hak veriyorum.',
    } },
    { speaker: 'wren', text: {
      en: 'Corra wants the weather kites flying again. I said I would help. With a map.',
      tr: 'Corra hava uçurtmalarını yeniden uçurmak istiyor. Yardım edeceğimi söyledim. Haritayla.',
    } },
    { speaker: 'sela', text: {
      en: 'The wind blows wherever it likes again. I have never been so glad to be rained on.',
      tr: 'Rüzgâr yine dilediği yere esiyor. Yağmurda ıslanmaktan hiç bu kadar mutlu olmamıştım.',
    } },
    { speaker: 'mira', text: {
      en: 'And I am staying in the archive with Ilse. There are a thousand charts of light in there, and I have read four.',
      tr: 'Ben de Ilse’yle arşivde kalıyorum. Orada ışığa dair bin harita var, ben dördünü okudum.',
    } },
    { speaker: 'pell', text: {
      en: 'Chains mended, bridges rehung, forges lit. And the old hammer hangs on the mill wall, where the sun finds it first every morning. That is enough for an old warden.',
      tr: 'Zincirler onarıldı, köprüler yeniden gerildi, ocaklar yandı. Eski çekiç de değirmenin duvarında asılı, her sabah güneş önce onu buluyor. Yaşlı bir muhafıza bu yeter.',
    } },
  ],
};
