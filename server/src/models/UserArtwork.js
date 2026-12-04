// [Kişi A] UserArtwork (Kullanıcının fotoğrafından ürettiği eser) Mongoose şeması — PDF Bölüm 5 & 8
// Alanlar: owner (User ref), title (1-80), image (Buffer, select: false, max 1 MB JPEG),
// contentType ('image/jpeg'), width, height, styleMetObjectId.
// Kural: Kullanıcı başına en fazla 20 eser. timestamps: true açık olmalı.
