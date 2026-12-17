import { computeRecipe } from '../domain/nutrition'
import { assertValidFood } from './assertFood'
import type { PfcDb } from './db'
import type { Recipe } from './types'

type RecipeInput = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }

async function requireRecipe(db: PfcDb, id: number): Promise<Recipe> {
  const recipe = await db.recipes.get(id)
  if (!recipe) throw new Error(`レシピが見つかりません: ${id}`)
  return recipe
}

/** id が無ければ新規、有れば更新する。 */
export async function saveRecipe(db: PfcDb, input: RecipeInput): Promise<number> {
  // 何人前・材料の量・食品の栄養値が計算できない値なら、ここで例外になる
  input.ingredients.forEach(({ food }) => assertValidFood(food))
  computeRecipe(input.ingredients, input.servings)
  return db.transaction('rw', db.recipes, async () => {
    const now = Date.now()
    if (input.id === undefined) {
      return db.recipes.add({ ...input, createdAt: now, updatedAt: now })
    }
    const { createdAt } = await requireRecipe(db, input.id)
    return db.recipes.put({ ...input, createdAt, updatedAt: now })
  })
}

export async function getRecipe(db: PfcDb, id: number): Promise<Recipe | undefined> {
  return db.recipes.get(id)
}

export async function deleteRecipe(db: PfcDb, id: number): Promise<void> {
  await db.recipes.delete(id)
}

export async function setFavorite(db: PfcDb, id: number, favorite: boolean): Promise<void> {
  // お気に入りの切り替えは内容の編集ではないので、updatedAt は変えない
  await db.recipes.update(id, { favorite })
}

export async function duplicateRecipe(db: PfcDb, id: number): Promise<number> {
  const { name, servings, ingredients, memo } = await requireRecipe(db, id)
  return saveRecipe(db, {
    name: `${name}（コピー）`,
    servings,
    ingredients,
    memo,
    favorite: false,
  })
}

/** 更新日時の新しい順。 */
export async function listRecipes(
  db: PfcDb,
  opts: { favoriteOnly?: boolean } = {},
): Promise<Recipe[]> {
  const recipes = await db.recipes.orderBy('updatedAt').reverse().toArray()
  // boolean は IndexedDB のキーにできないので、インデックスではなくここで絞り込む
  return opts.favoriteOnly ? recipes.filter((recipe) => recipe.favorite) : recipes
}
