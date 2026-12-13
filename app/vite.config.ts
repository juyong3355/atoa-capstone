// AtoA 시연 데모 · Vite 설정 · 261124 v0.1
// base './': 아티팩트 · Cloudflare 어디에 올려도 상대 경로로 파일을 읽게
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // 개발 서버(npm run dev)의 /api 요청은 로컬 API 서버(npm run api, 8788)로
  server: { proxy: { '/api': 'http://localhost:8788' } },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
