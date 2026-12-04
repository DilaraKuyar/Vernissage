// [Kişi B] Met Müzesi API entegrasyonu — PDF Bölüm 7
// Taban URL: https://collectionapi.metmuseum.org/public/collection
// - GET /v1/departments (24 saat önbellek)
// - GET /v1.1/search?q=...&hasImages=true&offset=...&limit=... (1 saat önbellek; eski /v1/search kullanma!)
// - GET /v1/objects/<id> (önce Artwork koleksiyonuna bak; yoksa en fazla 5 eşzamanlı istek, 8 sn timeout)
// - isPublicDomain false veya primaryImageSmall boş olanları at.
// - Met cevap vermezse 502 UPSTREAM_ERROR (ApiError) fırlat.
