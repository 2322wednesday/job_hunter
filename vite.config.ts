import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app from /<repo>/ — CI sets BASE_PATH accordingly.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-32.png'],
      manifest: {
        name: 'Job Hunter',
        short_name: 'Job Hunter',
        description: '출퇴근길에 유형별로 푸는 인적성·역량검사 연습',
        lang: 'ko',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFFBF3',
        theme_color: '#FFFBF3',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // the page of the first visit gets its screens from the cache too: iOS keeps it open for days, through
        // tunnels and through deployments that take its files off the server
        clientsClaim: true,
      },
    }),
  ],
  // the licences of React and the other packages ask for their text beside the code: dist/licenses.md
  build: { target: 'es2022', sourcemap: false, license: { fileName: 'licenses.md' } },
});
