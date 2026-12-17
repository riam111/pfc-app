import { useState, type ChangeEvent } from 'react'
import { db } from '../db/db'
import { todayKey } from '../domain/date'
import { BackupError, exportBackup, importBackup, parseBackup, type BackupFile } from '../io/backup'

const counts = (c: { recipes: number; diary: number; customFoods: number }) =>
  `レシピ${c.recipes}件、記録${c.diary}件、自作食材${c.customFoods}件`

export default function SettingsPage() {
  const [pending, setPending] = useState<BackupFile>()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const start = () => {
    setMessage('')
    setError('')
  }
  const show = (e: unknown, fallback: string) => setError(e instanceof BackupError ? e.message : fallback)

  async function save() {
    start()
    try {
      const data = await exportBackup(db)
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `backup-${todayKey()}.json`
      link.click()
      // すぐに破棄すると、保存が始まらないブラウザがある
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) {
      show(e, '書き出せませんでした。もう一度お試しください。')
    }
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    start()
    setPending(undefined)
    try {
      setPending(parseBackup(await file.text()))
    } catch (e) {
      show(e, 'ファイルを読み取れませんでした。')
    }
    // 同じファイルをもう一度選べるようにする
    input.value = ''
  }

  async function load(mode: 'replace' | 'merge') {
    if (!pending) return
    if (mode === 'replace' && !window.confirm('今のデータをすべて消して、ファイルの内容に置き換えますか？')) return
    start()
    setBusy(true)
    try {
      setMessage(`読み込みました: ${counts(await importBackup(db, pending, mode))}`)
      setPending(undefined)
    } catch (e) {
      show(e, '読み込みに失敗しました。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>設定</h1>
      <h2>書き出し</h2>
      <p className="hint">
        データはこの端末の中だけにあります。ときどき書き出して、ファイルを保管してください。
      </p>
      <button type="button" className="primary wide" onClick={() => void save()}>
        書き出す
      </button>

      <h2>読み込み</h2>
      <p className="hint">
        「置き換え」は今のデータを消してファイルの内容にします。「追加」は今のデータに足すので、同じファイルを2回読み込むと全部が2件ずつになります。
      </p>
      <label className="field">
        読み込むファイル
        <input type="file" accept="application/json,.json" onChange={(e) => void choose(e)} />
      </label>
      {pending && (
        <div className="panel">
          <p>
            ファイルの内容:{' '}
            {counts({
              recipes: pending.recipes.length,
              diary: pending.diary.length,
              customFoods: pending.customFoods.length,
            })}
          </p>
          <div className="row">
            <button type="button" className="grow danger" disabled={busy} onClick={() => void load('replace')}>
              置き換える
            </button>
            <button type="button" className="grow" disabled={busy} onClick={() => void load('merge')}>
              追加する
            </button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <h2>栄養データの出典</h2>
      <p>日本食品標準成分表（八訂）増補2023年 文部科学省</p>
    </>
  )
}
