import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const target = process.env.VITE_PROXY_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // Dev proxy keeps the API same-origin, so the httpOnly refresh cookie and Socket.IO just work.
  server: { port: 5173, proxy: { '/api': { target }, '/socket.io': { target, ws: true } } },
  build: { chunkSizeWarningLimit: 900 },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./tests/setup.js'], css: false, exclude: ['tests/contract/**', 'node_modules/**'] },
});
