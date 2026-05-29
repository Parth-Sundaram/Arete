import { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  searchUSDA,
  getUSDAFood,
  listCustomFoods,
  listCustomRecipes,
  getCustomFood,
  getCustomRecipe,
  getRecentFoods,
  addFoodEntry,
  updateFoodEntry,
  computeRecipePer100g,
} from '@/lib/api'
import type {
  CustomFood,
  CustomFoodServingSize,
  CustomRecipe,
  USDASearchResult,
  USDAFood,
  FoodEntry,
  FoodSource,
} from '@/types'
import { RecentFood  } from '@/lib/api'
import Modal from './Modal'

interface Props {
  userId: string
  logId: string | null
  date: string
  // Add mode: callback after successful insert
  onAdded?: (entry: FoodEntry) => void
  // Edit mode: pass an existing entry; callback fires after successful update
  editing?: FoodEntry | null
  onUpdated?: (entry: FoodEntry) => void
  onClose: () => void
}

type Tab = 'all' | 'custom' | 'recent'

interface PickableFood {
  name: string
  brand: string | null
  source: FoodSource
  usda_fdc_id: number | null
  custom_food_id: string | null
  custom_recipe_id: string | null

  calories_100g: number
  protein_100g: number
  carbs_100g: number
  fat_100g: number
  sugar_100g: number
  fiber_100g: number

  serving_sizes: CustomFoodServingSize[]
  default_serving_label?: string
  default_serving_quantity?: number
}

function num(v: string | number): number {
  const n = typeof v === 'number' ? v : parseFloat(v)
  return isNaN(n) ? 0 : n
}

function buildFallbackPickable(
  e: FoodEntry,
  per100g: {
    calories_100g: number
    protein_100g: number
    carbs_100g: number
    fat_100g: number
    sugar_100g: number
    fiber_100g: number
  }
): PickableFood {
  return {
    name: e.food_name,
    brand: null,
    source: e.source,
    usda_fdc_id: e.usda_fdc_id,
    custom_food_id: e.custom_food_id,
    custom_recipe_id: e.custom_recipe_id,
    ...per100g,
    serving_sizes: [{ label: '100g', grams: 100 }],
  }
}

