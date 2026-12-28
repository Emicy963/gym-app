import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Só regista: recarregar sozinha a meio de um treino perdia o que ainda não foi marcado.
      // A versão nova entra na próxima vez que a app abrir.
      injectRegister: 'script-defer',
      manifest: {
        name: 'Sópeso',
        short_name: 'Sópeso',
        description: 'O teu treino, com ou sem rede.',
        lang: 'pt',
        id: '/',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0d0f1a',
        theme_color: '#0d0f1a',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Das fontes, só o alfabeto latino: o resto nunca é pedido.
        globPatterns: ['**/*.{js,css,html,svg}', 'assets/*-latin-[w567]*.woff2'],
        // A página de apresentação é de quem ainda não tem a app: não ocupa o telemóvel de quem a usa.
        globIgnores: ['conhece/**'],
        navigateFallbackDenylist: [/^\/(api|admin|static|conhece)/],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
  server: {
    // Mesma origem que em produção. changeOrigin a false mantém o Host, que o CSRF compara.
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false } },
  },
})
