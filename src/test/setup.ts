// Dexie が読み込まれる前に IndexedDB を用意するので、必ず先頭に置く
import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { db } from '../db/db'

// 日付のテストは日本時間で固定する
process.env.TZ = 'Asia/Tokyo'

// テストどうしでデータが残らないようにする
afterEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  // 画面が残す下書き（localStorage）も消す
  localStorage.clear()
})
