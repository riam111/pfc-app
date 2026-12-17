/** 成分表の1食品。kcal / protein / fat / carbs は可食部100gあたりの値。 */
export type FoodRecord = {
  /** 食品番号（先頭の0を残す。例 '01001'） */
  id: string
  name: string
  kcal: number
  protein: number
  fat: number
  carbs: number
  /** 4項目のどれかが「-」または空欄（値は0にしている） */
  noData: boolean
}
