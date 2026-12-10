create extension if not exists pgcrypto with schema extensions;

create type public.collaborator_role as enum ('editor', 'contributor');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_check check (
    display_name = btrim(display_name)
    and char_length(display_name) between 1 and 50
  )
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  title text not null,
  completed_at timestamptz,
  position bigint not null default 100,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_id_owner_unique unique (id, owner_id),
  constraint tasks_parent_owner_fk foreign key (parent_id, owner_id)
    references public.tasks(id, owner_id) on delete cascade deferrable initially immediate,
  constraint tasks_title_check check (title = btrim(title) and char_length(title) between 1 and 200),
  constraint tasks_version_check check (version >= 1),
  constraint tasks_root_open_check check (parent_id is not null or completed_at is null)
);

create unique index tasks_one_root_per_owner on public.tasks(owner_id) where parent_id is null;
create index tasks_children_order_idx on public.tasks(owner_id, parent_id, completed_at, position, id);
create index tasks_title_search_idx on public.tasks using gin (to_tsvector('simple', title));

create table public.task_closure (
  ancestor_id uuid not null references public.tasks(id) on delete cascade,
  descendant_id uuid not null references public.tasks(id) on delete cascade,
  depth integer not null check (depth between 0 and 100),
  primary key (ancestor_id, descendant_id)
);
create index task_closure_descendant_idx on public.task_closure(descendant_id, depth, ancestor_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comments_body_check check (body = btrim(body) and char_length(body) between 1 and 10000),
  constraint comments_version_check check (version >= 1)
);
create index comments_task_chronological_idx on public.comments(task_id, created_at, id);
create index comments_body_search_idx on public.comments using gin (to_tsvector('simple', body));

