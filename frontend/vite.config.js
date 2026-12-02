import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'node:fs';

const certPath = new URL('../localhost+ip.pem', import.meta.url);
const keyPath = new URL('../localhost+ip-key.pem', import.meta.url);
const hasLocalCerts = existsSync(certPath) && existsSync(keyPath);

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    ...(hasLocalCerts
      ? {
          https: {
            cert: readFileSync(certPath),
            key: readFileSync(keyPath),
          },
        }
      : {}),
  },
});