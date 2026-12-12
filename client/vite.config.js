import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function inlineCriticalCssPlugin() {
  return {
    name: 'inline-critical-css',
    enforce: 'post',
    transformIndexHtml(html) {
      const criticalPath = path.join(__dirname, 'src', 'critical.css')
      if (!fs.existsSync(criticalPath)) return html
      const criticalCss = fs.readFileSync(criticalPath, 'utf-8').replace(/\s+/g, ' ').trim()
      const cssLinkRe = /<link\s+rel="stylesheet"\s+crossorigin\s+href="(\/assets\/index-[^"]+\.css)"\s*\/?>/i
      if (!cssLinkRe.test(html)) return html
      return html.replace(
        cssLinkRe,
        (_, href) =>
          `<style data-critical-shell>${criticalCss}</style>\n  <link rel="preload" as="style" crossorigin href="${href}" onload="this.onload=null;this.rel='stylesheet'">\n  <noscript><link rel="stylesheet" crossorigin href="${href}"></noscript>`
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), inlineCriticalCssPlugin()],
  build: {
    target: ['es2022', 'chrome109', 'safari16', 'firefox115'],
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/') ||
            normalized.includes('/node_modules/react-router/') ||
            normalized.includes('/node_modules/react-router-dom/')
          ) {
            return 'react-vendor';
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        timeout: 0,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
