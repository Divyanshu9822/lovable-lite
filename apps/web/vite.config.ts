import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    visualizer({
      filename: 'dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('prettier')) return 'prettier';
            if (id.includes('jszip')) return 'jszip';
            if (id.includes('zustand')) return 'zustand';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('react-dom') || id.includes('react')) return 'react';
            return 'vendor';
          }

          if (id.includes('src/components/')) return 'components';
          if (id.includes('src/hooks/')) return 'hooks';
          if (id.includes('src/services/')) return 'services';
          if (id.includes('src/store/')) return 'store';

          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      // More-specific rule first — Netlify API passthrough for the deploy button.
      '/api/netlify': {
        target: 'https://api.netlify.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/netlify/, ''),
        headers: {
          'User-Agent': 'Vite-Proxy-Client',
        },
      },
      // General API proxy — forwards /api/* to the local Express server.
      // Keeps API_BASE_URL as a relative path in both dev and Docker.
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
    },
  },
});
