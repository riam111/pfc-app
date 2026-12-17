import Dexie, { type Table } from 'dexie'
import type { CustomFood, DiaryEntry, RecentFood, Recipe } from './types'

export class PfcDb extends Dexie {
  declare customFoods: Table<CustomFood, number>
  declare recipes: Table<Recipe, number>
  declare diary: Table<DiaryEntry, number>
  declare recentFoods: Table<RecentFood, string>

  constructor() {
    super('pfc-app')
    this.version(1).stores({
      customFoods: '++id, name',
      recipes: '++id, favorite, updatedAt',
      diary: '++id, date',
      recentFoods: 'key, usedAt',
    })
  }
}

/** アプリ全体で使う既定インスタンス */
export const db = new PfcDb()
