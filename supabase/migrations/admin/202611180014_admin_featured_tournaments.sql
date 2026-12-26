-- Admin: lets the Founder select and publish featured tournaments on the homepage.
-- Requires core/202611180003_core_tournaments.sql and admin/202611180008.

create table if not exists public.featured_tournaments (
  position smallint primary key check (position between 1 and 5),
  tournament_id uuid not null unique
    references public.tournaments (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.featured_tournaments enable row level security;
revoke all on public.featured_tournaments from anon, authenticated;
grant select on public.featured_tournaments to authenticated;

drop policy if exists "Founder can view featured tournaments"
  on public.featured_tournaments;
create policy "Founder can view featured tournaments"
on public.featured_tournaments for select
to authenticated
using (
  exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  )
);

create or replace function public.save_featured_tournaments(
  p_tournament_ids uuid[]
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

  if p_tournament_ids is null or cardinality(p_tournament_ids) > 5 then
    raise exception 'Select no more than five tournaments';
  end if;

  if exists (
    select 1
    from unnest(p_tournament_ids) as selected(tournament_id)
    where selected.tournament_id is null
  ) then
    raise exception 'Invalid tournament selection';
  end if;

  if cardinality(p_tournament_ids) <> (
    select count(distinct selected.tournament_id)
    from unnest(p_tournament_ids) as selected(tournament_id)
  ) then
    raise exception 'A tournament can only be selected once';
  end if;

  if exists (
    select 1
    from unnest(p_tournament_ids) as selected(tournament_id)
    left join public.tournaments as tournament
      on tournament.id = selected.tournament_id
    where tournament.id is null or tournament.status = 'cancelled'
  ) then
    raise exception 'Selected tournaments must exist and not be cancelled';
  end if;

  delete from public.featured_tournaments
  where position between 1 and 5;

  insert into public.featured_tournaments (position, tournament_id)
  select selected.position::smallint, selected.tournament_id
  from unnest(p_tournament_ids) with ordinality
    as selected(tournament_id, position);
end;
$$;

revoke all on function public.save_featured_tournaments(uuid[])
  from public, anon, authenticated;
grant execute on function public.save_featured_tournaments(uuid[])
  to authenticated;

create or replace function public.get_homepage_featured_tournaments()
returns table (
  id uuid,
  name text,
  category text,
  serial_number integer,
  banner_file text,
  entry_fee numeric,
  prize_money numeric,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    tournament.id,
    tournament.name,
    tournament.category,
    tournament.serial_number,
    tournament.banner_file,
    tournament.entry_fee,
    tournament.prize_money,
    tournament.status
  from public.featured_tournaments as featured
  join public.tournaments as tournament
    on tournament.id = featured.tournament_id
  where tournament.status not in ('draft', 'cancelled')
  order by featured.position;
$$;

revoke all on function public.get_homepage_featured_tournaments()
  from public, anon, authenticated;
grant execute on function public.get_homepage_featured_tournaments()
  to anon, authenticated;
