import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { addCustomFood } from '../db/customFoods'
import { listRecentFoodKeys, touchRecentFood } from '../db/recentFoods'
import FoodSearch from './FoodSearch'

const protein = { name: 'ホエイプロテイン', unit: 'piece' as const, kcal: 120, protein: 24, fat: 1.5, carbs: 3 }
const search = () => screen.getByRole('searchbox', { name: '食材を検索' })

it('shows candidates for the query and records the selected one as recently used', async () => {
  const onSelect = vi.fn()
  render(<FoodSearch onSelect={onSelect} />)
  await userEvent.type(search(), 'とりむね')
  await userEvent.click((await screen.findAllByRole('button', { name: /若どり.*むね 皮なし 生/ }))[0])
  await waitFor(() => expect(onSelect).toHaveBeenCalled())
  expect(onSelect.mock.calls[0][0].key).toMatch(/^mext:/)
  expect(await listRecentFoodKeys(db, 10)).toEqual([onSelect.mock.calls[0][0].key])
})

it('shows recently used foods while the query is empty, ignoring unknown keys', async () => {
  await touchRecentFood(db, 'mext:99999')
  await touchRecentFood(db, 'mext:01001')
  render(<FoodSearch onSelect={() => {}} />)
  expect(await screen.findByRole('button', { name: /アマランサス 玄穀/ })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(1)
})

it('marks custom foods and shows kcal per piece', async () => {
  await addCustomFood(db, protein)
  render(<FoodSearch onSelect={() => {}} />)
  await userEvent.type(search(), 'ぷろていん')
  const row = await screen.findByRole('button', { name: /ホエイプロテイン/ })
  expect(row).toHaveTextContent('自作')
  expect(row).toHaveTextContent('1個あたり 120 kcal')
})

it('says when nothing matches', async () => {
  render(<FoodSearch onSelect={() => {}} />)
  await userEvent.type(search(), 'ぞぞぞぞ')
  expect(screen.getByText(/見つかりません/)).toBeInTheDocument()
})
