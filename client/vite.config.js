import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The Vite dev server proxies every /api request to the Express backend,
// so the browser only ever talks to one origin (no CORS issues in dev).
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      }
    }
  }
})
