// [Kişi A] Vitest + Supertest otomatik backend testleri — PDF Bölüm 15
// Ayrı bir test veritabanıyla çalışır. Test edilecek senaryolar:
// - Kayıt (201, aynı e-posta 409, kısa şifre 400) & Giriş (yanlış şifre 401, yanıtta passwordHash yok)
// - Sergi (tokensiz 401, başkasının sergisi 403, admin düzenleyebilir, 2 eserle yayımlama 400, taslak başkasına 404)
// - Beğeni aç/kapat & Tepki ekle/değiştir/kaldır (misafir visitorId dahil)
// - Kullanıcı eseri (görsel olmayan / >1 MB 400, başkasının eserini silme 403, 21. eser 400)
