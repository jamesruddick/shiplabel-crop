import { execSync } from 'node:child_process';
import path from 'node:path';
import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { generateSitemap, stripHtmlComments } from './vite-plugins.ts';

function buildVersion(): { commit: string; dirty: boolean } {
  try {
    const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const status = execSync('git status --porcelain', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return { commit: commit.trim(), dirty: status.trim().length > 0 };
  } catch {
    return { commit: '', dirty: false };
  }
}

const DEV_PORT = 5173;

export default defineConfig(() => {
  return {
    root: 'frontend',
    server: { port: DEV_PORT, strictPort: true },
    define: {
      __BUILD_VERSION__: JSON.stringify(buildVersion()),
      __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'frontend/src'),
        '@worker': path.resolve(import.meta.dirname, 'src/index.ts'),
        '@shared': path.resolve(import.meta.dirname, 'src/shared'),
        '@ssr': path.resolve(import.meta.dirname, 'frontend/src/entry-server.tsx'),
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      cloudflare({
        configPath: path.resolve(import.meta.dirname, 'wrangler.jsonc'),
      }),
      generateSitemap(),
      stripHtmlComments(),
    ],
    build: {
      outDir: '../dist',
      emptyOutDir: true,
    },
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ }] },
            },
          },
        },
      },
    },
  };
});
