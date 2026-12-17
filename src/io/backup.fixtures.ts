import { addCustomFood } from '../db/customFoods'
import { db } from '../db/db'
import { addFoodEntry, addRecipeEntry } from '../db/diary'
import { getRecipe, saveRecipe } from '../db/recipes'

const chicken = { key: 'mext:11220', name: '鶏むね', kcal: 108, protein: 22.3, fat: 1.5, carbs: 0, unit: 'g' as const }

/** 自作食材1件・レシピ1件・記録2件を入れる。 */
export async function seed() {
  await addCustomFood(db, { name: 'プロテイン', unit: 'piece', kcal: 120, protein: 24, fat: 1.5, carbs: 3, gramsPerPiece: 30 })
  const id = await saveRecipe(db, {
    name: '鶏むねソテー',
    servings: 2,
    ingredients: [{ food: chicken, amount: 200 }],
    memo: '弱火で焼く',
    favorite: true,
  })
  await addRecipeEntry(db, (await getRecipe(db, id))!, '2026-12-17', 1)
  await addFoodEntry(db, chicken, '2026-12-17', 150)
}

export const touchRecent = () => db.recentFoods.put({ key: 'mext:11220', usedAt: 1 })

export async function snapshot() {
  return {
    customFoods: await db.customFoods.toArray(),
    recipes: await db.recipes.toArray(),
    diary: await db.diary.toArray(),
  }
}
