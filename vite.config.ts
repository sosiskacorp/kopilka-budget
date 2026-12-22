import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE || './';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'Копилка 50/30/20',
        short_name: 'Копилка',
        description: 'Оффлайн бюджет 50/30/20 и трекер Инвесткопилки с E2E-синхронизацией между iPhone и Windows',
        theme_color: '#0067C0',
        background_color: '#F3F3F3',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        start_url: './',
        scope: './',
        lang: 'ru',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Записать трату',
            short_name: 'Трата',
            description: 'Быстро внести расход',
            url: './?add=expense',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'Записать доход',
            short_name: 'Доход',
            description: 'Внести перевод или пополнение',
            url: './?add=income',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'В Инвесткопилку',
            short_name: 'Копилка',
            description: 'Перевод в Инвесткопилку',
            url: './?add=savings',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'Импорт PDF Т-Банка',
            short_name: 'Импорт PDF',
            description: 'Загрузить справку о движении средств',
            url: './?action=import-pdf',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
        ],
        file_handlers: [
          {
            action: './',
            accept: {
              'application/pdf': ['.pdf'],
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
              'application/json': ['.json'],
            },
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
  build: {
    chunkSizeWarningLimit: 600,
  },
});
