import { Outlet } from 'react-router-dom'
import Nav from './Nav'
import PageTransition from './PageTransition'

export default function Layout() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--paper)' }}>
      <main className="max-w-2xl mx-auto px-4 pt-6 pb-28">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
      <Nav />
    </div>
  )
}
