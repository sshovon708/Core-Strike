-- Core: allows visitors to read published tournaments and registration summaries.
-- Requires core/202611180003_core_tournaments.sql and 202611180004_core_tournament_registration.sql.

grant select on public.tournaments to anon, authenticated;

drop policy if exists "Visitors can view published tournaments"
  on public.tournaments;
create policy "Visitors can view published tournaments"
on public.tournaments for select
to anon
using (status not in ('draft', 'cancelled'));

grant execute on function public.get_tournament_registration_summary()
  to anon, authenticated;

notify pgrst, 'reload schema';
