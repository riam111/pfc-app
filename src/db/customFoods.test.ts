import { db } from './db'
import { addCustomFood, deleteCustomFood, listCustomFoods, updateCustomFood } from './customFoods'

const input = { name: 'プロテイン', unit: 'g' as const, kcal: 400, protein: 75, fat: 6, carbs: 10 }

it('adds a custom food and lists it', async () => {
  const id = await addCustomFood(db, input)
  expect(await listCustomFoods(db)).toEqual([{ ...input, id, createdAt: expect.any(Number) }])
})

it('updates the values', async () => {
  const id = await addCustomFood(db, input)
  await updateCustomFood(db, id, { kcal: 390 })
  expect((await listCustomFoods(db))[0]).toMatchObject({ id, kcal: 390, protein: 75 })
})

it('deletes a custom food', async () => {
  const id = await addCustomFood(db, input)
  await deleteCustomFood(db, id)
  expect(await listCustomFoods(db)).toEqual([])
})

it('accepts a per-piece food without gramsPerPiece', async () => {
  await addCustomFood(db, { ...input, unit: 'piece' })
  expect(await listCustomFoods(db)).toHaveLength(1)
})

it.each([
  { kcal: NaN },
  { protein: -1 },
  { fat: Infinity },
  { carbs: -0.1 },
  { gramsPerPiece: NaN },
  { gramsPerPiece: -30 },
])('rejects invalid values on add: %o', async (bad) => {
  await expect(addCustomFood(db, { ...input, ...bad })).rejects.toThrow()
  expect(await db.customFoods.count()).toBe(0)
})

it('rejects invalid values on update and keeps the old ones', async () => {
  const id = await addCustomFood(db, input)
  await expect(updateCustomFood(db, id, { kcal: -5 })).rejects.toThrow()
  expect((await listCustomFoods(db))[0].kcal).toBe(400)
})

it('removes the deleted food from recently used foods', async () => {
  const id = await addCustomFood(db, input)
  await db.recentFoods.bulkPut([
    { key: `custom:${id}`, usedAt: 2 },
    { key: 'mext:11220', usedAt: 1 },
  ])
  await deleteCustomFood(db, id)
  expect((await db.recentFoods.toArray()).map((r) => r.key)).toEqual(['mext:11220'])
})
