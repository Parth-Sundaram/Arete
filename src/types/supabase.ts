import type { Session, User } from '@supabase/supabase-js';
export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
}
export interface SupabaseEnv {
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_ANON_KEY: string;
}
