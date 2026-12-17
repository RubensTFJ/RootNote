create or replace function public.delete_completed_tasks(p_parent_id uuid)
returns table(task_count bigint, comment_count bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_task public.tasks;
  caller_role text;
  target_ids uuid[];
  removed_task_count bigint;
  removed_comment_count bigint;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into parent_task from public.tasks where id = p_parent_id for update;
  caller_role := public.effective_task_role(p_parent_id);
  if parent_task.id is null or caller_role = 'none' then
    raise exception 'task_not_found' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(completed_child.id), '{}'::uuid[])
    into target_ids
  from (
    select id
    from public.tasks
    where parent_id = p_parent_id and completed_at is not null
    for update
  ) completed_child;

  if exists (
    select 1
    from public.tasks child
    join public.task_shares share on share.root_task_id = child.id
    where child.id = any(target_ids) and child.owner_id <> auth.uid()
  ) then
    raise exception 'cannot_delete_share_root' using errcode = '42501';
  end if;

  if caller_role = 'contributor' and exists (
    select 1
    from public.tasks child
    where child.id = any(target_ids) and (
      child.created_by is distinct from auth.uid()
      or exists(select 1 from public.tasks nested where nested.parent_id = child.id)
      or exists(select 1 from public.comments note where note.task_id = child.id and note.author_id <> auth.uid())
    )
  ) then
    raise exception 'permission_denied' using errcode = '42501';
  end if;

  select count(distinct closure.descendant_id), count(distinct note.id)
    into removed_task_count, removed_comment_count
  from public.task_closure closure
  left join public.comments note on note.task_id = closure.descendant_id
  where closure.ancestor_id = any(target_ids);

  delete from public.tasks where id = any(target_ids);

  return query select removed_task_count, removed_comment_count;
end;
$$;

revoke all on function public.delete_completed_tasks(uuid) from public, anon;
grant execute on function public.delete_completed_tasks(uuid) to authenticated;
