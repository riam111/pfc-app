import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db } from '../db/db'
import { getRecipe, saveRecipe } from '../db/recipes'
import RecipeDetail from './RecipeDetail'

const chicken = { name: 'テスト鶏', unit: 'g' as const, kcal: 100, protein: 20, fat: 1, carbs: 0 }
const add = () =>
  saveRecipe(db, { name: '蒸し鶏', servings: 2, memo: '弱火で', favorite: false, ingredients: [{ food: chicken, amount: 300 }] })
const open = (id: number | string) =>
  render(
    <MemoryRouter initialEntries={[`/recipes/${id}`]}>
      <Routes>
        <Route path="/recipes/:id" element={<RecipeDetail />} />
        <Route path="/recipes" element={<p>一覧の画面</p>} />
      </Routes>
    </MemoryRouter>,
  )
afterEach(() => vi.restoreAllMocks())

it('shows ingredients, totals, per serving, memo and the edit link', async () => {
  const id = await add()
  open(id)
  expect(await screen.findByRole('heading', { level: 1, name: '蒸し鶏' })).toBeInTheDocument()
  expect(screen.getByRole('list', { name: '材料' })).toHaveTextContent('テスト鶏300 g')
  expect(screen.getByRole('region', { name: '料理全体' })).toHaveTextContent('300 kcal')
  expect(screen.getByRole('region', { name: '1人前（2人前のうち）' })).toHaveTextContent('150 kcal')
  expect(screen.getByText('弱火で')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '編集' })).toHaveAttribute('href', `/recipes/${id}/edit`)
})

it('toggles favorite', async () => {
  const id = await add()
  open(id)
  const button = await screen.findByRole('button', { name: 'お気に入り' })
  expect(button).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(button)
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'))
  expect((await getRecipe(db, id))?.favorite).toBe(true)
})

it('duplicates and moves to the copy', async () => {
  open(await add())
  await userEvent.click(await screen.findByRole('button', { name: '複製' }))
  expect(await screen.findByRole('heading', { level: 1, name: '蒸し鶏（コピー）' })).toBeInTheDocument()
  expect(await db.recipes.count()).toBe(2)
})

it('deletes only after the confirmation is accepted', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  open(await add())
  const remove = await screen.findByRole('button', { name: '削除' })
  await userEvent.click(remove)
  expect(confirm).toHaveBeenCalled()
  expect(await db.recipes.count()).toBe(1)
  confirm.mockReturnValue(true)
  await userEvent.click(remove)
  expect(await screen.findByText('一覧の画面')).toBeInTheDocument()
  expect(await db.recipes.count()).toBe(0)
})

it.each(['999', 'abc'])('says not found for the id %s', async (id) => {
  open(id)
  expect(await screen.findByText(/見つかりません/)).toBeInTheDocument()
})
