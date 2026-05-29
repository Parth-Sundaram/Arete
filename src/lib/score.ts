import type { DailyLog, Profile } from '@/types'

export interface ScoreBreakdown {
  sleep: boolean | null
  cooking: boolean | null
  workout: boolean | null
  calories: boolean | null
  protein: boolean | null
  water: boolean | null
  screen: boolean | null
  money: boolean | null
  total: number
  max: number
}

export function computeScore(
  log: Partial<DailyLog>,
  profile: Profile,
  dateStr: string
): ScoreBreakdown {
  const dow = new Date(dateStr + 'T12:00:00').getDay() // 0=Sun,5=Fri,6=Sat
  const isWeekend = dow === 0 || dow === 5 || dow === 6

  const dailyBudget = profile.weekly_budget / 7

  // Sleep: >= target - 0.5
  const sleep =
    log.sleep_hours != null
      ? log.sleep_hours >= profile.sleep_target - 0.5
      : null

  // Cooking: Y = hit, '-' = auto-pass, N = miss. Weekends auto-pass.
  const cooking =
    isWeekend
      ? true
      : log.cooked != null
      ? log.cooked === 'Y' || log.cooked === '-'
      : null

  // Workout: type logged and not 'rest'
  const workout =
    log.workout_type != null
      ? log.workout_type !== 'rest'
      : null

  // Calories: within ±15% of target
  const calLow = profile.calorie_target * 0.85
  const calHigh = profile.calorie_target * 1.15
  const calories =
    log.calories != null
      ? log.calories >= calLow && log.calories <= calHigh
      : null

  // Protein: >= target
  const protein =
    log.protein_g != null ? log.protein_g >= profile.protein_target : null

  // Water: >= target
  const water =
    log.water_cups != null ? log.water_cups >= profile.water_target : null

  // Screen: <= limit
  const screen =
    log.screen_time_hrs != null
      ? log.screen_time_hrs <= profile.screen_limit
      : null

  // Money: <= daily budget
  const money =
    log.money_spent != null ? log.money_spent <= dailyBudget : null

  const bits = [sleep, cooking, workout, calories, protein, water, screen, money]
  const total = bits.filter(Boolean).length

  return { sleep, cooking, workout, calories, protein, water, screen, money, total, max: 8 }
}

export function scoreFromLog(log: DailyLog, profile: Profile): number {
  return computeScore(log, profile, log.date).total
}

// Compute a streak: how many consecutive days (ending today or yesterday) had score > 0
export function computeStreak(logs: DailyLog[]): number {
  if (!logs.length) return 0
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date))
  const today = new Date().toISOString().slice(0, 10)
  let streak = 0
  let cursor = today
  for (const log of sorted) {
    if (log.date !== cursor) break
    if ((log.score ?? 0) > 0) {
      streak++
      const d = new Date(cursor + 'T12:00:00')
      d.setDate(d.getDate() - 1)
      cursor = d.toISOString().slice(0, 10)
    } else {
      break
    }
  }
  return streak
}
