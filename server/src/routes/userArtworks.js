// [Kişi A] Kullanıcı eserleri rotaları (/api/user-artworks) — PDF Bölüm 6 & 8
// POST   /          (user)         -> multipart/form-data (multer, JPEG, max 1 MB, kullanıcı başı max 20 eser) -> 201
// GET    /mine      (user)         -> Kullanıcının eserleri (image Buffer olmadan, imageUrl ile)
// GET    /:id/image (public)       -> Görselin kendisi (image/jpeg, Cache-Control: public, max-age=86400)
// DELETE /:id       (owner, admin) -> 204 (bulunduğu sergilerden ve tepkileriyle birlikte kaldır)
// Hazır olunca app.js içine app.use('/api/user-artworks', userArtworkRoutes) olarak bağla.
