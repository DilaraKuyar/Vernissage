// [Kişi A] Admin rotaları (/api/admin) — PDF Bölüm 6
// Tüm rotalar auth + requireRole('admin') ile korunur.
// GET   /stats                     -> { users, exhibitions, published, comments, likes }
// GET   /users                     -> Kullanıcı listesi
// PATCH /users/:id/role            -> Body { role }
// PATCH /exhibitions/:id/featured  -> Body { featured }
// Hazır olunca app.js içine app.use('/api/admin', adminRoutes) olarak bağla.
