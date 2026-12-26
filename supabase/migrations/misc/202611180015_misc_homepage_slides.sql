-- Misc: manages public homepage promotional slides and their image bucket.
-- Requires core/202611180003_core_tournaments.sql and admin/202611180008.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'homepage-slides',
  'homepage-slides',
  true,
  102400,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.homepage_slides (
  id uuid primary key default gen_random_uuid(),
  image_path text not null unique check (
    image_path ~ '^slides/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$'
  ),
  destination_url text not null check (
    length(btrim(destination_url)) between 1 and 2048
    and destination_url ~* '^https?://'
  ),
  position smallint not null check (position between 1 and 5),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint homepage_slides_position_unique
    unique (position) deferrable initially deferred
);

alter table public.homepage_slides enable row level security;
revoke all on public.homepage_slides from anon, authenticated;
grant select on public.homepage_slides to authenticated;

drop policy if exists "Founder can view homepage slides"
  on public.homepage_slides;
create policy "Founder can view homepage slides"
on public.homepage_slides for select
to authenticated
using (
  exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  )
);

create or replace function public.create_homepage_slide(
  p_image_path text,
  p_destination_url text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_position smallint;
  v_slide_id uuid;
begin
  if not exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;

  if p_image_path is null
    or p_image_path !~ '^slides/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$'
    or p_destination_url is null
    or length(btrim(p_destination_url)) not between 1 and 2048
    or p_destination_url !~* '^https?://' then
    raise exception 'A valid image path and HTTP(S) destination URL are required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('homepage-slides', 0)
  );

  select slots.slot::smallint into v_position
  from pg_catalog.generate_series(1, 5) as slots(slot)
  where not exists (
    select 1
    from public.homepage_slides
    where position = slots.slot
  )
  order by slots.slot
  limit 1;

  if v_position is null then
    raise exception 'The homepage slider can contain up to five slides';
  end if;

  insert into public.homepage_slides (
    image_path,
    destination_url,
    position,
    is_active
  )
  values (
    p_image_path,
    p_destination_url,
    v_position,
    true
  )
  returning id into v_slide_id;

  return v_slide_id;
end;
$$;

create or replace function public.set_homepage_slide_active(
  p_slide_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;
  if p_is_active is null then
    raise exception 'A slide activation state is required';
  end if;

  update public.homepage_slides
  set is_active = p_is_active
  where id = p_slide_id;

  if not found then
    raise exception 'Homepage slide not found';
  end if;
end;
$$;

create or replace function public.move_homepage_slide(
  p_slide_id uuid,
  p_direction text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_position smallint;
  v_neighbor_id uuid;
  v_neighbor_position smallint;
begin
  if not exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;
  if p_direction not in ('up', 'down') then
    raise exception 'Choose a valid slide direction';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('homepage-slides', 0)
  );

  select position into v_position
  from public.homepage_slides
  where id = p_slide_id
  for update;
  if not found then
    raise exception 'Homepage slide not found';
  end if;

  if p_direction = 'up' then
    select id, position into v_neighbor_id, v_neighbor_position
    from public.homepage_slides
    where position < v_position
    order by position desc
    limit 1;
  else
    select id, position into v_neighbor_id, v_neighbor_position
    from public.homepage_slides
    where position > v_position
    order by position
    limit 1;
  end if;

  if v_neighbor_id is null then
    return;
  end if;

  update public.homepage_slides
  set position = case
    when id = p_slide_id then v_neighbor_position
    else v_position
  end
  where id in (p_slide_id, v_neighbor_id);
end;
$$;

create or replace function public.delete_homepage_slide(p_slide_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_image_path text;
begin
  if not exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('homepage-slides', 0)
  );

  delete from public.homepage_slides
  where id = p_slide_id
  returning image_path into v_image_path;
  if not found then
    raise exception 'Homepage slide not found';
  end if;

  with ordered_slides as (
    select
      id,
      row_number() over (order by position)::smallint as next_position
    from public.homepage_slides
  )
  update public.homepage_slides as slide
  set position = ordered_slides.next_position
  from ordered_slides
  where slide.id = ordered_slides.id
    and slide.position <> ordered_slides.next_position;

  return v_image_path;
end;
$$;

create or replace function public.get_active_homepage_slides()
returns table (
  id uuid,
  image_path text,
  destination_url text,
  "position" smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    slide.id,
    slide.image_path,
    slide.destination_url,
    slide.position
  from public.homepage_slides as slide
  where slide.is_active
  order by slide.position;
$$;

revoke all on function public.create_homepage_slide(text, text)
  from public, anon, authenticated;
revoke all on function public.set_homepage_slide_active(uuid, boolean)
  from public, anon, authenticated;
revoke all on function public.move_homepage_slide(uuid, text)
  from public, anon, authenticated;
revoke all on function public.delete_homepage_slide(uuid)
  from public, anon, authenticated;
revoke all on function public.get_active_homepage_slides()
  from public, anon, authenticated;

grant execute on function public.create_homepage_slide(text, text)
  to authenticated;
grant execute on function public.set_homepage_slide_active(uuid, boolean)
  to authenticated;
grant execute on function public.move_homepage_slide(uuid, text)
  to authenticated;
grant execute on function public.delete_homepage_slide(uuid)
  to authenticated;
grant execute on function public.get_active_homepage_slides()
  to anon, authenticated;

notify pgrst, 'reload schema';
