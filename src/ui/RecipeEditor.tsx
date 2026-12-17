import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { listCustomFoods } from '../db/customFoods'
import { db } from '../db/db'
import { getRecipe, saveRecipe } from '../db/recipes'
import type { Recipe } from '../db/types'
import { computeRecipe } from '../domain/nutrition'
import { buildCandidates } from '../domain/search'
import type { FoodRef } from '../domain/types'
import CustomFoodForm from './CustomFoodForm'
import FoodName from './FoodName'
import FoodSearch from './FoodSearch'
import NutritionSummary from './NutritionSummary'
import { isAmount, isPositive, parseNumber } from './parseNumber'
import { clearDraft, loadDraft, saveDraft, type RecipeDraft } from './recipeDraft'

type Row = { row: number; food: FoodRef; amount: string }
/** 入力欄の値。下書きと保存済みの値を比べるのにも使う。 */
type Values = Omit<RecipeDraft, 'baseUpdatedAt'>

const EMPTY: Values = { name: '', servings: '1', rows: [], memo: '' }

let nextRow = 0
const toRows = (rows: Values['rows']): Row[] => rows.map((r) => ({ row: nextRow++, food: r.food, amount: r.amount }))
const valuesText = (v: Values) =>
  JSON.stringify([v.name, v.servings, v.memo, v.rows.map((r) => [r.food, r.amount])])

const recipeValues = (recipe: Recipe): Values => ({
  name: recipe.name,
  servings: String(recipe.servings),
  rows: recipe.ingredients.map((i) => ({ food: i.food, amount: String(i.amount) })),
  memo: recipe.memo,
})

/** 保存済みの値（新規なら空）と下書きから、最初に出す値を決める。別の保存で古くなった下書きは捨てる。 */
function startFrom(id: number | undefined, saved: Values, updatedAt?: number) {
  const draft = loadDraft(id)
  if (draft && draft.baseUpdatedAt === updatedAt) return { values: draft, restored: true }
  if (draft) clearDraft(id)
  return { values: saved, restored: false }
}

const NOT_FOUND = 'このレシピは見つかりません。削除された可能性があります。'

export default function RecipeEditor() {
  const { id } = useParams()
  // レシピが変わったら入力を作り直す
  return <Editor key={id ?? 'new'} id={id === undefined ? undefined : Number(id)} />
}

function ResultError({ title, message }: { title: string; message: string }) {
  return (
    <section className="summary" aria-label={title}>
      <h2>{title}</h2>
      <p className="error" role="alert">
        {message}
      </p>
    </section>
  )
}

