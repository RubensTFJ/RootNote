import { fetch as xhrFetch } from 'whatwg-fetch';
import { Platform } from 'react-native';

/**
 * Expo SDK 56 installs expo/fetch as the native global. Some Android devices
 * can leave those requests pending indefinitely even though the same host is
 * reachable in Chrome. React Native's established fetch implementation uses
 * its native XMLHttpRequest transport, so use that path for Supabase on mobile.
 */
export const supabaseFetch: typeof globalThis.fetch = (input, init) => {
  if (Platform.OS === 'web') return globalThis.fetch(input, init);
  return xhrFetch(input, init);
};
