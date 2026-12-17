import { db, PfcDb } from './db'

const nutrition = { kcal: 100, protein: 10, fat: 5, carbs: 3 }

it('uses the pfc-app database', () => {
  expect(db).toBeInstanceOf(PfcDb)
  expect(db.name).toBe('pfc-app')
})

it('stores one record in each table', async () => {
  await db.customFoods.add({ name: 'プロテイン', unit: 'piece', ...nutrition, createdAt: 1 })
  await db.recipes.add({
    name: '鶏むねソテー',
    servings: 2,
    ingredients: [],
    memo: '',
    favorite: false,
    createdAt: 1,
    updatedAt: 1,
  })
  await db.diary.add({
    date: '2026-12-17',
    label: '鶏むねソテー',
    kind: 'recipe',
    servings: 1,
    nutrition,
    createdAt: 1,
  })
  await db.recentFoods.add({ key: 'mext:11220', usedAt: 1 })

  expect(await db.customFoods.count()).toBe(1)
  expect(await db.recipes.count()).toBe(1)
  expect(await db.diary.count()).toBe(1)
  expect(await db.recentFoods.count()).toBe(1)
})
