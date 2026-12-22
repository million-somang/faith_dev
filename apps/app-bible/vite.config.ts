import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localReact = path.resolve(__dirname, 'node_modules/react');
const localReactDom = path.resolve(__dirname, 'node_modules/react-dom');

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone' || process.env.BUILD_TARGET === 'standalone';
  const plugins: PluginOption[] = [
    react() as unknown as PluginOption,
    tailwindcss() as unknown as PluginOption,
  ];

  const alias: Record<string, string> = {};
  if (fs.existsSync(localReact)) alias.react = localReact;
  if (fs.existsSync(localReactDom)) alias['react-dom'] = localReactDom;

  return {
    plugins,
    base: isStandalone ? '/' : '/app/bible/',
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias,
    },
    build: {
      outDir: isStandalone ? 'dist-standalone' : 'dist',
    },
    server: {
      port: 5046,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://localhost:4200',
          changeOrigin: true,
        },
      },
    },
  };
});
