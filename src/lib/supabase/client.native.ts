import 'react-native-url-polyfill/auto';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from './database.types';
import { resolvedSupabaseKey, resolvedSupabaseUrl } from './config';
import { supabaseFetch } from './native-fetch';
import { createResilientStorage } from './resilient-storage';
import { createSecureStoreAdapter } from './secure-store-adapter';

const secureStoreAdapter = createResilientStorage(createSecureStoreAdapter(SecureStore));

export const supabase = createClient<Database>(resolvedSupabaseUrl, resolvedSupabaseKey, {
  global: { fetch: supabaseFetch },
  auth: { storage: secureStoreAdapter, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
