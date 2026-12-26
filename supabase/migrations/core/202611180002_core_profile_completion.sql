-- Core: adds complete team/player profile validation and private profile-image storage.
-- Requires core/202611180001_core_profile.sql.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'profile-images',
  'profile-images',
  false,
  102400,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can view their own profile images" on storage.objects;
create policy "Users can view their own profile images"
on storage.objects for select
to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can upload their own profile images" on storage.objects;
create policy "Users can upload their own profile images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can update their own profile images" on storage.objects;
create policy "Users can update their own profile images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can delete their own profile images" on storage.objects;
create policy "Users can delete their own profile images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

update public.players
set role = null
where slot = 1 and role = 'IGL';

alter table public.players
  drop constraint if exists players_role_matches_slot;

alter table public.players
  add constraint players_role_matches_slot
  check (
    slot between 1 and 5
    and (
      role is null
      or role in ('Rusher', 'Bomber', 'Supporter', 'Sniper', 'Rifler')
    )
  );

create or replace function public.save_my_profile(
  p_team_name text,
  p_team_tag text,
  p_logo_path text,
  p_social_link text,
  p_players jsonb,
  p_manager jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_team_id uuid;
  v_player jsonb;
  v_slot smallint;
  v_seen_slots boolean[] := array[false, false, false, false, false];
begin
  if v_owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if nullif(btrim(p_team_name), '') is null
    or nullif(btrim(p_team_tag), '') is null
    or nullif(btrim(p_social_link), '') is null
    or p_logo_path is null
    or coalesce(p_logo_path, '') !~ (
      '^' || v_owner_id::text || '/team/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$'
    ) then
    raise exception 'Complete the required team fields and upload a valid team logo';
  end if;

  if coalesce(pg_catalog.jsonb_typeof(p_players), '') <> 'array' then
    raise exception 'The roster must be an array';
  end if;

  if pg_catalog.jsonb_array_length(p_players) not between 4 and 5 then
    raise exception 'The roster must contain four required players and at most one substitute';
  end if;

  for v_player in
    select value from pg_catalog.jsonb_array_elements(p_players)
  loop
    if pg_catalog.jsonb_typeof(v_player) <> 'object' then
      raise exception 'Each roster entry must be an object';
    end if;

    v_slot := (v_player->>'slot')::smallint;
    if v_slot is null or v_slot < 1 or v_slot > 5 then
      raise exception 'Roster slots must be unique values from 1 to 5';
    end if;
    if v_seen_slots[v_slot] then
      raise exception 'Roster slots must be unique values from 1 to 5';
    end if;
    v_seen_slots[v_slot] := true;

    if nullif(btrim(v_player->>'full_name'), '') is null
      or nullif(btrim(v_player->>'game_uid'), '') is null
      or nullif(btrim(v_player->>'in_game_name'), '') is null
      or nullif(btrim(v_player->>'whatsapp_number'), '') is null
      or nullif(btrim(v_player->>'email'), '') is null
      or coalesce(v_player->>'role', '') not in ('Rusher', 'Bomber', 'Supporter', 'Sniper', 'Rifler')
      or coalesce(v_player->>'image_path', '') !~ (
        '^' || v_owner_id::text || '/players/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$'
      ) then
      raise exception 'Player fields, roles, or image paths are invalid';
    end if;
  end loop;

  if not v_seen_slots[1] or not v_seen_slots[2]
    or not v_seen_slots[3] or not v_seen_slots[4] then
    raise exception 'Roster slots 1 through 4 are required';
  end if;

  insert into public.teams (owner_id, team_name, team_tag, logo_path, social_link)
  values (v_owner_id, p_team_name, p_team_tag, p_logo_path, p_social_link)
  on conflict (owner_id) do update
  set
    team_name = excluded.team_name,
    team_tag = excluded.team_tag,
    logo_path = excluded.logo_path,
    social_link = excluded.social_link
  returning id into v_team_id;

  delete from public.players
  where team_id = v_team_id;

  for v_player in
    select value from pg_catalog.jsonb_array_elements(p_players)
  loop
    insert into public.players (
      team_id,
      slot,
      full_name,
      game_uid,
      in_game_name,
      role,
      whatsapp_number,
      email,
      image_path
    )
    values (
      v_team_id,
      (v_player->>'slot')::smallint,
      v_player->>'full_name',
      v_player->>'game_uid',
      v_player->>'in_game_name',
      v_player->>'role',
      v_player->>'whatsapp_number',
      v_player->>'email',
      v_player->>'image_path'
    );
  end loop;

  if p_manager is null or p_manager = '{}'::jsonb then
    delete from public.managers where team_id = v_team_id;
  else
    insert into public.managers (
      team_id,
      full_name,
      whatsapp_number,
      phone_number,
      email
    )
    values (
      v_team_id,
      nullif(p_manager->>'full_name', ''),
      nullif(p_manager->>'whatsapp_number', ''),
      nullif(p_manager->>'phone_number', ''),
      nullif(p_manager->>'email', '')
    )
    on conflict (team_id) do update
    set
      full_name = excluded.full_name,
      whatsapp_number = excluded.whatsapp_number,
      phone_number = excluded.phone_number,
      email = excluded.email;
  end if;

  return v_team_id;
end;
$$;

revoke all on function public.save_my_profile(text, text, text, text, jsonb, jsonb)
from public, anon;
grant execute on function public.save_my_profile(text, text, text, text, jsonb, jsonb)
to authenticated;
