import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { addCustomFood, listCustomFoods } from '../db/customFoods'
import CustomFoodForm from './CustomFoodForm'

const field = (name: RegExp) => screen.getByRole('textbox', { name })
const save = () => screen.getByRole('button', { name: '保存' })

async function fill(values: { name?: string; kcal?: string; p?: string; f?: string; c?: string }) {
  if (values.name) await userEvent.type(field(/名前/), values.name)
  await userEvent.type(field(/エネルギー/), values.kcal ?? '120')
  await userEvent.type(field(/たんぱく質/), values.p ?? '24')
  await userEvent.type(field(/脂質/), values.f ?? '1.5')
  await userEvent.type(field(/炭水化物/), values.c ?? '3')
}

it('cannot be saved without a name', () => {
  render(<CustomFoodForm onSaved={() => {}} />)
  expect(save()).toBeDisabled()
})

it('saves a per-piece food without a piece weight', async () => {
  const onSaved = vi.fn()
  render(<CustomFoodForm onSaved={onSaved} />)
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /単位/ }), '1個あたり')
  await fill({ name: 'プロテイン' })
  await userEvent.click(save())
  await waitFor(() => expect(onSaved).toHaveBeenCalled())
  const [food] = await listCustomFoods(db)
  expect(food).toMatchObject({ name: 'プロテイン', unit: 'piece', kcal: 120, protein: 24, fat: 1.5, carbs: 3 })
  expect(food.gramsPerPiece).toBeUndefined()
  expect(onSaved).toHaveBeenCalledWith(food.id)
})

it('shows the piece weight field only for per-piece foods', async () => {
  render(<CustomFoodForm onSaved={() => {}} />)
  expect(screen.queryByRole('textbox', { name: /1個の重さ/ })).not.toBeInTheDocument()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /単位/ }), '1個あたり')
  expect(field(/1個の重さ/)).toBeInTheDocument()
})

it.each(['abc', '-5', ''])('rejects "%s" as kcal and saves nothing (review focus 1)', async (kcal) => {
  const onSaved = vi.fn()
  render(<CustomFoodForm onSaved={onSaved} />)
  await userEvent.type(field(/名前/), 'テスト')
  if (kcal) await userEvent.type(field(/エネルギー/), kcal)
  for (const name of [/たんぱく質/, /脂質/, /炭水化物/]) await userEvent.type(field(name), '1')
  await userEvent.click(save())
  expect(screen.getByRole('alert')).toHaveTextContent('エネルギー')
  expect(onSaved).not.toHaveBeenCalled()
  expect(await listCustomFoods(db)).toEqual([])
})

it('opens with the initial values and updates the food', async () => {
  const id = await addCustomFood(db, { name: '豆乳', unit: 'piece', gramsPerPiece: 200, kcal: 90, protein: 7, fat: 4, carbs: 6 })
  const [initial] = await listCustomFoods(db)
  const onSaved = vi.fn()
  render(<CustomFoodForm initial={initial} onSaved={onSaved} />)
  expect(field(/名前/)).toHaveValue('豆乳')
  expect(field(/1個の重さ/)).toHaveValue('200')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /単位/ }), '100gあたり')
  await userEvent.clear(field(/エネルギー/))
  await userEvent.type(field(/エネルギー/), '４５')
  await userEvent.click(save())
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(id))
  const [food] = await listCustomFoods(db)
  expect(food).toMatchObject({ id, unit: 'g', kcal: 45 })
  expect(food.gramsPerPiece).toBeUndefined()
})
