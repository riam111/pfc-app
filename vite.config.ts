import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { BASE, manifest } from './src/pwa/manifest.ts'

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest,
      // foods.json は JS に含まれるので、js の precache で一緒にオフライン用に保存される
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'] },
    }),
  ],
  build: {
    rolldownOptions: {
      // 成分表（約360kB）を別のファイルにして、アプリの更新のたびに再ダウンロードしないようにする
      output: { codeSplitting: { groups: [{ name: 'foods', test: /foods\.json/ }] } },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
})
