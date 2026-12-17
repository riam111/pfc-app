// vite.config.ts とテストの両方が読み込む。
import type { ManifestOptions } from 'vite-plugin-pwa'

/** GitHub Pages（riam111/pfc-app）で公開するパス */
export const BASE = '/pfc-app/'

export const manifest = {
  name: 'PFC管理',
  short_name: 'PFC管理',
  description: '材料と量から kcal と PFC を計算して記録するアプリ',
  lang: 'ja',
  display: 'standalone',
  start_url: BASE,
  scope: BASE,
  theme_color: '#edf1f0',
  background_color: '#edf1f0',
  // src は相対パスにして、base の下で解決させる
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
} satisfies Partial<ManifestOptions>
