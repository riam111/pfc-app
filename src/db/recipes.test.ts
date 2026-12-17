import { computeRecipe } from '../domain/nutrition'
import { addCustomFood, deleteCustomFood, updateCustomFood } from './customFoods'
import { db } from './db'
import {
  deleteRecipe,
  duplicateRecipe,
  getRecipe,
  listRecipes,
  saveRecipe,
  setFavorite,
} from './recipes'

const chicken = { key: 'mext:11220', name: '鶏むね', kcal: 108, protein: 22.3, fat: 1.5, carbs: 0, unit: 'g' as const }
const input = {
  name: '鶏むねソテー',
  servings: 2,
  ingredients: [{ food: chicken, amount: 200 }],
  memo: '弱火で焼く',
  favorite: false,
}

// Date だけを偽装する（タイマーまで偽装すると IndexedDB の処理が止まる）
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(1000)
})
afterEach(() => {
  vi.useRealTimers()
})

it('saves and reads back a recipe', async () => {
  const id = await saveRecipe(db, input)
  expect(await getRecipe(db, id)).toEqual({ ...input, id, createdAt: 1000, updatedAt: 1000 })
})

it('updates updatedAt and keeps createdAt', async () => {
  const id = await saveRecipe(db, input)
  vi.setSystemTime(2000)
  await saveRecipe(db, { ...input, id, name: '鶏むね照り焼き' })
  expect(await getRecipe(db, id)).toMatchObject({ name: '鶏むね照り焼き', createdAt: 1000, updatedAt: 2000 })
  expect(await db.recipes.count()).toBe(1)
})

it('filters favorites', async () => {
  const a = await saveRecipe(db, input)
  await saveRecipe(db, { ...input, name: '味噌汁' })
  await setFavorite(db, a, true)
  expect((await listRecipes(db, { favoriteOnly: true })).map((r) => r.id)).toEqual([a])
  expect(await listRecipes(db)).toHaveLength(2)
})

it('duplicates with a new name, not favorite, same ingredients and memo', async () => {
  const id = await saveRecipe(db, { ...input, favorite: true })
  vi.setSystemTime(2000)
  const copyId = await duplicateRecipe(db, id)
  expect(copyId).not.toBe(id)
  expect(await getRecipe(db, copyId)).toEqual({
    ...input,
    id: copyId,
    name: '鶏むねソテー（コピー）',
    favorite: false,
    createdAt: 2000,
    updatedAt: 2000,
  })
})

it('lists the most recently updated first', async () => {
  const a = await saveRecipe(db, input)
  vi.setSystemTime(2000)
  const b = await saveRecipe(db, input)
  vi.setSystemTime(3000)
  await saveRecipe(db, { ...input, id: a })
  expect((await listRecipes(db)).map((r) => r.id)).toEqual([a, b])
})

it('deletes a recipe', async () => {
  const id = await saveRecipe(db, input)
  await deleteRecipe(db, id)
  expect(await getRecipe(db, id)).toBeUndefined()
})

it.each([0, -1, NaN, Infinity])('rejects servings %s', async (servings) => {
  await expect(saveRecipe(db, { ...input, servings })).rejects.toThrow()
  expect(await db.recipes.count()).toBe(0)
})

it.each([NaN, -1])('rejects an ingredient amount of %s', async (amount) => {
  await expect(saveRecipe(db, { ...input, ingredients: [{ food: chicken, amount }] })).rejects.toThrow()
  expect(await db.recipes.count()).toBe(0)
})

it('does not recreate a deleted recipe on update or duplicate', async () => {
  await expect(saveRecipe(db, { ...input, id: 999 })).rejects.toThrow()
  await expect(duplicateRecipe(db, 999)).rejects.toThrow()
  expect(await db.recipes.count()).toBe(0)
})

it('creates a new recipe when id is explicitly undefined', async () => {
  const id = await saveRecipe(db, { ...input, id: undefined })
  expect(await getRecipe(db, id)).toMatchObject({ id, name: input.name })
})

it.each([{ kcal: NaN }, { protein: Infinity }, { fat: -1 }])(
  'rejects an ingredient whose food value is invalid: %o',
  async (bad) => {
    const food = { ...chicken, ...bad }
    await expect(saveRecipe(db, { ...input, ingredients: [{ food, amount: 0 }] })).rejects.toThrow()
    expect(await db.recipes.count()).toBe(0)
  },
)

it('keeps the copied ingredient values when the custom food is edited or deleted', async () => {
  const bar = { name: 'プロテインバー', unit: 'piece' as const, kcal: 200, protein: 15, fat: 8, carbs: 18 }
  const foodId = await addCustomFood(db, bar)
  const id = await saveRecipe(db, {
    ...input,
    ingredients: [{ food: { ...bar, key: `custom:${foodId}` }, amount: 0.5 }],
  })
  await updateCustomFood(db, foodId, { kcal: 999 })
  await deleteCustomFood(db, foodId)
  const recipe = (await getRecipe(db, id))!
  expect(recipe.ingredients[0].food.kcal).toBe(200)
  expect(computeRecipe(recipe.ingredients, recipe.servings).total.kcal).toBe(100)
})
