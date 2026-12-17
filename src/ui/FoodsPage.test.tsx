import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { addCustomFood, listCustomFoods } from '../db/customFoods'
import FoodsPage from './FoodsPage'

const soy = { name: '豆乳', unit: 'g' as const, kcal: 45, protein: 3.6, fat: 2, carbs: 3.1 }
afterEach(() => vi.restoreAllMocks())

it('lists custom foods', async () => {
  await addCustomFood(db, soy)
  render(<FoodsPage />)
  expect(await screen.findByRole('button', { name: '豆乳を編集' })).toBeInTheDocument()
})

it('deletes only after the confirmation is accepted', async () => {
  await addCustomFood(db, soy)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<FoodsPage />)
  const remove = await screen.findByRole('button', { name: '豆乳を削除' })
  await userEvent.click(remove)
  expect(confirm).toHaveBeenCalled()
  expect(await listCustomFoods(db)).toHaveLength(1)
  confirm.mockReturnValue(true)
  await userEvent.click(remove)
  await waitFor(() => expect(screen.queryByRole('button', { name: '豆乳を削除' })).not.toBeInTheDocument())
  expect(await listCustomFoods(db)).toEqual([])
})

it('shows the values of a searched food', async () => {
  render(<FoodsPage />)
  await userEvent.type(screen.getByRole('searchbox'), 'とりむね')
  await userEvent.click((await screen.findAllByRole('button', { name: /若どり.*むね 皮なし 生/ }))[0])
  const detail = await screen.findByRole('region', { name: '食材の栄養値' })
  expect(detail).toHaveTextContent('100gあたり')
  expect(detail).toHaveTextContent(/たんぱく質\s*\d+\.\d g/)
})

it('registers a new custom food from the button', async () => {
  render(<FoodsPage />)
  await userEvent.click(screen.getByRole('button', { name: '自作食材を追加' }))
  await userEvent.type(screen.getByRole('textbox', { name: /名前/ }), '豆乳')
  for (const name of [/エネルギー/, /たんぱく質/, /脂質/, /炭水化物/]) {
    await userEvent.type(screen.getByRole('textbox', { name }), '1')
  }
  await userEvent.click(screen.getByRole('button', { name: '保存' }))
  expect(await screen.findByRole('button', { name: '豆乳を編集' })).toBeInTheDocument()
})
