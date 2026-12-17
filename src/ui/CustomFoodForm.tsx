import { useState, type FormEvent } from 'react'
import { addCustomFood, updateCustomFood } from '../db/customFoods'
import { db } from '../db/db'
import type { CustomFood } from '../db/types'
import { isAmount, isPositive, parseNumber } from './parseNumber'

type Props = { initial?: CustomFood; onSaved: (id: number) => void; onCancel?: () => void }

const NUTRIENTS = [
  { key: 'kcal', label: 'エネルギー（kcal）' },
  { key: 'protein', label: 'たんぱく質（g）' },
  { key: 'fat', label: '脂質（g）' },
  { key: 'carbs', label: '炭水化物（g）' },
] as const

export default function CustomFoodForm({ initial, onSaved, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [unit, setUnit] = useState<CustomFood['unit']>(initial?.unit ?? 'g')
  const [values, setValues] = useState({
    kcal: String(initial?.kcal ?? ''),
    protein: String(initial?.protein ?? ''),
    fat: String(initial?.fat ?? ''),
    carbs: String(initial?.carbs ?? ''),
  })
  const [grams, setGrams] = useState(String(initial?.gramsPerPiece ?? ''))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const numbers = {
      kcal: parseNumber(values.kcal),
      protein: parseNumber(values.protein),
      fat: parseNumber(values.fat),
      carbs: parseNumber(values.carbs),
    }
    const bad = NUTRIENTS.find(({ key }) => !isAmount(numbers[key]))
    if (bad) return setError(`${bad.label}には0以上の数を入れてください。`)
    const hasGrams = unit === 'piece' && grams.trim() !== ''
    if (hasGrams && !isPositive(parseNumber(grams))) {
      return setError('1個の重さには0より大きい数を入れるか、空欄にしてください。')
    }
    const input = {
      name: name.trim(),
      unit,
      ...numbers,
      gramsPerPiece: hasGrams ? parseNumber(grams) : undefined,
    }
    setSaving(true)
    try {
      let id = initial?.id
      if (id === undefined) id = await addCustomFood(db, input)
      else await updateCustomFood(db, id, input)
      onSaved(id)
    } catch {
      setError('保存できませんでした。もう一度お試しください。')
      setSaving(false)
    }
  }

  return (
    <form aria-label="自作食材" onSubmit={(e) => void submit(e)}>
      <label className="field">
        名前
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        単位
        <select value={unit} onChange={(e) => setUnit(e.target.value as CustomFood['unit'])}>
          <option value="g">100gあたり</option>
          <option value="piece">1個あたり</option>
        </select>
      </label>
      <p className="hint">{unit === 'g' ? '100g' : '1個'}あたりの値を入れてください。</p>
      <div className="grid2">
        {NUTRIENTS.map(({ key, label }) => (
          <label className="field" key={key}>
            {label}
            <input
              inputMode="decimal"
              value={values[key]}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {unit === 'piece' && (
        <label className="field">
          1個の重さ（g、任意）
          <input inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        {onCancel && (
          <button type="button" onClick={onCancel}>
            キャンセル
          </button>
        )}
        <button type="submit" className="primary" disabled={saving || name.trim() === ''}>
          保存
        </button>
      </div>
    </form>
  )
}
