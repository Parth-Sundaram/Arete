import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  getDailyLog,
  upsertDailyLog,
  getFoodEntries,
  deleteFoodEntry,
  copyFoodEntriesFromDate,
} from '@/lib/api'
import { computeScore } from '@/lib/score'
import type { DailyLog, FoodEntry, CookedStatus, WorkoutType } from '@/types'
import AddFoodSheet from '@/components/AddFoodSheet'
import MoodPicker from '@/components/MoodPicker'
import ScoreBadge from '@/components/ScoreBadge'
import DateInput from '@/components/DateInput'

const WORKOUT_TYPES: WorkoutType[] = ['Lift', 'Run', 'Bike', 'Swim', 'Walk', 'Yoga', 'HIIT', 'Sport', 'Other', 'rest']

function toLocalDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isWeekend(dateStr: string) {
  const d = new Date(dateStr + 'T12:00:00').getDay()
  return d === 0 || d === 5 || d === 6
}

function previousDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() - 1)
  return toLocalDate(d)
}

type FormState = {
  sleep_hours: string
  cooked: CookedStatus | ''
  cook_minutes: string
  workout_type: WorkoutType | ''
  workout_minutes: string
  workout_intensity: string
  water_cups: string
  weight_lbs: string
  time_worked_hrs: string
  money_spent: string
  screen_time_hrs: string
  mood: 1 | 2 | 3 | 4 | 5 | null
  notes_slipped: string
  notes_worked: string
}

const emptyForm = (): FormState => ({
  sleep_hours: '', cooked: '', cook_minutes: '', workout_type: '', workout_minutes: '',
  workout_intensity: '', water_cups: '', weight_lbs: '', time_worked_hrs: '',
  money_spent: '', screen_time_hrs: '', mood: null, notes_slipped: '', notes_worked: '',
})

function logToForm(log: DailyLog): FormState {
  return {
    sleep_hours: log.sleep_hours != null ? String(log.sleep_hours) : '',
    cooked: log.cooked ?? '',
    cook_minutes: log.cook_minutes != null ? String(log.cook_minutes) : '',
    workout_type: log.workout_type ?? '',
    workout_minutes: log.workout_minutes != null ? String(log.workout_minutes) : '',
    workout_intensity: log.workout_intensity != null ? String(log.workout_intensity) : '',
    water_cups: log.water_cups != null ? String(log.water_cups) : '',
    weight_lbs: log.weight_lbs != null ? String(log.weight_lbs) : '',
    time_worked_hrs: log.time_worked_hrs != null ? String(log.time_worked_hrs) : '',
    money_spent: log.money_spent != null ? String(log.money_spent) : '',
    screen_time_hrs: log.screen_time_hrs != null ? String(log.screen_time_hrs) : '',
    mood: log.mood,
    notes_slipped: log.notes_slipped ?? '',
    notes_worked: log.notes_worked ?? '',
  }
}

function num(s: string) { const n = parseFloat(s); return isNaN(n) ? null : n }
function int(s: string) { const n = parseInt(s); return isNaN(n) ? null : n }

