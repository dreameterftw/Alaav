import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'autoUpdate',
      manifest: {
        name: 'Alaav',
        short_name: 'Alaav',
        description: 'A private guide to winter support.',
        theme_color: '#E8743B',
        background_color: '#FFF6E9',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/alaav-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/alaav-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
})
