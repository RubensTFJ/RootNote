export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);
export const isPreviewMode = process.env.EXPO_PUBLIC_ROOTNOTE_PREVIEW_MODE === 'true' || !isSupabaseConfigured;
export const resolvedSupabaseUrl = supabaseUrl || 'https://placeholder.supabase.co';
export const resolvedSupabaseKey = supabasePublishableKey || 'placeholder-publishable-key';
