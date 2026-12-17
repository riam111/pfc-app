import { useCallback, useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { db } from '../db/db'
import { dayTotal, deleteEntry, listEntriesByDate } from '../db/diary'
import type { DiaryEntry } from '../db/types'
import { isDateKey, shiftDate, todayKey } from '../domain/date'
import { roundForDisplay } from '../domain/nutrition'
import { AddFood, AddRecipe } from './DiaryAdd'
import FoodName from './FoodName'
import NutritionSummary from './NutritionSummary'

const WEEKDAYS = '日月火水木金土'

export default function DiaryPage() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('date') ?? ''
  const date = isDateKey(requested) ? requested : todayKey()
  const [loaded, setLoaded] = useState<{ date: string; entries: DiaryEntry[] }>()
  // 追加の画面は開いた場所に結びつける。下のタブを押すと閉じ、記録先の日が黙って変わらない
  const locationKey = useLocation().key
  const [panel, setPanel] = useState<{ kind: 'recipe' | 'food'; key: string }>()
  const adding = panel?.key === locationKey ? panel.kind : undefined
  const setAdding = (kind?: 'recipe' | 'food') => setPanel(kind && { kind, key: locationKey })

  const load = useCallback(async () => {
    setLoaded({ date, entries: await listEntriesByDate(db, date) })
  }, [date])

  useEffect(() => {
    // 日付を続けて切り替えたときに、前の日の結果で上書きしない
    let current = true
    void listEntriesByDate(db, date).then((entries) => current && setLoaded({ date, entries }))
    return () => {
      current = false
    }
  }, [date])

  const done = () => {
    setAdding(undefined)
    void load()
  }
  const [y, m, d] = date.split('-').map(Number)
  const day = `${m}月${d}日（${WEEKDAYS[new Date(y, m - 1, d).getDay()]}）`
  if (adding) {
    const Add = adding === 'recipe' ? AddRecipe : AddFood
    return (
      <>
        <p className="hint">{day}に記録します</p>
        <Add date={date} onDone={done} />
      </>
    )
  }

  const entries = loaded?.date === date ? loaded.entries : undefined
  const go = (next: string) => setParams({ date: next }, { replace: true })

  async function remove(entry: DiaryEntry) {
    if (!window.confirm(`「${entry.label}」の記録を削除しますか？`)) return
    await deleteEntry(db, entry.id!)
    await load()
  }

  return (
    <>
      <h1>記録</h1>
      <div className="row datebar">
        <button type="button" aria-label="前の日" onClick={() => go(shiftDate(date, -1))}>
          ‹
        </button>
        <input
          className="grow"
          type="date"
          aria-label="日付"
          value={date}
          onChange={(e) => isDateKey(e.target.value) && go(e.target.value)}
        />
        <button type="button" aria-label="次の日" onClick={() => go(shiftDate(date, 1))}>
          ›
        </button>
      </div>
      <p className="hint">
        {day}
        {date === todayKey() && ' 今日'}
      </p>

      {entries && (
        <>
          <NutritionSummary title="この日の合計" nutrition={dayTotal(entries)} />
          {entries.length === 0 ? (
            <p className="hint">この日の記録はまだありません。下のボタンから追加できます。</p>
          ) : (
            <ul className="list" aria-label="記録">
              {entries.map((e) => (
                <li key={e.id}>
                  <span className="item">
                    {e.kind === 'food' ? <FoodName name={e.label} /> : <span>{e.label}</span>}
                    <small>
                      {e.kind === 'recipe' ? `${e.servings}人前` : `${e.amount} ${e.unit === 'piece' ? '個' : 'g'}`}{' '}
                      {roundForDisplay(e.nutrition).kcal} kcal
                    </small>
                  </span>
                  <button type="button" className="quiet danger" aria-label={`${e.label}を削除`} onClick={() => void remove(e)}>
                    削除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="actions">
        <button type="button" className="primary" onClick={() => setAdding('recipe')}>
          レシピから追加
        </button>
        <button type="button" onClick={() => setAdding('food')}>
          食材から追加
        </button>
      </div>
    </>
  )
}
