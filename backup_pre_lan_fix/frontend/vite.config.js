import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    https: {
      cert: readFileSync(new URL('../localhost+ip.pem', import.meta.url)),
      key: readFileSync(new URL('../localhost+ip-key.pem', import.meta.url)),
    },
  },
});