import type { FoodRef } from '../domain/types'
import { isFoodRef } from '../io/validate'

/**
 * レシピ編集の下書き。下のタブで別の画面へ行ったり、スマホがアプリを閉じたりしても、
 * 保存していない入力が消えないように localStorage に置く。入力欄の文字列のまま持つ。
 */
export type RecipeDraft = {
  name: string
  servings: string
  rows: { food: FoodRef; amount: string }[]
  memo: string
  /** 編集のときだけ: 下書きを始めた時点のレシピの updatedAt。別の保存で変わっていたら下書きを捨てる */
  baseUpdatedAt?: number
}

const keyFor = (id: number | undefined) => `pfc-app:recipe-draft:${id ?? 'new'}`

const isString = (v: unknown) => typeof v === 'string'

function isDraft(v: unknown): v is RecipeDraft {
  if (typeof v !== 'object' || v === null) return false
  const d = v as Record<string, unknown>
  return (
    isString(d.name) &&
    isString(d.servings) &&
    isString(d.memo) &&
    (d.baseUpdatedAt === undefined || typeof d.baseUpdatedAt === 'number') &&
    Array.isArray(d.rows) &&
    d.rows.every((r: unknown) => {
      const row = r as Record<string, unknown> | null
      return typeof row === 'object' && row !== null && isString(row.amount) && isFoodRef(row.food)
    })
  )
}

// localStorage が使えない環境（容量超過など）でも、編集そのものは続けられるようにする
export function loadDraft(id: number | undefined): RecipeDraft | undefined {
  try {
    const text = localStorage.getItem(keyFor(id))
    const draft: unknown = text === null ? undefined : JSON.parse(text)
    return isDraft(draft) ? draft : undefined
  } catch {
    return undefined
  }
}

export function saveDraft(id: number | undefined, draft: RecipeDraft): void {
  try {
    localStorage.setItem(keyFor(id), JSON.stringify(draft))
  } catch {
    // 保存できなくても入力中の画面はそのまま使える
  }
}

export function clearDraft(id: number | undefined): void {
  try {
    localStorage.removeItem(keyFor(id))
  } catch {
    // 同上
  }
}
