import { findColumns, rowsToFoods } from './food-rows'

// 実ファイル（本表 _02.xlsx）と同じ構造: 複数行の見出し + 成分識別子の行。
// 食品番号・食品名は全角スペース入りの見出し行にしかない。
const header = [
  ['食　品　群', '食　品　番　号', '索　引　番　号', '可　食　部　100　g　当　た　り'],
  ['', '', '', '食　品　名', '廃　棄　率', 'エネルギー', '', '水　分', 'たんぱく質', '', '脂質', '', '', '炭水化物'],
  ['', '', '', '', '', '', '', '', 'アミノ酸組成による\nたんぱく質', 'たんぱく質', '脂肪酸の\nトリアシルグリセロール当量', 'コレステロール', '脂質', '利用可能炭水化物', '', '差引き法による\n利用可能炭水化物', '食物繊維総量', '糖アルコール', '炭水化物'],
  ['', '', '', '成分識別子', 'REFUSE', 'ENERC', 'ENERC_KCAL', 'WATER', 'PROTCAA', 'PROT-', 'FATNLEA', 'CHOLE', 'FAT-', 'CHOAVLM', 'CHOAVL', 'CHOAVLDF-', 'FIB-', 'POLYL', 'CHOCDF-'],
]
const row = ['01', '01001', '0001', 'アマランサス　玄穀', 0, 1452, 343, 13.5,
  '(11.3)', 12.7, '5.0', '(0)', '6.0', 63.5, 57.8, 59.9, 7.4, '-', 64.9]

it('picks the traditional columns, not the composition-based ones', () => {
  const cols = findColumns(header)
  expect(cols).toEqual({ id: 1, name: 3, kcal: 6, protein: 9, fat: 12, carbs: 18 })
  const [food] = rowsToFoods([row], cols)
  expect(food).toEqual({ id: '01001', name: 'アマランサス　玄穀', kcal: 343, protein: 12.7, fat: 6.0, carbs: 64.9, noData: false })
})

it('marks noData when one of the four values is "-"', () => {
  const cols = findColumns(header)
  const r = [...row]
  r[12] = '-'
  expect(rowsToFoods([r], cols)[0]).toMatchObject({ fat: 0, noData: true })
})

it('skips rows without a food number', () => {
  const cols = findColumns(header)
  expect(rowsToFoods([['', '', '', '注記']], cols)).toEqual([])
})

it('throws when a column is missing, without falling back to a look-alike', () => {
  for (const id of ['ENERC_KCAL', 'PROT-', 'FAT-', 'CHOCDF-']) {
    const broken = header.map((r) => r.map((c) => (c === id ? '' : c)))
    expect(() => findColumns(broken), id).toThrow(id)
  }
})