function Editor({ id }: { id?: number }) {
  const navigate = useNavigate()
  // 新規は下書きをすぐに読む。編集は保存済みのレシピを読んでから（下の useEffect）
  const [start] = useState(() => (id === undefined ? startFrom(undefined, EMPTY) : undefined))
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(id === undefined ? 'ready' : 'loading')
  const [name, setName] = useState(start?.values.name ?? '')
  const [servings, setServings] = useState(start?.values.servings ?? '1')
  const [rows, setRows] = useState<Row[]>(() => toRows(start?.values.rows ?? []))
  const [memo, setMemo] = useState(start?.values.memo ?? '')
  const [favorite, setFavorite] = useState(false)
  const [adding, setAdding] = useState<'search' | 'custom'>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // 下書きを戻したことを知らせる
  const [restored, setRestored] = useState(start?.restored ?? false)
  // 下書きと比べる保存済みの値
  const [base, setBase] = useState<{ values: Values; updatedAt?: number }>({ values: EMPTY })

  function fill(values: Values) {
    setName(values.name)
    setServings(values.servings)
    setRows(toRows(values.rows))
    setMemo(values.memo)
  }

  useEffect(() => {
    if (id === undefined) return
    void (Number.isInteger(id) ? getRecipe(db, id) : Promise.resolve(undefined)).then((recipe) => {
      if (!recipe) {
        clearDraft(id)
        return setStatus('missing')
      }
      const saved = recipeValues(recipe)
      const begin = startFrom(id, saved, recipe.updatedAt)
      setBase({ values: saved, updatedAt: recipe.updatedAt })
      fill(begin.values)
      setRestored(begin.restored)
      // お気に入りは詳細の画面でも切り替えられるので、下書きではなく保存済みの値を使う
      setFavorite(recipe.favorite)
      setStatus('ready')
    })
  }, [id])

  // 入力が保存済みの値と違う間だけ、下書きを残す（下のタブで移っても、アプリが閉じられても消えない）
  useEffect(() => {
    if (status !== 'ready') return
    const values: Values = { name, servings, memo, rows: rows.map((r) => ({ food: r.food, amount: r.amount })) }
    if (valuesText(values) === valuesText(base.values)) clearDraft(id)
    else saveDraft(id, { ...values, baseUpdatedAt: base.updatedAt })
  }, [status, id, name, servings, rows, memo, base])

  if (status === 'loading') return <p className="hint">読み込み中…</p>
  if (status === 'missing') return <p className="error">{NOT_FOUND}</p>

  const ingredients = rows.map((r) => ({ food: r.food, amount: parseNumber(r.amount) }))
  const servingsNumber = parseNumber(servings)
  const amountsOk = ingredients.every((i) => isAmount(i.amount))
  const servingsOk = isPositive(servingsNumber)
  // 全体の合計は何人前に関係なく出せる
  const result = amountsOk ? computeRecipe(ingredients, servingsOk ? servingsNumber : 1) : undefined
  const amountError = '材料の量を0以上の数で入れてください。'

  function addFood(food: FoodRef) {
    setRows((current) => [...current, ...toRows([{ food, amount: '' }])])
    setAdding(undefined)
  }

  async function addNewCustomFood(foodId: number) {
    const food = (await listCustomFoods(db)).find((f) => f.id === foodId)
    if (food) addFood(buildCandidates([], [food])[0])
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const savedId = await saveRecipe(db, { id, name: name.trim(), servings: servingsNumber, ingredients, memo, favorite })
      clearDraft(id)
      navigate(`/recipes/${savedId}`, { replace: true })
    } catch {
      const gone = id !== undefined && !(await getRecipe(db, id))
      setError(gone ? NOT_FOUND : '保存できませんでした。入力を確かめて、もう一度お試しください。')
      setSaving(false)
    }
  }

  function discard() {
    clearDraft(id)
    fill(base.values)
    setRestored(false)
  }

  return (
    <>
      <h1>{id === undefined ? '新しいレシピ' : 'レシピを編集'}</h1>
      {restored && (
        <div className="row notice" role="status">
          <p className="grow">保存していない入力を戻しました。</p>
          <button type="button" className="quiet" onClick={discard}>
            入力を消す
          </button>
        </div>
      )}
      <div className="row">
        <label className="field grow">
          料理名
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field short">
          何人前
          <input inputMode="decimal" value={servings} onChange={(e) => setServings(e.target.value)} />
        </label>
      </div>

      <h2>材料</h2>
      {rows.length > 0 && (
        <ul className="list" aria-label="材料">
          {rows.map((r) => (
            <li key={r.row} className="ingredient">
              <span className="item">
                <FoodName name={r.food.name} />
              </span>
              <input
                className="amount"
                inputMode="decimal"
                aria-label={`${r.food.name}の量`}
                autoFocus={r.amount === ''}
                value={r.amount}
                onChange={(e) =>
                  setRows(rows.map((x) => (x.row === r.row ? { ...x, amount: e.target.value } : x)))
                }
              />
              <span className="unit">{r.food.unit === 'piece' ? '個' : 'g'}</span>
              <button
                type="button"
                className="quiet remove"
                aria-label={`${r.food.name}を外す`}
                onClick={() => setRows(rows.filter((x) => x.row !== r.row))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding === undefined && (
        <button type="button" className="wide" onClick={() => setAdding('search')}>
          材料を追加
        </button>
      )}
      {adding === 'search' && (
        <div className="panel">
          <FoodSearch onSelect={addFood} />
          <div className="row">
            <button type="button" className="grow" onClick={() => setAdding('custom')}>
              自作食材を登録
            </button>
            <button type="button" className="quiet" onClick={() => setAdding(undefined)}>
              閉じる
            </button>
          </div>
        </div>
      )}
      {adding === 'custom' && (
        <div className="panel">
          <h2>自作食材を登録</h2>
          <CustomFoodForm onSaved={(foodId) => void addNewCustomFood(foodId)} onCancel={() => setAdding('search')} />
        </div>
      )}

      {result ? (
        <NutritionSummary title="料理全体" nutrition={result.total} />
      ) : (
        <ResultError title="料理全体" message={amountError} />
      )}
      {result && servingsOk ? (
        <NutritionSummary title="1人前" nutrition={result.perServing} />
      ) : (
        <ResultError title="1人前" message={servingsOk ? amountError : '何人前には0より大きい数を入れてください。'} />
      )}

      <label className="field">
        メモ
        <textarea value={memo} onChange={(e) => setMemo(e.target.value)} />
      </label>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={saving || name.trim() === '' || !servingsOk || !amountsOk}
          onClick={() => void save()}
        >
          保存
        </button>
      </div>
    </>
  )
}