export default function AddFoodSheet({
  userId,
  logId,
  date,
  onAdded,
  editing,
  onUpdated,
  onClose,
}: Props) {
  const { user } = useAuth()
  const isEdit = editing != null

  const [tab, setTab] = useState<Tab>('all')
  const [picked, setPicked] = useState<PickableFood | null>(null)
  const [hydratingEdit, setHydratingEdit] = useState(isEdit)

  const [usdaQuery, setUsdaQuery] = useState('')
  const [usdaResults, setUsdaResults] = useState<USDASearchResult[]>([])
  const [usdaSearching, setUsdaSearching] = useState(false)
  const [usdaHighlight, setUsdaHighlight] = useState(0)
  const usdaDebounce = useRef<ReturnType<typeof setTimeout> | null>(null)
  const usdaReqId = useRef(0)

  const [customFoods, setCustomFoods] = useState<CustomFood[]>([])
  const [customRecipes, setCustomRecipes] = useState<CustomRecipe[]>([])
  const [customQuery, setCustomQuery] = useState('')

  const [recents, setRecents] = useState<RecentFood[]>([])
  const [recentsLoaded, setRecentsLoaded] = useState(false)

  // Preload custom + recents
  useEffect(() => {
    if (!user) return
    Promise.all([listCustomFoods(user.id), listCustomRecipes(user.id), getRecentFoods(user.id)])
      .then(([cf, cr, rec]) => {
        setCustomFoods(cf)
        setCustomRecipes(cr)
        setRecents(rec)
        setRecentsLoaded(true)
      })
  }, [user])

  // In edit mode: hydrate `picked` from the entry, restoring full serving list
  useEffect(() => {
    if (!isEdit || !editing) return
    let cancelled = false

    async function hydrate() {
      if (!editing) return
      const e = editing
      let pf: PickableFood

      const g = e.grams_equivalent && e.grams_equivalent > 0 ? e.grams_equivalent : 100
      const factor = 100 / g
      const fallback100g = {
        calories_100g: e.calories * factor,
        protein_100g: e.protein_g * factor,
        carbs_100g: e.carbs_g * factor,
        fat_100g: e.fat_g * factor,
        sugar_100g: e.sugar_g * factor,
        fiber_100g: e.fiber_g * factor,
      }

      if (e.usda_fdc_id != null) {
        const usda = await getUSDAFood(e.usda_fdc_id)
        if (cancelled) return
        if (usda) {
          pf = {
            name: e.food_name,
            brand: usda.brand,
            source: 'usda',
            usda_fdc_id: usda.fdc_id,
            custom_food_id: null,
            custom_recipe_id: null,
            calories_100g: usda.calories_100g,
            protein_100g: usda.protein_100g,
            carbs_100g: usda.carbs_100g,
            fat_100g: usda.fat_100g,
            sugar_100g: usda.sugar_100g,
            fiber_100g: usda.fiber_100g,
            serving_sizes: usda.serving_sizes.length > 0 ? usda.serving_sizes : [{ label: '100g', grams: 100 }],
          }
        } else {
          pf = buildFallbackPickable(e, fallback100g)
        }
      } else if (e.custom_food_id != null) {
        const cf = await getCustomFood(e.custom_food_id)
        if (cancelled) return
        if (cf) {
          pf = {
            name: e.food_name,
            brand: cf.brand,
            source: 'custom_food',
            usda_fdc_id: null,
            custom_food_id: cf.id,
            custom_recipe_id: null,
            calories_100g: cf.calories_100g,
            protein_100g: cf.protein_100g,
            carbs_100g: cf.carbs_100g,
            fat_100g: cf.fat_100g,
            sugar_100g: cf.sugar_100g,
            fiber_100g: cf.fiber_100g,
            serving_sizes: cf.serving_sizes.length > 0 ? cf.serving_sizes : [{ label: '100g', grams: 100 }],
          }
        } else {
          pf = buildFallbackPickable(e, fallback100g)
        }
      } else if (e.custom_recipe_id != null) {
        const cr = await getCustomRecipe(e.custom_recipe_id)
        if (cancelled) return
        if (cr) {
          const per100 = computeRecipePer100g(cr)
          const servings: CustomFoodServingSize[] = []
          if (cr.portion_mode === 'servings' && cr.servings_yield && cr.servings_yield > 0) {
            const gramsPerServing = per100.reference_grams / cr.servings_yield
            servings.push({ label: '1 serving', grams: gramsPerServing })
            servings.push({ label: '1/2 serving', grams: gramsPerServing / 2 })
          }
          servings.push({ label: '100g', grams: 100 })
          if (cr.portion_mode === 'weight') {
            servings.unshift({ label: '50g', grams: 50 })
          }
          pf = {
            name: e.food_name,
            brand: null,
            source: 'custom_recipe',
            usda_fdc_id: null,
            custom_food_id: null,
            custom_recipe_id: cr.id,
            calories_100g: per100.calories_100g,
            protein_100g: per100.protein_100g,
            carbs_100g: per100.carbs_100g,
            fat_100g: per100.fat_100g,
            sugar_100g: per100.sugar_100g,
            fiber_100g: per100.fiber_100g,
            serving_sizes: servings,
          }
        } else {
          pf = buildFallbackPickable(e, fallback100g)
        }
      } else {
        pf = buildFallbackPickable(e, fallback100g)
      }

      // Always make sure the saved serving label is selectable
      if (e.serving_unit && !pf.serving_sizes.some(s => s.label === e.serving_unit)) {
        const gramsPerUnit = e.serving_quantity > 0 ? g / e.serving_quantity : g
        pf.serving_sizes.unshift({ label: e.serving_unit, grams: gramsPerUnit })
      }

      pf.default_serving_label = e.serving_unit ?? pf.serving_sizes[0]?.label
      pf.default_serving_quantity = e.serving_quantity

      if (!cancelled) {
        setPicked(pf)
        setHydratingEdit(false)
      }
    }

    hydrate()
    return () => { cancelled = true }
  }, [isEdit, editing])

  // Auto-pick recent tab if applicable (add mode only)
  useEffect(() => {
    if (isEdit) return
    if (recentsLoaded && recents.length > 0) {
      setTab('recent')
    }
  }, [isEdit, recentsLoaded, recents.length])

  const runUSDASearch = useCallback(async (q: string) => {
    const myId = ++usdaReqId.current
    if (!q.trim()) {
      setUsdaResults([])
      setUsdaSearching(false)
      return
    }
    setUsdaSearching(true)
    const res = await searchUSDA(q)
    if (myId === usdaReqId.current) {
      setUsdaResults(res)
      setUsdaHighlight(0)
      setUsdaSearching(false)
    }
  }, [])

  function handleUsdaInput(v: string) {
    setUsdaQuery(v)
    if (usdaDebounce.current) clearTimeout(usdaDebounce.current)
    usdaDebounce.current = setTimeout(() => runUSDASearch(v), 350)
  }

  function pickUSDA(r: USDASearchResult | USDAFood) {
    setPicked({
      name: r.name,
      brand: r.brand,
      source: 'usda',
      usda_fdc_id: r.fdc_id,
      custom_food_id: null,
      custom_recipe_id: null,
      calories_100g: r.calories_100g,
      protein_100g: r.protein_100g,
      carbs_100g: r.carbs_100g,
      fat_100g: r.fat_100g,
      sugar_100g: r.sugar_100g,
      fiber_100g: r.fiber_100g,
      serving_sizes: r.serving_sizes.length > 0 ? r.serving_sizes : [{ label: '100g', grams: 100 }],
    })
  }

  function pickCustomFood(cf: CustomFood) {
    setPicked({
      name: cf.name,
      brand: cf.brand,
      source: 'custom_food',
      usda_fdc_id: null,
      custom_food_id: cf.id,
      custom_recipe_id: null,
      calories_100g: cf.calories_100g,
      protein_100g: cf.protein_100g,
      carbs_100g: cf.carbs_100g,
      fat_100g: cf.fat_100g,
      sugar_100g: cf.sugar_100g,
      fiber_100g: cf.fiber_100g,
      serving_sizes: cf.serving_sizes.length > 0 ? cf.serving_sizes : [{ label: '100g', grams: 100 }],
    })
  }

  function pickCustomRecipe(cr: CustomRecipe) {
    const per100 = computeRecipePer100g(cr)
    const servings: CustomFoodServingSize[] = []
    if (cr.portion_mode === 'servings' && cr.servings_yield && cr.servings_yield > 0) {
      const gramsPerServing = per100.reference_grams / cr.servings_yield
      servings.push({ label: '1 serving', grams: gramsPerServing })
      servings.push({ label: '1/2 serving', grams: gramsPerServing / 2 })
    }
    servings.push({ label: '100g', grams: 100 })
    if (cr.portion_mode === 'weight') {
      servings.unshift({ label: '50g', grams: 50 })
    }
    setPicked({
      name: cr.name,
      brand: null,
      source: 'custom_recipe',
      usda_fdc_id: null,
      custom_food_id: null,
      custom_recipe_id: cr.id,
      calories_100g: per100.calories_100g,
      protein_100g: per100.protein_100g,
      carbs_100g: per100.carbs_100g,
      fat_100g: per100.fat_100g,
      sugar_100g: per100.sugar_100g,
      fiber_100g: per100.fiber_100g,
      serving_sizes: servings,
    })
  }

  function pickRecent(r: RecentFood) {
    const servings: CustomFoodServingSize[] = [{ label: '100g', grams: 100 }]
    if (r.serving_unit && r.grams_equivalent && r.grams_equivalent > 0 && r.serving_quantity > 0) {
      const gramsPerUnit = r.grams_equivalent / r.serving_quantity
      servings.unshift({ label: r.serving_unit, grams: gramsPerUnit })
    }
    setPicked({
      name: r.food_name,
      brand: null,
      source: r.source,
      usda_fdc_id: r.usda_fdc_id,
      custom_food_id: r.custom_food_id,
      custom_recipe_id: r.custom_recipe_id,
      calories_100g: r.calories_100g,
      protein_100g: r.protein_100g,
      carbs_100g: r.carbs_100g,
      fat_100g: r.fat_100g,
      sugar_100g: r.sugar_100g,
      fiber_100g: r.fiber_100g,
      serving_sizes: servings,
      default_serving_label: r.serving_unit ?? '100g',
      default_serving_quantity: r.serving_quantity,
    })
  }

  function handleManual() {
    setPicked({
      name: '',
      brand: null,
      source: 'manual',
      usda_fdc_id: null,
      custom_food_id: null,
      custom_recipe_id: null,
      calories_100g: 0,
      protein_100g: 0,
      carbs_100g: 0,
      fat_100g: 0,
      sugar_100g: 0,
      fiber_100g: 0,
      serving_sizes: [{ label: '100g', grams: 100 }],
    })
  }

  function handleUsdaKey(e: React.KeyboardEvent) {
    if (usdaResults.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setUsdaHighlight(h => Math.min(h + 1, usdaResults.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setUsdaHighlight(h => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pickUSDA(usdaResults[usdaHighlight])
    }
  }

  const filteredCustomFoods = customQuery.trim()
    ? customFoods.filter(f => f.name.toLowerCase().includes(customQuery.toLowerCase()))
    : customFoods
  const filteredCustomRecipes = customQuery.trim()
    ? customRecipes.filter(r => r.name.toLowerCase().includes(customQuery.toLowerCase()))
    : customRecipes

  const titleText = isEdit
    ? (picked ? `Edit ${picked.name || 'food'}` : 'Edit food')
    : (picked ? `Add ${picked.name || 'food'}` : 'Add food to log')

  if (isEdit && hydratingEdit) {
    return (
      <Modal title="Loading…" onClose={onClose} widthClass="max-w-3xl">
        <div className="flex items-center justify-center py-12">
          <span className="font-serif text-base" style={{ color: 'var(--fog)' }}>
            Loading entry…
          </span>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={titleText} onClose={onClose} widthClass="max-w-3xl">
      {!picked ? (
        <div className="space-y-4">
          <div className="flex rounded overflow-hidden border" style={{ borderColor: 'var(--rule)' }}>
            {([
              { id: 'all' as Tab, label: 'All (USDA)' },
              { id: 'custom' as Tab, label: `Custom (${customFoods.length + customRecipes.length})` },
              { id: 'recent' as Tab, label: `Recent (${recents.length})` },
            ]).map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="flex-1 py-2 text-sm font-medium transition-colors"
                style={{
                  background: tab === t.id ? 'var(--ember)' : 'var(--bone)',
                  color: tab === t.id ? 'var(--paper)' : 'var(--fog)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'all' && (
            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  className="field-input pr-8"
                  placeholder="Search USDA database…"
                  value={usdaQuery}
                  onChange={e => handleUsdaInput(e.target.value)}
                  onKeyDown={handleUsdaKey}
                  autoFocus
                />
                {usdaSearching && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--fog)' }}>…</span>
                )}
              </div>
              {usdaResults.length > 0 ? (
                <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto" style={{ borderColor: 'var(--rule)', background: 'var(--bone)' }}>
                  {usdaResults.map((r, i) => (
                    <button
                      key={r.fdc_id}
                      type="button"
                      onClick={() => pickUSDA(r)}
                      onMouseEnter={() => setUsdaHighlight(i)}
                      className="w-full text-left px-3 py-2.5 flex justify-between items-center gap-3 border-b last:border-b-0"
                      style={{ borderColor: 'var(--rule)', background: i === usdaHighlight ? 'var(--mist)' : 'transparent' }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>{r.name}</div>
                        <div className="text-xs truncate" style={{ color: 'var(--fog)' }}>
                          {r.brand ? `${r.brand} · ` : ''}{r.data_type}
                        </div>
                      </div>
                      <div className="text-xs font-mono whitespace-nowrap" style={{ color: 'var(--fog)' }}>
                        {Math.round(r.calories_100g)} kcal/100g
                      </div>
                    </button>
                  ))}
                </div>
              ) : usdaQuery.trim() && !usdaSearching ? (
                <p className="text-xs px-1" style={{ color: 'var(--fog)' }}>No results.</p>
              ) : (
                <p className="text-[11px] px-1" style={{ color: 'var(--fog)' }}>Tip: ↑↓ to navigate, Enter to pick.</p>
              )}
              <div className="pt-2">
                <button type="button" className="btn-ghost text-xs" onClick={handleManual}>
                  Or enter manually…
                </button>
              </div>
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-3">
              <input
                type="text"
                className="field-input-text"
                placeholder="Filter your custom foods and recipes…"
                value={customQuery}
                onChange={e => setCustomQuery(e.target.value)}
                autoFocus
              />
              {filteredCustomFoods.length === 0 && filteredCustomRecipes.length === 0 ? (
                <div className="card text-center py-6">
                  <p className="text-xs" style={{ color: 'var(--fog)' }}>
                    {customFoods.length === 0 && customRecipes.length === 0
                      ? 'No custom foods or recipes yet.'
                      : 'Nothing matches your filter.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCustomFoods.length > 0 && (
                    <div>
                      <div className="text-xs mb-1.5" style={{ color: 'var(--fog)' }}>Foods</div>
                      <div className="space-y-1">
                        {filteredCustomFoods.map(cf => (
                          <button key={cf.id} type="button" onClick={() => pickCustomFood(cf)} className="w-full text-left px-3 py-2 rounded text-sm flex justify-between items-center gap-2" style={{ background: 'var(--mist)' }}>
                            <div className="min-w-0">
                              <div className="font-medium" style={{ color: 'var(--ink)' }}>{cf.name}</div>
                              {cf.brand && <div className="text-xs" style={{ color: 'var(--fog)' }}>{cf.brand}</div>}
                            </div>
                            <div className="text-xs font-mono whitespace-nowrap" style={{ color: 'var(--fog)' }}>
                              {Math.round(cf.calories_100g)} kcal/100g
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {filteredCustomRecipes.length > 0 && (
                    <div>
                      <div className="text-xs mb-1.5" style={{ color: 'var(--fog)' }}>Recipes</div>
                      <div className="space-y-1">
                        {filteredCustomRecipes.map(cr => {
                          const per100 = computeRecipePer100g(cr)
                          return (
                            <button key={cr.id} type="button" onClick={() => pickCustomRecipe(cr)} className="w-full text-left px-3 py-2 rounded text-sm flex justify-between items-center gap-2" style={{ background: 'var(--mist)' }}>
                              <div className="min-w-0">
                                <div className="font-medium" style={{ color: 'var(--ink)' }}>{cr.name}</div>
                                <div className="text-xs" style={{ color: 'var(--fog)' }}>
                                  {(cr.ingredients?.length ?? 0)} ingredient{(cr.ingredients?.length ?? 0) === 1 ? '' : 's'}
                                </div>
                              </div>
                              <div className="text-xs font-mono whitespace-nowrap" style={{ color: 'var(--fog)' }}>
                                {Math.round(per100.calories_100g)} kcal/100g
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'recent' && (
            <div className="space-y-2">
              {recents.length === 0 ? (
                <div className="card text-center py-6">
                  <p className="text-xs" style={{ color: 'var(--fog)' }}>No recent foods yet.</p>
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto" style={{ borderColor: 'var(--rule)', background: 'var(--bone)' }}>
                  {recents.map((r, i) => (
                    <button key={i} type="button" onClick={() => pickRecent(r)} className="w-full text-left px-3 py-2.5 flex justify-between items-center gap-3 border-b last:border-b-0" style={{ borderColor: 'var(--rule)' }}>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>{r.food_name}</div>
                        <div className="text-xs" style={{ color: 'var(--fog)' }}>
                          {r.serving_quantity} × {r.serving_unit ?? '—'} · logged {r.log_count}×
                        </div>
                      </div>
                      <div className="text-xs font-mono whitespace-nowrap" style={{ color: 'var(--fog)' }}>
                        {Math.round(r.calories_100g)} kcal/100g
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <ServingPanel
          picked={picked}
          isEdit={isEdit}
          onBack={() => {
            if (isEdit) {
              onClose()
            } else {
              setPicked(null)
            }
          }}
          onSubmit={async (panel) => {
            const grams = panel.grams
            const factor = grams / 100
            const fields = {
              date,
              food_name: picked.name,
              calories: Math.round(picked.calories_100g * factor * 10) / 10,
              protein_g: Math.round(picked.protein_100g * factor * 10) / 10,
              carbs_g: Math.round(picked.carbs_100g * factor * 10) / 10,
              fat_g: Math.round(picked.fat_100g * factor * 10) / 10,
              sugar_g: Math.round(picked.sugar_100g * factor * 10) / 10,
              fiber_g: Math.round(picked.fiber_100g * factor * 10) / 10,
              serving_unit: panel.serving_label,
              serving_quantity: panel.serving_quantity,
              grams_equivalent: grams,
              source: picked.source,
              usda_fdc_id: picked.usda_fdc_id,
              custom_food_id: picked.custom_food_id,
              custom_recipe_id: picked.custom_recipe_id,
            }

            if (isEdit && editing) {
              const updated = await updateFoodEntry(editing.id, fields)
              if (updated) {
                onUpdated?.(updated)
                onClose()
              }
            } else {
              const entry: Omit<FoodEntry, 'id' | 'created_at'> = {
                user_id: userId,
                daily_log_id: logId,
                ...fields,
              }
              const saved = await addFoodEntry(entry)
              if (saved) {
                onAdded?.(saved)
                onClose()
              }
            }
          }}
          onPickedNameChange={(v) => setPicked({ ...picked, name: v })}
          onPickedMacrosChange={(patch) => setPicked({ ...picked, ...patch })}
        />
      )}
    </Modal>
  )
}

interface ServingPanelProps {
  picked: PickableFood
  isEdit: boolean
  onBack: () => void
  onSubmit: (panel: { grams: number; serving_label: string; serving_quantity: number }) => Promise<void>
  onPickedNameChange: (v: string) => void
  onPickedMacrosChange: (patch: Partial<PickableFood>) => void
}

function ServingPanel({ picked, isEdit, onBack, onSubmit, onPickedNameChange, onPickedMacrosChange }: ServingPanelProps) {
  const isManual = picked.source === 'manual'
  const [servingLabel, setServingLabel] = useState(
    picked.default_serving_label ?? picked.serving_sizes[0]?.label ?? '100g'
  )
  const [quantity, setQuantity] = useState(String(picked.default_serving_quantity ?? 1))
  const [customGrams, setCustomGrams] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const qtyRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    qtyRef.current?.focus()
    qtyRef.current?.select()
  }, [])

  const matchedServing = picked.serving_sizes.find(s => s.label === servingLabel)
  const useCustomGrams = servingLabel === '__custom_g'

  const grams = useCustomGrams
    ? num(customGrams)
    : (matchedServing?.grams ?? 100) * num(quantity)

  const factor = grams / 100
  const macros = {
    calories: picked.calories_100g * factor,
    protein_g: picked.protein_100g * factor,
    carbs_g: picked.carbs_100g * factor,
    fat_g: picked.fat_100g * factor,
    sugar_g: picked.sugar_100g * factor,
    fiber_g: picked.fiber_100g * factor,
  }

  async function handleSubmit() {
    if (isManual && !picked.name.trim()) return
    if (grams <= 0) return
    setSubmitting(true)
    await onSubmit({
      grams,
      serving_label: useCustomGrams ? `${grams}g` : servingLabel,
      serving_quantity: useCustomGrams ? 1 : num(quantity),
    })
    setSubmitting(false)
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSubmit()
    }
  }

  const submitLabel = isEdit ? 'Save changes' : 'Add to log'
  const submitWorking = isEdit ? 'Saving…' : 'Adding…'
  const backLabel = isEdit ? 'Cancel' : '← Back to search'

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button type="button" className="btn-ghost text-xs px-3 py-1" onClick={onBack}>
          {backLabel}
        </button>
        <div className="text-[10px]" style={{ color: 'var(--fog)' }}>
          {picked.source === 'usda' ? 'USDA' : picked.source === 'custom_food' ? 'Custom food' : picked.source === 'custom_recipe' ? 'Recipe' : picked.source === 'manual' ? 'Manual' : picked.source}
        </div>
      </div>

      {isManual ? (
        <div className="space-y-3">
          <div>
            <label className="field-label block mb-1">Food name *</label>
            <input
              type="text"
              className="field-input-text"
              value={picked.name}
              onChange={e => onPickedNameChange(e.target.value)}
              placeholder="e.g. Salad from work cafeteria"
              autoFocus
            />
          </div>
          <div>
            <h3 className="section-title mb-2">Macros per 100g</h3>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'calories_100g' as const, label: 'kcal' },
                { id: 'protein_100g' as const, label: 'P (g)' },
                { id: 'carbs_100g' as const, label: 'C (g)' },
                { id: 'fat_100g' as const, label: 'F (g)' },
                { id: 'sugar_100g' as const, label: 'Sugar' },
                { id: 'fiber_100g' as const, label: 'Fiber' },
              ]).map(field => (
                <div key={field.id}>
                  <label className="field-label block mb-1 text-[10px]">{field.label}</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="field-input"
                    value={picked[field.id] || ''}
                    onChange={e => onPickedMacrosChange({ [field.id]: num(e.target.value) })}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>{picked.name}</div>
          {picked.brand && <div className="text-xs" style={{ color: 'var(--fog)' }}>{picked.brand}</div>}
          <div className="text-xs font-mono mt-1" style={{ color: 'var(--fog)' }}>
            {Math.round(picked.calories_100g)} kcal · {Math.round(picked.protein_100g)}g P · {Math.round(picked.carbs_100g)}g C · {Math.round(picked.fat_100g)}g F · per 100g
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label block mb-1">Serving</label>
          <select className="field-input" value={servingLabel} onChange={e => setServingLabel(e.target.value)}>
            {picked.serving_sizes.map(s => (
              <option key={s.label} value={s.label}>{s.label} ({Math.round(s.grams * 10) / 10}g)</option>
            ))}
            <option value="__custom_g">Custom grams…</option>
          </select>
        </div>
        {useCustomGrams ? (
          <div>
            <label className="field-label block mb-1">Grams</label>
            <input ref={qtyRef} type="number" step="1" min="0" className="field-input" value={customGrams} onChange={e => setCustomGrams(e.target.value)} onKeyDown={handleKey} placeholder="e.g. 150" />
          </div>
        ) : (
          <div>
            <label className="field-label block mb-1">Quantity</label>
            <input ref={qtyRef} type="number" step="0.25" min="0" className="field-input" value={quantity} onChange={e => setQuantity(e.target.value)} onKeyDown={handleKey} />
          </div>
        )}
      </div>

      {grams > 0 && (
        <div className="grid grid-cols-3 gap-2 text-center text-xs py-3 rounded" style={{ background: 'var(--mist)' }}>
          {[
            { label: 'kcal', val: Math.round(macros.calories) },
            { label: 'protein', val: Math.round(macros.protein_g) + 'g' },
            { label: 'carbs', val: Math.round(macros.carbs_g) + 'g' },
            { label: 'fat', val: Math.round(macros.fat_g) + 'g' },
            { label: 'sugar', val: Math.round(macros.sugar_g) + 'g' },
            { label: 'fiber', val: Math.round(macros.fiber_g) + 'g' },
          ].map(s => (
            <div key={s.label}>
              <div className="font-mono font-medium text-sm" style={{ color: 'var(--ink)' }}>{s.val}</div>
              <div style={{ color: 'var(--fog)' }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="text-[11px] text-center" style={{ color: 'var(--fog)' }}>
        Total: {Math.round(grams * 10) / 10}g · press Enter to {isEdit ? 'save' : 'add'}
      </div>

      <button
        type="button"
        className="btn-primary w-full"
        onClick={handleSubmit}
        disabled={submitting || grams <= 0 || (isManual && !picked.name.trim())}
      >
        {submitting ? submitWorking : submitLabel}
      </button>
    </div>
  )
}
