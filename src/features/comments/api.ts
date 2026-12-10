import { supabase } from '@/lib/supabase/client';

export async function fetchComments(taskId: string, from = 0) {
  const { data, error } = await supabase.from('comments').select('*').eq('task_id', taskId).order('created_at').order('id').range(from, from + 49);
  if (error) throw error;
  return data;
}
export async function createComment(taskId: string, body: string) {
  const { data, error } = await supabase.rpc('create_comment', { p_task_id: taskId, p_body: body });
  if (error) throw error; return data;
}
export async function updateComment(commentId: string, expectedVersion: number, body: string) {
  const { data, error } = await supabase.rpc('update_comment', { p_comment_id: commentId, p_expected_version: expectedVersion, p_body: body });
  if (error) throw error; return data;
}
export async function deleteComment(commentId: string) {
  const { error } = await supabase.rpc('delete_comment', { p_comment_id: commentId });
  if (error) throw error;
}
