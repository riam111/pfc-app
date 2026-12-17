import type { Ingredient, Nutrition } from '../domain/types'

export type CustomFood = {
  id?: number
  name: string
  unit: 'g' | 'piece'
  /** unit が 'g' なら100gあたり、'piece' なら1個あたりの値（kcal〜carbs） */
  kcal: number
  protein: number
  fat: number
  carbs: number
  gramsPerPiece?: number
  createdAt: number
}

export type Recipe = {
  id?: number
  name: string
  servings: number
  ingredients: Ingredient[]
  memo: string
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export type DiaryEntry = {
  id?: number
  /** YYYY-MM-DD */
  date: string
  label: string
  kind: 'recipe' | 'food'
  /** kind が 'recipe' のとき: 何人前 */
  servings?: number
  /** kind が 'food' のとき: g 数または個数 */
  amount?: number
  unit?: 'g' | 'piece'
  /** 記録した時点の栄養値のコピー */
  nutrition: Nutrition
  createdAt: number
}

export type RecentFood = {
  key: string
  usedAt: number
}
