import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Smart TVs run browsers that are several years old
    target: ['chrome68', 'edge79', 'firefox72', 'safari13'],
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      // Shared-watchlist preview pages (Open Graph tags) are served by the backend
      '/s/': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
