import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { db } from '../db/db'
import { addCustomFood } from '../db/customFoods'
import { deleteRecipe, saveRecipe, setFavorite } from '../db/recipes'
import RecipeEditor from './RecipeEditor'

function Path() {
  return <p data-testid="path">{useLocation().pathname}</p>
}
function open(path = '/recipes/new') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/recipes/new" element={<RecipeEditor />} />
        <Route path="/recipes/:id/edit" element={<RecipeEditor />} />
        <Route path="*" element={<Path />} />
      </Routes>
    </MemoryRouter>,
  )
}
const chicken = { name: 'テスト鶏', unit: 'g' as const, kcal: 108, protein: 22.3, fat: 1.5, carbs: 0 }

async function addIngredient(name: string) {
  await userEvent.click(screen.getByRole('button', { name: '材料を追加' }))
  await userEvent.type(screen.getByRole('searchbox'), name)
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`${name}.*あたり`) }))
  await waitFor(() => expect(screen.queryByRole('searchbox')).not.toBeInTheDocument())
}
const amounts = () => screen.getAllByRole('textbox', { name: /の量/ })
const total = () => screen.getByRole('region', { name: '料理全体' })
const save = () => screen.getByRole('button', { name: '保存' })

beforeEach(async () => {
  await addCustomFood(db, chicken)
})

it('shows the total kcal after adding an ingredient and an amount', async () => {
  open()
  await addIngredient('テスト鶏')
  await userEvent.type(amounts()[0], '200')
  expect(total()).toHaveTextContent('216 kcal')
  expect(total()).toHaveTextContent('44.6 g')
})

it.each(['', 'abc', '-1'])('shows an error instead of numbers for the amount "%s" (review focus 1)', async (value) => {
  open()
  await userEvent.type(screen.getByRole('textbox', { name: '料理名' }), 'テスト')
  await addIngredient('テスト鶏')
  if (value) await userEvent.type(amounts()[0], value)
  expect(within(total()).getByRole('alert')).toHaveTextContent('量')
  expect(total()).not.toHaveTextContent('kcal')
  expect(save()).toBeDisabled()
})

it.each(['0', ''])('cannot save and shows no per-serving values when servings is "%s" (review focus 2)', async (value) => {
  open()
  await userEvent.type(screen.getByRole('textbox', { name: '料理名' }), 'テスト')
  const servings = screen.getByRole('textbox', { name: '何人前' })
  await userEvent.clear(servings)
  if (value) await userEvent.type(servings, value)
  expect(save()).toBeDisabled()
  const perServing = screen.getByRole('region', { name: '1人前' })
  expect(perServing).not.toHaveTextContent('kcal')
  expect(within(perServing).getByRole('alert')).toHaveTextContent('何人前')
})

it('counts the same food twice (review focus 4) and removes a row', async () => {
  open()
  await addIngredient('テスト鶏')
  await addIngredient('テスト鶏')
  await userEvent.type(amounts()[0], '100')
  await userEvent.type(amounts()[1], '100')
  expect(total()).toHaveTextContent('216 kcal')
  await userEvent.click(screen.getAllByRole('button', { name: 'テスト鶏を外す' })[0])
  expect(total()).toHaveTextContent('108 kcal')
})

it('counts per-piece foods in pieces, including 0.5 (review focus 3)', async () => {
  await addCustomFood(db, { name: 'プロテイン', unit: 'piece', kcal: 120, protein: 24, fat: 1.5, carbs: 3 })
  open()
  await addIngredient('プロテイン')
  expect(screen.getByRole('list', { name: '材料' })).toHaveTextContent('個')
  await userEvent.type(amounts()[0], '0.5')
  expect(total()).toHaveTextContent('60 kcal')
})

it('registers a custom food on the spot and adds it as an ingredient', async () => {
  open()
  await userEvent.click(screen.getByRole('button', { name: '材料を追加' }))
  await userEvent.click(screen.getByRole('button', { name: '自作食材を登録' }))
  await userEvent.type(screen.getByRole('textbox', { name: /名前/ }), '豆乳')
  for (const name of [/エネルギー/, /たんぱく質/, /脂質/, /炭水化物/]) {
    await userEvent.type(screen.getByRole('textbox', { name }), '10')
  }
  await userEvent.click(within(screen.getByRole('form', { name: '自作食材' })).getByRole('button', { name: '保存' }))
  expect(await screen.findByRole('textbox', { name: '豆乳の量' })).toBeInTheDocument()
})

it('saves the recipe, moves to its page, and reopens with the saved values', async () => {
  open()
  await userEvent.type(screen.getByRole('textbox', { name: '料理名' }), '蒸し鶏')
  await userEvent.clear(screen.getByRole('textbox', { name: '何人前' }))
  await userEvent.type(screen.getByRole('textbox', { name: '何人前' }), '2')
  await addIngredient('テスト鶏')
  await userEvent.type(amounts()[0], '200')
  await userEvent.type(screen.getByRole('textbox', { name: 'メモ' }), '弱火で')
  await userEvent.click(save())
  await waitFor(async () => expect(await db.recipes.count()).toBe(1))
  const [recipe] = await db.recipes.toArray()
  expect(recipe).toMatchObject({ name: '蒸し鶏', servings: 2, memo: '弱火で', favorite: false })
  expect(recipe.ingredients).toMatchObject([{ amount: 200, food: { name: 'テスト鶏', kcal: 108 } }])
  expect(await screen.findByTestId('path')).toHaveTextContent(`/recipes/${recipe.id}`)
})

