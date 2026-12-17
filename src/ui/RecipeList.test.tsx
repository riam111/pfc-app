import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { db } from '../db/db'
import { saveRecipe } from '../db/recipes'
import RecipeList from './RecipeList'

const chicken = { name: '鶏', unit: 'g' as const, kcal: 100, protein: 20, fat: 1, carbs: 0 }
const add = (name: string, favorite = false) =>
  saveRecipe(db, { name, servings: 2, memo: '', favorite, ingredients: [{ food: chicken, amount: 300 }] })
const open = () => render(<RecipeList />, { wrapper: MemoryRouter })

it('lists recipes with kcal per serving and a link to create one', async () => {
  const id = await add('チキンカレー')
  open()
  const link = await screen.findByRole('link', { name: /チキンカレー/ })
  expect(link).toHaveTextContent('1人前 150 kcal')
  expect(link).toHaveAttribute('href', `/recipes/${id}`)
  expect(screen.getByRole('link', { name: '新しいレシピ' })).toHaveAttribute('href', '/recipes/new')
})

it('hides non-favorites when the favorite filter is on', async () => {
  await add('チキンカレー', true)
  await add('味噌汁')
  open()
  await screen.findByRole('link', { name: /味噌汁/ })
  await userEvent.click(screen.getByRole('button', { name: 'お気に入りだけ' }))
  await waitFor(() => expect(screen.queryByRole('link', { name: /味噌汁/ })).not.toBeInTheDocument())
  expect(screen.getByRole('link', { name: /チキンカレー/ })).toBeInTheDocument()
})

it('filters by name, absorbing kana differences', async () => {
  await add('チキンカレー')
  await add('味噌汁')
  open()
  await screen.findByRole('link', { name: /味噌汁/ })
  await userEvent.type(screen.getByRole('searchbox', { name: '料理名で検索' }), 'ちきん')
  expect(screen.getByRole('link', { name: /チキンカレー/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /味噌汁/ })).not.toBeInTheDocument()
})

it('says what to do when there is no recipe yet', async () => {
  open()
  expect(await screen.findByText(/まだレシピがありません/)).toBeInTheDocument()
})
