import { pfcRatio, roundForDisplay } from '../domain/nutrition'
import type { Nutrition } from '../domain/types'

const MACROS = [
  { key: 'protein', letter: 'P', label: 'たんぱく質' },
  { key: 'fat', letter: 'F', label: '脂質' },
  { key: 'carbs', letter: 'C', label: '炭水化物' },
] as const

export default function NutritionSummary({ title, nutrition }: { title: string; nutrition: Nutrition }) {
  const shown = roundForDisplay(nutrition)
  const ratio = pfcRatio(nutrition)
  return (
    <section className="summary" aria-label={title}>
      <h2>{title}</h2>
      <p className="kcal">
        <strong>{shown.kcal}</strong> kcal
      </p>
      {/* エネルギー比を1本の帯にする（数値は下の表にある） */}
      <div className="pfcbar" aria-hidden="true">
        {MACROS.map(({ key }) => (
          <span key={key} className={key} style={{ width: `${ratio[key]}%` }} />
        ))}
      </div>
      <dl className="macros">
        {MACROS.map(({ key, letter, label }) => (
          <div key={key} className={key}>
            <dt>
              {letter} {label}
            </dt>
            <dd>
              <strong>{shown[key].toFixed(1)} g</strong>
              <span>{Math.round(ratio[key])}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
