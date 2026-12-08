import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Served at / (Vercel) or /binwise/ (GitHub Pages: set BASE_PATH). After the first visit everything (app, runtime, model) is cached, so it works offline.
const base = process.env.BASE_PATH || '/';
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,wasm}'],
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
        // the model itself is cached by transformers.js (Cache API); the ONNX runtime comes from jsDelivr
        runtimeCaching: [
          { urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/, handler: 'CacheFirst', options: { cacheName: 'binwise-runtime', expiration: { maxEntries: 30 } } },
        ],
      },
      manifest: {
        name: 'Binwise', short_name: 'Binwise', description: 'Which bin? For your city. Point, scan, sort.',
        theme_color: '#0e0f0c', background_color: '#0e0f0c', display: 'standalone', orientation: 'portrait',
        start_url: base, scope: base,
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
      },
    }),
  ],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@huggingface/transformers'] },
  server: { host: true },
});