it('keeps id and favorite when editing', async () => {
  const id = await saveRecipe(db, { name: '蒸し鶏', servings: 2, memo: '弱火で', favorite: true, ingredients: [{ food: chicken, amount: 200 }] })
  open(`/recipes/${id}/edit`)
  expect(await screen.findByDisplayValue('蒸し鶏')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: '何人前' })).toHaveValue('2')
  expect(amounts()[0]).toHaveValue('200')
  expect(screen.getByRole('textbox', { name: 'メモ' })).toHaveValue('弱火で')
  await userEvent.type(screen.getByRole('textbox', { name: '料理名' }), '改')
  await userEvent.click(save())
  await screen.findByTestId('path')
  expect(await db.recipes.toArray()).toMatchObject([{ id, name: '蒸し鶏改', favorite: true }])
})

it('says the recipe is not found when opening or saving a deleted one', async () => {
  const id = await saveRecipe(db, { name: '蒸し鶏', servings: 2, memo: '', favorite: false, ingredients: [] })
  open(`/recipes/${id}/edit`)
  await screen.findByDisplayValue('蒸し鶏')
  await deleteRecipe(db, id)
  await userEvent.click(save())
  expect(await screen.findByText(/見つかりません/)).toBeInTheDocument()
  expect(await db.recipes.count()).toBe(0)
})

describe('keeps unsaved input as a draft', () => {
  // 下のタブで別の画面へ行き、戻ってくることを、画面を外して開き直すことで再現する
  function reopen(path: string) {
    cleanup()
    open(path)
  }

  it('restores a new recipe after leaving the page, and clears it on save', async () => {
    open()
    await userEvent.type(screen.getByRole('textbox', { name: '料理名' }), '作りかけ')
    await addIngredient('テスト鶏')
    await userEvent.type(amounts()[0], '150')
    await userEvent.type(screen.getByRole('textbox', { name: 'メモ' }), '下味')
    reopen('/recipes/new')
    expect(screen.getByRole('textbox', { name: '料理名' })).toHaveValue('作りかけ')
    expect(amounts()[0]).toHaveValue('150')
    expect(screen.getByRole('textbox', { name: 'メモ' })).toHaveValue('下味')
    expect(screen.getByRole('status')).toHaveTextContent('保存していない入力')
    await userEvent.click(save())
    await screen.findByTestId('path')
    reopen('/recipes/new')
    expect(screen.getByRole('textbox', { name: '料理名' })).toHaveValue('')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('discards the draft on request', async () => {
    open()
    await userEvent.type(screen.getByRole('textbox', { name: '料理名' }), '作りかけ')
    reopen('/recipes/new')
    await userEvent.click(screen.getByRole('button', { name: '入力を消す' }))
    expect(screen.getByRole('textbox', { name: '料理名' })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: '何人前' })).toHaveValue('1')
    reopen('/recipes/new')
    expect(screen.getByRole('textbox', { name: '料理名' })).toHaveValue('')
  })

  it('does not keep a draft when nothing was changed', async () => {
    open()
    reopen('/recipes/new')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('restores an edit draft but keeps the favorite from the database', async () => {
    const id = await saveRecipe(db, { name: '蒸し鶏', servings: 2, memo: '', favorite: false, ingredients: [{ food: chicken, amount: 200 }] })
    open(`/recipes/${id}/edit`)
    await userEvent.type(await screen.findByRole('textbox', { name: '料理名' }), '改')
    // 編集の途中で、詳細の画面からお気に入りにした
    await setFavorite(db, id, true)
    reopen(`/recipes/${id}/edit`)
    expect(await screen.findByDisplayValue('蒸し鶏改')).toBeInTheDocument()
    await userEvent.click(save())
    await screen.findByTestId('path')
    expect(await db.recipes.toArray()).toMatchObject([{ id, name: '蒸し鶏改', favorite: true }])
  })

  it('drops an edit draft when the recipe was saved again elsewhere', async () => {
    const id = await saveRecipe(db, { name: '蒸し鶏', servings: 2, memo: '', favorite: false, ingredients: [] })
    open(`/recipes/${id}/edit`)
    await userEvent.type(await screen.findByRole('textbox', { name: '料理名' }), '改')
    await new Promise((resolve) => setTimeout(resolve, 5))
    await saveRecipe(db, { id, name: '別の名前', servings: 2, memo: '', favorite: false, ingredients: [] })
    reopen(`/recipes/${id}/edit`)
    expect(await screen.findByDisplayValue('別の名前')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('ignores a broken draft', async () => {
    localStorage.setItem('pfc-app:recipe-draft:new', '{"name": 1')
    open()
    expect(screen.getByRole('textbox', { name: '料理名' })).toHaveValue('')
    localStorage.setItem('pfc-app:recipe-draft:new', JSON.stringify({ name: 'x', servings: '1', memo: '', rows: [{ food: { name: 'a' }, amount: '1' }] }))
    reopen('/recipes/new')
    expect(screen.getByRole('textbox', { name: '料理名' })).toHaveValue('')
  })
})
