/** 材料の食品。選んだ時点の栄養値のコピーを持つ。 */
export type FoodRef = {
  /** 一意キー。成分表は 'mext:' + 食品番号、自作食材は 'custom:' + id */
  key?: string
  name: string
  /** unit が 'g' なら100gあたり、'piece' なら1個あたりの値（kcal〜carbs） */
  kcal: number
  protein: number
  fat: number
  carbs: number
  unit: 'g' | 'piece'
  /** 1個の重さ（参考情報。計算には使わない） */
  gramsPerPiece?: number
}

export type Ingredient = {
  food: FoodRef
  /** g 数。unit が 'piece' の食品は個数（0.5 なども可） */
  amount: number
}

export type Nutrition = {
  kcal: number
  protein: number
  fat: number
  carbs: number
}
