import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  // 5173 is UmucoCore.rw; the mining platform runs alongside it on 5174.
  server: { host: '0.0.0.0', port: 5174, strictPort: true },
});
