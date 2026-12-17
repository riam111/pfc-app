import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router-dom'
import { db } from '../db/db'
import { addCustomFood } from '../db/customFoods'
import { addFoodEntry } from '../db/diary'
import { saveRecipe } from '../db/recipes'
import DiaryPage from './DiaryPage'

const chicken = { name: 'テスト鶏', unit: 'g' as const, kcal: 101, protein: 20.04, fat: 1, carbs: 0 }
const open = (path = '/diary?date=2026-12-17') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <DiaryPage />
    </MemoryRouter>,
  )
const total = () => screen.getByRole('region', { name: 'この日の合計' })
const date = () => screen.getByLabelText('日付')

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('adds 0.5 servings of a saved recipe to the day total (review focus 3)', async () => {
  await saveRecipe(db, { name: '味噌汁', servings: 1, memo: '', favorite: false, ingredients: [{ food: chicken, amount: 100 }] })
  await saveRecipe(db, { name: 'カレー', servings: 2, memo: '', favorite: true, ingredients: [{ food: chicken, amount: 400 }] })
  open()
  await userEvent.click(screen.getByRole('button', { name: 'レシピから追加' }))
  // お気に入りが上
  const rows = await screen.findAllByRole('button', { name: /人前 \d+ kcal/ })
  expect(rows[0]).toHaveTextContent('カレー')
  await userEvent.type(screen.getByRole('searchbox', { name: '料理名で検索' }), 'かれー')
  expect(screen.queryByRole('button', { name: /味噌汁/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /カレー/ }))
  const servings = screen.getByRole('textbox', { name: '何人前食べた' })
  await userEvent.clear(servings)
  await userEvent.type(servings, '0.5')
  await userEvent.click(screen.getByRole('button', { name: '記録する' }))
  // 400g で 404 kcal、2人前なので 0.5人前は 101 kcal
  await waitFor(() => expect(total()).toHaveTextContent('101 kcal'))
  expect(screen.getByRole('list', { name: '記録' })).toHaveTextContent('カレー0.5人前 101 kcal')
})

it('adds a food directly by weight, rounding only for display', async () => {
  await addCustomFood(db, chicken)
  open()
  await userEvent.click(screen.getByRole('button', { name: '食材から追加' }))
  await userEvent.type(screen.getByRole('searchbox'), 'テスト鶏')
  await userEvent.click(await screen.findByRole('button', { name: /テスト鶏/ }))
  const amount = await screen.findByRole('textbox', { name: '量（g）' })
  expect(screen.getByRole('button', { name: '記録する' })).toBeDisabled()
  await userEvent.type(amount, '150')
  await userEvent.click(screen.getByRole('button', { name: '記録する' }))
  await waitFor(() => expect(total()).toHaveTextContent('152 kcal'))
  expect(total()).toHaveTextContent('30.1 g')
  expect(screen.getByRole('list', { name: '記録' })).toHaveTextContent('テスト鶏150 g 152 kcal')
})

it('removes a deleted entry from the total', async () => {
  await addFoodEntry(db, chicken, '2026-12-17', 100)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'テスト鶏を削除' }))
  await waitFor(() => expect(total()).toHaveTextContent('0 kcal'))
  expect(await db.diary.count()).toBe(0)
})

it('moves between days and shows only that day', async () => {
  await addFoodEntry(db, chicken, '2026-12-16', 100)
  await addFoodEntry(db, chicken, '2026-12-17', 200)
  open()
  await waitFor(() => expect(total()).toHaveTextContent('202 kcal'))
  await userEvent.click(screen.getByRole('button', { name: '前の日' }))
  expect(date()).toHaveValue('2026-12-16')
  await waitFor(() => expect(total()).toHaveTextContent('101 kcal'))
  await userEvent.click(screen.getByRole('button', { name: '次の日' }))
  await userEvent.click(screen.getByRole('button', { name: '次の日' }))
  expect(date()).toHaveValue('2026-12-18')
  await waitFor(() => expect(total()).toHaveTextContent('0 kcal'))
  fireEvent.change(date(), { target: { value: '2026-12-16' } })
  await waitFor(() => expect(total()).toHaveTextContent('101 kcal'))
})

it.each(['/diary', '/diary?date=abc'])('shows today for %s', (path) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 17, 0, 30))
  open(path)
  expect(date()).toHaveValue('2026-12-17')
})

it('shows which day is being recorded, and the 記録 tab closes the panel instead of changing the day', async () => {
  render(
    <MemoryRouter initialEntries={['/diary?date=2026-12-10']}>
      <Link to="/diary">記録タブ</Link>
      <DiaryPage />
    </MemoryRouter>,
  )
  await userEvent.click(screen.getByRole('button', { name: '食材から追加' }))
  expect(screen.getByText('12月10日（木）に記録します')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '記録タブ' }))
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '食材から追加' })).toBeInTheDocument()
})

it('does not open the keyboard over the buttons when servings are already filled in', async () => {
  await saveRecipe(db, { name: '味噌汁', servings: 1, memo: '', favorite: false, ingredients: [] })
  open()
  await userEvent.click(screen.getByRole('button', { name: 'レシピから追加' }))
  await userEvent.click(await screen.findByRole('button', { name: /味噌汁/ }))
  expect(screen.getByRole('textbox', { name: '何人前食べた' })).not.toHaveFocus()
})
