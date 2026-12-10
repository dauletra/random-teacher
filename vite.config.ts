import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely: separate chunks stay cached between deploys
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          // Loaded on demand only when monitoring is configured
          if (id.includes('@sentry')) return undefined;
          if (id.includes('firebase')) return 'firebase';
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
          return 'vendor';
        },
      },
    },
  },
  server: {
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      '192.168.1.10',
      'ethelene-prelatic-sorrily.ngrok-free.dev'
    ]
  }
})
