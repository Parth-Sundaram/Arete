import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { updateProfile, exportLogsCSV } from '@/lib/api'
import type { Profile } from '@/types'

const SETTINGS_CONFIG: { title: string; fields: { id: keyof Profile; label: string; placeholder: string; step?: string }[] }[] = [
  {
    title: 'Recovery & Health',
    fields: [
      { id: 'sleep_target', label: 'Sleep target (hrs)', placeholder: '8', step: '0.25' },
      { id: 'water_target', label: 'Water target (cups)', placeholder: '12', step: '1' },
      { id: 'weight_goal', label: 'Weight goal (lbs)', placeholder: '175', step: '0.1' },
    ],
  },
  {
    title: 'Nutrition Targets',
    fields: [
      { id: 'calorie_target', label: 'Calories', placeholder: '2200', step: '10' },
      { id: 'protein_target', label: 'Protein (g)', placeholder: '160', step: '5' },
      { id: 'carbs_target', label: 'Carbs (g)', placeholder: '220', step: '5' },
      { id: 'fat_target', label: 'Fat (g)', placeholder: '70', step: '5' },
      { id: 'sugar_max', label: 'Sugar max (g)', placeholder: '45', step: '5' },
      { id: 'fiber_min', label: 'Fiber min (g)', placeholder: '38', step: '1' },
    ],
  },
  {
    title: 'Habits',
    fields: [
      { id: 'workout_sessions', label: 'Workout sessions / wk', placeholder: '5', step: '1' },
      { id: 'cooking_sessions', label: 'Cooking sessions / wk', placeholder: '6', step: '1' },
      { id: 'focus_hours', label: 'Focus hours / day', placeholder: '6', step: '0.5' },
    ],
  },
  {
    title: 'Lifestyle',
    fields: [
      { id: 'screen_limit', label: 'Screen time limit (hrs)', placeholder: '2', step: '0.25' },
      { id: 'weekly_budget', label: 'Weekly budget ($)', placeholder: '120', step: '5' },
    ],
  },
]

type FormState = Record<string, string>

function profileToForm(p: Profile): FormState {
  const out: FormState = {}
  for (const section of SETTINGS_CONFIG) {
    for (const f of section.fields) {
      const v = p[f.id]
      out[f.id as string] = v == null ? '' : String(v)
    }
  }
  return out
}

function formToUpdates(form: FormState): Partial<Profile> {
  const out: Partial<Profile> = {}
  for (const section of SETTINGS_CONFIG) {
    for (const f of section.fields) {
      const raw = form[f.id as string]
      if (raw === '' || raw == null) continue
      const n = parseFloat(raw)
      if (!isNaN(n)) {
        // Cast — we know all settings fields are numeric on Profile
        ;(out as Record<string, number>)[f.id as string] = n
      }
    }
  }
  return out
}

export default function Settings() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const [form, setForm] = useState<FormState>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (profile) setForm(profileToForm(profile))
  }, [profile])

  function handleChange(id: string, value: string) {
    setForm(prev => ({ ...prev, [id]: value }))
  }

  async function handleSave() {
    if (!user) return
    setSaving(true)
    setMessage(null)
    const updates = formToUpdates(form)
    const result = await updateProfile(user.id, updates)
    if (result) {
      await refreshProfile()
      setMessage({ kind: 'ok', text: 'Saved.' })
    } else {
      setMessage({ kind: 'err', text: 'Could not save. Check your connection and try again.' })
    }
    setSaving(false)
    setTimeout(() => setMessage(null), 3000)
  }

  async function handleExport() {
    if (!user) return
    await exportLogsCSV(user.id)
  }

  async function handleSignOut() {
    if (!confirm('Sign out?')) return
    await signOut()
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="font-serif text-base" style={{ color: 'var(--fog)' }}>Loading…</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif text-2xl font-medium" style={{ color: 'var(--ink)' }}>Settings</h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--fog)' }}>
          Targets and preferences. Saved to your account.
        </p>
      </div>

      {/* Targets */}
      {SETTINGS_CONFIG.map(section => (
        <section key={section.title} className="card space-y-4">
          <h2 className="section-title">{section.title}</h2>
          <div className="grid grid-cols-2 gap-3">
            {section.fields.map(field => (
              <div key={field.id as string}>
                <label className="field-label block mb-1">{field.label}</label>
                <input
                  type="number"
                  step={field.step ?? 'any'}
                  min="0"
                  className="field-input"
                  placeholder={field.placeholder}
                  value={form[field.id as string] ?? ''}
                  onChange={e => handleChange(field.id as string, e.target.value)}
                />
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Save */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn-primary"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {message && (
          <span
            className="text-xs px-3 py-2 rounded"
            style={{
              background: message.kind === 'ok' ? 'var(--olive-soft)' : 'var(--ember-soft)',
              color: message.kind === 'ok' ? 'var(--olive)' : 'var(--ember)',
            }}
          >
            {message.text}
          </span>
        )}
      </div>

      {/* Account */}
      <section className="card space-y-4">
        <h2 className="section-title">Account</h2>
        <div className="text-xs" style={{ color: 'var(--fog)' }}>
          Signed in as <span style={{ color: 'var(--ink)' }}>{user?.email ?? '—'}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={handleExport}>
            Export logs (CSV)
          </button>
          <button type="button" className="btn-danger" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </section>
    </div>
  )
}
