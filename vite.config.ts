import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = { DEV_ALLOWED_HOSTS: '', ...loadEnv(mode, process.cwd(), 'DEV_') };
  return {
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      rollupOptions: {
        output: {
          // Libraries change rarely: separate chunks stay cached between deploys
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            // Loaded on demand only when monitoring is configured
            if (id.includes('@sentry')) return undefined;
            if (id.includes('firebase')) return 'firebase';
            if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id))
              return 'react';
            return 'vendor';
          },
        },
      },
    },
    server: {
      // Extra dev hosts (LAN address, tunnel), comma-separated: DEV_ALLOWED_HOSTS in .env.local
      allowedHosts: [
        'localhost',
        '127.0.0.1',
        ...env.DEV_ALLOWED_HOSTS.split(',')
          .map(h => h.trim())
          .filter(Boolean),
      ],
    },
  };
});
