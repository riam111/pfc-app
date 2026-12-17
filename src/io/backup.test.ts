import { addCustomFood, listCustomFoods } from '../db/customFoods'
import { db } from '../db/db'
import { addFoodEntry, addRecipeEntry } from '../db/diary'
import { touchRecent, seed, snapshot } from './backup.fixtures'
import { BackupError, exportBackup, importBackup, parseBackup } from './backup'

const roundTrip = async () => parseBackup(JSON.stringify(await exportBackup(db)))

it('exports without recentFoods', async () => {
  await seed()
  const backup = await exportBackup(db)
  expect(backup).toMatchObject({ app: 'pfc-app', schemaVersion: 1 })
  expect(Number.isNaN(Date.parse(backup.exportedAt))).toBe(false)
  expect(backup).not.toHaveProperty('recentFoods')
})

it('restores the same content with replace and clears recentFoods', async () => {
  await seed()
  const before = await snapshot()
  const backup = await roundTrip()
  await addCustomFood(db, { name: '後から追加', unit: 'g', kcal: 1, protein: 1, fat: 1, carbs: 1 })
  await touchRecent()

  expect(await importBackup(db, backup, 'replace')).toEqual({ recipes: 1, diary: 2, customFoods: 1 })
  expect(await snapshot()).toEqual(before)
  expect(await db.recentFoods.count()).toBe(0)
})

it('keeps ingredient values and diary nutrition through export and import', async () => {
  await seed()
  const backup = await roundTrip()
  await importBackup(db, backup, 'replace')
  const [recipe] = await db.recipes.toArray()
  expect(recipe.ingredients[0].food).toMatchObject({ kcal: 108, protein: 22.3, unit: 'g' })
  expect((await db.diary.toArray())[0].nutrition.kcal).toBeCloseTo(108)
})

it('adds to the existing data with merge', async () => {
  await seed()
  const backup = await roundTrip()
  await touchRecent()

  expect(await importBackup(db, backup, 'merge')).toEqual({ recipes: 1, diary: 2, customFoods: 1 })
  expect(await db.recipes.count()).toBe(2)
  expect(await db.diary.count()).toBe(4)
  expect(await listCustomFoods(db)).toHaveLength(2)
  expect(await db.recentFoods.count()).toBe(1)
})

it('leaves existing data untouched when the import fails halfway', async () => {
  await seed()
  const backup = await roundTrip()
  const before = await snapshot()
  backup.recipes = [backup.recipes[0], backup.recipes[0]]

  await expect(importBackup(db, backup, 'replace')).rejects.toThrow(BackupError)
  expect(await snapshot()).toEqual(before)
})

const valid = {
  app: 'pfc-app',
  schemaVersion: 1,
  exportedAt: '2026-12-17T00:00:00.000Z',
  customFoods: [],
  recipes: [],
  diary: [],
}

it('accepts an empty backup', () => {
  expect(parseBackup(JSON.stringify(valid))).toEqual(valid)
})

it.each([
  ['broken JSON', '{"app": "pfc-app",'],
  ['null', 'null'],
  ['another app', JSON.stringify({ ...valid, app: 'other' })],
  ['older schema', JSON.stringify({ ...valid, schemaVersion: 0 })],
  ['newer schema', JSON.stringify({ ...valid, schemaVersion: 2 })],
  ['missing customFoods', JSON.stringify({ ...valid, customFoods: undefined })],
  ['missing recipes', JSON.stringify({ ...valid, recipes: undefined })],
  ['missing diary', JSON.stringify({ ...valid, diary: {} })],
  ['broken custom food', JSON.stringify({ ...valid, customFoods: [{}] })],
  ['broken recipe', JSON.stringify({ ...valid, recipes: [null] })],
  ['broken diary entry', JSON.stringify({ ...valid, diary: ['x'] })],
])('throws BackupError with a Japanese message for %s', (_, text) => {
  expect(() => parseBackup(text)).toThrow(BackupError)
  expect(() => parseBackup(text)).toThrow(/[ぁ-んァ-ヶ一-龠]/)
})

it.each([
  ['recipes', (b: Awaited<ReturnType<typeof roundTrip>>) => Object.assign(b.recipes[0], { servings: 0 })],
  ['recipes', (b: Awaited<ReturnType<typeof roundTrip>>) => Object.assign(b.recipes[0].ingredients[0], { amount: null })],
  ['diary', (b: Awaited<ReturnType<typeof roundTrip>>) => Object.assign(b.diary[0].nutrition, { kcal: '100' })],
  ['customFoods', (b: Awaited<ReturnType<typeof roundTrip>>) => Object.assign(b.customFoods[0], { unit: 'cup' })],
])('rejects a damaged value inside %s', async (_, damage) => {
  await seed()
  const backup = await roundTrip()
  damage(backup)
  expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
})

it('accepts what the app itself can save, including per-piece entries', async () => {
  const food = { name: 'バー', unit: 'piece' as const, kcal: 200, protein: 15, fat: 8, carbs: 18 }
  await addCustomFood(db, { ...food, gramsPerPiece: undefined })
  await addFoodEntry(db, food, '2026-12-17', 0.5)
  await seed()
  await addRecipeEntry(db, (await db.recipes.toArray())[0], '2026-12-18', 1)
  await expect(roundTrip()).resolves.toMatchObject({ app: 'pfc-app' })
})
