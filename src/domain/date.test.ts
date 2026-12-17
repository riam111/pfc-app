import { isDateKey, shiftDate, todayKey } from './date'

it('shifts across month and year boundaries', () => {
  expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
  expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
  expect(shiftDate('2028-03-01', -1)).toBe('2028-02-29')
})

it('uses the local date, not UTC', () => {
  expect(todayKey(new Date(2026, 11, 17, 0, 30))).toBe('2026-12-17')
})

it('validates date keys', () => {
  expect(isDateKey('2026-12-17')).toBe(true)
  expect(isDateKey('2026-13-01')).toBe(false)
  expect(isDateKey('2026-02-29')).toBe(false)
  expect(isDateKey('abc')).toBe(false)
})
