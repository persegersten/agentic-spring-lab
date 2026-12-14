import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/status': process.env.WRECKAGE_BACKEND_URL ?? 'http://localhost:8080',
      '/games': process.env.WRECKAGE_BACKEND_URL ?? 'http://localhost:8080',
    },
  },
})
