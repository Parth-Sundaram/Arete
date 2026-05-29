/**
 * api.ts — data access layer.
 * All Supabase calls live here. To swap in a FastAPI backend later,
 * replace the implementations below without touching any component.
 */

import { supabase } from './supabase'
import type {
  Profile,
  DailyLog,
  FoodEntry,
  WeeklyReview,
  CustomFood,
  CustomFoodServingSize,
  CustomRecipe,
  RecipeIngredient,
  USDAFood,
  USDASearchResult,
  USDADataType,
  FoodSource,
} from '@/types'

// ─── PROFILES ───────────────────────────────────────────────────────────────

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()
  if (error) { console.error('getProfile', error); return null }
  return data as Profile
}

export async function updateProfile(
  userId: string,
  updates: Partial<Omit<Profile, 'id'>>
): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single()
  if (error) { console.error('updateProfile', error); return null }
  return data as Profile
}

/**
 * Ensure a profile row exists for the user. Idempotent.
 * Safe to call on every sign-in.
 */
export async function ensureProfile(
  userId: string,
  fallbackName: string
): Promise<Profile | null> {
  const existing = await getProfile(userId)
  if (existing) return existing

  const { data, error } = await supabase
    .from('profiles')
    .insert({ id: userId, display_name: fallbackName })
    .select()
    .single()

  if (error) {
    // Race condition: another tab may have just created it
    if (error.code === '23505') return await getProfile(userId)
    console.error('ensureProfile failed:', error)
    return null
  }
  return data as Profile
}

// ─── DAILY LOGS ─────────────────────────────────────────────────────────────

export async function getDailyLog(
  userId: string,
  date: string
): Promise<DailyLog | null> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('date', date)
    .maybeSingle()
  if (error) { console.error('getDailyLog', error); return null }
  return data as DailyLog | null
}

export async function upsertDailyLog(
  userId: string,
  date: string,
  fields: Partial<Omit<DailyLog, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<DailyLog | null> {
  const { data, error } = await supabase
    .from('daily_logs')
    .upsert(
      { ...fields, user_id: userId, date, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,date' }
    )
    .select()
    .single()
  if (error) { console.error('upsertDailyLog', error); return null }
  return data as DailyLog
}

export async function getLogsRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<DailyLog[]> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true })
  if (error) { console.error('getLogsRange', error); return [] }
  return (data ?? []) as DailyLog[]
}

export async function getAllLogs(userId: string): Promise<DailyLog[]> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: true })
  if (error) { console.error('getAllLogs', error); return [] }
  return (data ?? []) as DailyLog[]
}

// ─── FOOD ENTRIES ────────────────────────────────────────────────────────────

export async function getFoodEntries(
  userId: string,
  date: string
): Promise<FoodEntry[]> {
  const { data, error } = await supabase
    .from('food_entries')
    .select('*')
    .eq('user_id', userId)
    .eq('date', date)
    .order('created_at', { ascending: true })
  if (error) { console.error('getFoodEntries', error); return [] }
  return (data ?? []) as FoodEntry[]
}

export async function addFoodEntry(
  entry: Omit<FoodEntry, 'id' | 'created_at'>
): Promise<FoodEntry | null> {
  const { data, error } = await supabase
    .from('food_entries')
    .insert(entry)
    .select()
    .single()
  if (error) { console.error('addFoodEntry', error); return null }
  return data as FoodEntry
}

export async function updateFoodEntry(
  id: string,
  updates: Partial<Omit<FoodEntry, 'id' | 'user_id' | 'created_at'>>
): Promise<FoodEntry | null> {
  const { data, error } = await supabase
    .from('food_entries')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) { console.error('updateFoodEntry', error); return null }
  return data as FoodEntry
}

export async function deleteFoodEntry(id: string): Promise<boolean> {
  const { error } = await supabase.from('food_entries').delete().eq('id', id)
  if (error) { console.error('deleteFoodEntry', error); return false }
  return true
}

// ─── WEEKLY REVIEWS ──────────────────────────────────────────────────────────

export async function getWeeklyReview(
  userId: string,
  weekStart: string
): Promise<WeeklyReview | null> {
  const { data, error } = await supabase
    .from('weekly_reviews')
    .select('*')
    .eq('user_id', userId)
    .eq('week_start', weekStart)
    .maybeSingle()
  if (error) { console.error('getWeeklyReview', error); return null }
  return data as WeeklyReview | null
}

