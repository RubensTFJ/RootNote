import type { RealtimeChannel } from '@supabase/supabase-js';

import { queryClient, queryKeys } from '@/lib/query/client';

import { supabase } from './client';

export function subscribeToTask(taskId: string): RealtimeChannel {
  return supabase.channel(`task:${taskId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.task(taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.children(taskId) });
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: `task_id=eq.${taskId}` }, () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.comments(taskId) });
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'task_shares' }, () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.shares });
      queryClient.invalidateQueries({ queryKey: queryKeys.task(taskId) });
    })
    .subscribe();
}

export async function unsubscribe(channel: RealtimeChannel) {
  await supabase.removeChannel(channel);
}
