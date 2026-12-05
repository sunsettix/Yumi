import { defineConfig } from 'vite';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { anixWebBridgePlugin } from './vite/anix-web-bridge-plugin.mjs';

const rootDir = import.meta.dirname ?? fileURLToPath(new URL('.', import.meta.url));
const appVersion = String(JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8')).version ?? '');

const devPort = Number(process.env.ANIXAPP_DEV_PORT) || 5173;

export default defineConfig(({ command }) => {
  return {
  root: rootDir,
  // Dev: absolute `/` so SPA routes (/watch, /release/…) don't 404 Vite deps.
  // Build: `./` so Electron file:// resolves assets.
  base: command === 'serve' ? '/' : './',
  appType: 'spa',
  define: {
    __ANIXAPP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [svelte({ preprocess: vitePreprocess() }), anixWebBridgePlugin()],
  resolve: {
    alias: {
      // binauralfir@0.1.2 has invalid `"exports": "BinauralFIR"` — bypass for Vite 8 / rolldown.
      binauralfir: resolve(rootDir, 'node_modules/binauralfir/dist/binaural-fir.js'),
    },
  },
  optimizeDeps: {
    include: ['anixapi', 'binauralfir'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 3600,
    // LightningCSS minify mangles `:global()` in .scss and drops units inside calc();
    // esbuild keeps units and selectors intact.
    cssMinify: 'esbuild',
    cssTarget: 'chrome150',
    rollupOptions: {
      input: [
        resolve(rootDir, 'index.html'),
        resolve(rootDir, 'player.html'),
        resolve(rootDir, 'theme-editor.html'),
        resolve(rootDir, 'upscale-tool.html'),
        resolve(rootDir, 'overview-video-editor.html'),
        resolve(rootDir, 'notification-banner.html'),
        resolve(rootDir, 'notification-sound.html'),
      ],
      output: {
        manualChunks(id) {
          if (id.includes('anime4k-webgpu')) return 'anime4k';
          if (id.includes('hls.js')) return 'hls';
          if (id.includes('lottie')) return 'lottie';
          if (id.includes('binauralfir') || id.includes('surround-audio')) return 'audio';
          if (id.includes('flag-icons')) return 'flags';
        },
      },
    },
  },
  css: {
    lightningcss: {
      targets: { chrome: 150 << 16 },
    },
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['legacy-js-api'],
      },
    },
  },
  server: {
    // 127.0.0.1 явно: с host: true на Windows Vite может слушать только [::1],
    // и electron:dev зависает с ECONNREFUSED.
    host: '127.0.0.1',
    port: devPort,
    strictPort: true,
    allowedHosts: true,
    watch: {
      ignored: ['**/release/**', '**/dist/**'],
    },
    proxy: {
      '/fluo/ws': {
        target: 'http://127.0.0.1:8787',
        ws: true,
        changeOrigin: true,
      },
      // API under /fluo/* — but NOT the SPA page route GET /fluo (sidebar href).
      '/fluo': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        bypass(req) {
          const path = (req.url ?? '').split('?')[0] || '';
          if (req.method === 'GET' && (path === '/fluo' || path === '/fluo/')) {
            return '/index.html';
          }
        },
      },
      // legacy lobby WS (unused after Fluo cutover)
      '/anixapp/lobby/ws': {
        target: 'http://127.0.0.1:8787',
        ws: true,
        changeOrigin: true,
      },
    },
  },
};
});
