import type { CustomFood, DiaryEntry, Recipe } from '../db/types'
import type { FoodRef } from '../domain/types'

// バックアップの中身の型確認。アプリが保存できる値は必ず通るようにする。

type Obj = Record<string, unknown>

const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isString = (v: unknown) => typeof v === 'string'
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isNonNegative = (v: unknown) => isNumber(v) && v >= 0
const isPositive = (v: unknown) => isNumber(v) && v > 0
const isUnit = (v: unknown) => v === 'g' || v === 'piece'
const isOptionalId = (v: unknown) => v === undefined || (Number.isInteger(v) && (v as number) > 0)

const hasNutrition = (v: unknown): v is Obj =>
  isObject(v) && isNumber(v.kcal) && isNumber(v.protein) && isNumber(v.fat) && isNumber(v.carbs)

/** 材料の食品（FoodRef）として使える形か。 */
export const isFoodRef = (v: unknown): v is FoodRef => hasNutrition(v) && isString(v.name) && isUnit(v.unit)

const isIngredient = (v: unknown) => isObject(v) && isNonNegative(v.amount) && isFoodRef(v.food)

export const isCustomFood = (v: unknown): v is CustomFood =>
  hasNutrition(v) &&
  isOptionalId(v.id) &&
  isString(v.name) &&
  isUnit(v.unit) &&
  (v.gramsPerPiece === undefined || isNonNegative(v.gramsPerPiece)) &&
  isNumber(v.createdAt)

export const isRecipe = (v: unknown): v is Recipe =>
  isObject(v) &&
  isOptionalId(v.id) &&
  isString(v.name) &&
  isPositive(v.servings) &&
  Array.isArray(v.ingredients) &&
  v.ingredients.every(isIngredient) &&
  isString(v.memo) &&
  typeof v.favorite === 'boolean' &&
  isNumber(v.createdAt) &&
  isNumber(v.updatedAt)

export const isDiaryEntry = (v: unknown): v is DiaryEntry =>
  isObject(v) &&
  isOptionalId(v.id) &&
  isString(v.date) &&
  isString(v.label) &&
  (v.kind === 'recipe'
    ? isPositive(v.servings)
    : v.kind === 'food' && isPositive(v.amount) && isUnit(v.unit)) &&
  hasNutrition(v.nutrition) &&
  isNumber(v.createdAt)
