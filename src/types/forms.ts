// src/types/forms.ts

import type {
  CookedStatus,
  DailyLog,
  FoodEntry,
  WorkoutType,
} from './index';

export interface DailyLogFormValues {
  sleep_hours: number | null;

  cooked: CookedStatus | null;
  cook_minutes: number | null;

  workout_type: WorkoutType | null;
  workout_minutes: number | null;
  workout_intensity: number | null;

  water_cups: number | null;
  weight_lbs: number | null;

  time_worked_hrs: number | null;
  money_spent: number | null;
  screen_time_hrs: number | null;

  mood: 1 | 2 | 3 | 4 | 5 | null;

  notes_slipped: string;
  notes_worked: string;
}

export interface FoodEntryFormValues {
  food_name: string;

  serving_quantity: number;
  serving_unit: string;

  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sugar_g: number;
  fiber_g: number;
}

export interface SettingsFormValues {
  // Recovery & Health
  sleep_target: number;
  water_target: number;
  weight_goal: number;

  // Nutrition Targets
  calorie_target: number;
  protein_target: number;
  carbs_target: number;
  fat_target: number;
  sugar_max: number;
  fiber_min: number;

  // Habit Goals
  workout_sessions: number;
  cooking_sessions: number;
  focus_hours: number;

  // Lifestyle Preferences
  screen_limit: number;
  weekly_budget: number;
}

export type DailyLogWithFoods = DailyLog & {
  food_entries: FoodEntry[];
};
