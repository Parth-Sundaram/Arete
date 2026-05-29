import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Today', icon: TodayIcon },
  { to: '/dashboard', label: 'Dashboard', icon: DashIcon },
  { to: '/foods', label: 'Foods', icon: FoodsIcon },
  { to: '/review', label: 'Review', icon: ReviewIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function TodayIcon({ active }: { active: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="4" width="14" height="13" rx="2" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5"/>
      <path d="M7 2v4M13 2v4M3 8h14" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="10" cy="13" r="1.5" fill={active ? 'var(--ember)' : 'var(--fog)'}/>
    </svg>
  )
}

function DashIcon({ active }: { active: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M3 14l4-5 3 3 3-6 4 4" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="3" y="3" width="14" height="14" rx="2" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5"/>
    </svg>
  )
}

function FoodsIcon({ active }: { active: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M5 3v8a2 2 0 0 0 2 2v4M7 13a2 2 0 0 0 2-2V3M5 3v4M7 3v4M9 3v4" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M14 3c-1.5 0-2.5 2-2.5 4s1 2 2.5 2v8" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}

function ReviewIcon({ active }: { active: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M6 10h8M6 7h8M6 13h5" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5" strokeLinecap="round"/>
      <rect x="3" y="3" width="14" height="14" rx="2" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5"/>
    </svg>
  )
}

function SettingsIcon({ active }: { active: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="2.5" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5"/>
      <path d="M10 3v1.5M10 15.5V17M3 10h1.5M15.5 10H17M4.93 4.93l1.06 1.06M13.01 13.01l1.06 1.06M4.93 15.07l1.06-1.06M13.01 6.99l1.06-1.06" stroke={active ? 'var(--ember)' : 'var(--fog)'} strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  )
}

export default function Nav() {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t"
      style={{ background: 'var(--bone)', borderColor: 'var(--rule)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className="flex flex-col items-center gap-1 py-3 px-3 min-w-[56px]"
        >
          {({ isActive }) => (
            <>
              <Icon active={isActive} />
              <span
                className="text-[10px] font-medium tracking-wide"
                style={{ color: isActive ? 'var(--ember)' : 'var(--fog)' }}
              >
                {label}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
