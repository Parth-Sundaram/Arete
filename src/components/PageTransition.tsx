import { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

export default function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation()
  // `key` forces remount on route change → re-runs the fade animation
  return (
    <div key={location.pathname} className="animate-fade-up">
      {children}
    </div>
  )
}
