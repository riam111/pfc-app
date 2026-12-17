/** 成分表の1セルを数値にする（Tr→0、(数値)→数値、-と空欄→0かつデータなし）。 */
export function parseValue(raw: unknown): { value: number; noData: boolean } {
  const text = String(raw ?? '').trim()
  if (text === '' || text === '-') return { value: 0, noData: true }

  // 推計値は括弧付きで書かれる
  const inner = text.replace(/^[(（](.*)[)）]$/, '$1')
  if (inner === 'Tr') return { value: 0, noData: false }

  const value = Number(inner)
  if (inner === '' || !Number.isFinite(value)) {
    throw new Error(`数値として読めない表記です: ${JSON.stringify(raw)}`)
  }
  return { value, noData: false }
}
