/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const backend = process.env.BACKEND_URL ?? 'http://localhost:8000'

export default defineConfig({
  // La demo en GitHub Pages vive en /reparo/.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  server: {
    // En desarrollo, el frontend reenvía las llamadas al backend de FastAPI.
    proxy: { '/api': backend, '/uploads': backend },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
