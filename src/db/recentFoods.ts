import type { PfcDb } from './db'

/** key は食材の一意キー（成分表は 'mext:' + 食品番号、自作は 'custom:' + id）。 */
export async function touchRecentFood(db: PfcDb, key: string): Promise<void> {
  await db.recentFoods.put({ key, usedAt: Date.now() })
}

/** 新しい順。 */
export async function listRecentFoodKeys(db: PfcDb, limit: number): Promise<string[]> {
  const recent = await db.recentFoods.orderBy('usedAt').reverse().limit(limit).toArray()
  return recent.map((food) => food.key)
}
