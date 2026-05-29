// src/types/index.ts

export type CookedStatus = 'Y' | 'N' | '-';

export type WorkoutType =
  | 'Lift'
  | 'Run'
  | 'Bike'
  | 'Swim'
  | 'Walk'
  | 'Yoga'
  | 'HIIT'
  | 'Sport'
  | 'Other'
  | 'rest';

export type FoodSource =
  | 'usda'
  | 'custom_food'
  | 'custom_recipe'
  | 'manual'
  | 'open_food_facts'; // legacy

export type ServingUnit =
  | '100g'
  | 'serving'
  | 'cup'
  | 'tbsp'
  | 'tsp'
  | 'oz'
  | 'lb'
  | 'piece'
  | 'custom_g';

export interface Profile {
  id: string;
  created_at?: string;
  updated_at?: string;

  display_name?: string | null;

  sleep_target: number;
  water_target: number;
  weight_goal: number;

  calorie_target: number;
  protein_target: number;
  carbs_target: number;
  fat_target: number;
  sugar_max: number;
  fiber_min: number;

  workout_sessions: number;
  cooking_sessions: number;
  focus_hours: number;

  screen_limit: number;
  weekly_budget: number;
}

export interface DailyLog {
  id: string;
  user_id: string;
  date: string;
  created_at?: string;
  updated_at?: string;

  sleep_hours: number | null;
  sleep_hit: boolean | null;

  cooked: CookedStatus | null;
  cook_minutes: number | null;

  workout_type: WorkoutType | null;
  workout_minutes: number | null;
  workout_intensity: number | null;

  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  sugar_g: number | null;
  fiber_g: number | null;

  water_cups: number | null;
  weight_lbs: number | null;

  time_worked_hrs: number | null;
  money_spent: number | null;
  screen_time_hrs: number | null;

  mood: 1 | 2 | 3 | 4 | 5 | null;

  score: number | null;
  score_max: number | null;

  notes_slipped: string | null;
  notes_worked: string | null;
}

export interface FoodEntry {
  id: string;
  user_id: string;
  daily_log_id: string | null;
  date: string;
  created_at?: string;

  food_name: string;

  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sugar_g: number;
  fiber_g: number;

  serving_unit: string | null;
  serving_quantity: number;
  grams_equivalent: number | null;

  source: FoodSource;

  // Source references (any combination of these may be null)
  usda_fdc_id: number | null;
  custom_food_id: string | null;
  custom_recipe_id: string | null;
}

// ─── CUSTOM FOODS ───────────────────────────────────────────────────────────

export interface CustomFoodServingSize {
  label: string;
  grams: number;
}

export interface CustomFood {
  id: string;
  user_id: string;
  created_at?: string;
  updated_at?: string;

  name: string;
  brand: string | null;

  calories_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
  sugar_100g: number;
  fiber_100g: number;

  serving_sizes: CustomFoodServingSize[];
  notes: string | null;
}

// ─── CUSTOM RECIPES ─────────────────────────────────────────────────────────

export type RecipePortionMode = 'servings' | 'weight';

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  created_at?: string;

  // Exactly one of these will be non-null
  usda_fdc_id: number | null;
  custom_food_id: string | null;

  name: string;

  // Snapshot of macros per 100g at time of add
  calories_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
  sugar_100g: number;
  fiber_100g: number;

  grams: number;
  serving_label: string | null;
  serving_quantity: number | null;

  position: number;
}

export interface CustomRecipe {
  id: string;
  user_id: string;
  created_at?: string;
  updated_at?: string;

  name: string;
  portion_mode: RecipePortionMode;
  servings_yield: number | null;
  total_grams: number | null;
  notes: string | null;

  // Hydrated by listCustomRecipes / getCustomRecipe (not a DB column)
  ingredients?: RecipeIngredient[];
}

// ─── USDA FOOD DATA CENTRAL ─────────────────────────────────────────────────

export type USDADataType =
  | 'Foundation'
  | 'SR Legacy'
  | 'Branded'
  | 'Survey (FNDDS)';

/**
 * Normalized USDA food (per-100g macros, identical shape to CustomFood
 * for nutrition purposes). Use this everywhere downstream of api.ts.
 */
export interface USDAFood {
  fdc_id: number;
  name: string;
  brand: string | null;
  data_type: USDADataType;

  calories_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
  sugar_100g: number;
  fiber_100g: number;

  // Built from foodPortions / labelNutrients when available
  serving_sizes: CustomFoodServingSize[];
}

export interface USDASearchResult extends USDAFood {
  // Search-only — relevance score from USDA, lower = better match
  rank?: number;
}

// ─── DASHBOARD / WEEKLY REVIEW (existing) ───────────────────────────────────

export interface WeeklyReview {
  id: string;
  user_id: string;
  week_start: string;
  created_at?: string;
  updated_at?: string;

  sleep_hits: number | null;
  cooking_hits: number | null;
  workout_count: number | null;
  avg_calories: number | null;
  avg_protein: number | null;

  notes_slipped: string | null;
  notes_worked: string | null;
  one_change: string | null;
}

// Note: ScoreBreakdown lives in src/lib/score.ts (canonical).

export interface DashboardStats {
  averageScore: number;
  sleepHitRate: number;
  cookingHitRate: number;
  workoutHitRate: number;
  proteinHitRate: number;
  calorieHitRate: number;
  waterHitRate: number;
  screenHitRate: number;
  moneyHitRate: number;
  currentStreak: number;
  bestStreak: number;
}

export interface MacroTotals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sugar_g: number;
  fiber_g: number;
}

export interface AuthContextType {
  user: import('@supabase/supabase-js').User | null;
  session: import('@supabase/supabase-js').Session | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface WeeklyTrendPoint {
  date: string;
  value: number;
}

export * from './forms';
export * from './supabase';
