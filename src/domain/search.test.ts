import { buildCandidates, normalizeForSearch, searchFoods, filterRecipesByName, splitFoodName } from './search'
import { aliases } from './aliases'
import { foods } from '../data/foods'

const candidates = buildCandidates(foods, [])
const isTarget = (h: { name: string }) =>
  h.name.includes('若どり') && h.name.includes('むね') && h.name.includes('皮なし') && h.name.includes('生')

it('normalizes kana, width and spaces', () => {
  expect(normalizeForSearch('トリ　ムネ ＡＢＣ')).toBe('とりむねabc')
})

it.each(['とりむね', '鶏むね', '鶏 むね', 'トリムネ'])('finds 若どり むね 皮なし 生 within the top 10 by %s', (q) => {
  expect(searchFoods(q, candidates).slice(0, 10).some(isTarget)).toBe(true)
})

it.each([
  ['鶏肉', 'にわとり'],
  ['鳥むね', 'にわとり'],
  ['豚肉', 'ぶた'],
])('finds meat by the everyday word %s', (q, name) => {
  // 成分表の分類は「鳥肉類」「畜肉類」なので、別名がないと何も出ない
  const hits = searchFoods(q, candidates)
  expect(hits.length).toBeGreaterThan(0)
  expect(hits.every((h) => h.name.includes(name))).toBe(true)
})

it('returns nothing for an empty query', () => {
  expect(searchFoods('', candidates)).toEqual([])
  expect(searchFoods('   ', candidates)).toEqual([])
})

it('finds names split by brackets when every space-separated word matches', () => {
  expect(searchFoods('にわとり　むね　皮なし　生', candidates).some(isTarget)).toBe(true)
})

it('ranks a match after the category prefix by its position in the food name itself', () => {
  // ＜鳥肉類＞ の前置きを除くと「にわとり」は先頭一致になる
  expect(searchFoods('にわとり', candidates)[0].name).toContain('＜鳥肉類＞　にわとり')
  expect(searchFoods('たまねぎ', candidates)[0].name).toBe('（たまねぎ類）　たまねぎ　りん茎　生')
})

it('splits the category prefix from the name and collapses full-width spaces', () => {
  expect(splitFoodName('＜鳥肉類＞　にわとり　［若どり・主品目］　むね')).toEqual({
    category: '鳥肉類',
    name: 'にわとり ［若どり・主品目］ むね',
  })
  expect(splitFoodName('＜アルコール飲料類＞　（醸造酒類）　清酒　普通酒')).toEqual({
    category: 'アルコール飲料類・醸造酒類',
    name: '清酒 普通酒',
  })
  expect(splitFoodName('（自家製）サラダ')).toEqual({ category: '', name: '（自家製）サラダ' })
})

it('only defines aliases for food numbers that exist', () => {
  const ids = new Set(foods.map((f) => f.id))
  expect(Object.keys(aliases).filter((id) => !ids.has(id))).toEqual([])
})

it('keeps a custom food and a MEXT food with the same name as separate candidates (review focus 4)', () => {
  const mext = candidates.find((c) => c.name.includes('アマランサス'))!
  const both = buildCandidates(foods, [{ id: 1, name: mext.name, unit: 'g', kcal: 1, protein: 1, fat: 1, carbs: 1, createdAt: 0 }])
  const hits = searchFoods('あまらんさす', both)
  expect(hits.filter((h) => h.name === mext.name).map((h) => h.source).sort()).toEqual(['custom', 'mext'])
})

it('copies unit and gramsPerPiece of a custom food', () => {
  const [c] = buildCandidates([], [{ id: 3, name: 'プロテイン', unit: 'piece', gramsPerPiece: 30, kcal: 120, protein: 24, fat: 1.5, carbs: 3, createdAt: 0 }])
  expect(c).toEqual({ key: 'custom:3', source: 'custom', name: 'プロテイン', unit: 'piece', gramsPerPiece: 30, kcal: 120, protein: 24, fat: 1.5, carbs: 3 })
})

it('puts recently used foods first', () => {
  const hits = searchFoods('むね', candidates)
  const last = hits[hits.length - 1]
  expect(searchFoods('むね', candidates, { recentKeys: [last.key] })[0].key).toBe(last.key)
})

it('filters recipes by name with kana normalization', () => {
  expect(filterRecipesByName([{ name: 'チキンカレー' }, { name: '味噌汁' }], 'ちきん')).toEqual([{ name: 'チキンカレー' }])
})
