create or replace function public.leave_task_share(p_share_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  delete from public.task_shares
  where id = p_share_id and collaborator_id = auth.uid();

  if not found then
    raise exception 'share_not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.leave_task_share(uuid) from public, anon;
grant execute on function public.leave_task_share(uuid) to authenticated;
