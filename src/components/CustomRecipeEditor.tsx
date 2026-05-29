import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { saveCustomRecipe, listCustomFoods } from '@/lib/api'
import type {
  CustomRecipe,
  CustomFood,
  CustomFoodServingSize,
  RecipeIngredient,
  RecipePortionMode,
  USDASearchResult,
} from '@/types'
import Modal from './Modal'
import USDAPicker from './USDAPicker'
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface Props {
  recipe: CustomRecipe | null
  onClose: () => void
  onSaved: () => void
}

type DraftIngredient = {
  id: string  // synthetic id for dnd-kit; not the DB id
  usda_fdc_id: number | null
  custom_food_id: string | null
  name: string
  calories_100g: number
  protein_100g: number
  carbs_100g: number
  fat_100g: number
  sugar_100g: number
  fiber_100g: number
  available_servings: CustomFoodServingSize[]
  selected_serving_label: string
  serving_quantity: number
  grams: number
}

let draftIdCounter = 0
function newDraftId() { return `draft-${++draftIdCounter}` }

function ingredientToDraft(ing: RecipeIngredient, customFoods: CustomFood[]): DraftIngredient {
  let available: CustomFoodServingSize[] = [{ label: '100g', grams: 100 }]
  if (ing.custom_food_id) {
    const cf = customFoods.find(f => f.id === ing.custom_food_id)
    if (cf) available = cf.serving_sizes
  }
  if (ing.serving_label && !available.some(s => s.label === ing.serving_label)) {
    available.push({
      label: ing.serving_label,
      grams: ing.serving_quantity ? ing.grams / ing.serving_quantity : ing.grams,
    })
  }

  return {
    id: newDraftId(),
    usda_fdc_id: ing.usda_fdc_id,
    custom_food_id: ing.custom_food_id,
    name: ing.name,
    calories_100g: ing.calories_100g,
    protein_100g: ing.protein_100g,
    carbs_100g: ing.carbs_100g,
    fat_100g: ing.fat_100g,
    sugar_100g: ing.sugar_100g,
    fiber_100g: ing.fiber_100g,
    available_servings: available,
    selected_serving_label: ing.serving_label ?? '100g',
    serving_quantity: ing.serving_quantity ?? 1,
    grams: ing.grams,
  }
}

function recalcGrams(d: DraftIngredient): number {
  const match = d.available_servings.find(s => s.label === d.selected_serving_label)
  const gramsPerUnit = match?.grams ?? 100
  return gramsPerUnit * d.serving_quantity
}

function ingredientMacros(d: DraftIngredient) {
  const f = d.grams / 100
  return {
    calories: d.calories_100g * f,
    protein_g: d.protein_100g * f,
    carbs_g: d.carbs_100g * f,
    fat_g: d.fat_100g * f,
    sugar_g: d.sugar_100g * f,
    fiber_g: d.fiber_100g * f,
  }
}

