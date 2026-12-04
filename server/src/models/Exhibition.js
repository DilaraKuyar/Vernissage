// [Kişi A] Exhibition (Sergi) Mongoose şeması — PDF Bölüm 5
// Alanlar: title (3-80), description (max 1000), roomTheme ('white' | 'dark' | 'warm'),
// owner (User ref), status ('draft' | 'published'), items (en fazla 12; source, metObjectId / userArtworkId,
// slot 0-11, wallText max 500), coverMetObjectId, likesCount, viewsCount, featured, publishedAt.
// Text index: { title: 'text', description: 'text' }. timestamps: true açık olmalı.
