import type { FoodRecord } from '../data/types'
import type { CustomFood } from '../db/types'
import { aliases } from './aliases'
import type { FoodRef } from './types'

/** 検索の候補。そのまま Ingredient.food に入れられる素のデータ。 */
export type SearchCandidate = FoodRef & {
  key: string
  source: 'mext' | 'custom'
  noData?: boolean
}

export function buildCandidates(foods: FoodRecord[], customFoods: CustomFood[]): SearchCandidate[] {
  const custom = customFoods.map((f): SearchCandidate => ({
    key: `custom:${f.id}`,
    source: 'custom',
    name: f.name,
    unit: f.unit,
    ...(f.gramsPerPiece === undefined ? {} : { gramsPerPiece: f.gramsPerPiece }),
    kcal: f.kcal,
    protein: f.protein,
    fat: f.fat,
    carbs: f.carbs,
  }))
  const mext = foods.map((f): SearchCandidate => ({
    key: `mext:${f.id}`,
    source: 'mext',
    name: f.name,
    unit: 'g',
    kcal: f.kcal,
    protein: f.protein,
    fat: f.fat,
    carbs: f.carbs,
    noData: f.noData,
  }))
  return [...custom, ...mext]
}

export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '')
    .toLowerCase()
}

// 成分表の食品名の前置き（＜鳥肉類＞ や（たまねぎ類））。直後に全角スペースがあるものだけを前置きとみなす
const PREFIX = /^(?:[＜（][^＞）]*[＞）]\u3000)+/

/** 画面に出すために、前置きの分類と本体の名前に分ける。 */
export function splitFoodName(full: string): { category: string; name: string } {
  const prefix = full.match(PREFIX)?.[0] ?? ''
  return {
    category: [...prefix.matchAll(/[＜（]([^＞）]*)[＞）]/g)].map((m) => m[1]).join('・'),
    name: full.slice(prefix.length).replace(/\s+/g, ' ').trim(),
  }
}

// 2,500件を入力のたびに正規化し直さないように覚えておく
const cache = new Map<string, { full: string; main: string }>()
function normalizedName(name: string) {
  let hit = cache.get(name)
  if (!hit) {
    hit = { full: normalizeForSearch(name), main: normalizeForSearch(name.replace(PREFIX, '')) }
    cache.set(name, hit)
  }
  return hit
}

const normalizedAliases = new Map(
  Object.entries(aliases).map(([id, names]) => [`mext:${id}`, names.map(normalizeForSearch)]),
)

/**
 * 部分一致（空白で区切った語がすべて含まれる場合も一致）。
 * 並びは「最近使った → 別名に一致 → 食品名の先頭に近い → その他」。
 */
export function searchFoods(
  query: string,
  candidates: SearchCandidate[],
  { recentKeys = [], limit = 50 }: { recentKeys?: string[]; limit?: number } = {},
): SearchCandidate[] {
  const whole = normalizeForSearch(query)
  if (!whole) return []
  const words = query.normalize('NFKC').split(/\s+/).map(normalizeForSearch).filter(Boolean)

  const hits: { c: SearchCandidate; recent: number; alias: number; position: number }[] = []
  for (const c of candidates) {
    const { full, main } = normalizedName(c.name)
    const names = normalizedAliases.get(c.key) ?? []
    const inAlias = names.some((a) => a.includes(whole))
    const matched =
      inAlias ||
      full.includes(whole) ||
      words.every((w) => full.includes(w) || names.some((a) => a.includes(w)))
    if (!matched) continue
    const recent = recentKeys.indexOf(c.key)
    const position = main.indexOf(words[0])
    hits.push({
      c,
      recent: recent < 0 ? Infinity : recent,
      // 別名そのものを入力した食材を、別名の一部だけ一致した食材より上にする
      alias: names.includes(whole) ? 0 : inAlias ? 1 : 2,
      position: position < 0 ? 1000 : position,
    })
  }
  const compare = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1)
  hits.sort(
    (a, b) =>
      compare(a.recent, b.recent) || compare(a.alias, b.alias) || compare(a.position, b.position),
  )
  return hits.slice(0, limit).map((h) => h.c)
}

export function filterRecipesByName<T extends { name: string }>(recipes: T[], query: string): T[] {
  const q = normalizeForSearch(query)
  return recipes.filter((r) => normalizeForSearch(r.name).includes(q))
}
