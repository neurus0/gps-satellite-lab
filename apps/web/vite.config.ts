import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { localApi } from './build/localApi.ts';
import { precache } from './build/precache.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), precache(), localApi()],
  test: { include: ['src/**/*.test.ts'] },
});
