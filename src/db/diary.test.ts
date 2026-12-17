import { db } from './db'
import { addFoodEntry, addRecipeEntry, dayTotal, deleteEntry, listEntriesByDate } from './diary'
import { getRecipe, saveRecipe } from './recipes'
import type { Recipe } from './types'

const chicken = { name: '鶏むね', kcal: 100, protein: 20, fat: 2, carbs: 4, unit: 'g' as const }
const bar = { name: 'プロテインバー', kcal: 200, protein: 15, fat: 8, carbs: 18, unit: 'piece' as const }
const date = '2026-12-17'

// 400g を2人前なので、1人前は 400kcal
async function savedRecipe(): Promise<Recipe> {
  const id = await saveRecipe(db, {
    name: '鶏むねソテー',
    servings: 2,
    ingredients: [{ food: chicken, amount: 800 }],
    memo: '',
    favorite: false,
  })
  return (await getRecipe(db, id))!
}

it('copies half a serving of a recipe', async () => {
  const id = await addRecipeEntry(db, await savedRecipe(), date, 0.5)
  expect(await listEntriesByDate(db, date)).toEqual([
    {
      id,
      date,
      label: '鶏むねソテー',
      kind: 'recipe',
      servings: 0.5,
      nutrition: { kcal: 200, protein: 40, fat: 4, carbs: 8 },
      createdAt: expect.any(Number),
    },
  ])
})

it('keeps past entries when the recipe is edited later', async () => {
  const recipe = await savedRecipe()
  await addRecipeEntry(db, recipe, date, 1)
  await saveRecipe(db, { ...recipe, ingredients: [{ food: chicken, amount: 100 }] })
  expect((await listEntriesByDate(db, date))[0].nutrition.kcal).toBe(400)
})

it('adds a food by grams and by piece count', async () => {
  await addFoodEntry(db, chicken, date, 150)
  await addFoodEntry(db, bar, date, 0.5)
  const [byGram, byPiece] = await listEntriesByDate(db, date)
  expect(byGram).toMatchObject({ label: '鶏むね', kind: 'food', amount: 150, unit: 'g' })
  expect(byGram.nutrition.kcal).toBe(150)
  expect(byPiece).toMatchObject({ label: 'プロテインバー', amount: 0.5, unit: 'piece' })
  expect(byPiece.nutrition).toEqual({ kcal: 100, protein: 7.5, fat: 4, carbs: 9 })
})

it('totals only the entries of the given date', async () => {
  await addFoodEntry(db, chicken, date, 100)
  await addFoodEntry(db, chicken, date, 200)
  await addFoodEntry(db, chicken, '2026-12-16', 100)
  expect(dayTotal(await listEntriesByDate(db, date))).toEqual({ kcal: 300, protein: 60, fat: 6, carbs: 12 })
})

it('totals to zero without entries', () => {
  expect(dayTotal([])).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 })
})

it('deletes an entry', async () => {
  const id = await addFoodEntry(db, chicken, date, 100)
  await deleteEntry(db, id)
  expect(await listEntriesByDate(db, date)).toEqual([])
})

it.each([0, -1, NaN, Infinity])('rejects servings/amount %s and saves nothing', async (bad) => {
  const recipe = await savedRecipe()
  await expect(addRecipeEntry(db, recipe, date, bad)).rejects.toThrow()
  await expect(addFoodEntry(db, chicken, date, bad)).rejects.toThrow()
  expect(await db.diary.count()).toBe(0)
})

it.each([{ kcal: NaN }, { carbs: Infinity }, { protein: -1 }])(
  'rejects a food whose value is invalid and saves nothing: %o',
  async (bad) => {
    await expect(addFoodEntry(db, { ...chicken, ...bad }, date, 100)).rejects.toThrow()
    expect(await db.diary.count()).toBe(0)
  },
)
