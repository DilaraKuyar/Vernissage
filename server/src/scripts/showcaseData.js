// Content for seedShowcase.js: fictional curators, their exhibitions and the conversation around them.
// Every person here is invented (names are made up, emails use example.com). `key` is only used inside these
// scripts; it is also the username the account had before it got a real-looking name (see
// updateShowcaseUsers.js). `avatar` is a square detail of a Met artwork without people in it (see
// showcaseAvatars.js). The artworks are real
// public-domain objects from The Met, picked by hand for each exhibition and checked against the Met API
// (public domain, has an image, no "Style of" / "Follower of" attribution). Wall texts are keyed by
// metObjectId so they always sit next to the artwork they describe.
// `spares` are used only if one of the main artworks is no longer available at the Met.

// Taste tags. RELATED lists pairs that are close enough that their fans often follow each other.
export const RELATED = [
  ['impressionism', 'postimp'],
  ['ukiyoe', 'postimp'],
  ['ukiyoe', 'impressionism'],
  ['renaissance', 'greek'],
  ['baroque', 'dutch'],
  ['baroque', 'renaissance'],
  ['romanticism', 'american'],
  ['romanticism', 'impressionism'],
  ['nouveau', 'modern'],
  ['nouveau', 'ukiyoe'],
  ['egypt', 'greek'],
  ['dutch', 'impressionism'],
];

// The admin and the demo curator get their email and password from .env (see seedShowcase.js).
export const ADMIN = {
  key: 'admin',
  username: 'admin',
  bio: 'Keeping the galleries tidy and the featured wall fresh.',
  tastes: [],
  joinedDaysAgo: 28,
};

export const CURATOR = {
  key: 'demo_curator',
  username: 'Clara Whitcombe',
  bio: 'Light through a window, in Delft or in Paris. I build small shows about quiet rooms, still tables and the women who sat in them.',
  // Renoir, Still Life with Peaches and Grapes
  avatar: { metObjectId: 437428, crop: { x: 0.17, y: 0.2, size: 0.5 } },
  tastes: ['impressionism', 'dutch'],
  joinedDaysAgo: 27,
};

// Fictional community members. All of them log in with SEED_USER_PASSWORD.
export const USERS = [
  {
    key: 'chiaroscuro_hours',
    username: 'Matteo Ferrantini',
    email: 'matteo.ferrantini@example.com',
    bio: 'Candlelight, deep shadow and a hand reaching out of the dark. Baroque painting is my whole personality.',
    // De Heem, Still Life with a Glass and Oysters
    avatar: { metObjectId: 436636, crop: { x: 0.22, y: 0.11, size: 0.62 } },
    tastes: ['baroque'],
    joinedDaysAgo: 26,
  },
  {
    key: 'cypress_and_wheat',
    username: 'Julien Maresquel',
    email: 'julien.maresquel@example.com',
    bio: 'Thick paint, loud color, no apologies. I mostly write about Van Gogh, Cezanne and the painters who came after the Impressionists.',
    // Van Gogh, Cypresses
    avatar: { metObjectId: 437980, crop: { x: 0.36, y: 0.03, size: 0.6 } },
    tastes: ['postimp'],
    joinedDaysAgo: 26,
  },
  {
    key: 'plein_air_mornings',
    username: 'Elif Sarman',
    email: 'elif.sarman@example.com',
    bio: 'Early trains to the river, a folding stool, and the Impressionists for company.',
    // Pissarro, Poplars, Eragny
    avatar: { metObjectId: 437307, crop: { x: 0.25, y: 0.06, size: 0.62 } },
    tastes: ['impressionism'],
    joinedDaysAgo: 25,
  },
  {
    key: 'floating_world_prints',
    username: 'Haruka Minobe',
    email: 'haruka.minobe@example.com',
    bio: 'Woodblock prints from Edo: waves, actors, courtesans, rain. I could look at Hokusai all day and sometimes do.',
    // Hiroshige, Camellia and Bird
    avatar: { metObjectId: 36719, crop: { x: 0.38, y: 0.1, size: 0.55 } },
    tastes: ['ukiyoe'],
    joinedDaysAgo: 25,
  },
  {
    key: 'tempera_and_gold',
    username: 'Zeynep Aldemir',
    email: 'zeynep.aldemir@example.com',
    bio: 'Gold ground, egg tempera and the first painted faces that look back at you. Early Renaissance, north and south of the Alps.',
    // Length of velvet, 16th century
    avatar: { metObjectId: 227208, crop: { x: 0.08, y: 0.36, size: 0.8 } },
    tastes: ['renaissance'],
    joinedDaysAgo: 24,
  },
  {
    key: 'tulip_ledger',
    username: 'Pieter Hoekwater',
    email: 'pieter.hoekwater@example.com',
    bio: 'Dutch Golden Age interiors, portraits and skies. Give me a black-and-white tiled floor and I am happy.',
    // Bosschaert, Bouquet of Flowers in a Roemer
    avatar: { metObjectId: 922227, crop: { x: 0.16, y: 0.12, size: 0.6 } },
    tastes: ['dutch'],
    joinedDaysAgo: 24,
  },
  {
    key: 'stormlight_wanderer',
    username: 'Annika Reinholt',
    email: 'annika.reinholt@example.com',
    bio: 'Shipwrecks, moonlight, volcanoes, feelings. Romantic painting from Dresden to Paris.',
    // Balke, The North Cape by Moonlight
    avatar: { metObjectId: 441379, crop: { x: 0.28, y: 0.03, size: 0.34 } },
    tastes: ['romanticism'],
    joinedDaysAgo: 23,
  },
  {
    key: 'nile_reed_notes',
    username: 'Salma Gharib',
    email: 'salma.gharib@example.com',
    bio: 'Ancient Egypt, mostly the small things: amulets, shabtis, faience animals and the people who made them.',
    // Hippopotamus ("William")
    avatar: { metObjectId: 544227, crop: { x: 0.1, y: 0.28, size: 0.82 } },
    tastes: ['egypt'],
    joinedDaysAgo: 23,
  },
  {
    key: 'red_figure_rooms',
    username: 'Kerem Soydan',
    email: 'kerem.soydan@example.com',
    bio: 'Greek vases and marble. I like reading the myths painted around a pot one figure at a time.',
    // Terracotta owl skyphos
    avatar: { metObjectId: 257599, crop: { x: 0.33, y: 0.27, size: 0.42 } },
    tastes: ['greek'],
    joinedDaysAgo: 22,
  },
  {
    key: 'whiplash_line',
    username: 'Odette Vanmarcke',
    email: 'odette.vanmarcke@example.com',
    bio: 'Iridescent glass, curling stems, dragonfly wings. Art Nouveau in every material it touched.',
    // Galle, "Autumn Crocus" Vase
    avatar: { metObjectId: 483825, crop: { x: 0.2, y: 0.1, size: 0.6 } },
    tastes: ['nouveau'],
    joinedDaysAgo: 22,
  },
  {
    key: 'hudson_river_haze',
    username: 'Caleb Thornbury',
    email: 'caleb.thornbury@example.com',
    bio: 'American painting from Copley to Sargent, with a soft spot for the Hudson River School and its enormous skies.',
    // Kensett, October in the Marshes
    avatar: { metObjectId: 11317, crop: { x: 0.42, y: 0.2, size: 0.45 } },
    tastes: ['american'],
    joinedDaysAgo: 25,
  },
  {
    key: 'wave_and_brushstroke',
    username: 'Melis Karaman',
    email: 'melis.karaman@example.com',
    bio: 'Where Edo prints meet Paris painting. Japonisme, Hiroshige, Van Gogh, and the conversation between them.',
    // Hokusai, Under the Wave off Kanagawa
    avatar: { metObjectId: 45434, crop: { x: 0.22, y: 0.05, size: 0.4 } },
    tastes: ['ukiyoe', 'postimp'],
    joinedDaysAgo: 21,
  },
  {
    key: 'marble_and_tempera',
    username: 'Lucia Benedettini',
    email: 'lucia.benedettini@example.com',
    bio: 'Ancient sculpture and the Renaissance painters who studied it. Gods in stone and gods in oil.',
    // Capital with Acanthus Leaves
    avatar: { metObjectId: 453855, crop: { x: 0.2, y: 0.1, size: 0.65 } },
    tastes: ['renaissance', 'greek'],
    joinedDaysAgo: 20,
  },
  {
    key: 'line_and_nerve',
    username: 'Tobias Wieninger',
    email: 'tobias.wieninger@example.com',
    bio: 'Vienna 1900 and the years that broke it open. Klimt, Schiele, glass, posters and early modern painting.',
    // Schiele, Street Cart (the umbrella)
    avatar: { metObjectId: 483445, crop: { x: 0.03, y: 0.13, size: 0.4 } },
    tastes: ['nouveau', 'modern'],
    joinedDaysAgo: 19,
  },
  {
    key: 'salt_and_varnish',
    username: 'Fergus Tulloch',
    email: 'fergus.tulloch@example.com',
    bio: 'Sea painters on both sides of the Atlantic: Turner, Homer, Lane. Romantic storms and American harbors.',
    // Homer, Northeaster
    avatar: { metObjectId: 11130, crop: { x: 0.3, y: 0.12, size: 0.58 } },
    tastes: ['romanticism', 'american'],
    joinedDaysAgo: 18,
  },
];

