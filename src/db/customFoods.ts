import type { PfcDb } from './db'
import type { CustomFood } from './types'

type CustomFoodInput = Omit<CustomFood, 'id' | 'createdAt'>

const NUMBER_FIELDS = ['kcal', 'protein', 'fat', 'carbs', 'gramsPerPiece'] as const

// 画面の検証漏れに備えて、保存の手前でも非数・負の数を弾く
function assertValidNumbers(patch: Partial<CustomFoodInput>) {
  for (const field of NUMBER_FIELDS) {
    if (!(field in patch)) continue
    const value = patch[field]
    if (field === 'gramsPerPiece' && value === undefined) continue
    if (value === undefined || !Number.isFinite(value) || value < 0) {
      throw new Error(`${field} の値が正しくありません: ${value}`)
    }
  }
}

export async function addCustomFood(db: PfcDb, input: CustomFoodInput): Promise<number> {
  assertValidNumbers(input)
  return db.customFoods.add({ ...input, createdAt: Date.now() })
}

export async function updateCustomFood(
  db: PfcDb,
  id: number,
  patch: Partial<CustomFoodInput>,
): Promise<void> {
  assertValidNumbers(patch)
  await db.customFoods.update(id, patch)
}

/** 最近使った食材からも外す（消えた食材が「最近使った」の枠を占めないように）。 */
export async function deleteCustomFood(db: PfcDb, id: number): Promise<void> {
  await db.transaction('rw', db.customFoods, db.recentFoods, async () => {
    await db.customFoods.delete(id)
    await db.recentFoods.delete(`custom:${id}`)
  })
}

export async function listCustomFoods(db: PfcDb): Promise<CustomFood[]> {
  return db.customFoods.toArray()
}
