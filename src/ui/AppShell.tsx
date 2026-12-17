import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import DiaryPage from './DiaryPage'
import FoodsPage from './FoodsPage'
import RecipeEditor from './RecipeEditor'
import RecipeDetail from './RecipeDetail'
import RecipeList from './RecipeList'
import './styles.css'

const TABS = [
  { to: '/foods', label: '材料', icon: 'M5 11h14a7 7 0 0 1-14 0Zm4-7v3m4-4v4' },
  { to: '/recipes', label: 'レシピ', icon: 'M6 4h12v16H6a2 2 0 0 1 0-4h12M9 8h6' },
  { to: '/diary', label: '記録', icon: 'M5 6h14v14H5ZM5 10h14M9 4v4m6-4v4' },
  { to: '/settings', label: '設定', icon: 'M4 8h10m4 0h2M4 16h2m4 0h10M16 6v4M8 14v4' },
]

const placeholder = (title: string) => <h1>{title}</h1>

export default function AppShell() {
  return (
    <HashRouter>
      <main className="page">
        <Routes>
          <Route path="/" element={<Navigate to="/diary" replace />} />
          <Route path="/foods" element={<FoodsPage />} />
          <Route path="/recipes" element={<RecipeList />} />
          <Route path="/recipes/new" element={<RecipeEditor />} />
          <Route path="/recipes/:id" element={<RecipeDetail />} />
          <Route path="/recipes/:id/edit" element={<RecipeEditor />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/settings" element={placeholder('設定')} />
          <Route path="*" element={<Navigate to="/diary" replace />} />
        </Routes>
      </main>
      <nav className="tabs">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} className="tab">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={tab.icon} />
            </svg>
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </HashRouter>
  )
}