export default function Today() {
  const { user, profile } = useAuth()
  const today = toLocalDate(new Date())
  const [date, setDate] = useState(today)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [logId, setLogId] = useState<string | null>(null)
  const [foodEntries, setFoodEntries] = useState<FoodEntry[]>([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [copying, setCopying] = useState(false)
  const [foodSheet, setFoodSheet] = useState<null | 'add' | FoodEntry>(null)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const [log, entries] = await Promise.all([
      getDailyLog(user.id, date),
      getFoodEntries(user.id, date),
    ])
    if (log) {
      setForm(logToForm(log))
      setLogId(log.id)
    } else {
      setForm(emptyForm())
      setLogId(null)
    }
    setFoodEntries(entries)
    setLoading(false)
  }, [user, date])

  useEffect(() => { load() }, [load])

  const macroTotals = foodEntries.reduce(
    (acc, e) => ({
      calories: acc.calories + e.calories,
      protein_g: acc.protein_g + e.protein_g,
      carbs_g: acc.carbs_g + e.carbs_g,
      fat_g: acc.fat_g + e.fat_g,
      sugar_g: acc.sugar_g + e.sugar_g,
      fiber_g: acc.fiber_g + e.fiber_g,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, sugar_g: 0, fiber_g: 0 }
  )

  function buildPayload() {
    const sleepHours = num(form.sleep_hours)
    return {
      sleep_hours: sleepHours,
      sleep_hit: sleepHours != null && profile ? sleepHours >= profile.sleep_target - 0.5 : undefined,
      cooked: (form.cooked || undefined) as CookedStatus | undefined,
      cook_minutes: int(form.cook_minutes),
      workout_type: (form.workout_type || undefined) as WorkoutType | undefined,
      workout_minutes: int(form.workout_minutes),
      workout_intensity: int(form.workout_intensity),
      calories: foodEntries.length > 0 ? macroTotals.calories : undefined,
      protein_g: foodEntries.length > 0 ? macroTotals.protein_g : undefined,
      carbs_g: foodEntries.length > 0 ? macroTotals.carbs_g : undefined,
      fat_g: foodEntries.length > 0 ? macroTotals.fat_g : undefined,
      sugar_g: foodEntries.length > 0 ? macroTotals.sugar_g : undefined,
      fiber_g: foodEntries.length > 0 ? macroTotals.fiber_g : undefined,
      water_cups: num(form.water_cups),
      weight_lbs: num(form.weight_lbs),
      time_worked_hrs: num(form.time_worked_hrs),
      money_spent: num(form.money_spent),
      screen_time_hrs: num(form.screen_time_hrs),
      mood: form.mood,
      notes_slipped: form.notes_slipped || undefined,
      notes_worked: form.notes_worked || undefined,
    }
  }

  const liveScore = profile
    ? computeScore(
        {
          ...buildPayload(),
          calories: foodEntries.length > 0 ? macroTotals.calories : undefined,
          protein_g: foodEntries.length > 0 ? macroTotals.protein_g : undefined,
        },
        profile,
        date
      )
    : null

  async function handleSave() {
    if (!user || !profile) return
    setSaving(true)
    const payload = buildPayload()
    const scoreVal = computeScore(payload, profile, date).total
    const savedLog = await upsertDailyLog(user.id, date, { ...payload, score: scoreVal })
    if (savedLog) {
      setLogId(savedLog.id)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
    setSaving(false)
  }

  async function handleDeleteFood(e: React.MouseEvent, id: string) {
    e.stopPropagation()
    await deleteFoodEntry(id)
    setFoodEntries(prev => prev.filter(entry => entry.id !== id))
  }

  async function handleCopyYesterday() {
    if (!user) return
    const yesterday = previousDate(date)
    const message = foodEntries.length > 0
      ? `Today already has ${foodEntries.length} entries. Add yesterday's on top of them?`
      : `Copy yesterday's food log to today?`
    if (!confirm(message)) return
    setCopying(true)
    const copied = await copyFoodEntriesFromDate(user.id, yesterday, date, logId)
    setFoodEntries(prev => [...prev, ...copied])
    setCopying(false)
  }

  const f = form
  const set = (k: keyof FormState) => (v: string | number | null) =>
    setForm(prev => ({ ...prev, [k]: v }))

  const weekend = isWeekend(date)

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 animate-fade-in">
        <span className="font-serif text-base" style={{ color: 'var(--fog)' }}>Loading…</span>
      </div>
    )
  }

  return (
    <div className="space-y-6 stagger-children">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl font-medium" style={{ color: 'var(--ink)' }}>Today</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--fog)' }}>
            {new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {liveScore && <ScoreBadge score={liveScore.total} size="md" />}
          <DateInput value={date} max={today} onChange={setDate} />
        </div>
      </div>

      <section className="card space-y-4">
        <h2 className="section-title">Sleep</h2>
        <div>
          <label className="field-label block mb-1">Hours slept</label>
          <input
            type="number"
            className="field-input"
            step="0.25"
            min="0"
            max="24"
            placeholder={profile ? String(profile.sleep_target) : '8.0'}
            value={f.sleep_hours}
            onChange={e => set('sleep_hours')(e.target.value)}
          />
        </div>
        {f.sleep_hours && profile && (
          <div
            className="text-xs px-2 py-1 rounded inline-block"
            style={{
              background: num(f.sleep_hours)! >= profile.sleep_target - 0.5 ? 'var(--olive-soft)' : 'var(--ember-soft)',
              color: num(f.sleep_hours)! >= profile.sleep_target - 0.5 ? 'var(--olive)' : 'var(--ember)',
            }}
          >
            Target: {profile.sleep_target}h — {num(f.sleep_hours)! >= profile.sleep_target - 0.5 ? 'Hit' : 'Missed'}
          </div>
        )}
      </section>

      {!weekend && (
        <section className="card space-y-4">
          <h2 className="section-title">Cooking</h2>
          <div className="flex gap-2">
            {(['Y', 'N', '-'] as CookedStatus[]).map(v => (
              <button
                key={v}
                type="button"
                onClick={() => set('cooked')(v)}
                className="flex-1 py-2 rounded text-sm font-medium transition-all"
                style={{
                  background: f.cooked === v ? (v === 'Y' ? 'var(--olive)' : v === 'N' ? 'var(--ember)' : 'var(--fog)') : 'var(--bone)',
                  color: f.cooked === v ? 'var(--paper)' : 'var(--fog)',
                  border: `1px solid ${f.cooked === v ? 'transparent' : 'var(--rule)'}`,
                }}
              >
                {v === 'Y' ? 'Cooked' : v === 'N' ? 'Skipped' : 'N/A'}
              </button>
            ))}
          </div>
          {f.cooked === 'Y' && (
            <div>
              <label className="field-label block mb-1">Cook time (min)</label>
              <input
                type="number"
                className="field-input"
                min="0"
                placeholder="e.g. 30"
                value={f.cook_minutes}
                onChange={e => set('cook_minutes')(e.target.value)}
              />
            </div>
          )}
        </section>
      )}

      <section className="card space-y-4">
        <h2 className="section-title">Workout</h2>
        <div>
          <label className="field-label block mb-1">Type</label>
          <select
            className="field-input"
            value={f.workout_type}
            onChange={e => set('workout_type')(e.target.value)}
          >
            <option value="">— select —</option>
            {WORKOUT_TYPES.map(t => (
              <option key={t} value={t}>{t === 'rest' ? 'Rest day' : t}</option>
            ))}
          </select>
        </div>
        {f.workout_type && f.workout_type !== 'rest' && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="field-label block mb-1">Duration (min)</label>
              <input
                type="number"
                className="field-input"
                min="0"
                placeholder="45"
                value={f.workout_minutes}
                onChange={e => set('workout_minutes')(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label block mb-1">Intensity (1–5)</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map(i => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => set('workout_intensity')(String(i))}
                    className="flex-1 py-1.5 rounded text-sm font-mono transition-all"
                    style={{
                      background: int(f.workout_intensity) === i ? 'var(--indigo)' : 'var(--bone)',
                      color: int(f.workout_intensity) === i ? 'var(--paper)' : 'var(--fog)',
                      border: `1px solid ${int(f.workout_intensity) === i ? 'transparent' : 'var(--rule)'}`,
                    }}
                  >
                    {i}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="section-title">Food Log</h2>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-ghost text-xs px-3 py-1.5"
              onClick={handleCopyYesterday}
              disabled={copying}
              title="Copy all food entries from yesterday"
            >
              {copying ? 'Copying…' : 'Copy yesterday'}
            </button>
            <button
              type="button"
              className="btn-primary text-xs px-3 py-1.5"
              onClick={() => setFoodSheet('add')}
            >
              + Add food
            </button>
          </div>
        </div>

        {foodEntries.length > 0 ? (
          <div className="space-y-1">
            {foodEntries.map(e => (
              <div
                key={e.id}
                onClick={() => setFoodSheet(e)}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded text-sm cursor-pointer hover:opacity-80 transition-opacity animate-fade-in"
                style={{ background: 'var(--mist)' }}
                title="Click to edit"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate" style={{ color: 'var(--ink)' }}>{e.food_name}</div>
                  <div className="text-xs font-mono" style={{ color: 'var(--fog)' }}>
                    {e.serving_quantity} × {e.serving_unit ?? '—'} · {Math.round(e.calories)}kcal · {Math.round(e.protein_g)}g P · {Math.round(e.carbs_g)}g C · {Math.round(e.fat_g)}g F
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(ev) => handleDeleteFood(ev, e.id)}
                  className="text-xs px-1.5 py-1 rounded flex-shrink-0"
                  style={{ color: 'var(--fog)', border: '1px solid var(--rule)' }}
                  title="Delete"
                >
                  ✕
                </button>
              </div>
            ))}

            <div
              className="grid grid-cols-3 gap-2 text-center text-xs pt-3 mt-2 border-t"
              style={{ borderColor: 'var(--rule)' }}
            >
              {[
                { label: 'Calories', val: Math.round(macroTotals.calories), target: profile?.calorie_target },
                { label: 'Protein', val: Math.round(macroTotals.protein_g) + 'g', target: profile ? profile.protein_target + 'g' : null },
                { label: 'Carbs', val: Math.round(macroTotals.carbs_g) + 'g', target: profile ? profile.carbs_target + 'g' : null },
                { label: 'Fat', val: Math.round(macroTotals.fat_g) + 'g', target: profile ? profile.fat_target + 'g' : null },
                { label: 'Sugar', val: Math.round(macroTotals.sugar_g) + 'g', target: profile ? '≤' + profile.sugar_max + 'g' : null },
                { label: 'Fiber', val: Math.round(macroTotals.fiber_g) + 'g', target: profile ? '≥' + profile.fiber_min + 'g' : null },
              ].map(item => (
                <div key={item.label} className="space-y-0.5">
                  <div className="font-mono font-medium text-sm" style={{ color: 'var(--ink)' }}>{item.val}</div>
                  <div style={{ color: 'var(--fog)' }}>{item.label}</div>
                  {item.target && (
                    <div className="text-[9px]" style={{ color: 'var(--fog)' }}>target: {item.target}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--fog)' }}>
            No food logged yet today.
          </p>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Water & Weight</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="field-label block mb-1">
              Water (cups) {profile && <span style={{ color: 'var(--fog)' }}>/ {profile.water_target}</span>}
            </label>
            <input
              type="number"
              className="field-input"
              step="0.5"
              min="0"
              placeholder={profile ? String(profile.water_target) : '16'}
              value={f.water_cups}
              onChange={e => set('water_cups')(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label block mb-1">
              Weight (lbs) {profile && <span style={{ color: 'var(--fog)' }}>goal: {profile.weight_goal}</span>}
            </label>
            <input
              type="number"
              className="field-input"
              step="0.1"
              min="0"
              placeholder={profile ? String(profile.weight_goal) : '180'}
              value={f.weight_lbs}
              onChange={e => set('weight_lbs')(e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Work · Money · Screen</h2>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="field-label block mb-1">Work hrs</label>
            <input
              type="number"
              className="field-input"
              step="0.25"
              min="0"
              placeholder={profile ? String(profile.focus_hours) : '8'}
              value={f.time_worked_hrs}
              onChange={e => set('time_worked_hrs')(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label block mb-1">$ spent</label>
            <input
              type="number"
              className="field-input"
              step="0.01"
              min="0"
              placeholder="0"
              value={f.money_spent}
              onChange={e => set('money_spent')(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label block mb-1">Screen hrs</label>
            <input
              type="number"
              className="field-input"
              step="0.25"
              min="0"
              placeholder={profile ? String(profile.screen_limit) : '2'}
              value={f.screen_time_hrs}
              onChange={e => set('screen_time_hrs')(e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Mood</h2>
        <MoodPicker value={f.mood} onChange={v => set('mood')(v)} />
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Notes</h2>
        <div>
          <label className="field-label block mb-1">What slipped?</label>
          <textarea
            className="field-input-text min-h-[72px] resize-none"
            placeholder="Anything you'd do differently…"
            value={f.notes_slipped}
            onChange={e => set('notes_slipped')(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label block mb-1">What worked?</label>
          <textarea
            className="field-input-text min-h-[72px] resize-none"
            placeholder="Wins, habits that held…"
            value={f.notes_worked}
            onChange={e => set('notes_worked')(e.target.value)}
          />
        </div>
      </section>

      <button
        type="button"
        className="btn-primary w-full text-base py-3"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? 'Saving…' : saved ? 'Saved' : 'Save day'}
      </button>

      {foodSheet !== null && user && (
        <AddFoodSheet
          userId={user.id}
          logId={logId}
          date={date}
          editing={foodSheet === 'add' ? null : foodSheet}
          onAdded={entry => setFoodEntries(prev => [...prev, entry])}
          onUpdated={updated =>
            setFoodEntries(prev => prev.map(e => (e.id === updated.id ? updated : e)))
          }
          onClose={() => setFoodSheet(null)}
        />
      )}
    </div>
  )
}
