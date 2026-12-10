// Dev-only mock of GET /api/exhibitions/:id (plan section 6 "Exhibition detayı"): 12 artworks, 11 from the Met
// and 1 user photo artwork. Data is hard-coded (no Met API calls); images go through the dev proxy /met-images.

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

const OWNER = { _id: '6750a1b2c3d4e5f6a7b8c9d0', username: 'deniz_k' };

export const mockExhibition = {
  _id: '6750a1b2c3d4e5f6a7b8c9e1',
  title: 'Işık, Gölge ve Hikâye',
  description:
    'Dört yüzyıllık Avrupa resminden on bir tablo ve bir çağdaş deneme: ışığın bir hikâyeyi nasıl anlattığına dair küçük bir seçki.',
  roomTheme: 'white',
  status: 'published',
  featured: false,
  likesCount: 14,
  viewsCount: 132,
  likedByMe: false,
  owner: OWNER,
  items: [
    metItem(
      0,
      {
        id: 436839,
        title: 'The Penitent Magdalen',
        artist: 'Georges de La Tour',
        date: 'ca. 1640',
        image: 'DP-27910-001.jpg',
      },
      "Mum alevi tablonun tek ışık kaynağı; Magdalalı Meryem'in yüzü ve kucağındaki kafatası bu ışıkla beliriyor. La Tour karanlığı boş bir alan değil, sessiz bir düşünme anı olarak kullanıyor.",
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
      "Meryem'in taç giyme anı, çevresini saran melek kalabalığıyla neredeyse bir sahne gösterisine dönüşüyor. Carracci simetriyi sıkı tutarken figürlere yumuşak bir hareket veriyor; ışık gözü doğrudan taca çekiyor.",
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
      "Dört genç müzisyen, provanın ortasında yakalanmış gibi birbirine sokulmuş. Caravaggio'nun erken dönem işlerinden biri olan tablo, müziğin ve gençliğin geçiciliği üzerine düşündürüyor. Soldaki kanatlı figürü fark ettiniz mi?",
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
      "Azize Anna'nın eli Meryem'in omzunda; üç kuşak aynı sakin anda buluşuyor. Dürer'in keskin çizgisi kumaş kıvrımlarında ve yüzlerdeki ifadede kendini gösteriyor.",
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
      'Yere düşüp kırılan yumurtalar, sahnenin asıl hikâyesini sessizce anlatıyor. Greuze gündelik bir ev içi anını ahlaki bir anlatıya dönüştürüyor; her figürün bakışı başka bir yöne çekiyor.',
      { moving: 1, surprising: 3, thoughtful: 2 }
    ),
    {
      slot: 5,
      wallText:
        "Bu eser küratörün kendi fotoğrafından tarayıcıda üretildi. Renkler Chardin'in bir tablosundan aktarıldı, fırça dokusunu Kuwahara filtresi verdi. Sergideki tek çağdaş iş, eski ustalarla aynı duvarı paylaşıyor.",
      artwork: {
        source: 'user',
        itemKey: 'user:6750a1b2c3d4e5f6a7b8c9f2',
        title: 'Kardeşimin Köpük Baloncukları',
        artist: OWNER.username, // for user artworks the API puts the username in "artist"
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
      'Kaçırılış sahnesi, antik bir mimarinin önünde bir tiyatro dekoru gibi kurulmuş. Poussin kaosu bile dikkatle düzenliyor: kollar ve bedenler kompozisyonda çapraz çizgiler oluşturuyor.',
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
      'Meléndez gündelik bir ikindi sofrasının nesnelerini neredeyse bir portre ciddiyetiyle resmediyor. Yüzeylerin dokusu, ışığın her nesne üzerinde farklı davranmasıyla belirginleşiyor.',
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
      "Commedia dell'arte'nin karakteri Mezzetin, bahçede gitarına eşlik ederek şarkı söylüyor. Arkadaki heykelin sırtını dönmüş olması, karşılıksız bir aşkın ipucu olarak okunabilir.",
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
      "Çobanlar yeni doğan çocuğun önünde diz çökerken arkada uzanan manzara sahneye geniş bir nefes alanı açıyor. Mantegna'nın keskin ayrıntıları en küçük taşa ve yaprağa kadar dikkat istiyor.",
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
      "Paris'teki bir at pazarında şahlanan atlar, büyük tuval boyunca bir dalga gibi ilerliyor. Bonheur hayvan anatomisini yakından incelemesiyle tanınıyordu; hareketin gücü bu gözlemden geliyor.",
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
      "Aşk tanrısı Mars ile Venüs'ü bir kurdeleyle birbirine bağlıyor; savaş tanrısı burada silahını bir kenara bırakmış görünüyor. Veronese'nin parlak renkleri ve ağır kumaşları sahneye törensel bir hava veriyor.",
      { moving: 0, surprising: 0, thoughtful: 0 }
    ),
  ],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-08T18:30:00.000Z',
  publishedAt: '2026-12-08T18:30:00.000Z',
};
