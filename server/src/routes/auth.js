// [Kişi A] Kimlik doğrulama rotaları (/api/auth) — PDF Bölüm 6
// POST /register (public, rate limit) -> 201 { token, user }
// POST /login    (public, rate limit) -> 200 { token, user }
// GET  /me       (user)               -> 200 { user }
// Hazır olunca app.js içine app.use('/api/auth', authRoutes) olarak bağla.
