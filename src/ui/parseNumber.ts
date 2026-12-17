/** 入力欄の文字列を数値にする。全角数字も受け付け、空欄や数でない文字は NaN。 */
export function parseNumber(text: string): number {
  const normalized = text.normalize('NFKC').trim()
  return normalized === '' ? NaN : Number(normalized)
}

export const isAmount = (n: number) => Number.isFinite(n) && n >= 0
export const isPositive = (n: number) => Number.isFinite(n) && n > 0
