-- Admin: cancels eligible tournaments, refunds entry fees, and archives history.
-- Requires core 0003-0004, wallet/202611180007, and admin/202611180008.

alter table public.tournaments
  add column if not exists archived_at timestamptz;

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_transaction_type_check
  check (transaction_type in (
    'admin_credit',
    'tournament_entry_fee',
    'tournament_refund',
    'deposit',
    'withdrawal',
    'withdrawal_refund'
  ));
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_registration_unique;
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_registration_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_registration_type_check check (
    (
      transaction_type in ('tournament_entry_fee', 'tournament_refund')
      and tournament_registration_id is not null
    )
    or (
      transaction_type not in ('tournament_entry_fee', 'tournament_refund')
      and tournament_registration_id is null
    )
  );
create unique index if not exists wallet_transactions_registration_type_unique_idx
  on public.wallet_transactions (tournament_registration_id, transaction_type)
  where tournament_registration_id is not null;

create or replace function private.guard_tournament_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'open' and new.status = 'full'
    and (
      select count(*)
      from public.tournament_registrations
      where tournament_id = old.id
    ) >= old.team_slots then
    return new;
  end if;

  if old.status = 'open'
    and new.status = 'closed'
    and old.registration_closes_at <= clock_timestamp() then
    return new;
  end if;

  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin or Moderator role required' using errcode = '42501';
  end if;

  if old.status = 'cancelled'
    and new.status = 'cancelled'
    and old.archived_at is null
    and new.archived_at is not null
    and (select private.is_tournament_admin())
    and (pg_catalog.to_jsonb(new) - 'archived_at') = (pg_catalog.to_jsonb(old) - 'archived_at') then
    return new;
  end if;

  if old.status = 'cancelled' then
    raise exception 'Cancelled tournaments cannot be edited';
  end if;

  if not (select private.is_tournament_admin())
    and new.status <> old.status
    and (
      old.status not in ('draft', 'open')
      or new.status not in ('draft', 'open')
    ) then
    raise exception 'Moderators can only switch between draft and open' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_tournament_update() from public, anon, authenticated;

create or replace function public.delete_draft_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to delete draft tournaments' using errcode = '42501';
  end if;

  select category into v_category
  from public.tournaments
  where id = p_id
    and status = 'draft'
  for update;
  if not found then
    raise exception 'Only draft tournaments can be permanently deleted';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_category, 0)
  );

  delete from public.tournaments
  where id = p_id
    and status = 'draft';

  if not found then
    raise exception 'Only draft tournaments can be permanently deleted';
  end if;
end;
$$;

revoke all on function public.delete_draft_tournament(uuid) from public, anon;
grant execute on function public.delete_draft_tournament(uuid) to authenticated;

create or replace function public.cancel_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_tournament public.tournaments%rowtype;
  v_registration record;
  v_balance numeric(12, 2);
begin
  if v_admin_id is null or not (select private.is_tournament_admin()) then
    raise exception 'Admin or Founder role required to cancel tournaments' using errcode = '42501';
  end if;

  select * into v_tournament
  from public.tournaments
  where id = p_id
    and status in ('open', 'full', 'closed')
  for update;
  if not found then
    raise exception 'Only open, full, or closed tournaments can be cancelled';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament.category, 0)
  );

  update public.tournaments
  set status = 'cancelled'
  where id = p_id
    and status in ('open', 'full', 'closed');

  if not found then
    raise exception 'Only open, full, or closed tournaments can be cancelled';
  end if;

  for v_registration in
    select id, owner_id, entry_fee
    from public.tournament_registrations
    where tournament_id = p_id
      and entry_fee > 0
    order by owner_id, id
  loop
    if not exists (
      select 1
      from public.wallet_transactions
      where tournament_registration_id = v_registration.id
        and transaction_type = 'tournament_refund'
    ) then
      insert into public.wallets (user_id)
      values (v_registration.owner_id)
      on conflict (user_id) do nothing;

      select balance into v_balance
      from public.wallets
      where user_id = v_registration.owner_id
      for update;

      update public.wallets
      set balance = balance + v_registration.entry_fee,
          updated_at = clock_timestamp()
      where user_id = v_registration.owner_id
      returning balance into v_balance;

      insert into public.wallet_transactions (
        user_id,
        transaction_type,
        amount,
        balance_after,
        tournament_registration_id,
        created_by,
        description
      )
      values (
        v_registration.owner_id,
        'tournament_refund',
        v_registration.entry_fee,
        v_balance,
        v_registration.id,
        v_admin_id,
        'Tournament cancelled; entry fee refunded: ' || v_tournament.name
      );
    end if;
  end loop;
end;
$$;

revoke all on function public.cancel_tournament(uuid) from public, anon;
grant execute on function public.cancel_tournament(uuid) to authenticated;

drop function if exists public.delete_cancelled_tournament(uuid);

create or replace function public.archive_cancelled_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_tournament_admin()) then
    raise exception 'Admin or Founder role required to archive cancelled tournaments' using errcode = '42501';
  end if;

  update public.tournaments
  set archived_at = clock_timestamp()
  where id = p_id
    and status = 'cancelled'
    and archived_at is null;

  if not found then
    raise exception 'Unarchived cancelled tournament not found';
  end if;
end;
$$;

revoke all on function public.archive_cancelled_tournament(uuid) from public, anon;
grant execute on function public.archive_cancelled_tournament(uuid) to authenticated;

notify pgrst, 'reload schema';