export default function CustomRecipeEditor({ recipe, onClose, onSaved }: Props) {
  const { user } = useAuth()
  const [name, setName] = useState(recipe?.name ?? '')
  const [portionMode, setPortionMode] = useState<RecipePortionMode>(recipe?.portion_mode ?? 'servings')
  const [servingsYield, setServingsYield] = useState(String(recipe?.servings_yield ?? 1))
  const [totalGrams, setTotalGrams] = useState(recipe?.total_grams ? String(recipe.total_grams) : '')
  const [notes, setNotes] = useState(recipe?.notes ?? '')

  const [customFoods, setCustomFoods] = useState<CustomFood[]>([])
  const [draftIngredients, setDraftIngredients] = useState<DraftIngredient[]>([])

  const [pickerOpen, setPickerOpen] = useState<'usda' | 'custom' | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  useEffect(() => {
    async function load() {
      if (!user) return
      const cf = await listCustomFoods(user.id)
      setCustomFoods(cf)
      if (recipe?.ingredients) {
        setDraftIngredients(recipe.ingredients.map(i => ingredientToDraft(i, cf)))
      }
    }
    load()
  }, [user, recipe])

  function addUSDAIngredient(r: USDASearchResult) {
    setDraftIngredients(prev => [
      ...prev,
      {
        id: newDraftId(),
        usda_fdc_id: r.fdc_id,
        custom_food_id: null,
        name: r.brand ? `${r.name} (${r.brand})` : r.name,
        calories_100g: r.calories_100g,
        protein_100g: r.protein_100g,
        carbs_100g: r.carbs_100g,
        fat_100g: r.fat_100g,
        sugar_100g: r.sugar_100g,
        fiber_100g: r.fiber_100g,
        available_servings: r.serving_sizes.length > 0 ? r.serving_sizes : [{ label: '100g', grams: 100 }],
        selected_serving_label: r.serving_sizes[0]?.label ?? '100g',
        serving_quantity: 1,
        grams: r.serving_sizes[0]?.grams ?? 100,
      },
    ])
    setPickerOpen(null)
  }

  function addCustomIngredient(cf: CustomFood) {
    setDraftIngredients(prev => [
      ...prev,
      {
        id: newDraftId(),
        usda_fdc_id: null,
        custom_food_id: cf.id,
        name: cf.name,
        calories_100g: cf.calories_100g,
        protein_100g: cf.protein_100g,
        carbs_100g: cf.carbs_100g,
        fat_100g: cf.fat_100g,
        sugar_100g: cf.sugar_100g,
        fiber_100g: cf.fiber_100g,
        available_servings: cf.serving_sizes.length > 0 ? cf.serving_sizes : [{ label: '100g', grams: 100 }],
        selected_serving_label: cf.serving_sizes[0]?.label ?? '100g',
        serving_quantity: 1,
        grams: cf.serving_sizes[0]?.grams ?? 100,
      },
    ])
    setPickerOpen(null)
  }

  function updateIngredient(id: string, patch: Partial<DraftIngredient>) {
    setDraftIngredients(prev =>
      prev.map(d => {
        if (d.id !== id) return d
        const merged = { ...d, ...patch }
        merged.grams = recalcGrams(merged)
        return merged
      })
    )
  }

  function removeIngredient(id: string) {
    setDraftIngredients(prev => prev.filter(d => d.id !== id))
  }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (over && active.id !== over.id) {
      setDraftIngredients(prev => {
        const oldIndex = prev.findIndex(d => d.id === active.id)
        const newIndex = prev.findIndex(d => d.id === over.id)
        return arrayMove(prev, oldIndex, newIndex)
      })
    }
  }

  const totals = draftIngredients.reduce(
    (acc, d) => {
      const m = ingredientMacros(d)
      return {
        calories: acc.calories + m.calories,
        protein_g: acc.protein_g + m.protein_g,
        carbs_g: acc.carbs_g + m.carbs_g,
        fat_g: acc.fat_g + m.fat_g,
        sugar_g: acc.sugar_g + m.sugar_g,
        fiber_g: acc.fiber_g + m.fiber_g,
        grams: acc.grams + d.grams,
      }
    },
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, sugar_g: 0, fiber_g: 0, grams: 0 }
  )

  let perPortion: typeof totals | null = null
  if (portionMode === 'servings' && parseFloat(servingsYield) > 0) {
    const n = parseFloat(servingsYield)
    perPortion = {
      calories: totals.calories / n,
      protein_g: totals.protein_g / n,
      carbs_g: totals.carbs_g / n,
      fat_g: totals.fat_g / n,
      sugar_g: totals.sugar_g / n,
      fiber_g: totals.fiber_g / n,
      grams: totals.grams / n,
    }
  }

  async function handleSave() {
    if (!user) return
    if (!name.trim()) { setError('Recipe name is required.'); return }
    if (draftIngredients.length === 0) { setError('Add at least one ingredient.'); return }
    if (portionMode === 'servings' && parseFloat(servingsYield) <= 0) {
      setError('Servings yield must be > 0.')
      return
    }
    if (portionMode === 'weight' && totalGrams && parseFloat(totalGrams) <= 0) {
      setError('Total grams must be > 0 (or leave blank to use ingredient sum).')
      return
    }

    setError(null)
    setSaving(true)

    const recipePayload = {
      name: name.trim(),
      portion_mode: portionMode,
      servings_yield: portionMode === 'servings' ? parseFloat(servingsYield) || 1 : null,
      total_grams: portionMode === 'weight' && totalGrams ? parseFloat(totalGrams) : null,
      notes: notes.trim() || null,
    }

    const ingredientPayload = draftIngredients.map((d, i) => ({
      usda_fdc_id: d.usda_fdc_id,
      custom_food_id: d.custom_food_id,
      name: d.name,
      calories_100g: d.calories_100g,
      protein_100g: d.protein_100g,
      carbs_100g: d.carbs_100g,
      fat_100g: d.fat_100g,
      sugar_100g: d.sugar_100g,
      fiber_100g: d.fiber_100g,
      grams: d.grams,
      serving_label: d.selected_serving_label,
      serving_quantity: d.serving_quantity,
      position: i,
    }))

    const result = await saveCustomRecipe(user.id, recipePayload, ingredientPayload, recipe?.id)
    setSaving(false)
    if (result) {
      onSaved()
    } else {
      setError('Could not save recipe. Try again.')
    }
  }

  return (
    <Modal
      title={recipe ? 'Edit recipe' : 'New recipe'}
      onClose={onClose}
      widthClass="max-w-3xl"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save recipe'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="space-y-3">
          <div>
            <label className="field-label block mb-1">Recipe name *</label>
            <input
              type="text"
              className="field-input-text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Chicken & rice bowl"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label block mb-1">Portion mode</label>
              <select
                className="field-input"
                value={portionMode}
                onChange={e => setPortionMode(e.target.value as RecipePortionMode)}
              >
                <option value="servings">Servings (recipe yields N portions)</option>
                <option value="weight">Weight (track by grams cooked)</option>
              </select>
            </div>
            {portionMode === 'servings' ? (
              <div>
                <label className="field-label block mb-1">Servings yield</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  className="field-input"
                  value={servingsYield}
                  onChange={e => setServingsYield(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label className="field-label block mb-1">Total grams cooked (optional)</label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  className="field-input"
                  value={totalGrams}
                  onChange={e => setTotalGrams(e.target.value)}
                  placeholder="leave blank to use ingredient sum"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="section-title">Ingredients</h3>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-ghost text-xs px-3 py-1"
                onClick={() => setPickerOpen('usda')}
              >
                + From USDA
              </button>
              <button
                type="button"
                className="btn-ghost text-xs px-3 py-1"
                onClick={() => setPickerOpen('custom')}
                disabled={customFoods.length === 0}
                style={{ opacity: customFoods.length === 0 ? 0.4 : 1 }}
              >
                + From custom foods
              </button>
            </div>
          </div>

          {pickerOpen === 'usda' && (
            <div className="card mb-3 space-y-2 animate-fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--fog)' }}>Search USDA</span>
                <button type="button" className="text-xs" style={{ color: 'var(--fog)' }} onClick={() => setPickerOpen(null)}>cancel</button>
              </div>
              <USDAPicker onPick={addUSDAIngredient} autoFocus />
            </div>
          )}
          {pickerOpen === 'custom' && (
            <div className="card mb-3 space-y-2 animate-fade-in">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: 'var(--fog)' }}>Pick a custom food</span>
                <button type="button" className="text-xs" style={{ color: 'var(--fog)' }} onClick={() => setPickerOpen(null)}>cancel</button>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1">
                {customFoods.map(cf => (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() => addCustomIngredient(cf)}
                    className="w-full text-left px-3 py-2 rounded text-sm"
                    style={{ background: 'var(--mist)', color: 'var(--ink)' }}
                  >
                    <div className="font-medium">{cf.name}</div>
                    {cf.brand && <div className="text-xs" style={{ color: 'var(--fog)' }}>{cf.brand}</div>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {draftIngredients.length === 0 ? (
            <div className="card text-center py-6">
              <p className="text-xs" style={{ color: 'var(--fog)' }}>
                No ingredients yet. Add some above.
              </p>
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={draftIngredients.map(d => d.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {draftIngredients.map(d => (
                    <SortableIngredient
                      key={d.id}
                      draft={d}
                      onUpdate={patch => updateIngredient(d.id, patch)}
                      onRemove={() => removeIngredient(d.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        {draftIngredients.length > 0 && (
          <div className="card space-y-3">
            <h3 className="section-title">Totals</h3>
            <div
              className="grid grid-cols-3 gap-2 text-center text-xs py-2 rounded"
              style={{ background: 'var(--mist)' }}
            >
              {[
                { label: 'kcal', val: Math.round(totals.calories) },
                { label: 'protein', val: Math.round(totals.protein_g) + 'g' },
                { label: 'carbs', val: Math.round(totals.carbs_g) + 'g' },
                { label: 'fat', val: Math.round(totals.fat_g) + 'g' },
                { label: 'sugar', val: Math.round(totals.sugar_g) + 'g' },
                { label: 'fiber', val: Math.round(totals.fiber_g) + 'g' },
              ].map(s => (
                <div key={s.label}>
                  <div className="font-mono font-medium" style={{ color: 'var(--ink)' }}>{s.val}</div>
                  <div style={{ color: 'var(--fog)' }}>{s.label}</div>
                </div>
              ))}
            </div>
            {perPortion && (
              <div className="text-xs" style={{ color: 'var(--fog)' }}>
                Per serving (1/{servingsYield}): <span className="font-mono" style={{ color: 'var(--ink)' }}>
                  {Math.round(perPortion.calories)} kcal · {Math.round(perPortion.protein_g)}g P · {Math.round(perPortion.carbs_g)}g C · {Math.round(perPortion.fat_g)}g F
                </span>
              </div>
            )}
            <div className="text-[10px]" style={{ color: 'var(--fog)' }}>
              Sum of ingredient grams: {Math.round(totals.grams)}g
            </div>
          </div>
        )}

        <div>
          <label className="field-label block mb-1">Notes</label>
          <textarea
            className="field-input-text min-h-[60px] resize-none"
            placeholder="optional"
            value={notes}
            onChange={e => setNotes(e.target.value)}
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

// ─── Sortable ingredient row ────────────────────────────────────────────────

function SortableIngredient({
  draft,
  onUpdate,
  onRemove,
}: {
  draft: DraftIngredient
  onUpdate: (patch: Partial<DraftIngredient>) => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: draft.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const m = ingredientMacros(draft)

  return (
    <div ref={setNodeRef} style={style} className="card space-y-2">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing px-1 py-0.5 -ml-1 select-none"
          style={{ color: 'var(--fog)', touchAction: 'none' }}
          title="Drag to reorder"
        >
          ⋮⋮
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
            {draft.name}
          </div>
          <div className="text-[10px]" style={{ color: 'var(--fog)' }}>
            {draft.usda_fdc_id ? 'USDA' : 'Custom food'}
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost text-xs px-2 py-1"
          onClick={onRemove}
        >
          ✕
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="field-label block mb-1 text-[10px]">Serving</label>
          <select
            className="field-input"
            value={draft.selected_serving_label}
            onChange={e => onUpdate({ selected_serving_label: e.target.value })}
          >
            {draft.available_servings.map(s => (
              <option key={s.label} value={s.label}>
                {s.label} ({s.grams}g)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label block mb-1 text-[10px]">Quantity</label>
          <input
            type="number"
            step="0.25"
            min="0"
            className="field-input"
            value={draft.serving_quantity}
            onChange={e => onUpdate({ serving_quantity: parseFloat(e.target.value) || 0 })}
          />
        </div>
      </div>

      <div className="text-xs font-mono pt-1" style={{ color: 'var(--fog)' }}>
        {Math.round(draft.grams)}g · {Math.round(m.calories)} kcal · {Math.round(m.protein_g)}g P · {Math.round(m.carbs_g)}g C · {Math.round(m.fat_g)}g F
      </div>
    </div>
  )
}
