import type { Ingredient, Nutrition } from './types'

/** 材料1行の栄養値。量が負や非数なら例外（画面側で捕まえて表示する）。 */
export function computeIngredientNutrition({ food, amount }: Ingredient): Nutrition {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`量が正しくありません: ${amount}`)
  }
  const factor = food.unit === 'piece' ? amount : amount / 100
  return {
    kcal: food.kcal * factor,
    protein: food.protein * factor,
    fat: food.fat * factor,
    carbs: food.carbs * factor,
  }
}

/** 料理全体と1人前の栄養値。servings が0以下や非数なら例外。 */
export function computeRecipe(
  ingredients: Ingredient[],
  servings: number,
): { total: Nutrition; perServing: Nutrition } {
  if (!Number.isFinite(servings) || servings <= 0) {
    throw new Error(`何人前かが正しくありません: ${servings}`)
  }
  const total = ingredients.map(computeIngredientNutrition).reduce<Nutrition>(
    (sum, n) => ({
      kcal: sum.kcal + n.kcal,
      protein: sum.protein + n.protein,
      fat: sum.fat + n.fat,
      carbs: sum.carbs + n.carbs,
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  )
  return {
    total,
    perServing: {
      kcal: total.kcal / servings,
      protein: total.protein / servings,
      fat: total.fat / servings,
      carbs: total.carbs / servings,
    },
  }
}

/** PFCのエネルギー比（%）。分母は P×4 + F×9 + C×4 で、成分表の kcal は使わない。 */
export function pfcRatio(n: Nutrition): { protein: number; fat: number; carbs: number } {
  const protein = n.protein * 4
  const fat = n.fat * 9
  const carbs = n.carbs * 4
  const sum = protein + fat + carbs
  if (sum === 0) return { protein: 0, fat: 0, carbs: 0 }
  return {
    protein: (protein / sum) * 100,
    fat: (fat / sum) * 100,
    carbs: (carbs / sum) * 100,
  }
}

// 1.05 が 1.0499999999999998 になるような浮動小数の誤差を、有効数字12桁で落としてから四捨五入する
const roundHalfUp = (value: number) => Math.round(Number(value.toPrecision(12)))
const toOneDecimal = (value: number) => roundHalfUp(value * 10) / 10

/** 表示用の丸め（kcalは整数、PFCは小数1桁）。保存値や計算には使わない。 */
export function roundForDisplay(n: Nutrition): Nutrition {
  return {
    kcal: roundHalfUp(n.kcal),
    protein: toOneDecimal(n.protein),
    fat: toOneDecimal(n.fat),
    carbs: toOneDecimal(n.carbs),
  }
}
