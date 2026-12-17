import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { addCustomFood } from '../db/customFoods'
import SettingsPage from './SettingsPage'

const soy = { name: '豆乳', unit: 'g' as const, kcal: 45, protein: 3.6, fat: 2, carbs: 3.1 }
const backup = JSON.stringify({
  app: 'pfc-app',
  schemaVersion: 1,
  exportedAt: '2026-12-17T00:00:00.000Z',
  customFoods: [{ ...soy, id: 9, name: 'プロテイン', createdAt: 0 }],
  recipes: [],
  diary: [],
})
const upload = (text: string) =>
  userEvent.upload(screen.getByLabelText('読み込むファイル'), new File([text], 'backup.json', { type: 'application/json' }))
const names = async () => (await db.customFoods.toArray()).map((f) => f.name)

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('shows the data source', () => {
  render(<SettingsPage />)
  expect(screen.getByText('日本食品標準成分表（八訂）増補2023年 文部科学省')).toBeInTheDocument()
})

it('downloads the backup as backup-YYYY-MM-DD.json', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 17, 0, 30))
  await addCustomFood(db, soy)
  const blobs: Blob[] = []
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:test'),
      revokeObjectURL: () => {},
    }),
  )
  let filename = ''
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    filename = this.download
  })
  render(<SettingsPage />)
  await userEvent.click(screen.getByRole('button', { name: '書き出す' }))
  await waitFor(() => expect(filename).toBe('backup-2026-12-17.json'))
  expect(JSON.parse(await blobs[0].text())).toMatchObject({ app: 'pfc-app', customFoods: [{ name: '豆乳' }] })
})

it('shows the BackupError message for a broken file and keeps the data (review focus 5)', async () => {
  await addCustomFood(db, soy)
  render(<SettingsPage />)
  await upload('{ broken')
  expect(await screen.findByRole('alert')).toHaveTextContent('壊れているか、JSON形式ではありません')
  expect(screen.queryByRole('button', { name: '追加する' })).not.toBeInTheDocument()
  expect(await names()).toEqual(['豆乳'])
})

it('appends and reports the counts, warning about duplicates', async () => {
  await addCustomFood(db, soy)
  render(<SettingsPage />)
  await upload(backup)
  expect(screen.getByText(/同じファイルを2回/)).toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: '追加する' }))
  expect(await screen.findByRole('status')).toHaveTextContent('レシピ0件、記録0件、自作食材1件')
  expect(await names()).toEqual(['豆乳', 'プロテイン'])
})

it('replaces only after the confirmation is accepted', async () => {
  await addCustomFood(db, soy)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<SettingsPage />)
  await upload(backup)
  await userEvent.click(await screen.findByRole('button', { name: '置き換える' }))
  expect(confirm).toHaveBeenCalled()
  expect(await names()).toEqual(['豆乳'])
  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: '置き換える' }))
  expect(await screen.findByRole('status')).toHaveTextContent('自作食材1件')
  expect(await names()).toEqual(['プロテイン'])
})
