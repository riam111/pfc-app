/** 端末のローカル時刻で YYYY-MM-DD を作る（toISOString は UTC なので使わない）。 */
export function todayKey(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function parse(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function shiftDate(date: string, days: number): string {
  const d = parse(date)
  d.setDate(d.getDate() + days)
  return todayKey(d)
}

export function isDateKey(s: string): boolean {
  // 2026-02-29 のような存在しない日は、作り直すと別の文字列になる
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && todayKey(parse(s)) === s
}