export async function upsertWeeklyReview(
  userId: string,
  weekStart: string,
  fields: Partial<Omit<WeeklyReview, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<WeeklyReview | null> {
  const { data, error } = await supabase
    .from('weekly_reviews')
    .upsert(
      { ...fields, user_id: userId, week_start: weekStart, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,week_start' }
    )
    .select()
    .single()
  if (error) { console.error('upsertWeeklyReview', error); return null }
  return data as WeeklyReview
}

// ─── CSV EXPORT ──────────────────────────────────────────────────────────────

export async function exportLogsCSV(userId: string): Promise<void> {
  const logs = await getAllLogs(userId)
  if (!logs.length) { alert('No logs to export yet.'); return }

  const headers = [
    'date','sleep_hours','sleep_hit','cooked','cook_minutes',
    'workout_type','workout_minutes','workout_intensity',
    'calories','protein_g','carbs_g','fat_g','sugar_g','fiber_g',
    'water_cups','weight_lbs','time_worked_hrs','money_spent',
    'screen_time_hrs','mood','score','score_max','notes_slipped','notes_worked',
  ]

  const rows = logs.map(l =>
    headers.map(h => {
      const v = (l as unknown as Record<string, unknown>)[h]
      if (v == null) return ''
      if (typeof v === 'string' && v.includes(',')) return `"${v}"`
      return String(v)
    }).join(',')
  )

  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `arete-logs-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ════════════════════════════════════════════════════════════════════════════
// USDA FOOD DATA CENTRAL
// ════════════════════════════════════════════════════════════════════════════

const USDA_API_KEY = import.meta.env.VITE_USDA_API_KEY as string
const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1'

const NUTRIENT_IDS = {
  calories: 1008,
  protein: 1003,
  carbs: 1005,
  fat: 1004,
  sugar: 2000,
  fiber: 1079,
} as const

interface USDARawNutrient {
  nutrientId?: number
  number?: string | number
  value?: number
  amount?: number
}

interface USDARawPortion {
  modifier?: string
  measureUnit?: { name?: string; abbreviation?: string }
  portionDescription?: string
  gramWeight?: number
  amount?: number
}

interface USDARawFood {
  fdcId: number
  description: string
  brandName?: string
  brandOwner?: string
  dataType?: string
  foodNutrients?: USDARawNutrient[]
  foodPortions?: USDARawPortion[]
  servingSize?: number
  servingSizeUnit?: string
  score?: number
}

function readNutrient(food: USDARawFood, nutrientId: number): number {
  const nutrients = food.foodNutrients ?? []
  for (const n of nutrients) {
    const id = n.nutrientId ?? (typeof n.number === 'string' ? parseInt(n.number, 10) : n.number)
    if (id === nutrientId) {
      return Number(n.value ?? n.amount ?? 0)
    }
  }
  return 0
}

function buildServingSizes(food: USDARawFood): CustomFoodServingSize[] {
  const out: CustomFoodServingSize[] = [{ label: '100g', grams: 100 }]

  if (food.servingSize && food.servingSizeUnit?.toLowerCase().startsWith('g')) {
    out.push({
      label: `1 serving (${food.servingSize}g)`,
      grams: food.servingSize,
    })
  }

  for (const p of food.foodPortions ?? []) {
    if (!p.gramWeight) continue
    const desc =
      p.portionDescription ||
      [p.amount, p.measureUnit?.name ?? p.measureUnit?.abbreviation, p.modifier]
        .filter(Boolean)
        .join(' ')
        .trim()
    if (!desc) continue
    out.push({ label: desc, grams: p.gramWeight })
  }

  const seen = new Set<string>()
  return out.filter(s => {
    const key = s.label.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function normalizeUSDAFood(raw: USDARawFood): USDAFood {
  const dt = (raw.dataType ?? 'Branded') as USDADataType
  return {
    fdc_id: raw.fdcId,
    name: raw.description,
    brand: raw.brandName ?? raw.brandOwner ?? null,
    data_type: dt,
    calories_100g: readNutrient(raw, NUTRIENT_IDS.calories),
    protein_100g: readNutrient(raw, NUTRIENT_IDS.protein),
    carbs_100g: readNutrient(raw, NUTRIENT_IDS.carbs),
    fat_100g: readNutrient(raw, NUTRIENT_IDS.fat),
    sugar_100g: readNutrient(raw, NUTRIENT_IDS.sugar),
    fiber_100g: readNutrient(raw, NUTRIENT_IDS.fiber),
    serving_sizes: buildServingSizes(raw),
  }
}

const DATA_TYPE_RANK: Record<string, number> = {
  Foundation: 0,
  'SR Legacy': 1,
  Branded: 2,
  'Survey (FNDDS)': 3,
}

export async function searchUSDA(query: string, pageSize = 25): Promise<USDASearchResult[]> {
  if (!query.trim()) return []
  if (!USDA_API_KEY) {
    console.error('searchUSDA: VITE_USDA_API_KEY missing from .env.local')
    return []
  }

  const url = new URL(`${USDA_BASE}/foods/search`)
  url.searchParams.set('api_key', USDA_API_KEY)
  url.searchParams.set('query', query)
  url.searchParams.set('pageSize', String(pageSize))
  url.searchParams.set('dataType', 'Foundation,SR Legacy,Branded')

  const res = await fetch(url.toString())
  if (!res.ok) {
    console.error('searchUSDA failed:', res.status, await res.text())
    return []
  }
  const json = await res.json()
  const foods: USDARawFood[] = json.foods ?? []

  return foods
    .map(f => ({ ...normalizeUSDAFood(f), rank: f.score }))
    .sort((a, b) => {
      const dtA = DATA_TYPE_RANK[a.data_type] ?? 99
      const dtB = DATA_TYPE_RANK[b.data_type] ?? 99
      if (dtA !== dtB) return dtA - dtB
      return (b.rank ?? 0) - (a.rank ?? 0)
    })
}

export async function getUSDAFood(fdcId: number): Promise<USDAFood | null> {
  if (!USDA_API_KEY) return null
  const url = `${USDA_BASE}/food/${fdcId}?api_key=${encodeURIComponent(USDA_API_KEY)}`
  const res = await fetch(url)
  if (!res.ok) {
    console.error('getUSDAFood failed:', res.status)
    return null
  }
  const json = await res.json()
  return normalizeUSDAFood(json as USDARawFood)
}

// ════════════════════════════════════════════════════════════════════════════
// CUSTOM FOODS
// ════════════════════════════════════════════════════════════════════════════

export async function listCustomFoods(userId: string): Promise<CustomFood[]> {
  const { data, error } = await supabase
    .from('custom_foods')
    .select('*')
    .eq('user_id', userId)
    .order('name', { ascending: true })
  if (error) { console.error('listCustomFoods', error); return [] }
  return (data ?? []) as CustomFood[]
}

export async function getCustomFood(id: string): Promise<CustomFood | null> {
  const { data, error } = await supabase
    .from('custom_foods')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) { console.error('getCustomFood', error); return null }
  return data as CustomFood | null
}

export async function createCustomFood(
  userId: string,
  fields: Omit<CustomFood, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<CustomFood | null> {
  const { data, error } = await supabase
    .from('custom_foods')
    .insert({ ...fields, user_id: userId })
    .select()
    .single()
  if (error) { console.error('createCustomFood', error); return null }
  return data as CustomFood
}

export async function updateCustomFood(
  id: string,
  updates: Partial<Omit<CustomFood, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<CustomFood | null> {
  const { data, error } = await supabase
    .from('custom_foods')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) { console.error('updateCustomFood', error); return null }
  return data as CustomFood
}

export async function deleteCustomFood(id: string): Promise<boolean> {
  const { error } = await supabase.from('custom_foods').delete().eq('id', id)
  if (error) { console.error('deleteCustomFood', error); return false }
  return true
}

// ════════════════════════════════════════════════════════════════════════════
// CUSTOM RECIPES
// ════════════════════════════════════════════════════════════════════════════

export async function listCustomRecipes(userId: string): Promise<CustomRecipe[]> {
  const { data, error } = await supabase
    .from('custom_recipes')
    .select('*, ingredients:recipe_ingredients(*)')
    .eq('user_id', userId)
    .order('name', { ascending: true })
  if (error) { console.error('listCustomRecipes', error); return [] }

  return (data ?? []).map((r: CustomRecipe) => ({
    ...r,
    ingredients: (r.ingredients ?? []).slice().sort((a, b) => a.position - b.position),
  })) as CustomRecipe[]
}

export async function getCustomRecipe(id: string): Promise<CustomRecipe | null> {
  const { data, error } = await supabase
    .from('custom_recipes')
    .select('*, ingredients:recipe_ingredients(*)')
    .eq('id', id)
    .maybeSingle()
  if (error) { console.error('getCustomRecipe', error); return null }
  if (!data) return null
  const recipe = data as CustomRecipe
  recipe.ingredients = (recipe.ingredients ?? []).slice().sort((a, b) => a.position - b.position)
  return recipe
}

/**
 * Save a recipe + its ingredients. Not transactional (Supabase JS doesn't
 * support transactions), but the UI always reads recipe + ingredients together.
 */
export async function saveCustomRecipe(
  userId: string,
  recipe: Omit<CustomRecipe, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'ingredients'>,
  ingredients: Omit<RecipeIngredient, 'id' | 'recipe_id' | 'created_at'>[],
  existingId?: string
): Promise<CustomRecipe | null> {
  let recipeId: string

  if (existingId) {
    const { error } = await supabase
      .from('custom_recipes')
      .update(recipe)
      .eq('id', existingId)
    if (error) { console.error('saveCustomRecipe update', error); return null }
    recipeId = existingId

    const { error: delErr } = await supabase
      .from('recipe_ingredients')
      .delete()
      .eq('recipe_id', recipeId)
    if (delErr) { console.error('saveCustomRecipe del ingredients', delErr); return null }
  } else {
    const { data, error } = await supabase
      .from('custom_recipes')
      .insert({ ...recipe, user_id: userId })
      .select()
      .single()
    if (error || !data) { console.error('saveCustomRecipe insert', error); return null }
    recipeId = data.id
  }

  if (ingredients.length > 0) {
    const rows = ingredients.map((ing, i) => ({
      ...ing,
      recipe_id: recipeId,
      position: ing.position ?? i,
    }))
    const { error: insErr } = await supabase.from('recipe_ingredients').insert(rows)
    if (insErr) { console.error('saveCustomRecipe insert ingredients', insErr); return null }
  }

  return await getCustomRecipe(recipeId)
}

export async function deleteCustomRecipe(id: string): Promise<boolean> {
  const { error } = await supabase.from('custom_recipes').delete().eq('id', id)
  if (error) { console.error('deleteCustomRecipe', error); return false }
  return true
}

// ─── RECIPE MACRO COMPUTATION ───────────────────────────────────────────────

export function computeRecipeTotalMacros(recipe: CustomRecipe): {
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  sugar_g: number
  fiber_g: number
  total_grams: number
} {
  const ingredients = recipe.ingredients ?? []
  let calories = 0
  let protein_g = 0
  let carbs_g = 0
  let fat_g = 0
  let sugar_g = 0
  let fiber_g = 0
  let total_grams = 0

  for (const ing of ingredients) {
    const factor = ing.grams / 100
    calories += ing.calories_100g * factor
    protein_g += ing.protein_100g * factor
    carbs_g += ing.carbs_100g * factor
    fat_g += ing.fat_100g * factor
    sugar_g += ing.sugar_100g * factor
    fiber_g += ing.fiber_100g * factor
    total_grams += ing.grams
  }

  return { calories, protein_g, carbs_g, fat_g, sugar_g, fiber_g, total_grams }
}

export function computeRecipePer100g(recipe: CustomRecipe): {
  calories_100g: number
  protein_100g: number
  carbs_100g: number
  fat_100g: number
  sugar_100g: number
  fiber_100g: number
  reference_grams: number
} {
  const totals = computeRecipeTotalMacros(recipe)
  const refGrams =
    recipe.portion_mode === 'weight' && recipe.total_grams && recipe.total_grams > 0
      ? recipe.total_grams
      : totals.total_grams || 1

  return {
    calories_100g: (totals.calories * 100) / refGrams,
    protein_100g: (totals.protein_g * 100) / refGrams,
    carbs_100g: (totals.carbs_g * 100) / refGrams,
    fat_100g: (totals.fat_g * 100) / refGrams,
    sugar_100g: (totals.sugar_g * 100) / refGrams,
    fiber_100g: (totals.fiber_g * 100) / refGrams,
    reference_grams: refGrams,
  }
}

// ════════════════════════════════════════════════════════════════════════════
// RECENT / FREQUENT FOODS
// ════════════════════════════════════════════════════════════════════════════

export interface RecentFood {
  food_name: string
  source: FoodSource
  usda_fdc_id: number | null
  custom_food_id: string | null
  custom_recipe_id: string | null

  serving_unit: string | null
  serving_quantity: number
  grams_equivalent: number | null

  calories_100g: number
  protein_100g: number
  carbs_100g: number
  fat_100g: number
  sugar_100g: number
  fiber_100g: number

  last_logged_at: string
  log_count: number
}

/**
 * Returns the user's most-used foods, weighted by frequency × recency.
 * Score = log_count × decay(daysSinceLastLogged), where decay has a
 * 7-day half-life.
 */
export async function getRecentFoods(userId: string, limit = 30): Promise<RecentFood[]> {
  const { data, error } = await supabase
    .from('food_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) { console.error('getRecentFoods', error); return [] }

  const buckets = new Map<string, RecentFood>()
  for (const row of (data ?? []) as FoodEntry[]) {
    const key =
      row.usda_fdc_id != null ? `usda:${row.usda_fdc_id}`
      : row.custom_food_id != null ? `cf:${row.custom_food_id}`
      : row.custom_recipe_id != null ? `cr:${row.custom_recipe_id}`
      : `name:${row.source}:${row.food_name.toLowerCase()}`

    const existing = buckets.get(key)
    if (existing) {
      existing.log_count += 1
      continue
    }

    const g = row.grams_equivalent && row.grams_equivalent > 0 ? row.grams_equivalent : 100
    const factor = 100 / g
    buckets.set(key, {
      food_name: row.food_name,
      source: row.source,
      usda_fdc_id: row.usda_fdc_id ?? null,
      custom_food_id: row.custom_food_id ?? null,
      custom_recipe_id: row.custom_recipe_id ?? null,
      serving_unit: row.serving_unit,
      serving_quantity: row.serving_quantity,
      grams_equivalent: row.grams_equivalent,
      calories_100g: row.calories * factor,
      protein_100g: row.protein_g * factor,
      carbs_100g: row.carbs_g * factor,
      fat_100g: row.fat_g * factor,
      sugar_100g: row.sugar_g * factor,
      fiber_100g: row.fiber_g * factor,
      last_logged_at: row.created_at ?? '',
      log_count: 1,
    })
  }

  const now = Date.now()
  const HALF_LIFE_MS = 7 * 24 * 60 * 60 * 1000

  return Array.from(buckets.values())
    .map(r => {
      const ageMs = r.last_logged_at ? now - new Date(r.last_logged_at).getTime() : Infinity
      const decay = Math.pow(0.5, ageMs / HALF_LIFE_MS)
      return { rec: r, score: r.log_count * decay }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ rec }) => rec)
}

/**
 * Returns the most recent serving (label + quantity) the user used for a
 * given food source. Used to default the Add Food serving picker to
 * "what I picked last time" instead of the first option in the list.
 */
export async function getLastServingForFood(
  userId: string,
  key:
    | { kind: 'usda'; id: number }
    | { kind: 'custom_food'; id: string }
    | { kind: 'custom_recipe'; id: string }
): Promise<{ serving_unit: string | null; serving_quantity: number } | null> {
  let q = supabase
    .from('food_entries')
    .select('serving_unit,serving_quantity')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)

  if (key.kind === 'usda') q = q.eq('usda_fdc_id', key.id)
  else if (key.kind === 'custom_food') q = q.eq('custom_food_id', key.id)
  else q = q.eq('custom_recipe_id', key.id)

  const { data, error } = await q.maybeSingle()
  if (error) { console.error('getLastServingForFood', error); return null }
  if (!data) return null
  return {
    serving_unit: data.serving_unit ?? null,
    serving_quantity: data.serving_quantity ?? 1,
  }
}

/**
 * Copies all food entries from sourceDate to targetDate. Returns the array
 * of newly-inserted entries. If sourceDate has no entries, returns [].
 * Doesn't dedupe — running it twice will copy entries twice.
 */
export async function copyFoodEntriesFromDate(
  userId: string,
  sourceDate: string,
  targetDate: string,
  targetLogId: string | null
): Promise<FoodEntry[]> {
  const sourceEntries = await getFoodEntries(userId, sourceDate)
  if (sourceEntries.length === 0) return []

  const newRows = sourceEntries.map(e => ({
    user_id: userId,
    daily_log_id: targetLogId,
    date: targetDate,
    food_name: e.food_name,
    calories: e.calories,
    protein_g: e.protein_g,
    carbs_g: e.carbs_g,
    fat_g: e.fat_g,
    sugar_g: e.sugar_g,
    fiber_g: e.fiber_g,
    serving_unit: e.serving_unit,
    serving_quantity: e.serving_quantity,
    grams_equivalent: e.grams_equivalent,
    source: e.source,
    usda_fdc_id: e.usda_fdc_id,
    custom_food_id: e.custom_food_id,
    custom_recipe_id: e.custom_recipe_id,
  }))

  const { data, error } = await supabase
    .from('food_entries')
    .insert(newRows)
    .select()
  if (error) { console.error('copyFoodEntriesFromDate', error); return [] }
  return (data ?? []) as FoodEntry[]
}
