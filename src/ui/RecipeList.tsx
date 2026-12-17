import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import { listRecipes } from '../db/recipes'
import type { Recipe } from '../db/types'
import { computeRecipe, roundForDisplay } from '../domain/nutrition'
import { filterRecipesByName } from '../domain/search'

export default function RecipeList() {
  const [recipes, setRecipes] = useState<Recipe[]>()
  const [query, setQuery] = useState('')
  const [favoriteOnly, setFavoriteOnly] = useState(false)

  useEffect(() => {
    void listRecipes(db, { favoriteOnly }).then(setRecipes)
  }, [favoriteOnly])

  const shown = filterRecipesByName(recipes ?? [], query)

  return (
    <>
      <h1>レシピ</h1>
      <div className="row">
        <input
          className="grow"
          type="search"
          aria-label="料理名で検索"
          placeholder="料理名で検索"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className="toggle"
          aria-label="お気に入りだけ"
          aria-pressed={favoriteOnly}
          onClick={() => setFavoriteOnly(!favoriteOnly)}
        >
          ★
        </button>
      </div>
      {recipes && shown.length === 0 && (
        <p className="hint">
          {query || favoriteOnly ? '当てはまるレシピはありません。' : 'まだレシピがありません。下のボタンから作れます。'}
        </p>
      )}
      {shown.length > 0 && (
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id}>
              <Link className="item" to={`/recipes/${r.id}`}>
                <span>{r.name}</span>
                <small>1人前 {roundForDisplay(computeRecipe(r.ingredients, r.servings).perServing).kcal} kcal</small>
              </Link>
              {r.favorite && (
                <span className="star" role="img" aria-label="お気に入り登録済み">
                  ★
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <Link className="button primary" to="/recipes/new">
          新しいレシピ
        </Link>
      </div>
    </>
  )
}
