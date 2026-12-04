# Vernissage ~ _a virtual museum_

**Vernissage**, The Metropolitan Museum of Art (Met) açık erişim (CC0) koleksiyonu üzerine kurulu bir 3D sanal müze ve sergi küratörlüğü platformudur. Kullanıcılar gerçek müze eserlerinden kendi temalı sergilerini oluşturabilir, kendi fotoğraflarını seçtikleri bir tablonun tarzında yağlı boya esere dönüştürebilir ve ziyaretçiler bu sergileri tarayıcıda 3D bir galeri odasında gezebilir.

> SE 3355 Final Projesi

## Canlı Linkler

- **Frontend (Vercel):** `https://vernissage.vercel.app` _(deploy sonrası güncellenecek)_
- **Backend API (Render):** `https://vernissage-api.onrender.com/api` _(deploy sonrası güncellenecek)_
- **Health Check:** `https://vernissage-api.onrender.com/api/health`

## Temel Özellikler

- **3D Galeri Odası:** 16 m × 10 m, 12 duvar yerli interaktif Three.js / React Three Fiber galerisi, kamera odaklanma, rehberli tur, 3 oda teması (`white`, `dark`, `warm`) ve mobil/WebGL-siz cihazlar için otomatik liste görünümü.
- **Sürükle-Bırak Sergi Editörü:** `@dnd-kit/core` ile 12 duvar yerine eser yerleştirme, duvar yazıları, taslak/yayımla akışı (yayımlamak için en az 3 eser) ve 3D önizleme.
- **Fotoğrafını Tabloya Çevir (PhotoStudio):** Tamamen tarayıcıda (Canvas + Web Worker) çalışan Reinhard Lab renk aktarımı, Kuwahara yağlı boya filtresi ve tuval dokusu.
- **Met Müzesi Entegrasyonu & Kapalı Görsel Proxy:** Met Collection API (`/v1.1/search`, `/v1/objects`, `/v1/departments`) veritabanı/bellek önbelleği ve CORS uyumlu görsel proxy.
- **Sosyal Etkileşim & Admin Paneli:** Sergi beğenme, yorum CRUD, ziyaretçilerin (misafir dahil) eser bazlı tepkileri (`moving`, `surprising`, `thoughtful`) ve admin moderasyonu.

## Teknoloji Yığını

| Katman | Teknoloji |
| --- | --- |
| **Dil** | JavaScript (ES Modules) — TypeScript yok |
| **Frontend** | Vite 6, React 19, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Axios |
| **3D & Etkileşim** | `three`, `@react-three/fiber`, `@react-three/drei`, `@dnd-kit/core`, Canvas + Web Worker |
| **Backend** | Node.js 22+ LTS, Express 5, Multer, Zod |
| **Veritabanı** | MongoDB Atlas (M0) + Mongoose |
| **Kimlik & Güvenlik** | `bcryptjs`, `jsonwebtoken` (JWT), `helmet`, `cors`, `express-rate-limit` |
| **Test & Kalite** | Vitest, Supertest, ESLint v9, Prettier |
| **Deploy** | Vercel (Frontend), Render (Backend), MongoDB Atlas (DB) |

## Proje Yapısı

```text
vernissage/
├── .gitignore
├── .prettierrc
├── .prettierignore
├── eslint.config.mjs
├── client/                 # Vite + React + Tailwind frontend
│   ├── .env.example
│   ├── vercel.json         # SPA rewrite kuralı
│   └── src/
└── server/                 # Node.js + Express + Mongoose backend
    ├── .env.example
    └── src/
        ├── app.js          # Express uygulaması, middleware ve rotalar
        ├── server.js       # DB bağlantısı ve listen
        ├── config/         # env.js, db.js
        ├── models/         # User, Artwork, UserArtwork, Exhibition, Like, Comment, Reaction
        ├── routes/         # auth, collection, exhibitions, comments, userArtworks, admin
        ├── controllers/    # Rotalarla aynı isimlerde iş mantığı
        ├── middleware/     # auth, requireRole, validate, errorHandler
        ├── validators/     # Zod şemaları
        ├── services/       # metService.js, cache.js
        ├── utils/          # ApiError.js, color.js
        ├── scripts/        # seedDemo.js
        └── tests/          # Vitest + Supertest testleri
```

