import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-static-legal-pages',
        configureServer(server) {
          const staticRoutes = new Set([
            '/about',
            '/contact',
            '/privacy',
            '/terms',
            '/disclaimer',
            '/blog',
            '/blog/top-action-movies-2026',
            '/blog/best-family-movies-weekend',
            '/blog/how-to-choose-movie-to-watch',
            '/blog/best-nollywood-movies-beginners',
            '/blog/movie-trailers-vs-full-movies',
          ]);
          server.middlewares.use((req, _res, next) => {
            const rawUrl = req.url || '';
            const [pathname, search] = rawUrl.split('?');
            const normalized = pathname.replace(/\/+$/, '') || '/';
            if (normalized === '/analytics') {
              req.url = `/analytics.html${search ? `?${search}` : ''}`;
            } else if (staticRoutes.has(normalized)) {
              req.url = `${normalized}/index.html${search ? `?${search}` : ''}`;
            }
            next();
          });
        },
        configurePreviewServer(server) {
          const staticRoutes = new Set([
            '/about',
            '/contact',
            '/privacy',
            '/terms',
            '/disclaimer',
            '/blog',
            '/blog/top-action-movies-2026',
            '/blog/best-family-movies-weekend',
            '/blog/how-to-choose-movie-to-watch',
            '/blog/best-nollywood-movies-beginners',
            '/blog/movie-trailers-vs-full-movies',
          ]);
          server.middlewares.use((req, _res, next) => {
            const rawUrl = req.url || '';
            const [pathname, search] = rawUrl.split('?');
            const normalized = pathname.replace(/\/+$/, '') || '/';
            if (normalized === '/analytics') {
              req.url = `/analytics.html${search ? `?${search}` : ''}`;
            } else if (staticRoutes.has(normalized)) {
              req.url = `${normalized}/index.html${search ? `?${search}` : ''}`;
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          analytics: path.resolve(__dirname, 'analytics.html'),
        },
      },
    },
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
