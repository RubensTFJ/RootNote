import type { Json } from '@/lib/supabase/database.types';
import { supabase } from '@/lib/supabase/client';

export async function fetchTask(taskId: string) {
  const { data, error } = await supabase.from('tasks').select('*').eq('id', taskId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchChildren(taskId: string) {
  const { data, error } = await supabase.from('tasks').select('*').eq('parent_id', taskId).order('completed_at', { ascending: true, nullsFirst: true }).order('position');
  if (error) throw error;
  return data;
}

export async function createTask(parentId: string, title: string) {
  const { data, error } = await supabase.rpc('create_task', { p_parent_id: parentId, p_title: title });
  if (error) throw error;
  return data;
}

export async function updateTask(taskId: string, expectedVersion: number, patch: { title?: string; completed?: boolean }) {
  const { data, error } = await supabase.rpc('update_task', { p_task_id: taskId, p_expected_version: expectedVersion, p_patch: patch as Json });
  if (error) throw error;
  return data;
}

export async function moveTask(taskId: string, expectedVersion: number, parentId: string) {
  const { data, error } = await supabase.rpc('move_task', { p_task_id: taskId, p_expected_version: expectedVersion, p_new_parent_id: parentId });
  if (error) throw error;
  return data;
}

export async function reorderTask(taskId: string, expectedVersion: number, beforeId: string | null, afterId: string | null) {
  const { data, error } = await supabase.rpc('reorder_task', { p_task_id: taskId, p_expected_version: expectedVersion, p_before_id: beforeId, p_after_id: afterId });
  if (error) throw error;
  return data;
}

export async function deleteTask(taskId: string, expectedVersion: number) {
  const { data, error } = await supabase.rpc('delete_task', { p_task_id: taskId, p_expected_version: expectedVersion });
  if (error) throw error;
  return data;
}

export async function deleteCompletedTasks(parentId: string) {
  const { data, error } = await supabase.rpc('delete_completed_tasks', { p_parent_id: parentId });
  if (error) throw error;
  return data;
}
