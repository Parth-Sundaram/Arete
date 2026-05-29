import { useState, useRef, useCallback } from 'react'
import { searchOpenFoodFacts, type OFFSearchResult } from '@/lib/api'
import type { FoodEntry } from '@/types'


const SERVING_OPTIONS = [
  { label: '100g', grams: 100 },
  { label: '1 serving', grams: null }, // uses product serving_quantity
  { label: '1 cup', grams: 240 },
  { label: '1 tbsp', grams: 15 },
  { label: '1 tsp', grams: 5 },
  { label: '1 oz', grams: 28.35 },
  { label: '1 lb', grams: 453.6 },
  { label: '1 piece', grams: null },
  { label: 'Custom g', grams: null },
]

interface Props {
  userId: string
  logId: string | null
  date: string
  onAdded: (entry: FoodEntry) => void
}

interface PendingFood {
  result: OFFSearchResult
  servingLabel: string
  servingGrams: number
  qty: number
}

function macroScale(val100g: number, grams: number): number {
  return Math.round((val100g * grams) / 100 * 10) / 10
}

export default function FoodSearch({ userId, logId, date, onAdded }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<OFFSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [pending, setPending] = useState<PendingFood | null>(null)
  const [customGrams, setCustomGrams] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const search = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return }
    setSearching(true)
    const res = await searchOpenFoodFacts(q)
    setResults(res)
    setSearching(false)
  }, [])

  function handleInput(val: string) {
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(val), 600)
  }

  function pickResult(r: OFFSearchResult) {
    const defaultGrams = r.serving_quantity_g ?? 100
    setPending({
      result: r,
      servingLabel: r.serving_quantity_g ? '1 serving' : '100g',
      servingGrams: defaultGrams,
      qty: 1,
    })
    setResults([])
    setQuery('')
  }

  function handleServingChange(label: string) {
    if (!pending) return
    const opt = SERVING_OPTIONS.find(o => o.label === label)
    if (!opt) return
    let grams = opt.grams ?? pending.result.serving_quantity_g ?? 100
    if (label === 'Custom g') grams = parseFloat(customGrams) || 100
    if (label === '1 piece') grams = pending.result.serving_quantity_g ?? 100
    setPending({ ...pending, servingLabel: label, servingGrams: grams })
  }

  function effectiveGrams(): number {
    if (pending?.servingLabel === 'Custom g') return parseFloat(customGrams) || 0
    return (pending?.servingGrams ?? 100) * (pending?.qty ?? 1)
  }

  async function handleAdd() {
    if (!pending) return
    const grams = effectiveGrams()
    const r = pending.result
    const entry: Omit<FoodEntry, 'id' | 'created_at'> = {
      user_id: userId,
      daily_log_id: logId,
      date,
      food_name: r.name,
      calories: macroScale(r.calories_100g, grams),
      protein_g: macroScale(r.protein_100g, grams),
      carbs_g: macroScale(r.carbs_100g, grams),
      fat_g: macroScale(r.fat_100g, grams),
      sugar_g: macroScale(r.sugar_100g, grams),
      fiber_g: macroScale(r.fiber_100g, grams),
      serving_unit: pending.servingLabel,
      serving_quantity: pending.qty,
      grams_equivalent: grams,
      source: 'open_food_facts',
    }
    // import addFoodEntry dynamically to avoid circular
    const { addFoodEntry } = await import('@/lib/api')
    const saved = await addFoodEntry(entry)
    if (saved) {
      onAdded(saved)
      setPending(null)
      setCustomGrams('')
    }
  }

  const eg = effectiveGrams()

  return (
    <div className="space-y-3">
      {/* Search input */}
      <div className="relative">
        <input
          type="text"
          className="field-input pr-8"
          placeholder="Search food…"
          value={query}
          onChange={e => handleInput(e.target.value)}
        />
        {searching && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--fog)' }}>
            …
          </span>
        )}
      </div>

      {/* Results dropdown */}
      {results.length > 0 && (
        <div
          className="border rounded-lg overflow-hidden"
          style={{ borderColor: 'var(--rule)', background: 'var(--bone)' }}
        >
          {results.slice(0, 10).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => pickResult(r)}
              className="w-full text-left px-3 py-2.5 flex justify-between items-center gap-2 hover:bg-ember-soft/30 transition-colors border-b last:border-b-0"
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="min-w-0">
                <div className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>{r.name}</div>
                {r.brand && <div className="text-xs truncate" style={{ color: 'var(--fog)' }}>{r.brand}</div>}
              </div>
              <div className="text-xs font-mono whitespace-nowrap" style={{ color: 'var(--fog)' }}>
                {r.calories_100g} kcal/100g
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Serving picker */}
      {pending && (
        <div
          className="border rounded-lg p-4 space-y-3"
          style={{ borderColor: 'var(--ember)', background: 'var(--bone)' }}
        >
          <div className="flex justify-between items-start">
            <div>
              <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>{pending.result.name}</div>
              {pending.result.brand && (
                <div className="text-xs" style={{ color: 'var(--fog)' }}>{pending.result.brand}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="text-xs px-2 py-1 rounded"
              style={{ color: 'var(--fog)', border: '1px solid var(--rule)' }}
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="field-label block mb-1">Serving</label>
              <select
                className="field-input"
                value={pending.servingLabel}
                onChange={e => handleServingChange(e.target.value)}
              >
                {SERVING_OPTIONS.map(o => (
                  <option key={o.label} value={o.label}>{o.label}</option>
                ))}
              </select>
            </div>
            {pending.servingLabel === 'Custom g' ? (
              <div>
                <label className="field-label block mb-1">Grams</label>
                <input
                  type="number"
                  className="field-input"
                  value={customGrams}
                  onChange={e => setCustomGrams(e.target.value)}
                  placeholder="e.g. 150"
                />
              </div>
            ) : (
              <div>
                <label className="field-label block mb-1">Qty</label>
                <input
                  type="number"
                  className="field-input"
                  min="0.25"
                  step="0.25"
                  value={pending.qty}
                  onChange={e => setPending({ ...pending, qty: parseFloat(e.target.value) || 1 })}
                />
              </div>
            )}
          </div>

          {eg > 0 && (
            <div
              className="grid grid-cols-4 gap-2 text-center text-xs py-2 rounded"
              style={{ background: 'var(--mist)' }}
            >
              {[
                { label: 'kcal', val: macroScale(pending.result.calories_100g, eg) },
                { label: 'prot', val: macroScale(pending.result.protein_100g, eg) + 'g' },
                { label: 'carbs', val: macroScale(pending.result.carbs_100g, eg) + 'g' },
                { label: 'fat', val: macroScale(pending.result.fat_100g, eg) + 'g' },
              ].map(item => (
                <div key={item.label}>
                  <div className="font-mono font-medium" style={{ color: 'var(--ink)' }}>{item.val}</div>
                  <div style={{ color: 'var(--fog)' }}>{item.label}</div>
                </div>
              ))}
            </div>
          )}

          <button type="button" className="btn-primary w-full" onClick={handleAdd}>
            Add to log
          </button>
        </div>
      )}
    </div>
  )
}
