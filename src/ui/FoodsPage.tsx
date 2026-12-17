import { useCallback, useEffect, useState } from 'react'
import { deleteCustomFood, listCustomFoods } from '../db/customFoods'
import { db } from '../db/db'
import type { CustomFood } from '../db/types'
import type { SearchCandidate } from '../domain/search'
import CustomFoodForm from './CustomFoodForm'
import FoodName from './FoodName'
import FoodSearch from './FoodSearch'

export default function FoodsPage() {
  const [foods, setFoods] = useState<CustomFood[]>([])
  const [selected, setSelected] = useState<SearchCandidate>()
  const [editing, setEditing] = useState<CustomFood | 'new'>()
  // 自作食材を変えたら検索も読み直す
  const [version, setVersion] = useState(0)

  const reload = useCallback(async () => {
    setFoods(await listCustomFoods(db))
    setSelected(undefined)
    setVersion((v) => v + 1)
  }, [])
  useEffect(() => {
    void listCustomFoods(db).then(setFoods)
  }, [])

  async function remove(food: CustomFood) {
    if (!window.confirm(`「${food.name}」を削除しますか？`)) return
    await deleteCustomFood(db, food.id!)
    await reload()
  }

  if (editing) {
    return (
      <>
        <h1>{editing === 'new' ? '自作食材を追加' : '自作食材を編集'}</h1>
        <CustomFoodForm
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined)
            void reload()
          }}
        />
      </>
    )
  }

  return (
    <>
      <h1>材料</h1>
      <FoodSearch key={version} onSelect={setSelected} />
      {selected && (
        <section className="panel" aria-label="食材の栄養値">
          <h2>
            <FoodName name={selected.name} />
          </h2>
          <p className="hint">{selected.unit === 'piece' ? '1個あたり' : '100gあたり'}</p>
          <dl className="facts">
            <dt>エネルギー</dt>
            <dd>{Math.round(selected.kcal)} kcal</dd>
            <dt>たんぱく質</dt>
            <dd>{selected.protein.toFixed(1)} g</dd>
            <dt>脂質</dt>
            <dd>{selected.fat.toFixed(1)} g</dd>
            <dt>炭水化物</dt>
            <dd>{selected.carbs.toFixed(1)} g</dd>
          </dl>
          {selected.noData && <p className="hint">一部の値は成分表にデータがないため、0にしています。</p>}
        </section>
      )}

      <h2>自作食材</h2>
      {foods.length === 0 ? (
        <p className="hint">プロテインなど、成分表にない食品を登録できます。</p>
      ) : (
        <ul className="list">
          {foods.map((food) => (
            <li key={food.id}>
              <span className="item">
                {food.name}
                <small>
                  {food.unit === 'piece' ? '1個あたり' : '100gあたり'} {Math.round(food.kcal)} kcal
                </small>
              </span>
              <button type="button" aria-label={`${food.name}を編集`} onClick={() => setEditing(food)}>
                編集
              </button>
              <button type="button" className="danger" aria-label={`${food.name}を削除`} onClick={() => void remove(food)}>
                削除
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button type="button" className="primary" onClick={() => setEditing('new')}>
          自作食材を追加
        </button>
      </div>
    </>
  )
}
