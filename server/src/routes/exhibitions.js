// [Kişi A] Sergi, beğeni, görüntülenme, tepki ve sergi yorum rotaları (/api/exhibitions) — PDF Bölüm 6
// GET    /                               (public)       -> Yayımlanmış sergiler (q, sort, featured, page, limit)
// GET    /mine                           (user)         -> Kullanıcının tüm sergileri (taslaklar dahil)
// GET    /:id                            (public*)      -> Sergi detayı (taslaksa sadece owner/admin)
// POST   /                               (user)         -> Yeni taslak sergi oluştur -> 201
// PATCH  /:id                            (owner, admin) -> Kısmi güncelleme (yayımlamak için en az 3 eser)
// DELETE /:id                            (owner, admin) -> 204 (beğeni, yorum, tepkileri de sil)
// POST   /:id/view                       (public, rate limit) -> viewsCount +1
// POST   /:id/like                       (user)         -> Beğeniyi aç/kapat -> { liked, likesCount }
// POST   /:id/items/:itemKey/reactions   (public, rate limit) -> Esere tepki ekle/değiştir/kaldır
// GET    /:id/comments                   (public)       -> Sergi yorumları (yeniden eskiye, sayfalı)
// POST   /:id/comments                   (user)         -> Yeni yorum -> 201
// Hazır olunca app.js içine app.use('/api/exhibitions', exhibitionRoutes) olarak bağla.
