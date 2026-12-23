import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Mesma origem que em produção: os cookies de sessão e CSRF funcionam sem CORS.
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