// Featured by the admin (2-3 public exhibitions).
export const FEATURED = ['van_gogh_restless', 'hokusai_fuji', 'baroque_dark'];

export const EXHIBITIONS = [
  // ---------- chiaroscuro_hours (Baroque) ----------
  {
    key: 'baroque_dark',
    owner: 'chiaroscuro_hours',
    title: 'Out of the Dark: Baroque Light',
    description:
      'Around 1600 Caravaggio turned the lights off in European painting. Figures step out of black backgrounds, lit from a single side, close enough to touch. This room follows that idea through the painters who took it up in Rome, Naples, Lorraine and Spain. Walk slowly and let your eyes adjust.',
    roomTheme: 'dark',
    daysAgo: 21,
    popularity: 0.85,
    items: [437986, 436453, 436839, 436838, 441971, 437970, 439933, 437333, 437763],
    spares: [],
    hot: [437986],
    wallTexts: {
      436453:
        'Artemisia Gentileschi was one of the most admired painters of her century. Esther faints as she risks her life to plead with the king for her people.',
      437986:
        'One of the last paintings Caravaggio made, in 1610. Three hands do all the talking: the accusing finger, the pointing soldier, and Peter pointing at himself.',
      436839:
        'A candle, a skull, a mirror. La Tour strips the scene to almost nothing and lets the flame carry it.',
      436838:
        'Watch the hands, not the faces. While the old woman tells his fortune, the young man is being robbed from both sides.',
    },
    comments: [
      [
        'tulip_ledger',
        'The jump from the Caravaggio Denial to the La Tour Magdalen is perfect. Two completely different kinds of night.',
      ],
      [
        'tempera_and_gold',
        'I came for the Caravaggio and stayed for the Fortune-Teller. I had never noticed the second thief on the right.',
      ],
      [
        'stormlight_wanderer',
        'Dark room theme was the right call. The candle in the Magdalen practically flickers.',
      ],
      [
        'chiaroscuro_hours',
        'Thank you! Hanging it in the dark room felt like cheating, but it works.',
      ],
      [
        'marble_and_tempera',
        'Artemisia Gentileschi deserves more attention. Glad to see her here.',
      ],
      ['demo_curator', 'This is the show I send to friends who think old paintings are boring.'],
    ],
  },
  {
    key: 'baroque_rubens',
    owner: 'chiaroscuro_hours',
    title: 'Hunts, Saints and Sitters: Rubens and His Circle',
    description:
      'Antwerp in the 1600s produced the most energetic painting in Europe. Rubens ran a huge studio, Van Dyck trained in it and left to paint kings, and Jordaens kept the earthy side of Flemish painting alive. Altarpieces, hunting scenes and family portraits, all painted with the same appetite.',
    roomTheme: 'warm',
    daysAgo: 12,
    popularity: 0.45,
    items: [437532, 436258, 437529, 437536, 437531, 436253, 436263, 436252, 436798],
    spares: [436264],
    hot: [],
    wallTexts: {
      437532:
        'Rubens painted himself with his second wife, Helena Fourment, and their son Frans in the garden of their Antwerp house.',
      436252:
        'The greyhound pressing against the duke was a symbol of loyalty. In London Van Dyck painted the court of Charles I with exactly this easy elegance.',
      436258:
        "Van Dyck painted himself at about twenty, already the star assistant in Rubens's studio.",
      436263:
        'A quick oil sketch on a small panel. Sketches like this let Van Dyck test a pose before committing to a large canvas.',
    },
    comments: [
      ['tulip_ledger', 'The Wolf and Fox Hunt is pure chaos in the best way.'],
      [
        'marble_and_tempera',
        'Nice to see Van Dyck oil sketches next to the finished portraits. You can watch him think.',
      ],
    ],
  },
  {
    key: 'baroque_spain',
    owner: 'chiaroscuro_hours',
    status: 'draft',
    title: 'Spanish Golden Age (work in progress)',
    description: 'Velazquez, Murillo, Zurbaran, Ribera. Still deciding on the order.',
    roomTheme: 'dark',
    daysAgo: 2,
    items: [437869, 437873, 437175, 437174, 437971, 437455],
    spares: [],
    wallTexts: {
      437869:
        "Juan de Pareja worked in Velazquez's studio, was freed by him in 1650 and became a painter himself. Velazquez painted him in Rome that year.",
    },
  },

  // ---------- cypress_and_wheat (Post-Impressionism) ----------
  {
    key: 'van_gogh_restless',
    owner: 'cypress_and_wheat',
    title: 'The Restless Brush: Van Gogh, 1885-1890',
    description:
      'Five years, three countries, one way of looking. This room follows Vincent van Gogh from the dark kitchens of Nuenen to the sunflowers of Paris, the cafes of Arles and the olive groves outside the asylum at Saint-Remy. Watch the color arrive, and watch the brushstroke start to move on its own.',
    roomTheme: 'white',
    daysAgo: 24,
    popularity: 1,
    items: [436531, 436532, 436524, 436533, 436529, 437984, 436535, 437998, 436536, 436526, 436534],
    spares: [438722],
    hot: [436535, 436532],
    wallTexts: {
      436531:
        'Painted in Nuenen in 1885, the year of The Potato Eaters. The palette is earth and smoke.',
      436532:
        'Painted in Paris in 1887 on the back of an earlier canvas, The Potato Peeler. Two years of change on one piece of cloth.',
      436535:
        'Painted at Saint-Remy in 1889, while Van Gogh was a patient at the asylum there. He wrote that he wanted to do something with cypresses like his sunflower canvases.',
      436526:
        'Van Gogh worked from a black-and-white photograph of a Millet drawing and invented the colors himself.',
      436529: 'Madame Ginoux ran the Cafe de la Gare in Arles, where Van Gogh lodged for a while.',
    },
    comments: [
      [
        'wave_and_brushstroke',
        'Starting with the Nuenen kitchen makes the Wheat Field hit so much harder.',
      ],
      [
        'plein_air_mornings',
        'I did not know the straw hat self-portrait had another painting on the back. Great wall text.',
      ],
      ['line_and_nerve', 'Those cypresses look like they are on fire.'],
      ['demo_curator', 'Ending on the Roses is such a gentle choice after everything before it.'],
      [
        'cypress_and_wheat',
        'That was the idea. He painted the roses just before leaving Saint-Remy.',
      ],
      ['floating_world_prints', 'First Steps after Millet made me unexpectedly emotional.'],
      ['hudson_river_haze', 'Saved this to show my students next week.'],
    ],
  },
  {
    key: 'postimp_structure',
    owner: 'cypress_and_wheat',
    title: 'Color as Structure: After Impressionism',
    description:
      'In the 1880s a group of painters decided that catching the light was not enough. Cezanne built pictures out of patches of color, Seurat out of dots, Gauguin out of flat areas of pattern. Each of them was trying to make painting more solid, more deliberate, more permanent.',
    roomTheme: 'white',
    daysAgo: 9,
    popularity: 0.55,
    items: [435868, 435876, 435874, 437658, 437659, 437655, 436449, 436451, 438001, 437838],
    spares: [437656, 436448],
    hot: [],
    wallTexts: {
      435868:
        'Cezanne painted card players several times in the early 1890s, using local farmhands from around Aix as models.',
      437658:
        "A study for A Sunday on La Grande Jatte, the painting that introduced Seurat's dot technique to Paris in 1886.",
      436449:
        'Gauguin worked on The Siesta for years. Women rest on a shaded veranda while one of them irons, and nobody looks at us.',
    },
    comments: [
      [
        'plein_air_mornings',
        "Seurat's View of the Seine next to the Cezanne house is a great pairing.",
      ],
      ['wave_and_brushstroke', 'The Siesta is one of my favorite paintings anywhere.'],
      ['line_and_nerve', 'You can see the road to modern art starting right here.'],
    ],
  },

  // ---------- plein_air_mornings (Impressionism) ----------
  {
    key: 'impr_open_air',
    owner: 'plein_air_mornings',
    title: 'Modern Life in the Open Air',
    description:
      'Gardens, riverbanks, village streets in winter, crowds on the beach. The Impressionists carried their easels outside and painted what was in front of them, fast, before the light changed. This room gathers the painters around that idea, from their teacher Boudin to Pissarro in his last years at Eragny.',
    roomTheme: 'white',
    daysAgo: 19,
    popularity: 0.7,
    items: [435749, 435626, 436965, 437302, 437307, 437686, 437683, 901617, 438014],
    spares: [],
    hot: [436965],
    wallTexts: {
      436965:
        "Manet painted this in Monet's garden at Argenteuil in the summer of 1874. Renoir set up his easel beside him and painted the same scene.",
      435749:
        "Boudin, Monet's first teacher, spent years painting fashionable crowds on the Normandy beaches.",
      435626:
        'Bazille was killed in the Franco-Prussian War in 1870, before the first Impressionist exhibition.',
      437307:
        'Pissarro lived at Eragny for the last two decades of his life and painted the same fields again and again.',
    },
    comments: [
      [
        'demo_curator',
        "The Manet in Monet's garden is such a sweet painting. Love the story on the wall text.",
      ],
      [
        'cypress_and_wheat',
        'Sisley never gets enough credit. Those Moret winter streets are perfect.',
      ],
      ['stormlight_wanderer', 'Including Bazille was a lovely touch.'],
      ['plein_air_mornings', 'He would have been a giant if he had lived longer.'],
    ],
  },
  {
    key: 'impr_degas',
    owner: 'plein_air_mornings',
    title: 'Behind the Curtain: Degas and the Dance',
    description:
      'Degas painted the Paris Opera ballet for more than thirty years, but rarely the performance itself. He preferred the rehearsal room, the wings, the stretching and waiting. Pastel, oil and charcoal, from the orchestra pit to the barre.',
    roomTheme: 'warm',
    daysAgo: 6,
    popularity: 0.6,
    items: [436123, 436139, 436138, 436140, 436166, 436135, 436163, 436134, 437994],
    spares: [436165, 436137],
    hot: [436139],
    wallTexts: {
      436139:
        'The watering can on the left was used to dampen the floor so the dancers would not slip.',
      436123:
        'Degas looks past the stage into the orchestra pit and the front rows, where several of his friends are sitting.',
      437994:
        'When he was not at the Opera, Degas was at the racetrack, studying horses with the same attention.',
    },
    comments: [
      ['line_and_nerve', 'The barre painting with the watering can is so odd and so good.'],
      ['tulip_ledger', 'Ending on the race horses is a nice surprise.'],
    ],
  },

  // ---------- floating_world_prints (ukiyo-e) ----------
  {
    key: 'hokusai_fuji',
    owner: 'floating_world_prints',
    title: 'Thirty-Six Views, Seen Again',
    description:
      'In the early 1830s Hokusai, already in his seventies, designed a series of prints showing Mount Fuji from all over Japan. Sometimes it fills the sky, sometimes it is a tiny triangle behind a wave or a barrel. This room hangs a selection of the series together with one quieter winter village from an earlier album.',
    roomTheme: 'white',
    daysAgo: 22,
    popularity: 0.95,
    items: [45434, 36490, 36492, 54868, 56235, 56389, 56386, 56132, 37193],
    spares: [39799, 56229],
    hot: [45434, 36490],
    wallTexts: {
      45434:
        'The Great Wave. The deep blue is Prussian blue, a new imported pigment that was very fashionable in Japan at the time. Find Fuji: it is the small peak in the trough of the wave.',
      36490:
        'Known as Red Fuji. On some late summer mornings the mountain really does glow red in the first light.',
      36492: 'Lightning at the foot of the mountain, clear sky at the summit.',
      54868:
        'The reflection of Fuji in the lake does not match the mountain above it. Hokusai did that on purpose.',
    },
    comments: [
      ['wave_and_brushstroke', 'The Misaka reflection detail blew my mind. I had never noticed.'],
      ['cypress_and_wheat', 'Van Gogh would have loved this room.'],
      ['line_and_nerve', 'The Great Wave never gets old, no matter how many times I see it.'],
      [
        'whiplash_line',
        'That Prussian blue fact is great. You can see why Paris went crazy for these prints.',
      ],
      ['floating_world_prints', 'Exactly. Thirty years later every artist in Paris owned a few.'],
      ['salt_and_varnish', 'As a sea painting person, the Great Wave is still the one to beat.'],
    ],
  },
  {
    key: 'edo_beauties',
    owner: 'floating_world_prints',
    title: 'Beauties and Actors of Edo',
    description:
      "Ukiyo-e began as images of pleasure: famous courtesans, fashionable women and kabuki stars. Collectors bought them the way people now buy posters of celebrities. From Harunobu's first full-color prints to Sharaku's fierce actor portraits.",
    roomTheme: 'warm',
    daysAgo: 13,
    popularity: 0.5,
    items: [56791, 55358, 45085, 54864, 53656, 51093, 37270, 37371, 37368, 37366, 37015, 55118],
    spares: [55810],
    hot: [37371],
    wallTexts: {
      56791:
        'Harunobu was the first to make full-color woodblock prints, around 1765, for wealthy private clubs.',
      37371:
        'Sharaku produced all of his actor prints in about ten months in 1794-95, then disappeared. Nobody knows for sure who he was.',
      54864: 'Utamaro was famous for close-up portraits of women, a format he helped invent.',
    },
    comments: [
      ['wave_and_brushstroke', 'The Sharaku faces are so modern. Those eyebrows!'],
      ['line_and_nerve', 'Beauty under an Umbrella in the Snow is my favorite thing here.'],
    ],
  },
  {
    key: 'kuniyoshi_draft',
    owner: 'floating_world_prints',
    status: 'draft',
    title: 'Kuniyoshi: Ghosts and Heroes',
    description: 'Triptychs only. Needs a better intro.',
    roomTheme: 'dark',
    daysAgo: 3,
    items: [55743, 893332, 56684, 55050],
    spares: [],
    wallTexts: {},
  },

  // ---------- tempera_and_gold (Renaissance) ----------
  {
    key: 'gold_ground',
    owner: 'tempera_and_gold',
    title: 'Gold Ground: Italian Painting 1300-1500',
    description:
      "Two centuries of Italian painting on wooden panels, from Duccio's small devotional Madonna to Botticelli's late, intense pictures. Watch the gold background slowly give way to real space, real light and real faces.",
    roomTheme: 'warm',
    daysAgo: 20,
    popularity: 0.75,
    items: [
      438754, 436504, 437611, 435576, 436895, 436896, 435728, 436051, 438691, 436966, 436490,
      435640,
    ],
    spares: [436055],
    hot: [438754],
    wallTexts: {
      438754:
        'Painted around 1300. The bottom of the original frame still has burn marks from the candles lit in front of it.',
      436504:
        "Giotto's figures have weight. They stand on the ground instead of floating on the gold.",
      437611:
        'Originally the top of a larger panel. The lower part, with the Magi arriving at the stable, is now in Siena.',
      436896: 'Often called the earliest surviving double portrait in Italian painting.',
      438691:
        'Crivelli paints Saint George in armor so detailed and so hard-edged that it looks embossed.',
      436966: 'An early work by Mantegna, painted shortly after 1450 when he was in his twenties.',
    },
    comments: [
      ['marble_and_tempera', 'Seeing Duccio and Giotto next to each other is a lesson in itself.'],
      ['chiaroscuro_hours', 'The candle burns on the Duccio frame! I need to see that in person.'],
      ['tempera_and_gold', 'It is a small panel, and you notice the burns right away.'],
      ['red_figure_rooms', 'The Crivelli Saint George is so sharp it almost hurts.'],
    ],
  },
  {
    key: 'north_alps',
    owner: 'tempera_and_gold',
    title: 'North of the Alps: Early Netherlandish Painting',
    description:
      'While Florence was rediscovering antiquity, painters in Bruges and Brussels were perfecting oil paint. Petrus Christus, Rogier van der Weyden, Hans Memling and Gerard David painted faces and fabrics with a precision nobody had seen before. Ending with Bruegel, a century later, looking out over a field at harvest time.',
    roomTheme: 'white',
    daysAgo: 8,
    popularity: 0.5,
    items: [437490, 435896, 435897, 437056, 437054, 437487, 436104, 437059, 439327, 435809],
    spares: [],
    hot: [435809],
    wallTexts: {
      437490:
        'Memling sets the Annunciation in a Flemish bedroom of his own day. Gabriel arrives in a brocade cope, dressed like a priest for a feast day.',
      435896:
        'Look at the bottom of the painted frame: a fly has landed on it. It is painted, of course.',
      437056:
        "Tommaso Portinari ran the Medici bank's branch in Bruges, and commissioned Flemish painters for himself and his wife.",
      435809: 'Part of a series of six paintings about the times of the year. Five survive.',
    },
    comments: [
      ['tulip_ledger', 'The Harvesters is my favorite painting in the whole museum.'],
      ['marble_and_tempera', 'That fly on the Christus portrait gets me every time.'],
      ['chiaroscuro_hours', 'The Memling Annunciation is breathtaking, in a quiet way.'],
    ],
  },

  // ---------- tulip_ledger (Dutch Golden Age) ----------
  {
    key: 'dutch_interiors',
    owner: 'tulip_ledger',
    title: 'Quiet Rooms: Dutch Interiors',
    description:
      'Tiled floors, half-open doors, letters, lutes, a maid asleep at the table. In the 1650s and 60s painters in Delft, Leiden and Amsterdam turned ordinary rooms into stage sets for small human dramas. Some are tender, some are funny, and some are very hard to read.',
    roomTheme: 'warm',
    daysAgo: 18,
    popularity: 0.9,
    items: [437878, 437880, 437879, 436675, 436676, 435714, 435718, 437748, 437747, 437070, 437071],
    spares: [436806],
    hot: [437878],
    wallTexts: {
      437878:
        'X-rays show that Vermeer first painted a man in the doorway and a dog, then painted them out. The room feels emptier, and stranger, without them.',
      437748:
        'The doctor takes her pulse, but everyone in the room knows the real diagnosis: she is in love.',
      437747:
        'Jan Steen often cast himself as the troublemaker. A messy household was known in Dutch as a "Jan Steen household".',
    },
    comments: [
      ['demo_curator', 'The Maid Asleep wall text is going straight into my notes.'],
      ['chiaroscuro_hours', 'The Steen next to the Vermeers is hilarious. Chaos after calm.'],
      ['tulip_ledger', 'That was my favorite part to hang.'],
      ['plein_air_mornings', 'I could live inside the de Hooch.'],
      ['tempera_and_gold', "Ter Borch's satin is unbelievable."],
    ],
  },
  {
    key: 'rembrandt_faces',
    owner: 'tulip_ledger',
    title: 'Rembrandt and the Faces of Amsterdam',
    description:
      "Merchants, a frame maker, a philosopher, a partner, and the painter himself at fifty-four. Rembrandt's portraits sit here next to Frans Hals in Haarlem and Ferdinand Bol, his former pupil. Three ways of looking very hard at a person.",
    roomTheme: 'dark',
    daysAgo: 10,
    popularity: 0.7,
    items: [437394, 437397, 437396, 437392, 437390, 437385, 436618, 436619, 435690, 435689],
    spares: [437387],
    hot: [437394],
    wallTexts: {
      437394:
        'Aristotle rests his hand on a bust of Homer, while wearing a gold chain. The philosopher seems to weigh fame and wealth against poetry.',
      437397:
        'Rembrandt painted himself throughout his life. Here he is in 1660, at fifty-four, in serious financial trouble and not hiding any of it.',
      437392:
        'Herman Doomer was an ebony worker who made picture frames, possibly for Rembrandt himself.',
      436618:
        'Frans Hals painted fast and left the brushstrokes visible, which made his portraits look alive.',
    },
    comments: [
      ['chiaroscuro_hours', 'Aristotle in the dark room is perfect.'],
      ['demo_curator', 'The 1660 self-portrait is so honest it hurts.'],
      [
        'stormlight_wanderer',
        'Putting Hals next to Rembrandt really shows how different they were.',
      ],
    ],
  },
  {
    key: 'dutch_skies_draft',
    owner: 'tulip_ledger',
    status: 'draft',
    title: 'Clouds over Haarlem',
    description: 'Dutch landscapes: Ruisdael, Hobbema, van Goyen, Cuyp. Low horizons, big skies.',
    roomTheme: 'white',
    daysAgo: 4,
    items: [437546, 437549, 437548, 436652, 436653, 436556, 436064],
    spares: [],
    wallTexts: {},
  },

  // ---------- stormlight_wanderer (Romanticism) ----------
  {
    key: 'storm_sublime',
    owner: 'stormlight_wanderer',
    title: 'Storm and Sublime',
    description:
      'For the Romantics, nature was not a backdrop. It was the main character: a volcano lighting up the bay, moonlight over a forest, a whale lost in spray. Turner in London, Friedrich and Carus in Dresden, Dahl between Norway and Naples, and Constable at home in England.',
    roomTheme: 'dark',
    daysAgo: 17,
    popularity: 0.8,
    items: [437854, 437853, 438417, 438159, 438954, 441967, 788905, 438947, 435922, 435923],
    spares: [],
    hot: [438417, 438159],
    wallTexts: {
      438417:
        'Friedrich painted this scene more than once. Seen from behind, the two figures invite us to stand with them and look.',
      438159:
        'Johan Christian Dahl, a Norwegian painter living in Dresden, painted Vesuvius several times after his stay in Naples.',
      437854:
        'Turner was about seventy when he painted this. The whale almost disappears into the spray.',
      435922:
        'Constable painted Salisbury Cathedral for the Bishop of Salisbury, who wanted a view from his own garden.',
    },
    comments: [
      ['salt_and_varnish', 'Turner and Dahl on the same wall. My two favorite kinds of weather.'],
      ['hudson_river_haze', 'You can see exactly where Thomas Cole got his ideas.'],
      ['chiaroscuro_hours', 'The dark theme makes the Vesuvius glow.'],
      ['stormlight_wanderer', 'That was the plan. It looked flat in the white room.'],
      ['line_and_nerve', 'The Friedrich moon painting is so quiet next to all the drama.'],
    ],
  },
  {
    key: 'french_romantics',
    owner: 'stormlight_wanderer',
    title: 'Passion and Drama: French Romanticism',
    description:
      'Paris in the 1820s and 30s. Gericault and Delacroix wanted painting to move people, not only to instruct them. Literary subjects, exotic settings, horses and grief, and a portrait of Gericault painted by his friend Horace Vernet.',
    roomTheme: 'warm',
    daysAgo: 7,
    popularity: 0.4,
    items: [436176, 436178, 436179, 436454, 854370, 438113, 438107, 437974, 438033],
    spares: [436177],
    hot: [],
    wallTexts: {
      436176:
        'Christ sleeps through the storm while his disciples fight the waves. Delacroix painted this subject several times in the 1850s.',
      436178:
        'Delacroix returned to Hamlet again and again. Here the prince confronts his mother, Queen Gertrude.',
      438033:
        'Gericault died in 1824 at thirty-two. His friend Horace Vernet painted this portrait of him.',
    },
    comments: [
      ['chiaroscuro_hours', 'Christ Asleep during the Tempest is breathtaking.'],
      ['salt_and_varnish', 'The Chasseriau Desdemona is gorgeous.'],
    ],
  },

  // ---------- nile_reed_notes (Ancient Egypt) ----------
  {
    key: 'egypt_eternity',
    owner: 'nile_reed_notes',
    title: 'Companions for Eternity',
    description:
      'Everything in this room was made for the afterlife. Coffins to protect the body, jars for its organs, papyrus guides for the journey, and small figures who would do the farm work in the next world. Together they show how carefully ancient Egyptians prepared for a life that never ends.',
    roomTheme: 'warm',
    daysAgo: 16,
    popularity: 0.65,
    items: [548343, 544686, 544326, 548264, 550773, 552595, 550820, 548344, 545146, 544709, 544260],
    spares: [553720, 590941],
    hot: [545146],
    wallTexts: {
      548343:
        'Shabti figures were meant to do farm work in the afterlife on behalf of their owner. Yuya was the father of Queen Tiye.',
      545146:
        'Placed over the heart of the mummy, it carries a spell asking the heart not to speak against its owner at the final judgment.',
      544326: 'Painted eyes on the side of the coffin let the dead look out toward the rising sun.',
      544686:
        "A funerary figure of Akhenaten, the king who tried to replace Egypt's many gods with one.",
    },
    comments: [
      [
        'red_figure_rooms',
        'The heart scarab explanation is fascinating. A spell so your own heart will not snitch on you.',
      ],
      ['marble_and_tempera', "Henettawy's coffin is breathtaking."],
      ['nile_reed_notes', 'The detail on it is even better up close. The varnish still shines.'],
    ],
  },
  {
    key: 'egypt_animals',
    owner: 'nile_reed_notes',
    title: 'Animals of the Nile',
    description:
      'Hippos, cats, falcons, ibises, crocodiles and a baboon. Animals were everywhere in Egyptian life and religion, as gods, as protectors and as dangerous neighbors. Many of these were made of faience, a glazed ceramic that the Egyptians loved for its blue-green shine.',
    roomTheme: 'white',
    daysAgo: 11,
    popularity: 0.85,
    items: [544227, 545564, 544118, 571798, 544887, 546195, 546797, 545213, 544077, 549406, 552246],
    spares: [552042, 570718],
    hot: [544227, 544118],
    wallTexts: {
      544227:
        'Known as William. His legs were broken deliberately in antiquity, probably so the dangerous animal could not harm the dead; they have since been restored.',
      544118:
        'A hollow bronze cat, made to hold a mummified cat as an offering to the goddess Bastet.',
      544887:
        "The small figure between the falcon's legs is Nectanebo II, the last native king of ancient Egypt.",
    },
    comments: [
      ['red_figure_rooms', 'William! I always say hello to him.'],
      ['floating_world_prints', 'The bronze cat is so elegant. Very modern.'],
      ['whiplash_line', 'That faience blue is the same color I chase in Tiffany glass.'],
      ['demo_curator', 'My kids loved this one. We played find-the-crocodile.'],
      ['nile_reed_notes', 'That is the best review I could ask for.'],
    ],
  },

  // ---------- red_figure_rooms (Ancient Greece) ----------
  {
    key: 'greek_vases',
    owner: 'red_figure_rooms',
    title: 'Myths in Clay: Painted Vases of Athens',
    description:
      'Athenian potters and painters turned wine jars, oil flasks and drinking cups into storyboards. This room moves from a Geometric grave marker to black-figure, where the figures are painted in black and details scratched in, and on to red-figure, where everything flips. It ends with white oil flasks made for graves. Several of these potters and painters signed their work.',
    roomTheme: 'white',
    daysAgo: 15,
    popularity: 0.6,
    items: [248904, 250551, 256924, 254843, 253348, 247958, 248908, 246569, 254896, 248089, 247922],
    spares: [248088],
    hot: [246569],
    wallTexts: {
      248904:
        'A huge krater used as a grave marker in the 8th century BCE. It shows a funeral procession and a parade of chariots.',
      256924:
        'Signed by the potter Andokides, whose workshop is linked to the invention of red-figure painting a few years later, around 530 BCE.',
      254843:
        'A wedding procession by the Amasis Painter: the bride and groom ride in a cart, with family and musicians walking alongside.',
      246569:
        'When someone raised this cup to drink, the painted eyes became a mask over their face.',
      248089:
        'White-ground oil flasks like this were made for graves. The fragile white surface let painters draw with a fine, almost sketchy line.',
    },
    comments: [
      ['marble_and_tempera', 'The eye-cup wall text is brilliant. I always wondered.'],
      ['nile_reed_notes', 'Love how the room goes from black-figure to red-figure.'],
      ['red_figure_rooms', 'Thank you! The Andokides amphora is the hinge of the whole show.'],
    ],
  },
  {
    key: 'greek_marble',
    owner: 'red_figure_rooms',
    title: 'Stone Remembers: Greek Grave Markers',
    description:
      'Women saying goodbye to their servants, a family gathered around the dead, a little girl with her doves, a lion guarding a tomb. Greek sculptors and painters made some of their most moving work for cemeteries. From a painted clay mourning plaque of the 6th century BCE to the quiet marble farewells of the 4th.',
    roomTheme: 'white',
    daysAgo: 5,
    popularity: 0.35,
    items: [253505, 254780, 248483, 252890, 248499, 254597, 254801, 248644, 248140, 257603],
    spares: [],
    hot: [],
    wallTexts: {
      252890:
        'A little girl says goodbye to her pet doves. One of the most tender grave reliefs to survive from the 5th century BCE.',
      254801:
        'Clay plaques like this lined the walls of family tombs near Athens. Women mourn around the dead laid out on a bier, while horsemen ride below.',
      253505:
        'A young woman and her servant. Farewell scenes like this are among the most common, and most touching, Greek grave reliefs.',
    },
    comments: [['nile_reed_notes', 'The lion is so much bigger than I expected.']],
  },

  // ---------- whiplash_line (Art Nouveau) ----------
  {
    key: 'nouveau_glass',
    owner: 'whiplash_line',
    title: 'The Whiplash Line: Art Nouveau in Glass',
    description:
      'Around 1900 designers in New York and Nancy turned glass into something alive. Louis Comfort Tiffany made iridescent Favrile vases that look like peacock feathers and oil on water; Emile Galle, a trained botanist, filled his glass and furniture with real plants. Nature, line and color, with no straight edges allowed.',
    roomTheme: 'dark',
    daysAgo: 14,
    popularity: 0.55,
    items: [827, 5912, 823, 9404, 9412, 9480, 4923, 483825, 481003, 481002, 482526],
    spares: [824, 826, 9407],
    hot: [483825],
    wallTexts: {
      827: 'Tiffany registered the name Favrile in 1894 for his hand-blown iridescent glass.',
      483825: 'Galle trained as a botanist. The autumn crocus on this vase is drawn from life.',
      482526: 'Cow parsley climbs the sides of this cabinet, carved in wood.',
      4923: "Made by Tiffany & Co. for the 1893 World's Columbian Exposition in Chicago.",
    },
    comments: [
      ['line_and_nerve', 'The dark room makes the Favrile glass glow.'],
      ['nile_reed_notes', 'The Magnolia Vase is extraordinary.'],
      ['floating_world_prints', "Galle's crocus vase feels Japanese to me."],
      ['whiplash_line', 'You are right, he was deeply influenced by Japanese art and it shows.'],
    ],
  },
  {
    key: 'nouveau_posters_draft',
    owner: 'whiplash_line',
    status: 'draft',
    title: 'Posters of the Belle Epoque',
    description: 'Beardsley and Toulouse-Lautrec in print. Need two or three more posters.',
    roomTheme: 'white',
    daysAgo: 1,
    items: [637486, 753519, 333993, 334094],
    spares: [],
    wallTexts: {},
  },

  // ---------- hudson_river_haze (American painting) ----------
  {
    key: 'hudson_wilderness',
    owner: 'hudson_river_haze',
    title: 'Wilderness and Light: The Hudson River School',
    description:
      'In the 19th century American painters went looking for a national landscape and found it in the Catskills, the Andes, Yosemite and the lakes of upstate New York. Thomas Cole started it; Church, Bierstadt, Kensett and Gifford pushed it into huge canvases full of light.',
    roomTheme: 'white',
    daysAgo: 23,
    popularity: 0.8,
    items: [10500, 10501, 20639, 21693, 10481, 10482, 10150, 10149, 11317, 11312, 10947, 10945],
    spares: [],
    hot: [10481],
    wallTexts: {
      10481:
        'When Church first showed Heart of the Andes in New York in 1859, visitors paid admission and looked at it through opera glasses.',
      20639:
        'A study for The Oxbow (1836): wild forest and storm on one side, farmland and sunlight on the other.',
      21693:
        'A quick cloud study on paper. Cole sketched constantly outdoors and painted the big pictures in the studio.',
    },
    comments: [
      ['salt_and_varnish', 'Heart of the Andes with opera glasses. I want that experience.'],
      ['stormlight_wanderer', "Cole's cloud study is my favorite thing here."],
      ['plein_air_mornings', "Kensett's marshes look like they could be Impressionist."],
      ['demo_curator', 'So much light in one room.'],
    ],
  },
  {
    key: 'american_faces',
    owner: 'hudson_river_haze',
    title: 'American Faces, Copley to Sargent',
    description:
      'A century and a half of American portraits: colonial merchants in pastel, the first president, a writing master, a lady in black, and an actor dressed as a king. Watch American painters learn from Europe and then find their own way.',
    roomTheme: 'warm',
    daysAgo: 12,
    popularity: 0.45,
    items: [10532, 10528, 16584, 19056, 10828, 10825, 10471, 10470, 13209, 13225, 12462],
    spares: [],
    hot: [],
    wallTexts: {
      10532:
        'Copley taught himself to work in pastel and wrote to the Swiss pastellist Liotard asking for supplies.',
      16584:
        'Stuart painted Washington from life in 1795, then made many replicas to keep up with demand.',
      10828:
        "The writing master is the painter's father, Benjamin Eakins, who taught penmanship in Philadelphia.",
    },
    comments: [
      ['tulip_ledger', 'The Eakins of his father is so tender.'],
      ['salt_and_varnish', 'Lady in Black by Chase is stunning.'],
    ],
  },
  {
    key: 'watercolor_draft',
    owner: 'hudson_river_haze',
    status: 'draft',
    title: 'Watercolor Summers: Homer and Sargent',
    description: 'Travel watercolors. Still choosing between the Bermuda and the Maine sheets.',
    roomTheme: 'white',
    daysAgo: 2,
    items: [11129, 12388, 11144, 12139, 12107, 12304, 12098],
    spares: [],
    wallTexts: {},
  },

  // ---------- wave_and_brushstroke (ukiyo-e + Post-Impressionism) ----------
  {
    key: 'japonisme',
    owner: 'wave_and_brushstroke',
    title: 'Japan in Paris: Prints that Changed Painting',
    description:
      'From the 1860s Japanese woodblock prints flooded into Paris, and young painters could not stop looking at them: flat color, high horizons, figures cut off by the edge of the picture. This room puts Hiroshige, Hokusai and Utamaro next to Van Gogh, Degas and Toulouse-Lautrec, so you can see the conversation.',
    roomTheme: 'white',
    daysAgo: 15,
    popularity: 0.75,
    items: [55433, 37282, 56689, 56216, 55862, 436527, 436530, 436142, 334197, 333995],
    spares: [54303],
    hot: [55433],
    wallTexts: {
      55433:
        'Van Gogh copied this print in oil in 1887, adding a border of Japanese characters he copied from other prints.',
      436527:
        'Painted in Arles in the spring of 1888. Van Gogh wrote that the south of France reminded him of Japan.',
      436142:
        'Degas showed painted fans at the Impressionist exhibition of 1879. The fan was a format borrowed directly from Japan.',
      334197:
        'A poster for a Paris cafe-concert with Japanese decor. The flat color and cropped figures come straight from prints like the ones in this room.',
    },
    comments: [
      ['cypress_and_wheat', 'This is exactly the show I wanted to make. Well done.'],
      [
        'floating_world_prints',
        "Hiroshige's Sudden Shower next to the Van Gogh orchard is a great move.",
      ],
      ['whiplash_line', 'The Divan Japonais poster is perfect here.'],
      ['plein_air_mornings', 'I never noticed how Japanese the Degas fan is.'],
    ],
  },
  {
    key: 'tokaido_weather',
    owner: 'wave_and_brushstroke',
    title: 'Rain, Snow and Moonlight',
    description:
      'Hiroshige was the great painter of weather. Sudden showers, deep snow, mist and moonlight on the road between Edo and Kyoto. A small room for a rainy afternoon, with one rainy street by Kuniyoshi.',
    roomTheme: 'dark',
    daysAgo: 4,
    popularity: 0.4,
    items: [36521, 36937, 36971, 56906, 45294, 56683, 48893, 51084],
    spares: [56915],
    hot: [36521],
    wallTexts: {
      36521:
        'Sudden Shower at Shono: Hiroshige draws the rain as fine diagonal lines and the travelers run for cover.',
      36937: 'Kanbara rarely sees deep snow. Hiroshige may have imagined this scene.',
    },
    comments: [
      ['floating_world_prints', 'Perfect show for today. It is raining here too.'],
      ['stormlight_wanderer', 'Weather fans unite.'],
    ],
  },

  // ---------- marble_and_tempera (Renaissance + Ancient Greece) ----------
  {
    key: 'faces_twice',
    owner: 'marble_and_tempera',
    title: 'Faces, Twice: Antiquity and the Renaissance',
    description:
      'Renaissance painters learned from ancient marble and bronze how to make a face look alive: the turn of a head, a frown, a steady stare. This room hangs Roman emperors and Greek goddesses next to portraits by Titian, Bronzino, Lotto and Moroni, so you can watch the ideas travel across fifteen hundred years.',
    roomTheme: 'warm',
    daysAgo: 13,
    popularity: 0.6,
    items: [247993, 437823, 253592, 435802, 248892, 436917, 252884, 437163, 248268, 251476],
    spares: [437825],
    hot: [253592],
    wallTexts: {
      247993:
        'Augustus never aged in his portraits. He ruled for some forty years, but his official face stayed young and calm to the end.',
      253592:
        'Caracalla chose to be shown scowling, his head turned sharply to one side. The menacing look became his trademark.',
      436917:
        'Fifty-five years old, says the inscription, and not interested in flattery. Brother Gregorio beats his chest in penance and stares at us as if we were the ones who should repent.',
      437163:
        'Moroni was famous for painting people exactly as they were. This devout widow gets no flattery at all, and the portrait is all the more alive for it.',
    },
    comments: [
      ['tempera_and_gold', 'The Lotto wall text made me laugh out loud.'],
      ['red_figure_rooms', "Caracalla's scowl is the best frown in art history."],
      ['chiaroscuro_hours', 'Lovely idea for a show.'],
    ],
  },

  // ---------- line_and_nerve (Art Nouveau + modern) ----------
  {
    key: 'vienna_1900',
    owner: 'line_and_nerve',
    title: 'Vienna 1900: The Line Turns Nervous',
    description:
      'Klimt painted and drew people with a slow, elegant line. A few years later his young admirer Egon Schiele made that line twist, sharpen and stare back. Paintings, drawings and prints from a city that was redesigning everything at once.',
    roomTheme: 'white',
    daysAgo: 11,
    popularity: 0.55,
    items: [436819, 436820, 483426, 363671, 483434, 363669, 363667, 483445, 649914],
    spares: [483444],
    hot: [363671],
    wallTexts: {
      436819:
        'Mada Primavesi was about nine when Klimt painted her, standing feet apart in front of a carpet of flowers. Her family were major patrons of the Wiener Werkstatte.',
      436820:
        "Serena Pulitzer Lederer and her husband became some of Klimt's most important collectors. In 1899 he painted her in white on white.",
      363671:
        'Schiele drew himself again and again. In this drypoint of 1914, one of his very few prints, the line is angular and nervous.',
      649914:
        'Moriz Jung designed postcards for the Wiener Werkstatte. He was killed in the First World War in 1915.',
    },
    comments: [
      ['whiplash_line', 'Klimt to Schiele in nine works. Very clear and very good.'],
      ['cypress_and_wheat', 'That Schiele self-portrait is intense.'],
    ],
  },
  {
    key: 'breaking_frame',
    owner: 'line_and_nerve',
    title: 'Breaking the Frame, 1912-1919',
    description:
      "A small room for the years just before and during the First World War. Futurist speed, a carved stone head, a watercolor from Tunisia and Modigliani's long, calm faces. Several of these artists did not live to see the 1920s.",
    roomTheme: 'dark',
    daysAgo: 3,
    popularity: 0.3,
    items: [488903, 488927, 486837, 485555, 485518, 484937, 489102],
    spares: [],
    hot: [],
    wallTexts: {
      488903:
        "Jeanne Hebuterne was Modigliani's partner. She died the day after him, in January 1920.",
      485555:
        'Boccioni was a leading Futurist. He died in 1916 after falling from a horse during military training.',
      484937:
        'August Macke made this on a trip to Tunisia in 1914. He was killed a few months later.',
    },
    comments: [['red_figure_rooms', 'The Modigliani stone head looks almost Cycladic.']],
  },

  // ---------- salt_and_varnish (Romanticism + American painting) ----------
  {
    key: 'seas_without_shores',
    owner: 'salt_and_varnish',
    title: 'Seas Without Shores',
    description:
      "Harbors at dawn, rocks in a storm, a sketch for a boat in trouble. Sea painting on both sides of the Atlantic, from Turner's Cornwall and Kensett's foggy coast to Fitz Henry Lane's glassy harbors and Winslow Homer's Maine coast.",
    roomTheme: 'white',
    daysAgo: 9,
    popularity: 0.5,
    items: [437852, 11396, 11395, 11308, 10480, 11113, 705238, 11137],
    spares: [],
    hot: [11113],
    wallTexts: {
      11113:
        'Painted at Prouts Neck, Maine, where Homer lived and worked by the sea from the 1880s.',
      705238: "A sketch for The Gulf Stream, Homer's famous painting of a sailor adrift.",
      11395: 'Lane painted with an almost photographic calm. Look at the reflections.',
    },
    comments: [
      ['stormlight_wanderer', "Homer's Cannon Rock is all weight and spray."],
      ['hudson_river_haze', 'Fitz Henry Lane deserves a whole room of his own.'],
    ],
  },

  // ---------- demo_curator (Impressionism + Dutch Golden Age) ----------
  {
    key: 'women_window',
    owner: 'demo_curator',
    title: 'Women by the Window: Delft to Paris',
    description:
      'Two hundred years apart, painters in Delft and Paris kept returning to the same subject: a woman in a quiet room, lit from the side. Vermeer, de Hooch and Maes on one wall; Morisot, Renoir and Manet on the other. The clothes change, the light does not.',
    roomTheme: 'warm',
    daysAgo: 14,
    popularity: 0.8,
    items: [437881, 436678, 436934, 438009, 437159, 437437, 438002, 436957, 437424],
    spares: [436930],
    hot: [437881],
    wallTexts: {
      437881: "As in most of Vermeer's interiors, the light comes from a window on the left.",
      437159:
        'Morisot was a founding member of the Impressionist group and showed in almost all of their exhibitions.',
      438002: 'Painted at Bellevue in the summer of 1880, where Manet was taking a health cure.',
    },
    comments: [
      ['tulip_ledger', "The Vermeer and the Morisot facing each other. Chef's kiss."],
      ['plein_air_mornings', 'What a smart pairing.'],
      ['chiaroscuro_hours', 'Never thought I would enjoy Impressionism this much.'],
      ['demo_curator', 'Thank you all! More soon.'],
    ],
  },
  {
    key: 'still_life',
    owner: 'demo_curator',
    title: 'Still Life, Slowly',
    description:
      'Oysters, lemons, a skull, a bowl from China, a bouquet that could never bloom all at once. Dutch and Flemish painters turned the still life into a showcase of skill and a reminder that nothing lasts. Two centuries later Renoir, Gauguin and Caillebotte picked up the same habit in Paris.',
    roomTheme: 'white',
    daysAgo: 5,
    popularity: 0.5,
    items: [827660, 922227, 435904, 438376, 436636, 436637, 436805, 437428, 437999, 671456],
    spares: [],
    hot: [438376],
    wallTexts: {
      827660:
        'Clara Peeters was one of very few women painters working in the Netherlands in the early 1600s.',
      922227:
        'These flowers bloom in different seasons. Bosschaert painted them from separate studies and combined them.',
      435904:
        'A vanitas: the skull, the quill and the overturned glass all remind us that time runs out.',
      436805:
        'The bowl is Chinese Wanli porcelain, a luxury brought to Amsterdam by the Dutch East India Company.',
    },
    comments: [
      ['tulip_ledger', 'The Heda glassware is ridiculous. How?'],
      ['cypress_and_wheat', 'The Gauguin at the end is a fun twist.'],
    ],
  },
  {
    key: 'harbors_draft',
    owner: 'demo_curator',
    status: 'draft',
    title: 'Harbors and Beaches',
    description: 'Boudin and the Dutch marine painters. Need a stronger opening piece.',
    roomTheme: 'white',
    daysAgo: 1,
    items: [435750, 435751, 435842, 437876, 436555, 436062],
    spares: [],
    wallTexts: {},
  },
];
