import { db } from './db'
import { listRecentFoodKeys, touchRecentFood } from './recentFoods'

// Date だけを偽装する（タイマーまで偽装すると IndexedDB の処理が止まる）
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

async function touchAt(time: number, key: string) {
  vi.setSystemTime(time)
  await touchRecentFood(db, key)
}

it('lists keys from the most recently used', async () => {
  await touchAt(1000, 'mext:11220')
  await touchAt(2000, 'custom:1')
  await touchAt(3000, 'mext:01001')
  expect(await listRecentFoodKeys(db, 10)).toEqual(['mext:01001', 'custom:1', 'mext:11220'])
})

it('does not duplicate a key and moves it to the top', async () => {
  await touchAt(1000, 'mext:11220')
  await touchAt(2000, 'custom:1')
  await touchAt(3000, 'mext:11220')
  expect(await listRecentFoodKeys(db, 10)).toEqual(['mext:11220', 'custom:1'])
})

it('cuts the list at the limit', async () => {
  await touchAt(1000, 'a')
  await touchAt(2000, 'b')
  await touchAt(3000, 'c')
  expect(await listRecentFoodKeys(db, 2)).toEqual(['c', 'b'])
})
