import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  listCustomFoods,
  deleteCustomFood,
  listCustomRecipes,
  deleteCustomRecipe,
  computeRecipeTotalMacros,
} from '@/lib/api'
import type { CustomFood, CustomRecipe } from '@/types'
import CustomFoodEditor from '@/components/CustomFoodEditor'
import CustomRecipeEditor from '@/components/CustomRecipeEditor'

type Tab = 'foods' | 'recipes'

export default function Foods() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('foods')
  const [loading, setLoading] = useState(true)
  const [foods, setFoods] = useState<CustomFood[]>([])
  const [recipes, setRecipes] = useState<CustomRecipe[]>([])

  const [editingFood, setEditingFood] = useState<CustomFood | null | 'new'>(null)
  const [editingRecipe, setEditingRecipe] = useState<CustomRecipe | null | 'new'>(null)

  const reload = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const [f, r] = await Promise.all([
      listCustomFoods(user.id),
      listCustomRecipes(user.id),
    ])
    setFoods(f)
    setRecipes(r)
    setLoading(false)
  }, [user])

  useEffect(() => { reload() }, [reload])

  async function handleDeleteFood(id: string, name: string) {
    if (!confirm(`Delete "${name}"? Logged entries that referenced it keep their data.`)) return
    await deleteCustomFood(id)
    reload()
  }

  async function handleDeleteRecipe(id: string, name: string) {
    if (!confirm(`Delete recipe "${name}"? This also deletes its ingredient list.`)) return
    await deleteCustomRecipe(id)
    reload()
  }

  if (loading && foods.length === 0 && recipes.length === 0) {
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
        <h1 className="font-serif text-2xl font-medium" style={{ color: 'var(--ink)' }}>Foods</h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--fog)' }}>
          Your custom foods and recipes. Use them when logging.
        </p>
      </div>

      {/* Tabs */}
      <div
        className="flex rounded overflow-hidden border"
        style={{ borderColor: 'var(--rule)' }}
      >
        {(['foods', 'recipes'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className="flex-1 py-2 text-sm font-medium transition-colors"
            style={{
              background: tab === t ? 'var(--ember)' : 'var(--bone)',
              color: tab === t ? 'var(--paper)' : 'var(--fog)',
            }}
          >
            {t === 'foods' ? `Custom Foods (${foods.length})` : `Recipes (${recipes.length})`}
          </button>
        ))}
      </div>

      {/* New button */}
      <div>
        {tab === 'foods' ? (
          <button type="button" className="btn-primary" onClick={() => setEditingFood('new')}>
            + New custom food
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={() => setEditingRecipe('new')}>
            + New recipe
          </button>
        )}
      </div>

      {/* List */}
      {tab === 'foods' && (
        <div className="space-y-2">
          {foods.length === 0 && (
            <div className="card text-center py-10 space-y-2">
              <p className="font-serif text-base" style={{ color: 'var(--ink)' }}>No custom foods yet.</p>
              <p className="text-xs" style={{ color: 'var(--fog)' }}>
                Create one for anything not in the USDA database — homemade granola, your favorite protein bar, etc.
              </p>
            </div>
          )}
          {foods.map(f => (
            <div key={f.id} className="card flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                  {f.name}
                </div>
                {f.brand && (
                  <div className="text-xs" style={{ color: 'var(--fog)' }}>{f.brand}</div>
                )}
                <div className="text-xs font-mono mt-1" style={{ color: 'var(--fog)' }}>
                  {Math.round(f.calories_100g)} kcal · {Math.round(f.protein_100g)}g P · {Math.round(f.carbs_100g)}g C · {Math.round(f.fat_100g)}g F per 100g
                </div>
                <div className="text-[10px] mt-1" style={{ color: 'var(--fog)' }}>
                  {f.serving_sizes.length} serving{f.serving_sizes.length === 1 ? '' : 's'}
                </div>
              </div>
              <div className="flex gap-1 flex-shrink-0">
                <button
                  type="button"
                  className="btn-ghost text-xs px-3 py-1.5"
                  onClick={() => setEditingFood(f)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn-danger text-xs px-3 py-1.5"
                  onClick={() => handleDeleteFood(f.id, f.name)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'recipes' && (
        <div className="space-y-2">
          {recipes.length === 0 && (
            <div className="card text-center py-10 space-y-2">
              <p className="font-serif text-base" style={{ color: 'var(--ink)' }}>No recipes yet.</p>
              <p className="text-xs" style={{ color: 'var(--fog)' }}>
                Build a recipe from USDA foods and your custom foods. Macros are computed automatically.
              </p>
            </div>
          )}
          {recipes.map(r => {
            const totals = computeRecipeTotalMacros(r)
            const ingredientCount = r.ingredients?.length ?? 0
            return (
              <div key={r.id} className="card flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    {r.name}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--fog)' }}>
                    {ingredientCount} ingredient{ingredientCount === 1 ? '' : 's'} · {r.portion_mode === 'servings'
                      ? `${r.servings_yield} serving${r.servings_yield === 1 ? '' : 's'}`
                      : `${Math.round(r.total_grams ?? totals.total_grams)}g total`}
                  </div>
                  <div className="text-xs font-mono mt-1" style={{ color: 'var(--fog)' }}>
                    Total: {Math.round(totals.calories)} kcal · {Math.round(totals.protein_g)}g P · {Math.round(totals.carbs_g)}g C · {Math.round(totals.fat_g)}g F
                  </div>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button
                    type="button"
                    className="btn-ghost text-xs px-3 py-1.5"
                    onClick={() => setEditingRecipe(r)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger text-xs px-3 py-1.5"
                    onClick={() => handleDeleteRecipe(r.id, r.name)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Editor modals */}
      {editingFood !== null && (
        <CustomFoodEditor
          food={editingFood === 'new' ? null : editingFood}
          onClose={() => setEditingFood(null)}
          onSaved={() => { setEditingFood(null); reload() }}
        />
      )}
      {editingRecipe !== null && (
        <CustomRecipeEditor
          recipe={editingRecipe === 'new' ? null : editingRecipe}
          onClose={() => setEditingRecipe(null)}
          onSaved={() => { setEditingRecipe(null); reload() }}
        />
      )}
    </div>
  )
}
