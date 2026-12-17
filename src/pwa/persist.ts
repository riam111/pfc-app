/**
 * ブラウザが容量不足のときに端末内のデータ（IndexedDB・下書き）を
 * 自動で消しにくくするよう頼む。対応していない・断られる場合もあるので、失敗は無視する。
 */
export function requestPersistentStorage(storage: { persist?: () => Promise<boolean> } | undefined): void {
  storage?.persist?.().catch(() => {})
}
