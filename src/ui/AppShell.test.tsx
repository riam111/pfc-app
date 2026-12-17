import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'

beforeEach(() => {
  window.location.hash = ''
})

it('has four bottom tab links', () => {
  render(<App />)
  const nav = screen.getByRole('navigation')
  for (const name of ['材料', 'レシピ', '記録', '設定']) {
    expect(nav).toContainElement(screen.getByRole('link', { name }))
  }
})

it('opens the diary at #/', async () => {
  render(<App />)
  expect(await screen.findByRole('heading', { level: 1, name: '記録' })).toBeInTheDocument()
  expect(window.location.hash).toBe('#/diary')
})

it('goes to the diary when the 記録 tab is pressed', async () => {
  window.location.hash = '#/settings'
  render(<App />)
  await userEvent.click(screen.getByRole('link', { name: '記録' }))
  expect(window.location.hash).toBe('#/diary')
  expect(screen.getByRole('heading', { level: 1, name: '記録' })).toBeInTheDocument()
})
