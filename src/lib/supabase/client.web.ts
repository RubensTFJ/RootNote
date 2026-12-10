import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

import type { Database } from './database.types';
import { resolvedSupabaseKey, resolvedSupabaseUrl } from './config';

export const supabase = createClient<Database>(resolvedSupabaseUrl, resolvedSupabaseKey, {
  auth: {
    persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce',
    storage: typeof window === 'undefined' ? undefined : window.localStorage,
  },
});
