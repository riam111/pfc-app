import { foods } from './foods'

it('has roughly 2500 items, unique ids and no NaN values', () => {
  expect(foods.length).toBeGreaterThan(2400)
  expect(new Set(foods.map((f) => f.id)).size).toBe(foods.length)
  for (const f of foods) {
    expect(f.id).toMatch(/^\d{5}$/)
    expect(Number.isFinite(f.kcal)).toBe(true)
    expect(Number.isFinite(f.protein)).toBe(true)
    expect(Number.isFinite(f.fat)).toBe(true)
    expect(Number.isFinite(f.carbs)).toBe(true)
  }
})

it('contains the chicken breast used in the spec example with the traditional-column values', () => {
  const hit = foods.find((f) => f.name.includes('にわとり') && f.name.includes('若どり') && f.name.includes('むね') && f.name.includes('皮なし') && f.name.includes('生'))
  expect(hit).toBeDefined()
  // 期待値は本表 Excel の食品番号 11220 の行を読んで書いたもの。
  // 組成ベースの列なら たんぱく質 19.2 / 脂質 1.6 になるので、列の取り違えはここで落ちる。
  expect(hit).toMatchObject({ id: '11220', kcal: 105, protein: 23.3, fat: 1.9, carbs: 0.1 })
})

it('flags the only food whose four values include "-" as noData', () => {
  // 本表で4項目に「-」があるのは 09059 だけ（たんぱく質・脂質が「-」）
  expect(foods.filter((f) => f.noData).map((f) => f.id)).toEqual(['09059'])
  expect(foods.find((f) => f.id === '09059')).toMatchObject({ protein: 0, fat: 0, noData: true })
})
