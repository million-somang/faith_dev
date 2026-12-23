import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone' || process.env.BUILD_TARGET === 'standalone';
  const plugins: PluginOption[] = [
    react() as unknown as PluginOption,
    tailwindcss() as unknown as PluginOption,
  ];

  return {
    plugins,
    base: isStandalone ? '/' : '/app/steel-front/',
    build: {
      outDir: isStandalone ? 'dist-standalone' : 'dist',
    },
    server: {
      port: 5047,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://localhost:4200',
          changeOrigin: true,
          cookieDomainRewrite: 'localhost',
          cookiePathRewrite: '/',
        },
      },
    },
    optimizeDeps: {
      include: ['lucide-react', '@faithportal/mini-app-sdk'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
  };
});
