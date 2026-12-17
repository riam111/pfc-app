// 成分表の本表（Excel）から src/data/foods.json を作る。
// 使い方: npm run build:foods -- .cache/<本表>.xlsx
import { readFileSync, writeFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { findColumns, rowsToFoods } from './food-rows.ts'

const input = process.argv[2]
if (!input) {
  console.error('使い方: npm run build:foods -- <本表の.xlsxのパス>')
  process.exit(1)
}

const workbook = XLSX.read(readFileSync(input))
const sheet = workbook.Sheets[workbook.SheetNames[0]]
const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })

// 成分識別子の行までが見出し、その下が本体
const identifierRow = rows.findIndex((row) => row.includes('成分識別子'))
if (identifierRow < 0) throw new Error('成分識別子の行が見つかりません')

const cols = findColumns(rows.slice(0, identifierRow + 1))
const foods = rowsToFoods(rows.slice(identifierRow + 1), cols)

// 1食品1行にして、改訂時の差分を読めるようにする
const json = `[\n${foods.map((food) => JSON.stringify(food)).join(',\n')}\n]\n`
writeFileSync(new URL('../src/data/foods.json', import.meta.url), json)
console.log(`${foods.length}件を src/data/foods.json に書き出しました`)
