import type { FoodRecord } from '../src/data/types.ts'
import { parseValue } from './parse-value.ts'

/**
 * 使う列（オーナー決定: 従来の列）。
 * 4つの栄養値は成分識別子で探す。見出しの「たんぱく質」「脂質」「炭水化物」は
 * 組成ベースの列をまたぐ大見出しにも使われているので、見出し名では区別できない。
 */
export const COLUMNS = {
  id: { heading: '食品番号' },
  name: { heading: '食品名' },
  kcal: { heading: 'エネルギー（kcal）', identifier: 'ENERC_KCAL' },
  protein: { heading: 'たんぱく質', identifier: 'PROT-' },
  fat: { heading: '脂質', identifier: 'FAT-' },
  carbs: { heading: '炭水化物', identifier: 'CHOCDF-' },
} as const

export type ColumnIndexes = Record<keyof typeof COLUMNS, number>

const normalize = (cell: unknown) => String(cell ?? '').replace(/\s/g, '')

/** 見出し行（成分識別子の行を含む）から列番号を探す。見つからなければ例外。 */
export function findColumns(headerRows: unknown[][]): ColumnIndexes {
  const find = (label: string) => {
    for (const row of headerRows) {
      const index = row.findIndex((cell) => normalize(cell) === label)
      if (index >= 0) return index
    }
    throw new Error(`列が見つかりません: ${label}`)
  }

  return {
    id: find(COLUMNS.id.heading),
    name: find(COLUMNS.name.heading),
    kcal: find(COLUMNS.kcal.identifier),
    protein: find(COLUMNS.protein.identifier),
    fat: find(COLUMNS.fat.identifier),
    carbs: find(COLUMNS.carbs.identifier),
  }
}

/** 本体の行を FoodRecord にする。食品番号が空の行（注記など）は飛ばす。 */
export function rowsToFoods(rows: unknown[][], cols: ColumnIndexes): FoodRecord[] {
  return rows.flatMap((row) => {
    const id = String(row[cols.id] ?? '').trim()
    if (id === '') return []

    const kcal = parseValue(row[cols.kcal])
    const protein = parseValue(row[cols.protein])
    const fat = parseValue(row[cols.fat])
    const carbs = parseValue(row[cols.carbs])

    return [{
      id,
      name: String(row[cols.name] ?? '').trim(),
      kcal: kcal.value,
      protein: protein.value,
      fat: fat.value,
      carbs: carbs.value,
      noData: kcal.noData || protein.noData || fat.noData || carbs.noData,
    }]
  })
}
