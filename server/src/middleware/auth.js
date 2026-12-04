// [Kişi A] JWT kimlik doğrulama middleware'i — PDF Bölüm 4, 6 & 13
// Authorization: Bearer <token> başlığını kontrol eder, geçerliyse req.user'a kullanıcıyı ekler.
// Token yoksa/geçersizse 401 UNAUTHORIZED (ApiError) döner.
// Not: GET /api/exhibitions/:id gibi opsiyonel girişli rotalar için optionalAuth da buraya eklenebilir.
