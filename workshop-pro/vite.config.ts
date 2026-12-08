import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' + HashRouter: Die gebaute App läuft in jedem Unterverzeichnis eines statischen Hosters.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'FacilityOS',
        short_name: 'FacilityOS',
        description: 'Werkstattrechner und Nachschlagewerk für Holz- und Metallbearbeitung',
        lang: 'de',
        display: 'standalone',
        start_url: '.',
        background_color: '#14171c',
        theme_color: '#14171c',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      // Die Sicherheitszeichen stecken als Bilder im Druck-Teil (rund 4 MB) – der muss trotzdem für den Betrieb ohne Netz vorgehalten werden.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2,jpg}'], maximumFileSizeToCacheInBytes: 8 * 1024 * 1024 },
    }),
  ],
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], // der Windows-Build-Rechner bei GitHub ist deutlich langsamer
    testTimeout: 20000 },
});
