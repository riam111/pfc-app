import { useEffect, useState } from 'react'
import { db } from '../db/db'
import { addFoodEntry, addRecipeEntry } from '../db/diary'
import { listRecipes } from '../db/recipes'
import type { Recipe } from '../db/types'
import { computeIngredientNutrition, computeRecipe, roundForDisplay } from '../domain/nutrition'
import { filterRecipesByName, type SearchCandidate } from '../domain/search'
import FoodName from './FoodName'
import FoodSearch from './FoodSearch'
import { isPositive, parseNumber } from './parseNumber'

type Props = { date: string; onDone: () => void }

const SAVE_ERROR = '記録できませんでした。もう一度お試しください。'

/** 量を入れて記録する欄。何人前か・何gかだけが違う。 */
function AmountForm(props: {
  label: string
  initial: string
  presets: string[]
  kcalFor: (value: number) => number
  save: (value: number) => Promise<unknown>
  onDone: () => void
}) {
  const [text, setText] = useState(props.initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const value = parseNumber(text)
  const ok = isPositive(value)

  async function submit() {
    setSaving(true)
    try {
      await props.save(value)
      props.onDone()
    } catch {
      setError(SAVE_ERROR)
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (ok && !saving) void submit()
      }}
    >
      <label className="field">
        {props.label}
        <input inputMode="decimal" autoFocus={props.initial === ''} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="row">
        {props.presets.map((p) => (
          <button type="button" className="grow" key={p} onClick={() => setText(p)}>
            {p}
          </button>
        ))}
      </div>
      <p className="kcal" aria-live="polite">
        {ok ? (
          <>
            <strong>{Math.round(props.kcalFor(value))}</strong> kcal
          </>
        ) : (
          '0より大きい数を入れてください。'
        )}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" onClick={props.onDone}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={!ok || saving}>
          記録する
        </button>
      </div>
    </form>
  )
}

export function AddRecipe({ date, onDone }: Props) {
  const [recipes, setRecipes] = useState<Recipe[]>()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Recipe>()

  useEffect(() => {
    // お気に入りを上に（それぞれは新しい順のまま）
    void listRecipes(db).then((all) => setRecipes(all.sort((a, b) => Number(b.favorite) - Number(a.favorite))))
  }, [])

  if (selected) {
    const { perServing } = computeRecipe(selected.ingredients, selected.servings)
    return (
      <>
        <h1>{selected.name}</h1>
        <AmountForm
          label="何人前食べた"
          initial="1"
          presets={['0.5', '1', '2']}
          kcalFor={(n) => perServing.kcal * n}
          save={(n) => addRecipeEntry(db, selected, date, n)}
          onDone={onDone}
        />
      </>
    )
  }

  const shown = filterRecipesByName(recipes ?? [], query)
  return (
    <>
      <h1>レシピから追加</h1>
      <input
        type="search"
        aria-label="料理名で検索"
        placeholder="料理名で検索"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {recipes && shown.length === 0 && <p className="hint">当てはまるレシピはありません。</p>}
      {shown.length > 0 && (
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" className="item" onClick={() => setSelected(r)}>
                <span>
                  {r.favorite && <span className="star">★</span>}
                  {r.name}
                </span>
                <small>1人前 {roundForDisplay(computeRecipe(r.ingredients, r.servings).perServing).kcal} kcal</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button type="button" onClick={onDone}>
          閉じる
        </button>
      </div>
    </>
  )
}

export function AddFood({ date, onDone }: Props) {
  const [selected, setSelected] = useState<SearchCandidate>()

  if (selected) {
    const piece = selected.unit === 'piece'
    return (
      <>
        <h1>
          <FoodName name={selected.name} />
        </h1>
        <AmountForm
          label={piece ? '量（個）' : '量（g）'}
          initial={piece ? '1' : ''}
          presets={piece ? ['0.5', '1', '2'] : ['50', '100', '150']}
          kcalFor={(amount) => computeIngredientNutrition({ food: selected, amount }).kcal}
          save={(amount) => addFoodEntry(db, selected, date, amount)}
          onDone={onDone}
        />
      </>
    )
  }

  return (
    <>
      <h1>食材から追加</h1>
      <FoodSearch onSelect={setSelected} />
      <div className="actions">
        <button type="button" onClick={onDone}>
          閉じる
        </button>
      </div>
    </>
  )
}
