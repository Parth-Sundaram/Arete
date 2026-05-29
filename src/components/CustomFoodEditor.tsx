import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { createCustomFood, updateCustomFood } from '@/lib/api'
import type { CustomFood, CustomFoodServingSize, USDASearchResult } from '@/types'
import Modal from './Modal'
import USDAPicker from './USDAPicker'

interface Props {
  food: CustomFood | null
  onClose: () => void
  onSaved: () => void
}

type FormState = {
  name: string
  brand: string
  calories_100g: string
  protein_100g: string
  carbs_100g: string
  fat_100g: string
  sugar_100g: string
  fiber_100g: string
  notes: string
  serving_sizes: CustomFoodServingSize[]
}

const emptyForm = (): FormState => ({
  name: '',
  brand: '',
  calories_100g: '',
  protein_100g: '',
  carbs_100g: '',
  fat_100g: '',
  sugar_100g: '',
  fiber_100g: '',
  notes: '',
  serving_sizes: [{ label: '100g', grams: 100 }],
})

function num(s: string): number { const n = parseFloat(s); return isNaN(n) ? 0 : n }

export default function CustomFoodEditor({ food, onClose, onSaved }: Props) {
  const { user } = useAuth()
  const [form, setForm] = useState<FormState>(() =>
    food
      ? {
          name: food.name,
          brand: food.brand ?? '',
          calories_100g: String(food.calories_100g),
          protein_100g: String(food.protein_100g),
          carbs_100g: String(food.carbs_100g),
          fat_100g: String(food.fat_100g),
          sugar_100g: String(food.sugar_100g),
          fiber_100g: String(food.fiber_100g),
          notes: food.notes ?? '',
          serving_sizes: food.serving_sizes.length > 0
            ? food.serving_sizes
            : [{ label: '100g', grams: 100 }],
        }
      : emptyForm()
  )
  const [showLookup, setShowLookup] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof FormState>(k: K) => (v: FormState[K]) =>
    setForm(prev => ({ ...prev, [k]: v }))

  function addServing() {
    setForm(prev => ({
      ...prev,
      serving_sizes: [...prev.serving_sizes, { label: '', grams: 0 }],
    }))
  }

  function updateServing(i: number, patch: Partial<CustomFoodServingSize>) {
    setForm(prev => ({
      ...prev,
      serving_sizes: prev.serving_sizes.map((s, idx) => (idx === i ? { ...s, ...patch } : s)),
    }))
  }

  function removeServing(i: number) {
    setForm(prev => ({
      ...prev,
      serving_sizes: prev.serving_sizes.filter((_, idx) => idx !== i),
    }))
  }

  function applyUSDALookup(r: USDASearchResult) {
    setForm(prev => ({
      ...prev,
      // Only fill name/brand if empty — don't overwrite user input
      name: prev.name || r.name,
      brand: prev.brand || r.brand || '',
      calories_100g: String(Math.round(r.calories_100g * 10) / 10),
      protein_100g: String(Math.round(r.protein_100g * 10) / 10),
      carbs_100g: String(Math.round(r.carbs_100g * 10) / 10),
      fat_100g: String(Math.round(r.fat_100g * 10) / 10),
      sugar_100g: String(Math.round(r.sugar_100g * 10) / 10),
      fiber_100g: String(Math.round(r.fiber_100g * 10) / 10),
      // Merge USDA serving sizes with whatever we have, keeping uniques by label
      serving_sizes: mergeServings(prev.serving_sizes, r.serving_sizes),
    }))
    setShowLookup(false)
  }

  async function handleSave() {
    if (!user) return
    if (!form.name.trim()) {
      setError('Name is required.')
      return
    }
    if (form.serving_sizes.length === 0) {
      setError('At least one serving size is required.')
      return
    }
    if (form.serving_sizes.some(s => !s.label.trim() || s.grams <= 0)) {
      setError('Every serving size needs a label and grams > 0.')
      return
    }

    setError(null)
    setSaving(true)

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim() || null,
      calories_100g: num(form.calories_100g),
      protein_100g: num(form.protein_100g),
      carbs_100g: num(form.carbs_100g),
      fat_100g: num(form.fat_100g),
      sugar_100g: num(form.sugar_100g),
      fiber_100g: num(form.fiber_100g),
      serving_sizes: form.serving_sizes,
      notes: form.notes.trim() || null,
    }

    const result = food
      ? await updateCustomFood(food.id, payload)
      : await createCustomFood(user.id, payload)

    setSaving(false)
    if (result) {
      onSaved()
    } else {
      setError('Could not save. Try again.')
    }
  }

  return (
    <Modal
      title={food ? 'Edit custom food' : 'New custom food'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Lookup helper */}
        {!showLookup ? (
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => setShowLookup(true)}
          >
            Lookup macros from USDA…
          </button>
        ) : (
          <div className="card space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: 'var(--fog)' }}>
                Pick a USDA result to autofill macros + serving sizes
              </span>
              <button
                type="button"
                className="text-xs"
                style={{ color: 'var(--fog)' }}
                onClick={() => setShowLookup(false)}
              >
                cancel
              </button>
            </div>
            <USDAPicker onPick={applyUSDALookup} autoFocus />
          </div>
        )}

        {/* Identity */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label block mb-1">Name *</label>
            <input
              type="text"
              className="field-input-text"
              value={form.name}
              onChange={e => set('name')(e.target.value)}
              placeholder="e.g. Mom's granola"
            />
          </div>
          <div>
            <label className="field-label block mb-1">Brand</label>
            <input
              type="text"
              className="field-input-text"
              value={form.brand}
              onChange={e => set('brand')(e.target.value)}
              placeholder="optional"
            />
          </div>
        </div>

        {/* Macros per 100g */}
        <div>
          <h3 className="section-title mb-3">Macros per 100g</h3>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'calories_100g', label: 'Calories' },
              { id: 'protein_100g', label: 'Protein (g)' },
              { id: 'carbs_100g', label: 'Carbs (g)' },
              { id: 'fat_100g', label: 'Fat (g)' },
              { id: 'sugar_100g', label: 'Sugar (g)' },
              { id: 'fiber_100g', label: 'Fiber (g)' },
            ].map(field => (
              <div key={field.id}>
                <label className="field-label block mb-1">{field.label}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  className="field-input"
                  value={form[field.id as keyof FormState] as string}
                  onChange={e => setForm(prev => ({ ...prev, [field.id]: e.target.value }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Serving sizes */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="section-title">Serving sizes</h3>
            <button type="button" className="btn-ghost text-xs px-3 py-1" onClick={addServing}>
              + Add serving
            </button>
          </div>
          <div className="space-y-2">
            {form.serving_sizes.map((s, i) => (
              <div key={i} className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="field-label block mb-1 text-[10px]">Label</label>
                  <input
                    type="text"
                    className="field-input-text"
                    value={s.label}
                    onChange={e => updateServing(i, { label: e.target.value })}
                    placeholder="e.g. 1 cup, 1 tbsp"
                  />
                </div>
                <div className="w-24">
                  <label className="field-label block mb-1 text-[10px]">Grams</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="field-input"
                    value={s.grams || ''}
                    onChange={e => updateServing(i, { grams: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <button
                  type="button"
                  className="btn-ghost text-xs px-2 py-2"
                  onClick={() => removeServing(i)}
                  disabled={form.serving_sizes.length === 1}
                  style={{ opacity: form.serving_sizes.length === 1 ? 0.4 : 1 }}
                  title={form.serving_sizes.length === 1 ? 'At least one serving required' : 'Remove'}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="field-label block mb-1">Notes</label>
          <textarea
            className="field-input-text min-h-[60px] resize-none"
            placeholder="optional"
            value={form.notes}
            onChange={e => set('notes')(e.target.value)}
          />
        </div>

        {error && (
          <div
            className="text-xs px-3 py-2 rounded"
            style={{ background: 'var(--ember-soft)', color: 'var(--ember)' }}
          >
            {error}
          </div>
        )}
      </div>
    </Modal>
  )
}

function mergeServings(
  existing: CustomFoodServingSize[],
  incoming: CustomFoodServingSize[]
): CustomFoodServingSize[] {
  const seen = new Set(existing.map(s => s.label.toLowerCase()))
  const out = [...existing]
  for (const s of incoming) {
    if (!seen.has(s.label.toLowerCase())) {
      out.push(s)
      seen.add(s.label.toLowerCase())
    }
  }
  return out
}
