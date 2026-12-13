// Dev-only mocks of GET /api/exhibitions/:id (plan section 6 "Exhibition detayı"): a 12-artwork exhibition
// (11 Met paintings + 1 user photo artwork) and variants for edge cases. Data is hard-coded (no Met API calls);
// images go through the dev proxy /met-images.

const MET_IMAGES = '/met-images/CRDImages/ep/web-large/'; // vite.config.js forwards this to images.metmuseum.org

// Builds one exhibition item for a Met painting in the ArtworkSummary shape.
function metItem(slot, painting, wallText, reactions, myReaction = null) {
  return {
    slot,
    wallText,
    artwork: {
      source: 'met',
      itemKey: `met:${painting.id}`,
      metObjectId: painting.id,
      title: painting.title,
      artist: painting.artist,
      date: painting.date,
      department: 'European Paintings',
      imageUrl: `${MET_IMAGES}${painting.image}`,
    },
    reactions,
    myReaction,
  };
}

const CURATOR = { _id: '6750a1b2c3d4e5f6a7b8c9d0', username: 'demo_curator' };
const PHOTO_ARTIST = 'demo_visitor'; // owner of the user photo artwork

const ITEMS = [
  metItem(
    0,
    {
      id: 436839,
      title: 'The Penitent Magdalen',
      artist: 'Georges de La Tour',
      date: 'ca. 1640',
      image: 'DP-27910-001.jpg',
    },
    "A single candle flame is the only light in the painting; Mary Magdalene's face and the skull in her lap emerge from it. La Tour uses darkness not as empty space but as a quiet moment of reflection.",
    { moving: 7, surprising: 1, thoughtful: 5 },
    'thoughtful'
  ),
  metItem(
    1,
    {
      id: 435853,
      title: 'The Coronation of the Virgin',
      artist: 'Annibale Carracci',
      date: 'after 1595',
      image: 'DP-27033-001.jpg',
    },
    'Surrounded by a crowd of angels, the coronation of the Virgin becomes almost a stage performance. Carracci keeps the symmetry strict while giving the figures a gentle movement; the light leads the eye straight to the crown.',
    { moving: 2, surprising: 0, thoughtful: 1 }
  ),
  metItem(
    2,
    {
      id: 435844,
      title: 'The Musicians',
      artist: 'Caravaggio (Michelangelo Merisi)',
      date: '1597',
      image: 'DP-687-001.jpg',
    },
    "Four young musicians huddle together as if caught in the middle of a rehearsal. One of Caravaggio's early works, it reflects on how fleeting music and youth are. Did you notice the winged figure on the left?",
    { moving: 9, surprising: 6, thoughtful: 4 }
  ),
  metItem(
    3,
    {
      id: 436244,
      title: 'Virgin and Child with Saint Anne',
      artist: 'Albrecht Dürer',
      date: 'probably 1519',
      image: 'DP280846.jpg',
    },
    "Saint Anne's hand rests on Mary's shoulder; three generations meet in the same calm moment. Dürer's sharp line shows in the folds of the fabric and in the faces.",
    { moving: 4, surprising: 0, thoughtful: 2 }
  ),
  metItem(
    4,
    {
      id: 436579,
      title: 'Broken Eggs',
      artist: 'Jean-Baptiste Greuze',
      date: '1756',
      image: 'DP-12952-001.jpg',
    },
    'The eggs broken on the floor quietly tell the real story of the scene. Greuze turns an everyday domestic moment into a moral tale, and every gaze pulls in a different direction.',
    { moving: 1, surprising: 3, thoughtful: 2 }
  ),
  {
    slot: 5,
    wallText:
      "This piece was made in the browser from a visitor's own photo: the colors were transferred from a Chardin painting and the Kuwahara filter added the brushwork. The only contemporary work in the show shares a wall with the old masters.",
    artwork: {
      source: 'user',
      itemKey: 'user:6750a1b2c3d4e5f6a7b8c9f2',
      title: "My Brother's Soap Bubbles",
      artist: PHOTO_ARTIST, // for user artworks the API puts the username in "artist"
      date: '',
      // Stand-in: Chardin's "Soap Bubbles" (Met 435888) until /api/user-artworks/:id/image exists.
      imageUrl: `${MET_IMAGES}DP356133.jpg`,
    },
    reactions: { moving: 5, surprising: 4, thoughtful: 1 },
    myReaction: 'surprising',
  },
  metItem(
    6,
    {
      id: 437329,
      title: 'The Abduction of the Sabine Women',
      artist: 'Nicolas Poussin',
      date: 'probably 1633–34',
      image: 'DP-29324-001.jpg',
    },
    'The abduction is staged in front of ancient architecture like a theater set. Poussin organizes even chaos carefully: arms and bodies form diagonal lines across the composition.',
    { moving: 2, surprising: 5, thoughtful: 3 }
  ),
  metItem(
    7,
    {
      id: 437053,
      title: 'The Afternoon Meal (La Merienda)',
      artist: 'Luis Meléndez',
      date: 'ca. 1772',
      image: 'DT1570.jpg',
    },
    'Meléndez paints the objects of an everyday afternoon meal with the seriousness of a portrait. Each texture stands out because the light behaves differently on every object.',
    { moving: 0, surprising: 1, thoughtful: 2 }
  ),
  metItem(
    8,
    {
      id: 437926,
      title: 'Mezzetin',
      artist: 'Antoine Watteau',
      date: 'ca. 1718–20',
      image: 'DP170811.jpg',
    },
    "Mezzetin, a character from the commedia dell'arte, sings to his guitar in a garden. The statue turning its back in the background can be read as a hint of unrequited love.",
    { moving: 3, surprising: 2, thoughtful: 0 }
  ),
  metItem(
    9,
    {
      id: 436966,
      title: 'The Adoration of the Shepherds',
      artist: 'Andrea Mantegna',
      date: 'shortly after 1450',
      image: 'DP213831.jpg',
    },
    "As the shepherds kneel before the newborn child, the landscape behind them gives the scene room to breathe. Mantegna's crisp details ask for attention down to the smallest stone and leaf.",
    { moving: 1, surprising: 0, thoughtful: 0 }
  ),
  metItem(
    10,
    {
      id: 435702,
      title: 'The Horse Fair',
      artist: 'Rosa Bonheur',
      date: '1852–55',
      image: 'DP-23550-001.jpg',
    },
    'Rearing horses at a Paris horse market move across the huge canvas like a wave. Bonheur was known for studying animal anatomy up close, and the power of the movement comes from that observation.',
    { moving: 6, surprising: 3, thoughtful: 1 },
    'moving'
  ),
  metItem(
    11,
    {
      id: 437891,
      title: 'Mars and Venus United by Love',
      artist: 'Paolo Veronese (Paolo Caliari)',
      date: '1570s',
      image: 'DP167124.jpg',
    },
    "Cupid binds Mars and Venus together with a ribbon; the god of war seems to have set his weapons aside. Veronese's bright colors and heavy fabrics give the scene a ceremonial air.",
    { moving: 0, surprising: 0, thoughtful: 0 }
  ),
];

