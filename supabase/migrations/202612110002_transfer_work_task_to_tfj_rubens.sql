-- One-time production data correction requested by the account owner.
-- Fresh databases have neither account, so there is nothing to transfer.
create or replace function public.tasks_protect_immutable_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('rootnote.allow_owner_transfer', true), 'off') <> 'on'
    and (new.owner_id <> old.owner_id or new.created_by is distinct from old.created_by) then
    raise exception 'immutable_task_fields' using errcode = '22000';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  source_user_id uuid;
  destination_user_id uuid;
  destination_root_id uuid;
  moving_task public.tasks;
  task_match_count bigint;
  subtree_task_count bigint;
  transferred_task_count bigint;
  next_position bigint;
begin
  select id into source_user_id
  from auth.users
  where lower(email) = 'rubensgomail@gmail.com';

  select id into destination_user_id
  from auth.users
  where lower(email) = 'tfj.rubens@gmail.com';

  if source_user_id is null and destination_user_id is null then
    raise notice 'RootNote transfer skipped: production accounts are not present.';
    return;
  end if;
  if source_user_id is null then
    raise exception 'RootNote transfer aborted: source account rubensgomail@gmail.com was not found.';
  end if;
  if destination_user_id is null then
    raise exception 'RootNote transfer aborted: destination account tfj.rubens@gmail.com was not found.';
  end if;

  select count(*) into task_match_count
  from public.tasks
  where owner_id = source_user_id
    and parent_id is not null
    and lower(btrim(title)) = 'work';

  if task_match_count <> 1 then
    raise exception 'RootNote transfer aborted: expected exactly one source task named work, found %.', task_match_count;
  end if;

  select * into moving_task
  from public.tasks
  where owner_id = source_user_id
    and parent_id is not null
    and lower(btrim(title)) = 'work'
  limit 1
  for update;

  select id into destination_root_id
  from public.tasks
  where owner_id = destination_user_id and parent_id is null
  for share;

  if destination_root_id is null then
    raise exception 'RootNote transfer aborted: destination personal root was not found.';
  end if;

  select count(*) into subtree_task_count
  from public.task_closure
  where ancestor_id = moving_task.id;

  select coalesce(max(position), 0) + 100 into next_position
  from public.tasks
  where parent_id = destination_root_id
    and (completed_at is not null) = (moving_task.completed_at is not null);

  -- The new owner no longer needs a collaborator record for any shared root
  -- inside the transferred subtree. Other collaborators keep their access.
  delete from public.task_shares share
  using public.task_closure subtree
  where subtree.ancestor_id = moving_task.id
    and subtree.descendant_id = share.root_task_id
    and share.collaborator_id = destination_user_id;

  update public.task_shares share
  set owner_id = destination_user_id
  from public.task_closure subtree
  where subtree.ancestor_id = moving_task.id
    and subtree.descendant_id = share.root_task_id
    and share.owner_id = source_user_id;

  -- Active invitation links follow the task to its new owner. Historical
  -- accepted, expired, and revoked invitations retain their original audit.
  update public.share_invitations invitation
  set owner_id = destination_user_id
  from public.task_closure subtree
  where subtree.ancestor_id = moving_task.id
    and subtree.descendant_id = invitation.root_task_id
    and invitation.owner_id = source_user_id
    and invitation.accepted_at is null
    and invitation.revoked_at is null
    and invitation.expires_at > now();

  -- Remove closure paths through the source tree while preserving all paths
  -- internal to the transferred subtree.
  delete from public.task_closure path
  using public.task_closure subtree
  where subtree.ancestor_id = moving_task.id
    and path.descendant_id = subtree.descendant_id
    and not exists (
      select 1
      from public.task_closure own_path
      where own_path.ancestor_id = moving_task.id
        and own_path.descendant_id = path.ancestor_id
    );

  set constraints tasks_parent_owner_fk deferred;
  perform set_config('rootnote.allow_owner_transfer', 'on', true);

  update public.tasks task
  set owner_id = destination_user_id,
      parent_id = case when task.id = moving_task.id then destination_root_id else task.parent_id end,
      position = case when task.id = moving_task.id then next_position else task.position end,
      version = task.version + 1,
      updated_at = now()
  where exists (
    select 1
    from public.task_closure subtree
    where subtree.ancestor_id = moving_task.id
      and subtree.descendant_id = task.id
  );

  get diagnostics transferred_task_count = row_count;
  perform set_config('rootnote.allow_owner_transfer', 'off', true);

  if transferred_task_count <> subtree_task_count then
    raise exception 'RootNote transfer aborted: expected to transfer % tasks, transferred %.', subtree_task_count, transferred_task_count;
  end if;

  insert into public.task_closure(ancestor_id, descendant_id, depth)
  select destination_path.ancestor_id,
         subtree.descendant_id,
         destination_path.depth + 1 + subtree.depth
  from public.task_closure destination_path
  cross join public.task_closure subtree
  where destination_path.descendant_id = destination_root_id
    and subtree.ancestor_id = moving_task.id
  on conflict (ancestor_id, descendant_id) do update set depth = excluded.depth;

  raise notice 'RootNote transfer complete: moved task % and % total subtree tasks.', moving_task.id, transferred_task_count;
end
$$;

-- Restore the normal immutable-owner protection before this migration commits.
create or replace function public.tasks_protect_immutable_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.owner_id <> old.owner_id or new.created_by is distinct from old.created_by then
    raise exception 'immutable_task_fields' using errcode = '22000';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
