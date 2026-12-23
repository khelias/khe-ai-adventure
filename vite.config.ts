import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viewInitScript } from '@khelias/ui/view'
import { serviceWorkerPlugin } from './build/sw.ts'

const PRODUCT_ROOT = '/adventure/'

// The header's view is decided before first paint (estate ADR-035 point 11).
const productViewPlugin = (): Plugin => ({
  name: 'adventure-product-view',
  transformIndexHtml: (html) =>
    html.replace('<!-- site-view -->', `<script>${viewInitScript(PRODUCT_ROOT)}</script>`),
})

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  // `npm run rooms` on this machine, or the live server when VITE_API_TARGET names it.
  const live = process.env.VITE_API_TARGET
  return {
    base: command === 'build' ? PRODUCT_ROOT : '/',
    plugins: [react(), productViewPlugin(), serviceWorkerPlugin()],
    build: {
      license: { fileName: 'third-party-licenses.md' },
    },
    server: {
      proxy: {
        '/adventure/api': live
          // The live server takes requests from its own page only.
          ? { target: live, changeOrigin: true, headers: { Origin: 'https://games.khe.ee' } }
          : {
              target: `http://127.0.0.1:${process.env.ROOMS_PORT ?? '3107'}`,
              rewrite: (path) => path.replace(/^\/adventure\/api/, ''),
            },
        // The consent banner is khe-sites', served at the games.khe.ee root (estate ADR-019).
        '/assets/analytics-consent.js': {
          target: 'https://games.khe.ee',
          changeOrigin: true,
        },
      },
    },
  }
})
