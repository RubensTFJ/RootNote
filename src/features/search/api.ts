import { supabase } from '@/lib/supabase/client';

export async function searchAccessibleTasks(query: string) {
  if (!query.trim()) return [];
  const { data, error } = await supabase.rpc('search_accessible_tasks', { p_query: query.trim(), p_limit: 25 });
  if (error) throw error;
  return data;
}
