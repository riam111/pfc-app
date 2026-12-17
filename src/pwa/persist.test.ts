import { requestPersistentStorage } from './persist'

describe('requestPersistentStorage', () => {
  it('ブラウザに保存データを消さないよう1回だけ頼む', () => {
    const persist = vi.fn(() => Promise.resolve(true))
    requestPersistentStorage({ persist })
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('対応していないブラウザでは何もしない', () => {
    expect(() => requestPersistentStorage(undefined)).not.toThrow()
    expect(() => requestPersistentStorage({})).not.toThrow()
  })

  it('断られて失敗しても、エラーを外に出さない', async () => {
    const rejected = Promise.reject(new Error('denied'))
    const catchSpy = vi.spyOn(rejected, 'catch')
    requestPersistentStorage({ persist: () => rejected })
    expect(catchSpy).toHaveBeenCalled()
  })
})
