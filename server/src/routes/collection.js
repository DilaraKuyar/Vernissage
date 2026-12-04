// [Kişi B] Met Müzesi koleksiyon ve görsel proxy rotaları (/api/collection) — PDF Bölüm 6 & 7
// GET /departments           (public) -> Met bölüm listesi (24 saat önbellekli)
// GET /search                (public) -> Query: q, departmentId, page, limit
// GET /objects/:metObjectId  (public) -> Tek eserin tüm alanları (Artwork)
// GET /image/:metObjectId    (public) -> Query: size=small|large; kapalı görsel proxy
// Hazır olunca app.js içine app.use('/api/collection', collectionRoutes) olarak bağla.
