import { computeIngredientNutrition, computeRecipe, pfcRatio, roundForDisplay } from './nutrition'

const chicken = { name: '鶏むね', kcal: 108, protein: 22.3, fat: 1.5, carbs: 0, unit: 'g' as const }
const protein = { name: 'プロテイン', kcal: 120, protein: 24, fat: 1.5, carbs: 3, unit: 'piece' as const }

it('scales per-100g values by amount', () => {
  const r = computeIngredientNutrition({ food: chicken, amount: 200 })
  expect(r.kcal).toBeCloseTo(216)
  expect(r.protein).toBeCloseTo(44.6)
  expect(r.fat).toBeCloseTo(3)
  expect(r.carbs).toBeCloseTo(0)
})

it('divides the recipe total by servings', () => {
  const r = computeRecipe([{ food: chicken, amount: 200 }], 2)
  expect(r.total.kcal).toBeCloseTo(216)
  expect(r.perServing.kcal).toBeCloseTo(108)
  expect(r.perServing.protein).toBeCloseTo(22.3)
})

it.each([0, -1, NaN, Infinity])('throws on servings %s (review focus 2)', (servings) => {
  expect(() => computeRecipe([{ food: chicken, amount: 200 }], servings)).toThrow()
})

it.each([NaN, -1, Infinity])('treats amount %s as an error (review focus 1)', (amount) => {
  expect(() => computeIngredientNutrition({ food: chicken, amount })).toThrow()
})

it('returns zeros for an amount of 0 (review focus 1)', () => {
  expect(computeIngredientNutrition({ food: chicken, amount: 0 })).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 })
})

it('accepts fractional servings such as 0.5 (review focus 3)', () => {
  const r = computeRecipe([{ food: chicken, amount: 200 }], 0.5)
  expect(r.perServing.kcal).toBeCloseTo(432)
})

it('counts the same food listed twice (review focus 4)', () => {
  const r = computeRecipe([{ food: chicken, amount: 100 }, { food: chicken, amount: 100 }], 1)
  expect(r.total.kcal).toBeCloseTo(216)
})

it('multiplies per-piece values by the count, with or without gramsPerPiece', () => {
  expect(computeIngredientNutrition({ food: protein, amount: 0.5 }).kcal).toBeCloseTo(60)
  expect(computeIngredientNutrition({ food: { ...protein, gramsPerPiece: 30 }, amount: 2 }).protein).toBeCloseTo(48)
})

it('returns zeros for a recipe without ingredients', () => {
  expect(computeRecipe([], 1).total).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 })
})

it('computes PFC energy ratio (P*4, F*9, C*4) that sums to 100', () => {
  const ratio = pfcRatio({ kcal: 0, protein: 25, fat: 0, carbs: 25 })
  expect(ratio.protein).toBeCloseTo(50)
  expect(ratio.carbs).toBeCloseTo(50)
  // 脂質は 9 kcal/g
  expect(pfcRatio({ kcal: 0, protein: 9, fat: 4, carbs: 0 }).fat).toBeCloseTo(50)
  const r2 = pfcRatio({ kcal: 216, protein: 44.6, fat: 3, carbs: 0 })
  expect(r2.protein + r2.fat + r2.carbs).toBeCloseTo(100)
  expect(pfcRatio({ kcal: 0, protein: 0, fat: 0, carbs: 0 })).toEqual({ protein: 0, fat: 0, carbs: 0 })
})

it('rounds kcal to integer and PFC to one decimal only for display', () => {
  expect(roundForDisplay({ kcal: 216.4, protein: 44.56, fat: 3.04, carbs: 0.01 })).toEqual({ kcal: 216, protein: 44.6, fat: 3.0, carbs: 0.0 })
})

it('rounds half up even when floating-point error lands just below .5', () => {
  // 0.7 g × 150 g / 100 = 1.05 だが、浮動小数では 1.0499999999999998 になる
  const food = { name: 'テスト', kcal: 15, protein: 0.7, fat: 0.3, carbs: 0.7, unit: 'g' as const }
  expect(roundForDisplay(computeIngredientNutrition({ food, amount: 150 }))).toMatchObject({ protein: 1.1, carbs: 1.1 })
  // 0.3 × 450 / 100 = 1.35（浮動小数では 1.3499999999999999）
  expect(roundForDisplay(computeIngredientNutrition({ food, amount: 450 }))).toMatchObject({ fat: 1.4 })
  // 15 kcal × 410 g / 100 = 61.5（浮動小数では 61.49999999999999）
  expect(roundForDisplay(computeIngredientNutrition({ food, amount: 410 })).kcal).toBe(62)
})
