import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../db/db'
import { deleteRecipe, duplicateRecipe, getRecipe, setFavorite } from '../db/recipes'
import type { Recipe } from '../db/types'
import { computeRecipe } from '../domain/nutrition'
import FoodName from './FoodName'
import NutritionSummary from './NutritionSummary'

export default function RecipeDetail() {
  const id = Number(useParams().id)
  return <Detail key={id} id={id} />
}

function Detail({ id }: { id: number }) {
  const navigate = useNavigate()
  // null は「見つからない」
  const [recipe, setRecipe] = useState<Recipe | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    void (Number.isInteger(id) ? getRecipe(db, id) : Promise.resolve(undefined)).then((r) => setRecipe(r ?? null))
  }, [id])

  if (recipe === undefined) return <p className="hint">読み込み中…</p>
  if (recipe === null) {
    return (
      <>
        <p className="error">このレシピは見つかりません。削除された可能性があります。</p>
        <Link className="button" to="/recipes">
          レシピの一覧へ
        </Link>
      </>
    )
  }

  const { total, perServing } = computeRecipe(recipe.ingredients, recipe.servings)

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch {
      setError('操作できませんでした。レシピが削除されていないか確かめてください。')
    }
  }

  const toggleFavorite = () =>
    run(async () => {
      await setFavorite(db, id, !recipe.favorite)
      setRecipe({ ...recipe, favorite: !recipe.favorite })
    })
  const duplicate = () => run(async () => void navigate(`/recipes/${await duplicateRecipe(db, id)}`))
  const remove = () =>
    run(async () => {
      if (!window.confirm(`「${recipe.name}」を削除しますか？過去の記録は残ります。`)) return
      await deleteRecipe(db, id)
      await navigate('/recipes', { replace: true })
    })

  return (
    <>
      <div className="row">
        <h1 className="grow">{recipe.name}</h1>
        <button
          type="button"
          className="toggle"
          aria-label="お気に入り"
          aria-pressed={recipe.favorite}
          onClick={() => void toggleFavorite()}
        >
          ★
        </button>
      </div>
      <NutritionSummary title={`1人前（${recipe.servings}人前のうち）`} nutrition={perServing} />
      <NutritionSummary title="料理全体" nutrition={total} />

      <h2>材料</h2>
      <ul className="list" aria-label="材料">
        {recipe.ingredients.map((i, index) => (
          <li key={index} className="ingredient">
            <span className="item">
              <FoodName name={i.food.name} />
            </span>
            <span>
              {i.amount} {i.food.unit === 'piece' ? '個' : 'g'}
            </span>
          </li>
        ))}
      </ul>

      {recipe.memo && (
        <>
          <h2>メモ</h2>
          <p className="memo">{recipe.memo}</p>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="danger" onClick={() => void remove()}>
          削除
        </button>
        <button type="button" onClick={() => void duplicate()}>
          複製
        </button>
        <Link className="button primary" to={`/recipes/${id}/edit`}>
          編集
        </Link>
      </div>
    </>
  )
}
