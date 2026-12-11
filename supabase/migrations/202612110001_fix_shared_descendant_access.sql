-- A collaborator's share is attached to an ancestor of each task in the
-- shared subtree. Only consider closure rows that actually have a matching
-- share; otherwise the task's depth-0 row wins and incorrectly returns none.
create or replace function public.effective_task_role(p_task_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when t.owner_id = auth.uid() then 'owner'
    else coalesce((
      select s.role::text
      from public.task_closure c
      join public.task_shares s
        on s.root_task_id = c.ancestor_id
       and s.collaborator_id = auth.uid()
      where c.descendant_id = t.id
      order by c.depth asc
      limit 1
    ), 'none')
  end
  from public.tasks t
  where t.id = p_task_id
$$;

revoke all on function public.effective_task_role(uuid) from public;
grant execute on function public.effective_task_role(uuid) to authenticated;
