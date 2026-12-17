import { BASE, manifest } from './manifest'

describe('manifest', () => {
  it('GitHub Pages の base の下で起動する', () => {
    expect(BASE).toBe('/pfc-app/')
    expect(manifest.start_url).toBe('/pfc-app/')
    expect(manifest.scope).toBe('/pfc-app/')
  })

  it('ホーム画面に追加できる名前と表示形式を持つ', () => {
    expect(manifest.name).toBe('PFC管理')
    expect(manifest.short_name).toBe('PFC管理')
    expect(manifest.display).toBe('standalone')
    expect(manifest.lang).toBe('ja')
  })

  it('192 と 512 のアイコンを base からの相対パスで持つ', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    for (const icon of manifest.icons) expect(icon.src).toMatch(/^icons\//)
  })

  it('Android の丸型に切り抜かれてもよいアイコンを持つ', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  })
})
