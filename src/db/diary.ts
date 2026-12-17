import { computeIngredientNutrition, computeRecipe } from '../domain/nutrition'
import type { FoodRef, Nutrition } from '../domain/types'
import { assertValidFood } from './assertFood'
import type { PfcDb } from './db'
import type { DiaryEntry, Recipe } from './types'

function assertPositive(value: number, label: string) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label}が正しくありません: ${value}`)
  }
}

const scale = (n: Nutrition, factor: number): Nutrition => ({
  kcal: n.kcal * factor,
  protein: n.protein * factor,
  fat: n.fat * factor,
  carbs: n.carbs * factor,
})

/** 追加した時点の栄養値をコピーして保存する（あとでレシピを編集しても変わらない）。 */
export async function addRecipeEntry(
  db: PfcDb,
  recipe: Recipe,
  date: string,
  servings: number,
): Promise<number> {
  assertPositive(servings, '何人前')
  const { perServing } = computeRecipe(recipe.ingredients, recipe.servings)
  return db.diary.add({
    date,
    label: recipe.name,
    kind: 'recipe',
    servings,
    nutrition: scale(perServing, servings),
    createdAt: Date.now(),
  })
}

export async function addFoodEntry(
  db: PfcDb,
  food: FoodRef,
  date: string,
  amount: number,
): Promise<number> {
  assertPositive(amount, '量')
  assertValidFood(food)
  return db.diary.add({
    date,
    label: food.name,
    kind: 'food',
    amount,
    unit: food.unit,
    nutrition: computeIngredientNutrition({ food, amount }),
    createdAt: Date.now(),
  })
}

/** 追加した順。 */
export async function listEntriesByDate(db: PfcDb, date: string): Promise<DiaryEntry[]> {
  return db.diary.where('date').equals(date).toArray()
}

export function dayTotal(entries: DiaryEntry[]): Nutrition {
  return entries.reduce<Nutrition>(
    (sum, { nutrition }) => ({
      kcal: sum.kcal + nutrition.kcal,
      protein: sum.protein + nutrition.protein,
      fat: sum.fat + nutrition.fat,
      carbs: sum.carbs + nutrition.carbs,
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  )
}

export async function deleteEntry(db: PfcDb, id: number): Promise<void> {
  await db.diary.delete(id)
}
