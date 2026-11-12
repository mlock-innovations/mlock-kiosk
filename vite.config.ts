import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const DEFAULT_BACKEND_URL = 'http://localhost:3100';

/** The "version" of this app in package.json, which the kiosk reports to the server. */
function readPackageVersion(): string {
  const parsed: unknown = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  if (typeof parsed === 'object' && parsed !== null && 'version' in parsed && typeof parsed.version === 'string') return parsed.version;
  return '';
}

export default defineConfig(({ mode }) => {
  // Reads .env.local too. Only names starting with VITE_ ever reach the browser; the kiosk login does not.
  const env = loadEnv(mode, process.cwd(), '');
  const credential: string | undefined = env['KIOSK_DEV_CREDENTIAL'];
  const backendUrl: string = env['KIOSK_DEV_BACKEND_URL'] || DEFAULT_BACKEND_URL;

  if (mode === 'development' && !credential) {
    process.stderr.write('KIOSK_DEV_CREDENTIAL is missing from .env.local: server requests will be refused.\n');
  }

  return {
    plugins: [react(), tailwindcss()],
    // The kiosk reads this as __KIOSK_VERSION__ (src/version.ts) and reports it to the server.
    define: { __KIOSK_VERSION__: JSON.stringify(readPackageVersion()) },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      // Only this Mac may open the dev server, because the proxy below adds the kiosk's secret login.
      host: 'localhost',
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
          headers: credential ? { Authorization: credential } : {},
        },
      },
    },
    build: { outDir: 'dist', sourcemap: false },
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
    },
  };
});