create table public.task_shares (
  id uuid primary key default gen_random_uuid(),
  root_task_id uuid not null unique references public.tasks(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  collaborator_id uuid not null references auth.users(id) on delete cascade,
  role public.collaborator_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_shares_people_differ check (owner_id <> collaborator_id)
);
create index task_shares_collaborator_idx on public.task_shares(collaborator_id, updated_at desc);

create table public.share_invitations (
  id uuid primary key default gen_random_uuid(),
  root_task_id uuid not null references public.tasks(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  role public.collaborator_role not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invitation_expiry_check check (expires_at > created_at),
  constraint invitation_acceptance_pair check ((accepted_by is null) = (accepted_at is null))
);
create index share_invitations_pending_idx on public.share_invitations(owner_id, root_task_id, expires_at)
  where accepted_at is null and revoked_at is null;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger task_shares_set_updated_at before update on public.task_shares
for each row execute function public.set_updated_at();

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
create trigger tasks_protect_immutable before update on public.tasks
for each row execute function public.tasks_protect_immutable_fields();

create or replace function public.comments_protect_immutable_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.task_id <> old.task_id or new.author_id <> old.author_id then
    raise exception 'immutable_comment_fields' using errcode = '22000';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger comments_protect_immutable before update on public.comments
for each row execute function public.comments_protect_immutable_fields();

create or replace function public.tasks_insert_closure()
returns trigger language plpgsql security definer set search_path = '' as $$
declare parent_depth integer;
begin
  insert into public.task_closure(ancestor_id, descendant_id, depth) values (new.id, new.id, 0);
  if new.parent_id is not null then
    select max(depth) into parent_depth from public.task_closure where descendant_id = new.parent_id;
    if coalesce(parent_depth, 0) + 1 > 100 then
      raise exception 'task_depth_exceeded' using errcode = '22000';
    end if;
    insert into public.task_closure(ancestor_id, descendant_id, depth)
      select ancestor_id, new.id, depth + 1
      from public.task_closure where descendant_id = new.parent_id;
  end if;
  return new;
end;
$$;
create trigger tasks_insert_closure after insert on public.tasks
for each row execute function public.tasks_insert_closure();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare requested_name text;
begin
  requested_name := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  if char_length(requested_name) not between 1 and 50 then
    raise exception 'invalid_display_name' using errcode = '22000';
  end if;
  insert into public.profiles(user_id, display_name) values (new.id, requested_name)
    on conflict (user_id) do update set display_name = excluded.display_name;
  insert into public.tasks(owner_id, parent_id, created_by, title, position)
    values (new.id, null, new.id, 'My Tasks', 0)
    on conflict (owner_id) where parent_id is null do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.effective_task_role(p_task_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when t.owner_id = auth.uid() then 'owner'
    when s.role = 'editor' then 'editor'
    when s.role = 'contributor' then 'contributor'
    else 'none'
  end
  from public.tasks t
  left join public.task_closure c on c.descendant_id = t.id
  left join public.task_shares s on s.root_task_id = c.ancestor_id and s.collaborator_id = auth.uid()
  where t.id = p_task_id
  order by case when t.owner_id = auth.uid() then 0 else 1 end, c.depth asc
  limit 1
$$;

create or replace function public.task_access_boundary(p_task_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select case when t.owner_id = auth.uid() then r.id else s.root_task_id end
  from public.tasks t
  left join public.tasks r on r.owner_id = t.owner_id and r.parent_id is null
  left join public.task_closure c on c.descendant_id = t.id
  left join public.task_shares s on s.root_task_id = c.ancestor_id and s.collaborator_id = auth.uid()
  where t.id = p_task_id and (t.owner_id = auth.uid() or s.id is not null)
  order by c.depth asc nulls last limit 1
$$;

revoke all on function public.effective_task_role(uuid) from public;
revoke all on function public.task_access_boundary(uuid) from public;
grant execute on function public.effective_task_role(uuid), public.task_access_boundary(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.task_closure enable row level security;
alter table public.comments enable row level security;
alter table public.task_shares enable row level security;
alter table public.share_invitations enable row level security;

create policy profiles_read_related on public.profiles for select to authenticated using (
  user_id = auth.uid() or exists (
    select 1 from public.task_shares s
    where (s.owner_id = auth.uid() and s.collaborator_id = profiles.user_id)
       or (s.collaborator_id = auth.uid() and s.owner_id = profiles.user_id)
  )
);
create policy profiles_update_self on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tasks_read_accessible on public.tasks for select to authenticated
  using (public.effective_task_role(id) <> 'none');
create policy comments_read_accessible on public.comments for select to authenticated
  using (public.effective_task_role(task_id) <> 'none');
create policy shares_read_participant on public.task_shares for select to authenticated
  using (owner_id = auth.uid() or collaborator_id = auth.uid());

grant select on public.profiles, public.tasks, public.comments, public.task_shares to authenticated;
grant update(display_name) on public.profiles to authenticated;
revoke all on public.task_closure, public.share_invitations from anon, authenticated;
revoke all on public.profiles, public.tasks, public.comments, public.task_shares from anon;

create or replace function public.create_task(p_parent_id uuid, p_title text)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare parent_task public.tasks; result public.tasks; caller_role text; next_position bigint;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  p_title := btrim(p_title);
  if char_length(p_title) not between 1 and 200 then raise exception 'invalid_title' using errcode = '22000'; end if;
  select * into parent_task from public.tasks where id = p_parent_id for share;
  caller_role := public.effective_task_role(p_parent_id);
  if parent_task.id is null or caller_role = 'none' then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  select coalesce(max(position), 0) + 100 into next_position from public.tasks where parent_id = p_parent_id and completed_at is null;
  insert into public.tasks(owner_id, parent_id, created_by, title, position)
    values (parent_task.owner_id, p_parent_id, auth.uid(), p_title, next_position) returning * into result;
  return result;
end;
$$;

create or replace function public.update_task(p_task_id uuid, p_expected_version integer, p_patch jsonb)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare current_task public.tasks; result public.tasks; caller_role text; next_position bigint; requested_completed boolean;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_patch - array['title', 'completed']::text[] <> '{}'::jsonb then raise exception 'invalid_patch' using errcode = '22000'; end if;
  select * into current_task from public.tasks where id = p_task_id for update;
  caller_role := public.effective_task_role(p_task_id);
  if current_task.id is null or caller_role = 'none' then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  if current_task.version <> p_expected_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if caller_role = 'contributor' and current_task.created_by is distinct from auth.uid() then raise exception 'permission_denied' using errcode = '42501'; end if;
  if p_patch ? 'title' and char_length(btrim(p_patch ->> 'title')) not between 1 and 200 then raise exception 'invalid_title' using errcode = '22000'; end if;
  if p_patch ? 'completed' then
    requested_completed := (p_patch ->> 'completed')::boolean;
    if current_task.parent_id is null and requested_completed then raise exception 'personal_root_cannot_complete' using errcode = '22000'; end if;
    if requested_completed is distinct from (current_task.completed_at is not null) then
      select coalesce(max(position), 0) + 100 into next_position from public.tasks
        where parent_id = current_task.parent_id and (completed_at is not null) = requested_completed;
    else next_position := current_task.position;
    end if;
  else requested_completed := current_task.completed_at is not null; next_position := current_task.position;
  end if;
  update public.tasks set
    title = case when p_patch ? 'title' then btrim(p_patch ->> 'title') else title end,
    completed_at = case when requested_completed then coalesce(completed_at, now()) else null end,
    position = next_position,
    version = version + 1
  where id = p_task_id and version = p_expected_version returning * into result;
  if result.id is null then raise exception 'version_conflict' using errcode = '40001'; end if;
  return result;
end;
$$;

create or replace function public.reorder_task(p_task_id uuid, p_expected_version integer, p_before_id uuid default null, p_after_id uuid default null)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare item public.tasks; before_task public.tasks; after_task public.tasks; caller_role text; next_position bigint; result public.tasks;
begin
  select * into item from public.tasks where id = p_task_id for update;
  caller_role := public.effective_task_role(p_task_id);
  if item.id is null or caller_role = 'none' then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  if item.version <> p_expected_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if caller_role = 'contributor' and item.created_by is distinct from auth.uid() then raise exception 'permission_denied' using errcode = '42501'; end if;
  if p_before_id is not null then select * into before_task from public.tasks where id = p_before_id; end if;
  if p_after_id is not null then select * into after_task from public.tasks where id = p_after_id; end if;
  if (before_task.id is not null and (before_task.parent_id is distinct from item.parent_id or (before_task.completed_at is null) <> (item.completed_at is null)))
    or (after_task.id is not null and (after_task.parent_id is distinct from item.parent_id or (after_task.completed_at is null) <> (item.completed_at is null))) then
    raise exception 'invalid_reorder_boundary' using errcode = '22000';
  end if;
  if before_task.id is not null and after_task.id is not null then next_position := (before_task.position + after_task.position) / 2;
  elsif before_task.id is not null then next_position := before_task.position + 100;
  elsif after_task.id is not null then next_position := after_task.position - 100;
  else next_position := item.position;
  end if;
  update public.tasks set position = next_position, version = version + 1 where id = item.id returning * into result;
  return result;
end;
$$;

create or replace function public.move_task(p_task_id uuid, p_expected_version integer, p_new_parent_id uuid, p_before_id uuid default null, p_after_id uuid default null)
returns public.tasks language plpgsql security definer set search_path = '' as $$
declare item public.tasks; destination public.tasks; caller_role text; item_role text; subtree_height integer; destination_depth integer; next_position bigint; result public.tasks;
begin
  select * into item from public.tasks where id = p_task_id for update;
  select * into destination from public.tasks where id = p_new_parent_id for share;
  item_role := public.effective_task_role(p_task_id); caller_role := public.effective_task_role(p_new_parent_id);
  if item.id is null or destination.id is null or item_role = 'none' or caller_role = 'none' then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  if item.version <> p_expected_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if item.parent_id is null or item.owner_id <> destination.owner_id then raise exception 'invalid_move' using errcode = '22000'; end if;
  if exists(select 1 from public.task_shares where root_task_id = item.id) and item.owner_id <> auth.uid() then raise exception 'cannot_move_share_root' using errcode = '42501'; end if;
  if item_role = 'contributor' and (item.created_by is distinct from auth.uid() or exists(select 1 from public.tasks where parent_id = item.id)) then raise exception 'permission_denied' using errcode = '42501'; end if;
  if exists(select 1 from public.task_closure where ancestor_id = item.id and descendant_id = destination.id) then raise exception 'task_cycle' using errcode = '22000'; end if;
  if item.owner_id <> auth.uid() and public.task_access_boundary(item.id) is distinct from public.task_access_boundary(destination.id) then raise exception 'outside_share_scope' using errcode = '42501'; end if;
  select coalesce(max(depth), 0) into subtree_height from public.task_closure where ancestor_id = item.id;
  select coalesce(max(depth), 0) into destination_depth from public.task_closure where descendant_id = destination.id;
  if destination_depth + 1 + subtree_height > 100 then raise exception 'task_depth_exceeded' using errcode = '22000'; end if;

  delete from public.task_closure c
    using public.task_closure subtree
    where subtree.ancestor_id = item.id and c.descendant_id = subtree.descendant_id
      and not exists(select 1 from public.task_closure own where own.ancestor_id = item.id and own.descendant_id = c.ancestor_id);
  insert into public.task_closure(ancestor_id, descendant_id, depth)
    select parent_path.ancestor_id, subtree.descendant_id, parent_path.depth + 1 + subtree.depth
    from public.task_closure parent_path cross join public.task_closure subtree
    where parent_path.descendant_id = destination.id and subtree.ancestor_id = item.id
    on conflict (ancestor_id, descendant_id) do update set depth = excluded.depth;

  select coalesce(max(position), 0) + 100 into next_position from public.tasks
    where parent_id = destination.id and (completed_at is null) = (item.completed_at is null);
  update public.tasks set parent_id = destination.id, position = next_position, version = version + 1 where id = item.id returning * into result;
  return result;
end;
$$;

create or replace function public.get_task_delete_impact(p_task_id uuid)
returns table(task_count bigint, comment_count bigint) language sql stable security definer set search_path = '' as $$
  select count(distinct c.descendant_id), count(distinct m.id)
  from public.task_closure c left join public.comments m on m.task_id = c.descendant_id
  where c.ancestor_id = p_task_id and public.effective_task_role(p_task_id) <> 'none'
$$;

create or replace function public.delete_task(p_task_id uuid, p_expected_version integer)
returns table(task_count bigint, comment_count bigint) language plpgsql security definer set search_path = '' as $$
declare item public.tasks; caller_role text; counts record;
begin
  select * into item from public.tasks where id = p_task_id for update;
  caller_role := public.effective_task_role(p_task_id);
  if item.id is null or caller_role = 'none' then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  if item.version <> p_expected_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if item.parent_id is null then raise exception 'personal_root_cannot_delete' using errcode = '22000'; end if;
  if exists(select 1 from public.task_shares where root_task_id = item.id) and item.owner_id <> auth.uid() then raise exception 'cannot_delete_share_root' using errcode = '42501'; end if;
  if caller_role = 'contributor' and (
    item.created_by is distinct from auth.uid() or exists(select 1 from public.tasks where parent_id = item.id)
    or exists(select 1 from public.comments where task_id = item.id and author_id <> auth.uid())
  ) then raise exception 'permission_denied' using errcode = '42501'; end if;
  select * into counts from public.get_task_delete_impact(p_task_id);
  delete from public.tasks where id = p_task_id;
  return query select counts.task_count, counts.comment_count;
end;
$$;

create or replace function public.create_comment(p_task_id uuid, p_body text)
returns public.comments language plpgsql security definer set search_path = '' as $$
declare result public.comments;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  p_body := btrim(p_body);
  if char_length(p_body) not between 1 and 10000 then raise exception 'invalid_comment' using errcode = '22000'; end if;
  if public.effective_task_role(p_task_id) = 'none' then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  insert into public.comments(task_id, author_id, body) values (p_task_id, auth.uid(), p_body) returning * into result;
  return result;
end;
$$;

create or replace function public.update_comment(p_comment_id uuid, p_expected_version integer, p_body text)
returns public.comments language plpgsql security definer set search_path = '' as $$
declare item public.comments; result public.comments;
begin
  p_body := btrim(p_body);
  if char_length(p_body) not between 1 and 10000 then raise exception 'invalid_comment' using errcode = '22000'; end if;
  select * into item from public.comments where id = p_comment_id for update;
  if item.id is null or public.effective_task_role(item.task_id) = 'none' then raise exception 'comment_not_found' using errcode = 'P0002'; end if;
  if item.author_id <> auth.uid() then raise exception 'permission_denied' using errcode = '42501'; end if;
  if item.version <> p_expected_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.comments set body = p_body, version = version + 1
    where id = p_comment_id and version = p_expected_version returning * into result;
  return result;
end;
$$;

create or replace function public.delete_comment(p_comment_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare item public.comments; task_owner uuid;
begin
  select * into item from public.comments where id = p_comment_id for update;
  if item.id is null or public.effective_task_role(item.task_id) = 'none' then raise exception 'comment_not_found' using errcode = 'P0002'; end if;
  select owner_id into task_owner from public.tasks where id = item.task_id;
  if item.author_id <> auth.uid() and task_owner <> auth.uid() then raise exception 'permission_denied' using errcode = '42501'; end if;
  delete from public.comments where id = p_comment_id;
end;
$$;

create or replace function public.get_accessible_breadcrumb(p_task_id uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select array_agg(t.title order by c.depth desc)
  from public.task_closure c
  join public.tasks t on t.id = c.ancestor_id
  where c.descendant_id = p_task_id
    and c.ancestor_id in (
      select visible.descendant_id from public.task_closure visible
      where visible.ancestor_id = public.task_access_boundary(p_task_id)
    )
    and public.effective_task_role(p_task_id) <> 'none'
$$;

create or replace function public.search_accessible_tasks(p_query text, p_limit integer default 25, p_cursor text default null)
returns table(task_id uuid, title text, completed_at timestamptz, scope text, breadcrumb text[], snippet text, rank real)
language sql stable security definer set search_path = '' as $$
  with matches as (
    select t.id, t.title, t.completed_at,
      case when t.owner_id = auth.uid() then 'Personal' else 'Shared' end as scope,
      public.get_accessible_breadcrumb(t.id) as breadcrumb,
      (
        select left(m.body, 240) from public.comments m
        where m.task_id = t.id and m.body ilike '%' || btrim(p_query) || '%'
        order by m.created_at limit 1
      ) as snippet,
      case when t.title ilike '%' || btrim(p_query) || '%' then 2.0 else 1.0 end::real as rank
    from public.tasks t
    where btrim(p_query) <> '' and public.effective_task_role(t.id) <> 'none'
      and (t.title ilike '%' || btrim(p_query) || '%' or exists (
        select 1 from public.comments m where m.task_id = t.id and m.body ilike '%' || btrim(p_query) || '%'
      ))
  )
  select id, matches.title, matches.completed_at, matches.scope, matches.breadcrumb, matches.snippet, matches.rank
  from matches order by rank desc, lower(matches.title), id limit least(greatest(p_limit, 1), 50)
$$;

create or replace function public.share_scope_overlaps(p_root_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from (
      select root_task_id from public.task_shares
      union all
      select root_task_id from public.share_invitations where accepted_at is null and revoked_at is null and expires_at > now()
    ) existing
    where exists (
      select 1 from public.task_closure c
      where (c.ancestor_id = existing.root_task_id and c.descendant_id = p_root_task_id)
         or (c.ancestor_id = p_root_task_id and c.descendant_id = existing.root_task_id)
    )
  )
$$;

create or replace function public.create_share_invitation(p_root_task_id uuid, p_role public.collaborator_role)
returns table(invitation_id uuid, raw_token text, invitation_code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare task_owner uuid; token text; result_id uuid; result_expiry timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select owner_id into task_owner from public.tasks where id = p_root_task_id;
  if task_owner is distinct from auth.uid() then raise exception 'permission_denied' using errcode = '42501'; end if;
  if (select count(*) from public.share_invitations where owner_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then raise exception 'invitation_rate_limited' using errcode = 'P0001'; end if;
  update public.share_invitations set revoked_at = now()
    where root_task_id = p_root_task_id and accepted_at is null and revoked_at is null;
  if public.share_scope_overlaps(p_root_task_id) then raise exception 'overlapping_share_scope' using errcode = '22000'; end if;
  token := encode(extensions.gen_random_bytes(32), 'hex');
  result_expiry := now() + interval '7 days';
  insert into public.share_invitations(root_task_id, owner_id, role, token_hash, expires_at)
    values (p_root_task_id, auth.uid(), p_role, extensions.digest(token, 'sha256'), result_expiry)
    returning id into result_id;
  -- The copyable code is the full token in uppercase; truncated display codes are never accepted.
  return query select result_id, token, upper(token), result_expiry;
end;
$$;

create or replace function public.inspect_share_invitation(p_raw_token text)
returns table(task_title text, owner_display_name text, offered_role public.collaborator_role, invitation_expiry timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.title, p.display_name, i.role, i.expires_at
  from public.share_invitations i
  join public.tasks t on t.id = i.root_task_id
  join public.profiles p on p.user_id = i.owner_id
  where i.token_hash = extensions.digest(p_raw_token, 'sha256') and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
$$;

create or replace function public.accept_share_invitation(p_raw_token text)
returns public.task_shares language plpgsql security definer set search_path = '' as $$
declare invitation public.share_invitations; result public.task_shares;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists(select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then raise exception 'email_not_verified' using errcode = '42501'; end if;
  select * into invitation from public.share_invitations
    where token_hash = extensions.digest(p_raw_token, 'sha256') and accepted_at is null and revoked_at is null and expires_at > now() for update;
  if invitation.id is null then raise exception 'invalid_invitation' using errcode = 'P0002'; end if;
  if invitation.owner_id = auth.uid() then raise exception 'cannot_accept_own_invitation' using errcode = '22000'; end if;
  if public.share_scope_overlaps(invitation.root_task_id) then
    if not exists(select 1 from public.share_invitations where id = invitation.id and accepted_at is null and revoked_at is null) then raise exception 'overlapping_share_scope' using errcode = '22000'; end if;
    if exists(select 1 from public.task_shares s join public.task_closure c on (c.ancestor_id = s.root_task_id and c.descendant_id = invitation.root_task_id) or (c.ancestor_id = invitation.root_task_id and c.descendant_id = s.root_task_id)) then raise exception 'overlapping_share_scope' using errcode = '22000'; end if;
  end if;
  insert into public.task_shares(root_task_id, owner_id, collaborator_id, role)
    values (invitation.root_task_id, invitation.owner_id, auth.uid(), invitation.role) returning * into result;
  update public.share_invitations set accepted_by = auth.uid(), accepted_at = now() where id = invitation.id;
  return result;
end;
$$;

create or replace function public.decline_share_invitation(p_raw_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  update public.share_invitations set revoked_at = now()
    where token_hash = extensions.digest(p_raw_token, 'sha256') and accepted_at is null and revoked_at is null and expires_at > now();
  if not found then raise exception 'invalid_invitation' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.revoke_share_invitation(p_invitation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.share_invitations set revoked_at = now()
    where id = p_invitation_id and owner_id = auth.uid() and accepted_at is null and revoked_at is null;
  if not found then raise exception 'invitation_not_found' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.change_collaborator_role(p_share_id uuid, p_role public.collaborator_role)
returns public.task_shares language plpgsql security definer set search_path = '' as $$
declare result public.task_shares;
begin
  update public.task_shares set role = p_role where id = p_share_id and owner_id = auth.uid() returning * into result;
  if result.id is null then raise exception 'share_not_found' using errcode = 'P0002'; end if;
  return result;
end;
$$;

create or replace function public.revoke_task_share(p_share_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.task_shares where id = p_share_id and owner_id = auth.uid();
  if not found then raise exception 'share_not_found' using errcode = 'P0002'; end if;
end;
$$;

revoke all on all functions in schema public from public, anon;
grant execute on function public.create_task(uuid, text), public.update_task(uuid, integer, jsonb),
  public.reorder_task(uuid, integer, uuid, uuid), public.move_task(uuid, integer, uuid, uuid, uuid),
  public.get_task_delete_impact(uuid), public.delete_task(uuid, integer),
  public.create_comment(uuid, text), public.update_comment(uuid, integer, text), public.delete_comment(uuid),
  public.get_accessible_breadcrumb(uuid), public.search_accessible_tasks(text, integer, text),
  public.create_share_invitation(uuid, public.collaborator_role), public.inspect_share_invitation(text),
  public.accept_share_invitation(text), public.decline_share_invitation(text), public.revoke_share_invitation(uuid),
  public.change_collaborator_role(uuid, public.collaborator_role), public.revoke_task_share(uuid)
to authenticated;

grant execute on function public.inspect_share_invitation(text) to anon;

do $$
begin
  if exists(select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.profiles, public.tasks, public.comments, public.task_shares;
  end if;
exception when duplicate_object then null;
end $$;
