import { useEffect, useMemo, useState } from 'react'
import { foods } from '../data/foods'
import { listCustomFoods } from '../db/customFoods'
import { db } from '../db/db'
import { listRecentFoodKeys, touchRecentFood } from '../db/recentFoods'
import type { CustomFood } from '../db/types'
import { buildCandidates, searchFoods, type SearchCandidate } from '../domain/search'
import FoodName from './FoodName'

type Props = { onSelect: (candidate: SearchCandidate) => void }

export default function FoodSearch({ onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [customFoods, setCustomFoods] = useState<CustomFood[]>([])
  const [recentKeys, setRecentKeys] = useState<string[]>([])

  useEffect(() => {
    void listCustomFoods(db).then(setCustomFoods)
    // 候補に無い key（成分表の再生成など）は捨てるので、多めに取っておく
    void listRecentFoodKeys(db, 50).then(setRecentKeys)
  }, [])

  const candidates = useMemo(() => buildCandidates(foods, customFoods), [customFoods])
  const searching = query.trim() !== ''
  const shown = useMemo(() => {
    if (searching) return searchFoods(query, candidates, { recentKeys })
    const byKey = new Map(candidates.map((c) => [c.key, c]))
    return recentKeys.flatMap((key) => byKey.get(key) ?? []).slice(0, 10)
  }, [searching, query, candidates, recentKeys])

  async function select(candidate: SearchCandidate) {
    try {
      await touchRecentFood(db, candidate.key)
    } finally {
      onSelect(candidate)
    }
  }

  return (
    <div>
      <input
        type="search"
        aria-label="食材を検索"
        placeholder="食材を検索（例: とりむね）"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {!searching && shown.length > 0 && <p className="hint">最近使った食材</p>}
      {searching && shown.length === 0 && (
        <p className="hint">「{query}」は見つかりません。短い言葉や、ひらがなで試してください。</p>
      )}
      {shown.length > 0 && (
        <ul className="list">
          {shown.map((c) => (
            <li key={c.key}>
              <button type="button" className="item" onClick={() => void select(c)}>
                <FoodName name={c.name} />
                <small>
                  {c.unit === 'piece' ? '1個あたり' : '100gあたり'} {Math.round(c.kcal)} kcal
                  {c.source === 'custom' && <span className="badge">自作</span>}
                  {c.noData && <span className="badge">一部データなし</span>}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
