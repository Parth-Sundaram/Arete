import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import Auth from './pages/Auth'
import Today from './pages/Today'
import Dashboard from './pages/Dashboard'
import Foods from './pages/Foods'
import WeeklyReview from './pages/WeeklyReview'
import Settings from './pages/Settings'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--paper)' }}>
        <div className="font-serif text-lg" style={{ color: 'var(--fog)' }}>Loading…</div>
      </div>
    )
  }
  return user ? <>{children}</> : <Navigate to="/auth" replace />
}

export default function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--paper)' }}>
        <div className="font-serif text-lg" style={{ color: 'var(--fog)' }}>Loading…</div>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/" replace /> : <Auth />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<Today />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="foods" element={<Foods />} />
        <Route path="review" element={<WeeklyReview />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
