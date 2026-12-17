import type { PfcDb } from '../db/db'
import type { CustomFood, DiaryEntry, Recipe } from '../db/types'
import { isCustomFood, isDiaryEntry, isRecipe } from './validate'

export type BackupFile = {
  app: 'pfc-app'
  schemaVersion: 1
  exportedAt: string
  customFoods: CustomFood[]
  recipes: Recipe[]
  diary: DiaryEntry[]
}

/** message は利用者にそのまま見せる日本語。 */
export class BackupError extends Error {
  override name = 'BackupError'
}

/** recentFoods は端末ごとの履歴なので書き出さない。 */
export async function exportBackup(db: PfcDb): Promise<BackupFile> {
  return db.transaction('r', db.customFoods, db.recipes, db.diary, async () => ({
    app: 'pfc-app' as const,
    schemaVersion: 1 as const,
    exportedAt: new Date().toISOString(),
    customFoods: await db.customFoods.toArray(),
    recipes: await db.recipes.toArray(),
    diary: await db.diary.toArray(),
  }))
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new BackupError('ファイルを読み取れません。壊れているか、JSON形式ではありません。')
  }
}

function assertList(value: unknown, isItem: (item: unknown) => boolean, label: string) {
  if (!Array.isArray(value) || !value.every(isItem)) {
    throw new BackupError(`ファイルの${label}のデータが壊れているため、読み込めません。`)
  }
}

export function parseBackup(text: string): BackupFile {
  const data = parseJson(text) as Partial<Record<keyof BackupFile, unknown>> | null
  if (data?.app !== 'pfc-app') {
    throw new BackupError('このアプリの書き出しファイルではありません。')
  }
  if (data.schemaVersion !== 1) {
    throw new BackupError('このファイルの形式のバージョンには対応していません。')
  }
  assertList(data.customFoods, isCustomFood, '自作食材')
  assertList(data.recipes, isRecipe, 'レシピ')
  assertList(data.diary, isDiaryEntry, '記録')
  return data as BackupFile
}

function withoutId<T extends { id?: number }>(item: T): T {
  const copy = { ...item }
  delete copy.id
  return copy
}

/**
 * replace は全テーブルを消してから id を保って入れる。merge は id を振り直して追加する。
 * 1つのトランザクションで行うので、途中で失敗したら何も変わらない。
 */
export async function importBackup(
  db: PfcDb,
  backup: BackupFile,
  mode: 'replace' | 'merge',
): Promise<{ recipes: number; diary: number; customFoods: number }> {
  const prepare = <T extends { id?: number }>(items: T[]) =>
    mode === 'merge' ? items.map(withoutId) : items
  try {
    await db.transaction('rw', db.tables, async () => {
      if (mode === 'replace') {
        await Promise.all(db.tables.map((table) => table.clear()))
      }
      await db.customFoods.bulkAdd(prepare(backup.customFoods))
      await db.recipes.bulkAdd(prepare(backup.recipes))
      await db.diary.bulkAdd(prepare(backup.diary))
    })
  } catch (cause) {
    throw new BackupError('読み込みに失敗しました。今のデータは変わっていません。', { cause })
  }
  return {
    recipes: backup.recipes.length,
    diary: backup.diary.length,
    customFoods: backup.customFoods.length,
  }
}
