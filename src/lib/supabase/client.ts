import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';
import { resolvedSupabaseKey, resolvedSupabaseUrl } from './config';
import { supabaseFetch } from './native-fetch';
import { createResilientStorage } from './resilient-storage';

const nativeAuthStorage = createResilientStorage(AsyncStorage);

export const supabase = createClient<Database>(resolvedSupabaseUrl, resolvedSupabaseKey, {
  global: {
    fetch: supabaseFetch,
  },
  auth: {
    ...(Platform.OS !== 'web' ? { storage: nativeAuthStorage } : {}),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: Platform.OS === 'web',
    flowType: 'pkce',
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