## Kurulum ve Yerelde Çalıştırma

### Gereksinimler

- **Node.js 22 LTS** veya üstü
- **MongoDB Atlas** bağlantı adresi (`MONGODB_URI`)

### 1. Repoyu klonlayın

```bash
git clone <repo-url>
cd Vernissage
```

### 2. Backend kurulumu (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

`server/.env` dosyasını kendi bilgilerinizle doldurun:

| Değişken | Örnek / Açıklama |
| --- | --- |
| `MONGODB_URI` | `mongodb+srv://<user>:<password>@cluster.mongodb.net/vernissage` |
| `JWT_SECRET` | 64 karakterlik rastgele gizli anahtar |
| `JWT_EXPIRES_IN` | `7d` |
| `CLIENT_ORIGIN` | `http://localhost:5173` _(sonda `/` yok)_ |
| `PORT` | `5000` |

Sunucuyu başlatın:

```bash
npm run dev
```

Kontrol: `http://localhost:5000/api/health` adresinden `{ "status": "ok" }` yanıtı dönmelidir.

### 3. Frontend kurulumu (`client/`)

Yeni bir terminalde:

```bash
cd client
npm install
cp .env.example .env
```

`client/.env` içeriği:

```env
VITE_API_URL=http://localhost:5000/api
```

Geliştirme sunucusunu başlatın:

```bash
npm run dev
```

### 4. Demo verisi yükleme

MongoDB Atlas'a 5 yayımlanmış demo sergi ve 1 admin kullanıcı eklemek için (bir kez):

```bash
cd server
node src/scripts/seedDemo.js
```

## Komutlar (Test, Lint, Format)

Commit öncesi kendi çalıştığınız klasörde (`server/` veya `client/`) çalıştırın:

```bash
npm run lint          # ESLint kontrolü
npm run format        # Prettier ile biçimlendirme
npm run format:check  # Sadece biçim kontrolü
```

Backend otomatik testleri (`server/` içinde):

```bash
npm test              # Vitest + Supertest
```

## Git ve Geliştirme Kuralları

- `main` dalına doğrudan push yapılmaz; her görev için yeni dal açılır: `feature/<kisa-ad>` veya `fix/<kisa-ad>`.
- Her Pull Request en az bir grup üyesi tarafından incelenip onaylanır.
- Commit mesajları İngilizce, kısa ve emir kipindedir (ör. `Add exhibition CRUD routes`).
- `.env` dosyaları asla commit edilmez; yeni bir ortam değişkeni eklenirse `.env.example` güncellenir.
- Bileşen dosyaları `PascalCase` (`ExhibitionCard.jsx`), diğer dosyalar `camelCase` (`metService.js`) olarak adlandırılır.

## İş Bölümü

| Kişi | İsim | Sorumluluk Alanı |
| --- | --- | --- |
| **A** | _(yazın)_ | Backend çekirdeği, kimlik, sergi/beğeni/yorum/tepki API'si, kullanıcı eserleri API'si, admin, backend deploy |
| **B** | _(yazın)_ | Met entegrasyonu, görsel proxy, PhotoStudio (`utils/paintify`), koleksiyon sayfaları, demo verisi |
| **C** | _(yazın)_ | 3D sergi odası (`gallery3d`, `roomLayout.js`) ve liste görünümü |
| **D** | _(yazın)_ | Frontend kabuğu, giriş/kayıt, sayfalar, sergi editörü (`@dnd-kit`), frontend deploy |

## Kaynakça

- Eser verileri ve görselleri [The Metropolitan Museum of Art Collection API](https://metmuseum.github.io/) (CC0 Public Domain) üzerinden sağlanmaktadır.
