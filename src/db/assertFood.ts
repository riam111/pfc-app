import type { FoodRef } from '../domain/types'

const NUTRITION_FIELDS = ['kcal', 'protein', 'fat', 'carbs'] as const

/**
 * 画面の検証漏れに備えて、材料や記録に使う食品の栄養値を保存の手前で確かめる。
 * NaN や Infinity は書き出すと null になり、そのファイルを読み込めなくなるため。
 */
export function assertValidFood(food: FoodRef) {
  for (const field of NUTRITION_FIELDS) {
    const value = food[field]
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`${food.name} の ${field} の値が正しくありません: ${value}`)
    }
  }
}
