import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // TEMP: B'nin /api/collection/image proxy'si hazır olunca kaldırılacak.
      // Dev-only: lets the 3D room's mock data load Met images as same-origin WebGL textures.
      '/met-images': {
        target: 'https://images.metmuseum.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/met-images/, ''),
      },
    },
  },
});
