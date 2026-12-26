-- Admin: adds protected role changes and account suspend/ban management RPCs.
-- Requires admin/202611180008_admin_role_hierarchy.sql and 0009.

create or replace function public.admin_update_user_role(
  p_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_current_role text;
  v_rows_updated integer;
begin
  if v_actor_id is null then
    raise exception 'Sign in is required'
      using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.user_roles
    where user_id = v_actor_id
      and role = 'founder'
  ) then
    raise exception 'Only the Founder can change account roles'
      using errcode = '42501';
  end if;
  if exists (
    select 1
    from public.user_account_access
    where user_id = v_actor_id
      and status in ('suspended', 'banned')
  ) then
    raise exception 'A blocked account cannot manage user roles'
      using errcode = '42501';
  end if;
  if p_user_id is null or p_role is null
    or p_role not in ('user', 'admin', 'moderator') then
    raise exception 'Choose a valid user and role';
  end if;

  perform 1
  from auth.users
  where id = p_user_id
  for update;
  if not found then
    raise exception 'The target account does not exist';
  end if;

  select role into v_current_role
  from public.user_roles
  where user_id = p_user_id
  for update;
  if v_current_role = 'founder' then
    raise exception 'Founder roles can only be changed by a developer through SQL'
      using errcode = '42501';
  end if;

  if p_role = 'user' then
    delete from public.user_roles
    where user_id = p_user_id
      and role in ('admin', 'moderator');
  else
    insert into public.user_roles (user_id, role)
    values (p_user_id, p_role)
    on conflict (user_id) do update
      set role = excluded.role
      where public.user_roles.role <> 'founder';
    get diagnostics v_rows_updated = row_count;
    if v_rows_updated = 0 then
      raise exception 'Founder roles can only be changed by a developer through SQL'
        using errcode = '42501';
    end if;
  end if;
end;
$$;

revoke all on function public.admin_update_user_role(uuid, text) from public, anon;
grant execute on function public.admin_update_user_role(uuid, text) to authenticated;

create or replace function public.admin_set_user_account_access(
  p_user_id uuid,
  p_decision text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
  v_status text := 'active';
  v_suspended_before_ban boolean := false;
  v_auth_banned boolean := false;
  v_next_status text;
begin
  if v_actor_id is null or p_user_id is null or p_user_id = v_actor_id then
    raise exception 'A valid target account is required'
      using errcode = '42501';
  end if;

  select role into v_actor_role
  from public.user_roles
  where user_id = v_actor_id;
  if v_actor_role is null then
    raise exception 'Admin access required'
      using errcode = '42501';
  end if;
  if exists (
    select 1
    from public.user_account_access
    where user_id = v_actor_id
      and status in ('suspended', 'banned')
  ) then
    raise exception 'A blocked account cannot manage platform access'
      using errcode = '42501';
  end if;

  if p_decision in ('ban', 'unban') then
    if v_actor_role not in ('founder', 'admin') then
      raise exception 'Founder or Admin access required to ban accounts'
        using errcode = '42501';
    end if;
  elsif p_decision in ('suspend', 'restore') then
    if v_actor_role <> 'founder' then
      raise exception 'Only the Founder can suspend accounts'
        using errcode = '42501';
    end if;
  else
    raise exception 'Choose a valid account access action';
  end if;

  select coalesce(banned_until > now(), false)
    into v_auth_banned
  from auth.users
  where id = p_user_id
  for update;
  if not found then
    raise exception 'The target account does not exist';
  end if;

  select coalesce(
    (select role from public.user_roles where user_id = p_user_id),
    'user'
  ) into v_target_role;
  if v_target_role = 'founder' then
    raise exception 'Founder accounts can only be changed by a developer through SQL'
      using errcode = '42501';
  end if;
  if v_actor_role = 'admin'
    and v_target_role = 'admin'
    and p_decision in ('ban', 'unban') then
    raise exception 'Admins cannot ban or unban another Admin'
      using errcode = '42501';
  end if;

  select status, suspended_before_ban
    into v_status, v_suspended_before_ban
  from public.user_account_access
  where user_id = p_user_id
  for update;
  v_status := coalesce(v_status, 'active');
  v_suspended_before_ban := coalesce(v_suspended_before_ban, false);

  if p_decision = 'ban' then
    if v_status = 'banned' then
      raise exception 'This account is already banned';
    end if;
    v_next_status := 'banned';
    v_suspended_before_ban := v_status = 'suspended';
  elsif p_decision = 'unban' then
    if v_status <> 'banned' and not (v_status = 'active' and v_auth_banned) then
      raise exception 'This account is not banned';
    end if;
    v_next_status := case
      when v_status = 'banned' and v_suspended_before_ban then 'suspended'
      else 'active'
    end;
    v_suspended_before_ban := false;
  elsif p_decision = 'suspend' then
    if v_status = 'banned' then
      raise exception 'Remove the platform ban before suspending this account';
    end if;
    if v_status = 'suspended' then
      raise exception 'This account is already suspended';
    end if;
    v_next_status := 'suspended';
    v_suspended_before_ban := false;
  else
    if v_status <> 'suspended' then
      raise exception 'This account is not suspended';
    end if;
    v_next_status := 'active';
    v_suspended_before_ban := false;
  end if;

  insert into public.user_account_access (
    user_id, status, suspended_before_ban, updated_by, updated_at
  )
  values (
    p_user_id, v_next_status, v_suspended_before_ban, v_actor_id, now()
  )
  on conflict (user_id) do update
    set status = excluded.status,
        suspended_before_ban = excluded.suspended_before_ban,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;

  return v_next_status;
end;
$$;

revoke all on function public.admin_set_user_account_access(uuid, text) from public, anon;
grant execute on function public.admin_set_user_account_access(uuid, text) to authenticated;

notify pgrst, 'reload schema';