export const mockExhibition = {
  _id: '6750a1b2c3d4e5f6a7b8c9e1',
  title: 'Light, Shadow and Story',
  description:
    'Eleven paintings from four centuries of European art and one contemporary experiment: a small selection about how light tells a story.',
  roomTheme: 'white',
  status: 'published',
  featured: false,
  likesCount: 14,
  viewsCount: 132,
  likedByMe: false,
  owner: CURATOR,
  items: ITEMS,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-08T18:30:00.000Z',
  publishedAt: '2026-12-08T18:30:00.000Z',
};

// Exactly 80 characters: the longest title the Exhibition model allows.
const LONG_TITLE =
  'Candlelight, Carnival and Quiet Kitchens: Four Centuries of Painted Storytelling';

// Slot 3 points at an image that does not exist: the 3D room shows a placeholder frame there and the list
// its image placeholder, while every other artwork still loads.
const BROKEN_IMAGE_ITEMS = ITEMS.map((item) =>
  item.slot === 3
    ? { ...item, artwork: { ...item.artwork, imageUrl: `${MET_IMAGES}missing-image-test.jpg` } }
    : item
);

// Spread over three walls (north, east, west) to check that each artwork hangs on its own slot. Slots 5 and 10
// are tied at 10 reactions each and this visitor has not reacted to them yet, so at first no artwork glows and
// the visitor's first reaction to either of them breaks the tie (a reaction to slot 1 does not).
const THREE_ITEMS = ITEMS.filter((item) => [1, 5, 10].includes(item.slot)).map((item) =>
  item.slot === 1 ? item : { ...item, myReaction: null }
);

// Nobody has reacted yet: no artwork may glow.
const NO_REACTION_ITEMS = ITEMS.map((item) => ({
  ...item,
  reactions: { moving: 0, surprising: 0, thoughtful: 0 },
  myReaction: null,
}));

// Samples for the dev page's "Sample" picker.
export const MOCK_VARIANTS = [
  { key: 'full', label: '12 artworks', exhibition: mockExhibition },
  {
    key: 'three',
    label: '3 artworks',
    exhibition: { ...mockExhibition, items: THREE_ITEMS },
  },
  { key: 'empty', label: 'Empty exhibition', exhibition: { ...mockExhibition, items: [] } },
  { key: 'longTitle', label: 'Long title', exhibition: { ...mockExhibition, title: LONG_TITLE } },
  {
    key: 'brokenImage',
    label: 'Broken image',
    exhibition: { ...mockExhibition, items: BROKEN_IMAGE_ITEMS },
  },
  {
    key: 'noReactions',
    label: 'No reactions yet',
    exhibition: { ...mockExhibition, items: NO_REACTION_ITEMS },
  },
];
