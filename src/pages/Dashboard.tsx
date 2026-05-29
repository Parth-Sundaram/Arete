import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { getLogsRange } from '@/lib/api'
import { computeStreak } from '@/lib/score'
import ScoreBadge from '@/components/ScoreBadge'
import type { DailyLog } from '@/types'

function toLocalDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const MOOD_LABELS: Record<number, string> = {
  1: 'Low', 2: 'Meh', 3: 'OK', 4: 'Good', 5: 'Great',
}

export default function Dashboard() {
  const { user, profile, loading: authLoading } = useAuth()
  const [loading, setLoading] = useState(true)
  const [thisWeekLogs, setThisWeekLogs] = useState<DailyLog[]>([])
  const [lastWeekLogs, setLastWeekLogs] = useState<DailyLog[]>([])

  useEffect(() => {
    async function load() {
      if (!user) { setLoading(false); return }

      const today = new Date()
      const sevenDaysAgo = new Date(today)
      sevenDaysAgo.setDate(today.getDate() - 6)
      const fourteenDaysAgo = new Date(today)
      fourteenDaysAgo.setDate(today.getDate() - 13)

      const allLogs = await getLogsRange(
        user.id,
        toLocalDate(fourteenDaysAgo),
        toLocalDate(today)
      )
      const cutoff = toLocalDate(sevenDaysAgo)
      setThisWeekLogs(allLogs.filter(l => l.date >= cutoff))
      setLastWeekLogs(allLogs.filter(l => l.date < cutoff))
      setLoading(false)
    }
    load()
  }, [user])

  if (authLoading || loading || !profile) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="font-serif text-base" style={{ color: 'var(--fog)' }}>Loading…</span>
      </div>
    )
  }

  // ── Metrics ──────────────────────────────────────────────────────────
  const avg = (xs: (number | null)[]) => {
    const vals = xs.filter((v): v is number => v != null)
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
  }

  const sleepAvg = avg(thisWeekLogs.map(l => l.sleep_hours))
  const sleepAvgLast = avg(lastWeekLogs.map(l => l.sleep_hours))
  const sleepDiff = sleepAvg - sleepAvgLast

  const workoutDays = thisWeekLogs.filter(l =>
    l.workout_type != null && l.workout_type !== 'rest'
  ).length
  const workoutDaysLast = lastWeekLogs.filter(l =>
    l.workout_type != null && l.workout_type !== 'rest'
  ).length

  const scoreAvg = avg(
    thisWeekLogs.map(l =>
      l.score != null && l.score_max ? (l.score / l.score_max) * 100 : null
    )
  )

  const sortedThisWeek = [...thisWeekLogs].sort((a, b) => a.date.localeCompare(b.date))
  const latestMoodLog = [...sortedThisWeek].reverse().find(l => l.mood != null)
  const latestMood = latestMoodLog?.mood ? MOOD_LABELS[latestMoodLog.mood] : '—'

  const streak = computeStreak(thisWeekLogs.concat(lastWeekLogs))

  // ── Targets ──────────────────────────────────────────────────────────
  const waterSum = thisWeekLogs.reduce((acc, l) => acc + (l.water_cups ?? 0), 0)
  const waterTarget = profile.water_target * 7
  const waterPct = waterTarget > 0 ? Math.min(Math.round((waterSum / waterTarget) * 100), 100) : 0

  const workoutTarget = profile.workout_sessions
  const workoutPct = workoutTarget > 0 ? Math.min(Math.round((workoutDays / workoutTarget) * 100), 100) : 0

  const cookedDays = thisWeekLogs.filter(l => l.cooked === 'Y').length
  const cookTarget = profile.cooking_sessions
  const cookPct = cookTarget > 0 ? Math.min(Math.round((cookedDays / cookTarget) * 100), 100) : 0

  // ── Stat cards ───────────────────────────────────────────────────────
  const statCards = [
    {
      title: 'Sleep avg',
      value: sleepAvg > 0 ? `${sleepAvg.toFixed(1)}h` : '—',
      change: sleepAvgLast > 0
        ? `${sleepDiff > 0 ? '+' : ''}${sleepDiff.toFixed(1)} vs last wk`
        : 'No prior week',
      dot: 'var(--indigo)',
    },
    {
      title: 'Workouts',
      value: `${workoutDays} / ${workoutTarget}`,
      change: `${workoutDaysLast} last week`,
      dot: 'var(--olive)',
    },
    {
      title: 'Score avg',
      value: thisWeekLogs.length ? `${Math.round(scoreAvg)}%` : '—',
      change: `${thisWeekLogs.length} day${thisWeekLogs.length === 1 ? '' : 's'} logged`,
      dot: 'var(--ember)',
    },
    {
      title: 'Streak',
      value: streak > 0 ? `${streak}d` : '—',
      change: latestMood !== '—' ? `Mood: ${latestMood}` : 'No mood yet',
      dot: 'var(--fog)',
    },
  ]

  // ── 7-day chart ──────────────────────────────────────────────────────
  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + i)
    const dateStr = toLocalDate(d)
    const log = sortedThisWeek.find(l => l.date === dateStr)
    const pct = log?.score != null && log.score_max
      ? Math.round((log.score / log.score_max) * 100)
      : 0
    return { date: dateStr, pct, label: d.toLocaleDateString('en-US', { weekday: 'narrow' }) }
  })

  const progressItems = [
    { label: `Water (${waterSum}/${waterTarget} cups)`, pct: waterPct },
    { label: `Workouts (${workoutDays}/${workoutTarget})`, pct: workoutPct },
    { label: `Cooked meals (${cookedDays}/${cookTarget})`, pct: cookPct },
  ]

  const quickActions = [
    { title: "Today's check-in", description: 'Log meals, mood, habits, workouts.', href: '/' },
    { title: 'Weekly review', description: 'Trends, wins, reflections.', href: '/review' },
    { title: 'Targets', description: 'Update goals and preferences.', href: '/settings' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl font-medium" style={{ color: 'var(--ink)' }}>Dashboard</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--fog)' }}>Past 7 days at a glance.</p>
        </div>
        {thisWeekLogs.length > 0 && scoreAvg > 0 && (
          <ScoreBadge score={Math.round(scoreAvg / 100 * 8)} max={8} size="md" />
        )}
      </div>

      {/* Empty state */}
      {thisWeekLogs.length === 0 && (
        <section className="card text-center py-8 space-y-3">
          <p className="font-serif text-base" style={{ color: 'var(--ink)' }}>No logs yet this week.</p>
          <p className="text-xs" style={{ color: 'var(--fog)' }}>
            Start by logging today.
          </p>
          <Link to="/" className="btn-primary inline-block mt-2">Go to today</Link>
        </section>
      )}

      {/* Stat grid */}
      {thisWeekLogs.length > 0 && (
        <section className="grid grid-cols-2 gap-3">
          {statCards.map(card => (
            <div key={card.title} className="card">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2 h-2 rounded-full" style={{ background: card.dot }} />
                <p className="text-xs" style={{ color: 'var(--fog)' }}>{card.title}</p>
              </div>
              <h2 className="font-mono text-xl font-medium" style={{ color: 'var(--ink)' }}>{card.value}</h2>
              <p className="text-[10px] mt-1" style={{ color: 'var(--fog)' }}>{card.change}</p>
            </div>
          ))}
        </section>
      )}

      {/* Weekly progress */}
      {thisWeekLogs.length > 0 && (
        <section className="card space-y-4">
          <h2 className="section-title">Weekly goal progress</h2>
          <div className="space-y-4">
            {progressItems.map(item => (
              <div key={item.label}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span style={{ color: 'var(--ink)' }}>{item.label}</span>
                  <span className="font-mono" style={{ color: 'var(--fog)' }}>{item.pct}%</span>
                </div>
                <div
                  className="w-full h-2 rounded-full overflow-hidden"
                  style={{ background: 'var(--mist)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${item.pct}%`,
                      background: item.pct >= 100 ? 'var(--olive)' : 'var(--ember)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7-day score chart */}
      {thisWeekLogs.length > 0 && (
        <section className="card space-y-3">
          <h2 className="section-title">Daily scores</h2>
          <div className="grid grid-cols-7 gap-2 h-32 items-end">
            {chartData.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1 h-full">
                <div
                  className="w-full rounded-md flex-1 flex items-end"
                  style={{ background: 'var(--mist)' }}
                >
                  <div
                    className="w-full rounded-md transition-all"
                    style={{
                      height: `${d.pct}%`,
                      background: d.pct >= 75 ? 'var(--olive)' : d.pct > 0 ? 'var(--ember)' : 'transparent',
                      minHeight: d.pct > 0 ? 4 : 0,
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono" style={{ color: 'var(--fog)' }}>{d.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick links */}
      <section className="space-y-2">
        {quickActions.map(item => (
          <Link
            key={item.title}
            to={item.href}
            className="card flex items-center justify-between hover:opacity-90 transition-opacity"
          >
            <div>
              <h3 className="text-sm font-medium" style={{ color: 'var(--ink)' }}>{item.title}</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--fog)' }}>{item.description}</p>
            </div>
            <span style={{ color: 'var(--fog)' }}>→</span>
          </Link>
        ))}
      </section>
    </div>
  )
}
