-- Admin: adds the server-only RPC for editing a user's team and roster details.
-- Requires core/202611180001_core_profile.sql and 0002.

create or replace function public.admin_update_user_profile(
  p_owner_id uuid,
  p_team_name text,
  p_team_tag text,
  p_social_link text,
  p_players jsonb,
  p_manager jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_id uuid;
  v_player jsonb;
  v_slot smallint;
  v_seen_slots boolean[] := array[false, false, false, false, false];
  v_existing_count integer;
begin
  if p_owner_id is null then
    raise exception 'A valid account is required';
  end if;
  if p_team_name is not null and length(p_team_name) > 120 then
    raise exception 'Team name is too long';
  end if;
  if p_team_tag is not null and length(p_team_tag) > 32 then
    raise exception 'Team tag is too long';
  end if;
  if p_social_link is not null
    and (length(p_social_link) > 2048 or p_social_link !~ '^https?://') then
    raise exception 'Enter a valid team social link';
  end if;
  if coalesce(pg_catalog.jsonb_typeof(p_players), '') <> 'array' then
    raise exception 'Player profiles must be an array';
  end if;
  if p_manager is not null and pg_catalog.jsonb_typeof(p_manager) <> 'object' then
    raise exception 'Manager profile must be an object';
  end if;

  select id into v_team_id
  from public.teams
  where owner_id = p_owner_id
  for update;
  if not found then
    raise exception 'This account does not have a team profile';
  end if;

  select count(*) into v_existing_count
  from public.players
  where team_id = v_team_id;
  if pg_catalog.jsonb_array_length(p_players) <> v_existing_count then
    raise exception 'Refresh the page before editing the player roster';
  end if;

  update public.teams
  set team_name = nullif(btrim(p_team_name), ''),
      team_tag = nullif(btrim(p_team_tag), ''),
      social_link = nullif(btrim(p_social_link), ''),
      updated_at = now()
  where id = v_team_id;

  for v_player in
    select value from pg_catalog.jsonb_array_elements(p_players)
  loop
    if pg_catalog.jsonb_typeof(v_player) <> 'object'
      or coalesce(v_player->>'slot', '') !~ '^[1-5]$' then
      raise exception 'Invalid player slot';
    end if;
    v_slot := (v_player->>'slot')::smallint;
    if v_seen_slots[v_slot] then
      raise exception 'Duplicate player slot';
    end if;
    v_seen_slots[v_slot] := true;

    if length(coalesce(v_player->>'full_name', '')) > 120
      or length(coalesce(v_player->>'in_game_name', '')) > 120
      or length(coalesce(v_player->>'game_uid', '')) > 100
      or length(coalesce(v_player->>'whatsapp_number', '')) > 40
      or length(coalesce(v_player->>'email', '')) > 254
      or (nullif(v_player->>'email', '') is not null
        and (v_player->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
      or coalesce(v_player->>'role', '') not in (
        '', 'Rusher', 'Bomber', 'Supporter', 'Sniper', 'Rifler'
      ) then
      raise exception 'Invalid player profile details';
    end if;

    update public.players
    set full_name = nullif(btrim(v_player->>'full_name'), ''),
        game_uid = nullif(btrim(v_player->>'game_uid'), ''),
        in_game_name = nullif(btrim(v_player->>'in_game_name'), ''),
        role = nullif(btrim(v_player->>'role'), ''),
        whatsapp_number = nullif(btrim(v_player->>'whatsapp_number'), ''),
        email = nullif(btrim(v_player->>'email'), ''),
        updated_at = now()
    where team_id = v_team_id and slot = v_slot;
    if not found then
      raise exception 'Refresh the page before editing the player roster';
    end if;
  end loop;

  if p_manager is null or p_manager = '{}'::jsonb then
    delete from public.managers where team_id = v_team_id;
  else
    if length(coalesce(p_manager->>'full_name', '')) > 120
      or length(coalesce(p_manager->>'whatsapp_number', '')) > 40
      or length(coalesce(p_manager->>'phone_number', '')) > 40
      or length(coalesce(p_manager->>'email', '')) > 254
      or (nullif(p_manager->>'email', '') is not null
        and (p_manager->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
      raise exception 'Invalid manager profile details';
    end if;

    insert into public.managers (
      team_id, full_name, whatsapp_number, phone_number, email
    )
    values (
      v_team_id,
      nullif(btrim(p_manager->>'full_name'), ''),
      nullif(btrim(p_manager->>'whatsapp_number'), ''),
      nullif(btrim(p_manager->>'phone_number'), ''),
      nullif(btrim(p_manager->>'email'), '')
    )
    on conflict (team_id) do update
    set full_name = excluded.full_name,
        whatsapp_number = excluded.whatsapp_number,
        phone_number = excluded.phone_number,
        email = excluded.email,
        updated_at = now();
  end if;
end;
$$;

revoke all on function public.admin_update_user_profile(uuid, text, text, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.admin_update_user_profile(uuid, text, text, text, jsonb, jsonb)
  to service_role;
