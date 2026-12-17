import { render, screen } from '@testing-library/react'
import App from './App'

it('shows the bottom tabs', () => {
  render(<App />)
  expect(screen.getByRole('navigation')).toHaveTextContent('材料レシピ記録設定')
})
