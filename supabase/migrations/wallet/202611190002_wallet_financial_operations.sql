-- Wallet: adds secure wallet operations, adjustment rules, reconciliation,
-- alerts, and server-side transaction workflows; depends on wallet migration 001.
begin;

create table if not exists public.wallet_adjustment_rules (
  direction text not null check (direction in ('credit', 'debit')),
  reason_code text not null,
  counter_account_code text not null references public.wallet_financial_accounts (account_code) on delete restrict,
  allowed_roles text[] not null,
  founder_only_when_frozen boolean not null default false,
  triggers_freeze boolean not null default false,
  enabled boolean not null default true,
  primary key (direction, reason_code, counter_account_code)
);

insert into public.wallet_adjustment_rules (
  direction, reason_code, counter_account_code, allowed_roles, founder_only_when_frozen, triggers_freeze
)
values
  ('credit', 'UNRECORDED_VERIFIED_DEPOSIT', '1110', array['admin', 'founder'], false, false),
  ('credit', 'UNRECORDED_VERIFIED_DEPOSIT', '1120', array['admin', 'founder'], false, false),
  ('credit', 'UNRECORDED_VERIFIED_DEPOSIT', '1130', array['admin', 'founder'], false, false),
  ('credit', 'MANUAL_TOURNAMENT_REFUND', '2130', array['admin', 'founder'], false, false),
  ('credit', 'LEGACY_RECONCILIATION_ADJUSTMENT', '1190', array['admin', 'founder'], true, false),
  ('debit', 'DUPLICATE_DEPOSIT_CLAWBACK', '1110', array['admin', 'founder'], true, false),
  ('debit', 'DUPLICATE_DEPOSIT_CLAWBACK', '1120', array['admin', 'founder'], true, false),
  ('debit', 'DUPLICATE_DEPOSIT_CLAWBACK', '1130', array['admin', 'founder'], true, false),
  ('debit', 'UNBILLED_TOURNAMENT_ENTRY', '2130', array['admin', 'founder'], false, false),
  ('debit', 'LEGACY_RECONCILIATION_ADJUSTMENT', '1190', array['admin', 'founder'], true, false),
  ('debit', 'FRAUD_OR_ERROR_HOLD', '1190', array['admin', 'founder'], false, true)
on conflict (direction, reason_code, counter_account_code) do update
set allowed_roles = excluded.allowed_roles,
    founder_only_when_frozen = excluded.founder_only_when_frozen,
    triggers_freeze = excluded.triggers_freeze,
    enabled = true;

create table if not exists public.wallet_reconciliation_items (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.wallet_reconciliation_runs (id) on delete restrict,
  wallet_user_id uuid not null references auth.users (id) on delete restrict,
  balance_bucket text not null
    check (balance_bucket in ('available', 'reserved', 'frozen', 'legacy_unverified')),
  expected_balance numeric(14, 2) not null,
  actual_balance numeric(14, 2) not null,
  status text not null check (status in ('matched', 'mismatch')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp(),
  unique (run_id, wallet_user_id, balance_bucket)
);
create index if not exists wallet_reconciliation_items_run_status_idx
  on public.wallet_reconciliation_items (run_id, status);
create index if not exists wallet_reconciliation_items_wallet_created_idx
  on public.wallet_reconciliation_items (wallet_user_id, created_at desc);

create table if not exists public.wallet_refund_events (
  id uuid primary key default gen_random_uuid(),
  refund_request_id uuid not null references public.wallet_refund_requests (id) on delete restrict,
  previous_status text,
  new_status text not null,
  actor_id uuid references auth.users (id) on delete set null,
  idempotency_key uuid unique,
  note text,
  created_at timestamptz not null default clock_timestamp()
);

create table if not exists public.wallet_failed_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  operation text not null,
  failure_code text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists wallet_failed_attempts_user_created_idx
  on public.wallet_failed_attempts (user_id, created_at desc);
create index if not exists wallet_failed_attempts_created_idx
  on public.wallet_failed_attempts (created_at desc);
create unique index if not exists wallet_transactions_manual_tournament_refund_unique_idx
  on public.wallet_transactions (related_transaction_id)
  where reason_code = 'MANUAL_TOURNAMENT_REFUND'
    and related_transaction_id is not null;

alter table public.wallet_security_alerts
  add column if not exists dedup_key text;
create unique index if not exists wallet_security_alerts_dedup_key_unique_idx
  on public.wallet_security_alerts (dedup_key)
  where dedup_key is not null;

alter table public.wallet_adjustment_rules enable row level security;
alter table public.wallet_reconciliation_items enable row level security;
alter table public.wallet_refund_events enable row level security;
alter table public.wallet_failed_attempts enable row level security;

create policy "Wallet admins can read adjustment rules"
on public.wallet_adjustment_rules for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Wallet admins can read reconciliation items"
on public.wallet_reconciliation_items for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Users and admins can read refund events"
on public.wallet_refund_events for select to authenticated
using (
  exists (
    select 1 from public.wallet_refund_requests r
    where r.id = refund_request_id
      and (r.user_id = (select auth.uid()) or (select private.is_wallet_admin()))
  )
);
create policy "Users can read their failed attempts"
on public.wallet_failed_attempts for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_wallet_admin()));

revoke all on public.wallet_adjustment_rules,
  public.wallet_reconciliation_items,
  public.wallet_refund_events,
  public.wallet_failed_attempts
from public, anon, authenticated;
grant select on public.wallet_adjustment_rules,
  public.wallet_reconciliation_items,
  public.wallet_refund_events,
  public.wallet_failed_attempts
to authenticated;

create trigger wallet_refund_events_immutable
before update or delete on public.wallet_refund_events
for each row execute function private.reject_wallet_financial_history_mutation();
create trigger wallet_reconciliation_items_immutable
before update or delete on public.wallet_reconciliation_items
for each row execute function private.reject_wallet_financial_history_mutation();
create trigger wallet_failed_attempts_immutable
before update or delete on public.wallet_failed_attempts
for each row execute function private.reject_wallet_financial_history_mutation();

create or replace function private.route_frozen_wallet_credits()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_credit numeric(12, 2);
begin
  if old.status = 'frozen' and new.status = 'frozen' and new.balance > old.balance then
    v_credit := new.balance - old.balance;
    new.balance := old.balance;
    new.frozen_balance := new.frozen_balance + v_credit;
  elsif old.status = 'frozen' and new.status = 'frozen' and new.balance < old.balance then
    raise exception 'Frozen wallet balance cannot be debited without a Founder override';
  end if;
  return new;
end;
$$;

drop trigger if exists wallets_route_frozen_credits on public.wallets;
create trigger wallets_route_frozen_credits
before update of balance, status on public.wallets
for each row execute function private.route_frozen_wallet_credits();

alter table public.tournament_registrations
  add column if not exists idempotency_key uuid;
create unique index if not exists tournament_registrations_idempotency_key_unique_idx
  on public.tournament_registrations (idempotency_key)
  where idempotency_key is not null;

create or replace function private.prevent_frozen_wallet_tournament_join()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.wallets
    where user_id = new.owner_id and status = 'frozen'
  ) then
    raise exception 'Frozen wallets cannot register for tournaments';
  end if;
  return new;
end;
$$;
create trigger tournament_registration_reject_frozen_wallet
before insert on public.tournament_registrations
for each row execute function private.prevent_frozen_wallet_tournament_join();

create or replace function private.claim_wallet_operation(
  p_idempotency_key uuid,
  p_actor_id uuid,
  p_operation text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_actor uuid;
  v_existing_operation text;
  v_resource_id uuid;
  v_inserted boolean;
begin
  if p_idempotency_key is null then
    raise exception 'An idempotency key is required';
  end if;

  insert into public.wallet_operation_keys (idempotency_key, actor_id, operation)
  values (p_idempotency_key, p_actor_id, p_operation)
  on conflict do nothing
  returning true into v_inserted;

  if coalesce(v_inserted, false) then
    return null;
  end if;

  select actor_id, operation, resource_id
  into v_existing_actor, v_existing_operation, v_resource_id
  from public.wallet_operation_keys
  where idempotency_key = p_idempotency_key
  for update;

  if v_existing_actor is distinct from p_actor_id
    or v_existing_operation is distinct from p_operation then
    raise exception 'Idempotency key was already used for a different operation';
  end if;
  if v_resource_id is null then
    raise exception 'The matching operation is still being processed';
  end if;
  return v_resource_id;
end;
$$;

create or replace function private.finish_wallet_operation(
  p_idempotency_key uuid,
  p_resource_id uuid,
  p_result jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.wallet_operation_keys
  set resource_id = p_resource_id, result = p_result
  where idempotency_key = p_idempotency_key;
  if not found then raise exception 'Wallet operation idempotency record is missing'; end if;
end;
$$;

revoke all on function private.claim_wallet_operation(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function private.finish_wallet_operation(uuid, uuid, jsonb)
  from public, anon, authenticated;

create or replace function public.create_wallet_request_v2(
  p_request_type text,
  p_amount numeric,
  p_payment_method text,
  p_account_number text,
  p_transaction_reference text,
  p_screenshot_path text,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
  v_account_number text := btrim(p_account_number);
  v_reference text := nullif(upper(btrim(p_transaction_reference)), '');
  v_screenshot text := nullif(btrim(p_screenshot_path), '');
  v_request_id uuid;
  v_existing_request uuid;
  v_wallet public.wallets%rowtype;
  v_existing_status text;
  v_operation text;
begin
  if v_user_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_request_type not in ('deposit', 'withdrawal') then raise exception 'Choose a valid wallet request type'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 or p_amount <> round(p_amount, 2) then
    raise exception 'Amount must be between BDT 0.01 and BDT 10,000,000 with up to 2 decimals';
  end if;
  if (p_request_type = 'deposit' and p_amount < 50)
    or (p_request_type = 'withdrawal' and p_amount < 100) then
    raise exception 'Request amount is below the minimum';
  end if;
  if p_payment_method not in ('bKash', 'Nagad') then raise exception 'Choose bKash or Nagad'; end if;
  if v_account_number !~ '^01[3-9][0-9]{8}$' then raise exception 'Enter a valid Bangladesh mobile number'; end if;
  if v_email is null or length(v_email) > 254 then raise exception 'Account email is unavailable'; end if;
  if p_request_type = 'deposit' then
    if v_reference is null or length(v_reference) < 4 or length(v_reference) > 100 then
      raise exception 'Enter a valid payment transaction ID';
    end if;
    if v_screenshot is null or v_screenshot !~ (
      '^' || v_user_id::text || '/wallet/[0-9a-f-]{36}\.(png|jpg|webp)$'
    ) then raise exception 'Upload the payment screenshot'; end if;
    if not exists (
      select 1 from storage.objects where bucket_id = 'wallet-receipts' and name = v_screenshot
    ) then raise exception 'Payment screenshot upload was not found'; end if;
  elsif v_reference is not null or v_screenshot is not null then
    raise exception 'Withdrawal requests cannot include deposit payment details';
  end if;

  if exists (
    select 1 from public.user_account_access
    where user_id = v_user_id and status in ('suspended', 'banned')
  ) then raise exception 'This account cannot use platform services right now' using errcode = '42501'; end if;

  v_operation := 'create_wallet_request:' || md5(concat_ws('|',
    p_request_type, p_amount::text, p_payment_method, v_account_number,
    coalesce(v_reference, ''), coalesce(v_screenshot, '')
  ));
  v_existing_request := private.claim_wallet_operation(p_idempotency_key, v_user_id, v_operation);
  if v_existing_request is not null then return v_existing_request; end if;

  insert into public.wallets (user_id) values (v_user_id)
  on conflict (user_id) do nothing;
  select * into v_wallet from public.wallets where user_id = v_user_id for update;
  if p_request_type = 'withdrawal' then
    if v_wallet.status <> 'active' then raise exception 'Frozen wallets cannot submit withdrawals'; end if;
    if v_wallet.balance < p_amount then raise exception 'Insufficient wallet balance'; end if;
  end if;

  if p_request_type = 'deposit' then
    select status into v_existing_status
    from public.wallet_requests
    where request_type = 'deposit'
      and lower(btrim(transaction_reference)) = lower(v_reference)
    limit 1;
    if v_existing_status = 'rejected' then
      raise exception 'This transaction ID was declined. Contact support for help';
    elsif v_existing_status is not null then
      raise exception 'This transaction ID has already been submitted';
    end if;
    if exists (
      select 1 from public.wallet_requests
      where user_id = v_user_id and request_type = 'deposit'
        and created_at > clock_timestamp() - interval '10 minutes'
    ) then raise exception 'Wait 10 minutes between deposit requests'; end if;
  end if;

  insert into public.wallet_requests (
    user_id, user_email, request_type, amount, payment_method, account_number,
    transaction_reference, screenshot_path, idempotency_key
  )
  values (
    v_user_id, v_email, p_request_type, p_amount, p_payment_method,
    v_account_number, v_reference, v_screenshot, p_idempotency_key
  )
  returning id into v_request_id;

  insert into public.wallet_request_events (
    wallet_request_id, previous_status, new_status, actor_id, idempotency_key,
    metadata
  )
  values (
    v_request_id, null, 'pending', v_user_id, p_idempotency_key,
    jsonb_build_object('request_type', p_request_type)
  );

  if p_request_type = 'withdrawal' then
    update public.wallets
    set balance = balance - p_amount, updated_at = clock_timestamp()
    where user_id = v_user_id
    returning balance into v_wallet.balance;
    insert into public.wallet_transactions (
      user_id, transaction_type, amount, balance_after, wallet_request_id,
      created_by, description, idempotency_key, reference_id
    )
    values (
      v_user_id, 'withdrawal', p_amount, v_wallet.balance, v_request_id,
      v_user_id, 'Withdrawal request (' || p_payment_method || ')',
      p_idempotency_key, v_request_id::text
    );
  end if;

  perform private.finish_wallet_operation(
    p_idempotency_key, v_request_id,
    jsonb_build_object('request_id', v_request_id)
  );
  return v_request_id;
end;
$$;

revoke all on function public.create_wallet_request_v2(text, numeric, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.create_wallet_request_v2(text, numeric, text, text, text, text, uuid)
  to authenticated;

create or replace function public.admin_update_wallet_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text,
  p_payout_reference text,
  p_payout_channel text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_role text;
  v_request public.wallet_requests%rowtype;
  v_wallet public.wallets%rowtype;
  v_existing_id uuid;
  v_new_status text;
  v_note text := nullif(btrim(p_admin_note), '');
  v_payout_reference text := nullif(btrim(p_payout_reference), '');
  v_payout_channel text := nullif(btrim(p_payout_channel), '');
  v_balance numeric(12, 2);
  v_operation text;
begin
  select role into v_role from public.user_roles where user_id = v_admin_id;
  if v_admin_id is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject', 'cancel', 'start_processing', 'complete') then
    raise exception 'Choose a supported wallet request transition';
  end if;
  if length(coalesce(v_note, '')) > 200 then raise exception 'Admin note must be no more than 200 characters'; end if;

  v_operation := 'review_wallet_request:' || md5(concat_ws('|',
    p_request_id::text, p_decision, coalesce(v_note, ''),
    coalesce(v_payout_reference, ''), coalesce(v_payout_channel, '')
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_admin_id, v_operation);
  if v_existing_id is not null then
    return jsonb_build_object('request_id', v_existing_id, 'status', (
      select status from public.wallet_requests where id = v_existing_id
    ));
  end if;

  select * into v_request from public.wallet_requests where id = p_request_id for update;
  if not found then raise exception 'Wallet request not found'; end if;
  select * into v_wallet from public.wallets where user_id = v_request.user_id for update;
  if not found then raise exception 'Wallet not found'; end if;

  if v_request.request_type = 'deposit' then
    if v_request.status <> 'pending' or p_decision not in ('approve', 'reject') then
      raise exception 'Deposit requests may only be approved or rejected while pending';
    end if;
    if p_decision = 'approve' then
      if v_wallet.status = 'frozen' then
        update public.wallets
        set frozen_balance = frozen_balance + v_request.amount, updated_at = clock_timestamp()
        where user_id = v_request.user_id;
      else
        update public.wallets
        set balance = balance + v_request.amount, updated_at = clock_timestamp()
        where user_id = v_request.user_id;
      end if;
      select balance into v_balance from public.wallets where user_id = v_request.user_id;
      update public.wallet_requests
      set status = 'completed', status_updated_at = clock_timestamp(),
          completed_at = clock_timestamp(), reviewed_by = v_admin_id,
          reviewed_at = clock_timestamp(), admin_note = v_note
      where id = v_request.id;
      insert into public.wallet_transactions (
        user_id, transaction_type, amount, balance_after, wallet_request_id,
        created_by, description, idempotency_key, reference_id
      )
      values (
        v_request.user_id, 'deposit', v_request.amount, v_balance,
        v_request.id, v_admin_id, 'Deposit verified (' || v_request.payment_method || ')',
        p_idempotency_key, v_request.transaction_reference
      );
      v_new_status := 'completed';
    else
      update public.wallet_requests
      set status = 'rejected', status_updated_at = clock_timestamp(),
          reviewed_by = v_admin_id, reviewed_at = clock_timestamp(), admin_note = v_note
      where id = v_request.id;
      v_new_status := 'rejected';
    end if;
  else
    if p_decision in ('approve', 'reject', 'cancel')
      and v_request.status in ('pending', 'approved', 'processing') then
      if p_decision = 'approve' then
        if v_request.status <> 'pending' then raise exception 'Only pending withdrawals can be approved'; end if;
        update public.wallet_requests
        set status = 'approved', status_updated_at = clock_timestamp(),
            reviewed_by = v_admin_id, reviewed_at = clock_timestamp(), admin_note = v_note
        where id = v_request.id;
        v_new_status := 'approved';
      else
        if v_request.status = 'processing' and v_role <> 'founder' then
          raise exception 'Founder role required to cancel a withdrawal in processing';
        end if;
        if v_wallet.status = 'frozen' then
          update public.wallets
          set frozen_balance = frozen_balance + v_request.amount,
              updated_at = clock_timestamp()
          where user_id = v_request.user_id;
        else
          update public.wallets
          set balance = balance + v_request.amount,
              updated_at = clock_timestamp()
          where user_id = v_request.user_id;
        end if;
        update public.wallet_requests
        set status = case when p_decision = 'cancel' then 'cancelled' else 'rejected' end,
            status_updated_at = clock_timestamp(), reviewed_by = v_admin_id,
            reviewed_at = clock_timestamp(), admin_note = v_note
        where id = v_request.id;
        select balance into v_balance from public.wallets where user_id = v_request.user_id;
        insert into public.wallet_transactions (
          user_id, transaction_type, amount, balance_after, wallet_request_id,
          created_by, description, idempotency_key, reference_id
        )
        values (
          v_request.user_id, 'withdrawal_refund', v_request.amount, v_balance,
          v_request.id, v_admin_id, 'Withdrawal reserve released',
          p_idempotency_key, v_request.id::text
        );
        v_new_status := case when p_decision = 'cancel' then 'cancelled' else 'rejected' end;
      end if;
    elsif p_decision = 'start_processing' and v_request.status = 'approved' then
      if v_wallet.status = 'frozen' and v_role <> 'founder' then
        raise exception 'Founder role required to process a frozen wallet payout';
      end if;
      update public.wallet_requests
      set status = 'processing', status_updated_at = clock_timestamp(),
          processing_at = clock_timestamp(), admin_note = coalesce(v_note, admin_note)
      where id = v_request.id;
      v_new_status := 'processing';
    elsif p_decision = 'complete' and v_request.status = 'processing' then
      if v_payout_reference is null or length(v_payout_reference) not between 4 and 120 then
        raise exception 'Enter the payout transaction reference';
      end if;
      if v_payout_channel not in ('bKash', 'Nagad', 'Bank', 'Cash') then
        raise exception 'Choose a valid payout channel';
      end if;
      if v_wallet.status = 'frozen' then
        if v_role <> 'founder' or length(coalesce(v_note, '')) < 10 then
          raise exception 'Founder override requires a note of at least 10 characters';
        end if;
      end if;
      update public.wallet_requests
      set status = 'completed', status_updated_at = clock_timestamp(),
          completed_at = clock_timestamp(), reviewed_by = v_admin_id,
          reviewed_at = clock_timestamp(), admin_note = v_note,
          payout_reference = v_payout_reference, payout_channel = v_payout_channel
      where id = v_request.id;
      insert into public.wallet_transactions (
        user_id, transaction_type, amount, balance_after, wallet_request_id,
        created_by, description, idempotency_key, reference_id
      )
      values (
        v_request.user_id, 'withdrawal_payout', v_request.amount, v_wallet.balance,
        v_request.id, v_admin_id, 'Withdrawal paid via ' || v_payout_channel,
        p_idempotency_key, v_payout_reference
      );
      v_new_status := 'completed';
    else
      raise exception 'This wallet request cannot make that status transition';
    end if;
  end if;

  insert into public.wallet_request_events (
    wallet_request_id, previous_status, new_status, actor_id,
    idempotency_key, note, metadata
  )
  values (
    v_request.id, v_request.status, v_new_status, v_admin_id,
    p_idempotency_key, v_note,
    jsonb_build_object(
      'decision', p_decision,
      'payout_reference', case when p_decision = 'complete' then v_payout_reference else null end,
      'payout_channel', case when p_decision = 'complete' then v_payout_channel else null end
    )
  );

  insert into public.wallet_admin_audit_log (
    actor_id, wallet_user_id, wallet_request_id, action, note, metadata
  )
  values (
    v_admin_id, v_request.user_id, v_request.id, 'wallet_request_' || p_decision,
    v_note, jsonb_build_object('old_status', v_request.status, 'new_status', v_new_status)
  );

  perform private.finish_wallet_operation(
    p_idempotency_key, v_request.id,
    jsonb_build_object('request_id', v_request.id, 'status', v_new_status)
  );
  return jsonb_build_object('request_id', v_request.id, 'status', v_new_status);
end;
$$;

revoke all on function public.admin_update_wallet_request(uuid, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.admin_update_wallet_request(uuid, text, text, text, text, uuid)
  to authenticated;

create or replace function public.cancel_wallet_withdrawal(
  p_request_id uuid,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.wallet_requests%rowtype;
  v_wallet public.wallets%rowtype;
  v_existing_id uuid;
  v_balance numeric(12, 2);
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  v_existing_id := private.claim_wallet_operation(
    p_idempotency_key,
    v_user_id,
    'cancel_wallet_withdrawal:' || p_request_id::text
  );
  if v_existing_id is not null then return v_existing_id; end if;

  select * into v_request from public.wallet_requests
  where id = p_request_id and user_id = v_user_id
    and request_type = 'withdrawal'
  for update;
  if not found or v_request.status <> 'pending' then
    raise exception 'Only pending withdrawal requests can be cancelled';
  end if;
  select * into v_wallet from public.wallets where user_id = v_user_id for update;
  if v_wallet.status = 'frozen' then
    update public.wallets
    set frozen_balance = frozen_balance + v_request.amount, updated_at = clock_timestamp()
    where user_id = v_user_id;
  else
    update public.wallets
    set balance = balance + v_request.amount, updated_at = clock_timestamp()
    where user_id = v_user_id;
  end if;
  update public.wallet_requests
  set status = 'cancelled', status_updated_at = clock_timestamp(),
      completed_at = clock_timestamp()
  where id = v_request.id;
  select balance into v_balance from public.wallets where user_id = v_user_id;
  insert into public.wallet_transactions (
    user_id, transaction_type, amount, balance_after, wallet_request_id,
    created_by, description, idempotency_key, reference_id
  )
  values (
    v_user_id, 'withdrawal_refund', v_request.amount, v_balance, v_request.id,
    v_user_id, 'Withdrawal request cancelled by user', p_idempotency_key, v_request.id::text
  );
  insert into public.wallet_request_events (
    wallet_request_id, previous_status, new_status, actor_id,
    idempotency_key, note, metadata
  )
  values (
    v_request.id, v_request.status, 'cancelled', v_user_id,
    p_idempotency_key, null, jsonb_build_object('cancelled_by_user', true)
  );
  insert into public.wallet_admin_audit_log (
    actor_id, wallet_user_id, wallet_request_id, action, metadata
  )
  values (
    v_user_id, v_user_id, v_request.id, 'wallet_withdrawal_user_cancelled',
    jsonb_build_object('amount', v_request.amount)
  );
  perform private.finish_wallet_operation(p_idempotency_key, v_request.id, null);
  return v_request.id;
end;
$$;
revoke all on function public.cancel_wallet_withdrawal(uuid, uuid) from public, anon;
grant execute on function public.cancel_wallet_withdrawal(uuid, uuid) to authenticated;

create or replace function public.create_wallet_request(
  p_request_type text,
  p_amount numeric,
  p_payment_method text,
  p_account_number text,
  p_transaction_reference text default null,
  p_screenshot_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Wallet requests require the idempotent create_wallet_request_v2 operation';
end;
$$;
revoke all on function public.create_wallet_request(text, numeric, text, text, text, text)
  from public, anon, authenticated;

create or replace function public.admin_credit_wallet(
  p_email text,
  p_amount numeric,
  p_description text
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Unclassified wallet credits are disabled; use admin_adjust_wallet with an approved reason code';
end;
$$;
revoke all on function public.admin_credit_wallet(text, numeric, text)
  from public, anon, authenticated;

create or replace function public.review_wallet_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text default null
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_balance numeric(12, 2);
begin
  if p_decision not in ('approve', 'reject') then
    raise exception 'Choose approve or reject';
  end if;
  v_result := public.admin_update_wallet_request(
    p_request_id,
    case when p_decision = 'approve' then 'approve' else 'reject' end,
    p_admin_note,
    null,
    null,
    gen_random_uuid()
  );
  select w.balance into v_balance
  from public.wallet_requests r
  join public.wallets w on w.user_id = r.user_id
  where r.id = p_request_id;
  return coalesce(v_balance, 0);
end;
$$;
revoke all on function public.review_wallet_request(uuid, text, text) from public, anon;
grant execute on function public.review_wallet_request(uuid, text, text) to authenticated;

create or replace function public.admin_adjust_wallet(
  p_email text,
  p_direction text,
  p_amount numeric,
  p_reason_code text,
  p_counter_account_code text,
  p_reference_id text,
  p_note text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_role text;
  v_user_id uuid;
  v_wallet public.wallets%rowtype;
  v_account_id uuid;
  v_rule public.wallet_adjustment_rules%rowtype;
  v_existing_id uuid;
  v_operation text;
  v_balance numeric(12, 2);
  v_reference text := nullif(btrim(p_reference_id), '');
  v_note text := nullif(btrim(p_note), '');
  v_registration_id uuid;
  v_tournament_id uuid;
  v_source_transaction_id uuid;
  v_existing_credits integer;
  v_original_amount numeric(12, 2);
  v_frozen_remainder numeric(12, 2);
  v_journal_id uuid;
begin
  select role into v_role from public.user_roles where user_id = v_admin_id;
  if v_admin_id is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_direction not in ('credit', 'debit') then raise exception 'Choose credit or debit'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 or p_amount <> round(p_amount, 2) then
    raise exception 'Amount must be between BDT 0.01 and BDT 10,000,000 with up to 2 decimals';
  end if;
  if length(coalesce(v_note, '')) < 10 or length(v_note) > 200 then
    raise exception 'Manual adjustments require a note between 10 and 200 characters';
  end if;
  if v_reference is null or length(v_reference) < 4 or length(v_reference) > 120 then
    raise exception 'A valid proof or reconciliation reference is required';
  end if;

  select * into v_rule
  from public.wallet_adjustment_rules
  where direction = p_direction and reason_code = p_reason_code
    and counter_account_code = p_counter_account_code and enabled;
  if not found then
    raise exception 'This manual adjustment reason and counter-account pair is not permitted' using errcode = '42501';
  end if;
  if not (v_role = any(v_rule.allowed_roles)) then
    raise exception 'This role cannot use the selected manual adjustment reason' using errcode = '42501';
  end if;
  select id into v_account_id
  from public.wallet_financial_accounts
  where account_code = p_counter_account_code and is_enabled;
  if v_account_id is null then raise exception 'Counter-account is unavailable'; end if;
  if p_counter_account_code in ('4100', '5100') then
    raise exception 'Wallet fee income and cashback expense are disabled';
  end if;

  select id into v_user_id from auth.users where lower(email) = lower(btrim(p_email));
  if v_user_id is null then raise exception 'No account found for that email'; end if;
  v_operation := 'admin_adjust_wallet:' || md5(concat_ws('|',
    v_user_id::text, p_direction, p_amount::text, p_reason_code,
    p_counter_account_code, v_reference, v_note
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_admin_id, v_operation);
  if v_existing_id is not null then
    return jsonb_build_object('wallet_user_id', v_user_id, 'transaction_id', v_existing_id);
  end if;

  insert into public.wallets (user_id) values (v_user_id) on conflict (user_id) do nothing;
  select * into v_wallet from public.wallets where user_id = v_user_id for update;
  if v_wallet.status = 'frozen' and p_direction = 'debit' and v_role <> 'founder' then
    raise exception 'Founder role required for a debit against a frozen wallet' using errcode = '42501';
  end if;
  if v_wallet.status = 'frozen' and v_rule.founder_only_when_frozen and v_role <> 'founder' then
    raise exception 'Founder role required for this frozen wallet adjustment' using errcode = '42501';
  end if;

  if p_reason_code = 'MANUAL_TOURNAMENT_REFUND' then
    begin
      v_tournament_id := v_reference::uuid;
    exception when invalid_text_representation then
      raise exception 'Tournament reference must be a UUID';
    end;
    select r.id into v_registration_id
    from public.tournament_registrations r
    where r.tournament_id = v_tournament_id and r.owner_id = v_user_id;
    select t.id, tr.entry_fee into v_source_transaction_id, v_original_amount
    from public.wallet_transactions t
    join public.tournament_registrations tr on tr.id = t.tournament_registration_id
    where tr.id = v_registration_id and t.transaction_type = 'tournament_entry_fee'
    for update;
    if v_source_transaction_id is null or v_original_amount <> p_amount
      or exists (
        select 1 from public.wallet_transactions t
        where t.related_transaction_id = v_source_transaction_id
          and t.reason_code = 'MANUAL_TOURNAMENT_REFUND'
      )
      or exists (
        select 1 from public.wallet_transactions t
        where t.tournament_registration_id = v_registration_id
          and t.transaction_type = 'tournament_refund'
      ) then
      raise exception 'Tournament refund does not match an unreimbursed paid entry';
    end if;
  elsif p_reason_code = 'UNBILLED_TOURNAMENT_ENTRY' then
    begin
      v_tournament_id := v_reference::uuid;
    exception when invalid_text_representation then
      raise exception 'Tournament reference must be a UUID';
    end;
    select id, entry_fee into v_registration_id, v_original_amount
    from public.tournament_registrations
    where tournament_id = v_tournament_id and owner_id = v_user_id
    for update;
    if v_registration_id is null or v_original_amount is null or v_original_amount <> p_amount
      or exists (
        select 1 from public.wallet_transactions
        where tournament_registration_id = v_registration_id
          and transaction_type = 'tournament_entry_fee'
      ) then
      raise exception 'No unbilled tournament entry matches this amount and account';
    end if;
  elsif p_reason_code = 'DUPLICATE_DEPOSIT_CLAWBACK' then
    select count(*), coalesce(sum(t.amount), 0)
    into v_existing_credits, v_original_amount
    from public.wallet_transactions t
    left join public.wallet_requests r on r.id = t.wallet_request_id
    where t.user_id = v_user_id
      and t.transaction_type in ('deposit', 'admin_credit')
      and (
        t.reference_id = v_reference
        or r.transaction_reference = v_reference
      );
    if v_existing_credits < 2 or v_original_amount < p_amount * 2 then
      raise exception 'Duplicate deposit evidence does not support this clawback amount';
    end if;
  elsif p_reason_code = 'LEGACY_RECONCILIATION_ADJUSTMENT' then
    begin
      v_registration_id := v_reference::uuid;
    exception when invalid_text_representation then
      raise exception 'Reconciliation item reference must be a UUID';
    end;
    if not exists (
      select 1 from public.wallet_reconciliation_items i
      where i.id = v_registration_id and i.wallet_user_id = v_user_id
        and i.status = 'mismatch'
    ) then raise exception 'A matching unresolved reconciliation item is required'; end if;
  elsif p_reason_code = 'UNRECORDED_VERIFIED_DEPOSIT' then
    if length(v_reference) < 4 then raise exception 'Provide the verified deposit transaction or statement reference'; end if;
  elsif p_reason_code = 'FRAUD_OR_ERROR_HOLD' then
    if length(v_reference) < 4 then raise exception 'Provide an incident or audit reference'; end if;
  else
    raise exception 'Unsupported manual adjustment reason code';
  end if;

  if p_direction = 'credit' then
    if v_wallet.status = 'frozen' then
      update public.wallets
      set frozen_balance = frozen_balance + p_amount, updated_at = clock_timestamp()
      where user_id = v_user_id;
    else
      update public.wallets
      set balance = balance + p_amount, updated_at = clock_timestamp()
      where user_id = v_user_id;
    end if;
  else
    if v_wallet.status = 'frozen' then
      if v_wallet.frozen_balance < p_amount then raise exception 'Insufficient frozen wallet balance'; end if;
      update public.wallets
      set frozen_balance = frozen_balance - p_amount, updated_at = clock_timestamp()
      where user_id = v_user_id;
    else
      if v_wallet.balance < p_amount then raise exception 'Insufficient available wallet balance'; end if;
      update public.wallets
      set balance = balance - p_amount, updated_at = clock_timestamp()
      where user_id = v_user_id;
    end if;
  end if;

  select balance into v_balance from public.wallets where user_id = v_user_id;
  insert into public.wallet_transactions (
    user_id, transaction_type, amount, balance_after, created_by,
    description, counter_account_id, reason_code, reference_id,
    related_transaction_id, idempotency_key
  )
  values (
    v_user_id,
    case when p_direction = 'credit' then 'admin_credit' else 'admin_debit' end,
    p_amount, v_balance, v_admin_id, v_note, v_account_id, p_reason_code,
    v_reference, case when p_reason_code = 'MANUAL_TOURNAMENT_REFUND'
      then v_source_transaction_id else null end,
    p_idempotency_key
  )
  returning id into v_source_transaction_id;

  if v_rule.triggers_freeze and v_wallet.status = 'active' then
    select balance into v_frozen_remainder from public.wallets where user_id = v_user_id;
    update public.wallets
    set balance = 0, frozen_balance = frozen_balance + v_frozen_remainder,
        status = 'frozen', updated_at = clock_timestamp()
    where user_id = v_user_id;
    if v_frozen_remainder > 0 then
      v_journal_id := private.post_wallet_journal(
        'wallet_freeze', 'wallet_adjustment', v_source_transaction_id,
        null, null, v_user_id, v_admin_id, null, v_reference,
        'Residual available funds moved to frozen hold',
        jsonb_build_array(
          jsonb_build_object('account_code', '2100', 'wallet_user_id', v_user_id, 'debit', v_frozen_remainder, 'credit', 0),
          jsonb_build_object('account_code', '2110', 'wallet_user_id', v_user_id, 'debit', 0, 'credit', v_frozen_remainder)
        )
      );
    end if;
    insert into public.wallet_security_alerts (
      alert_type, severity, wallet_user_id, description, details, dedup_key
    )
    values (
      'fraud_or_error_hold', 'critical', v_user_id,
      'Wallet was frozen following a fraud or error hold adjustment.',
      jsonb_build_object('reference', v_reference, 'amount_held', v_frozen_remainder),
      'fraud-hold:' || v_source_transaction_id::text
    );
  end if;

  insert into public.wallet_admin_audit_log (
    actor_id, wallet_user_id, journal_transaction_id, action,
    reason_code, note, metadata
  )
  values (
    v_admin_id, v_user_id,
    (select id from public.wallet_journal_transactions where wallet_transaction_id = v_source_transaction_id),
    'manual_wallet_' || p_direction, p_reason_code, v_note,
    jsonb_build_object('amount', p_amount, 'counter_account', p_counter_account_code, 'reference', v_reference)
  );

  perform private.finish_wallet_operation(
    p_idempotency_key, v_source_transaction_id,
    jsonb_build_object('wallet_user_id', v_user_id, 'transaction_id', v_source_transaction_id)
  );
  return jsonb_build_object('wallet_user_id', v_user_id, 'transaction_id', v_source_transaction_id);
end;
$$;

revoke all on function public.admin_adjust_wallet(text, text, numeric, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.admin_adjust_wallet(text, text, numeric, text, text, text, text, uuid)
  to authenticated;

create or replace function public.set_wallet_frozen_state(
  p_user_id uuid,
  p_freeze boolean,
  p_reason text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_wallet public.wallets%rowtype;
  v_existing_id uuid;
  v_operation text;
  v_amount numeric(12, 2);
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if length(coalesce(btrim(p_reason), '')) < 10 or length(btrim(p_reason)) > 200 then
    raise exception 'Enter a reason between 10 and 200 characters';
  end if;
  if not p_freeze and v_role <> 'founder' then
    raise exception 'Founder role required to unfreeze a wallet' using errcode = '42501';
  end if;
  v_operation := 'set_wallet_frozen_state:' || md5(concat_ws('|', p_user_id::text, p_freeze::text, btrim(p_reason)));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_actor, v_operation);
  if v_existing_id is not null then return jsonb_build_object('wallet_user_id', v_existing_id); end if;

  select * into v_wallet from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'Wallet not found'; end if;
  if p_freeze and v_wallet.status <> 'active' then raise exception 'Wallet is not active'; end if;
  if not p_freeze and v_wallet.status <> 'frozen' then raise exception 'Wallet is not frozen'; end if;

  if p_freeze then
    v_amount := v_wallet.balance;
    update public.wallets
    set balance = 0, frozen_balance = frozen_balance + v_amount,
        status = 'frozen', updated_at = clock_timestamp()
    where user_id = p_user_id;
    if v_amount > 0 then
      perform private.post_wallet_journal(
        'wallet_freeze', 'wallet_status', p_idempotency_key, null, null,
        p_user_id, v_actor, p_idempotency_key, null, btrim(p_reason),
        jsonb_build_array(
          jsonb_build_object('account_code', '2100', 'wallet_user_id', p_user_id, 'debit', v_amount, 'credit', 0),
          jsonb_build_object('account_code', '2110', 'wallet_user_id', p_user_id, 'debit', 0, 'credit', v_amount)
        )
      );
    end if;
  else
    v_amount := v_wallet.frozen_balance;
    update public.wallets
    set frozen_balance = 0, balance = balance + v_amount,
        status = 'active', updated_at = clock_timestamp()
    where user_id = p_user_id;
    if v_amount > 0 then
      perform private.post_wallet_journal(
        'wallet_unfreeze', 'wallet_status', p_idempotency_key, null, null,
        p_user_id, v_actor, p_idempotency_key, null, btrim(p_reason),
        jsonb_build_array(
          jsonb_build_object('account_code', '2110', 'wallet_user_id', p_user_id, 'debit', v_amount, 'credit', 0),
          jsonb_build_object('account_code', '2100', 'wallet_user_id', p_user_id, 'debit', 0, 'credit', v_amount)
        )
      );
    end if;
  end if;

  insert into public.wallet_admin_audit_log (
    actor_id, wallet_user_id, action, reason_code, note, metadata
  )
  values (
    v_actor, p_user_id, case when p_freeze then 'wallet_frozen' else 'wallet_unfrozen' end,
    'wallet_status_change', btrim(p_reason), jsonb_build_object('amount_moved', v_amount)
  );
  perform private.finish_wallet_operation(p_idempotency_key, p_user_id, jsonb_build_object('frozen', p_freeze));
  return jsonb_build_object('wallet_user_id', p_user_id, 'frozen', p_freeze, 'amount_moved', v_amount);
end;
$$;

revoke all on function public.set_wallet_frozen_state(uuid, boolean, text, uuid) from public, anon;
grant execute on function public.set_wallet_frozen_state(uuid, boolean, text, uuid) to authenticated;

create or replace function public.review_legacy_withdrawal(
  p_request_id uuid,
  p_decision text,
  p_payout_reference text,
  p_payout_channel text,
  p_note text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_request public.wallet_requests%rowtype;
  v_wallet public.wallets%rowtype;
  v_existing_id uuid;
  v_operation text;
  v_ref text := nullif(btrim(p_payout_reference), '');
  v_note text := nullif(btrim(p_note), '');
  v_asset_account text;
  v_account_id uuid;
  v_source_transaction_id uuid;
  v_journal_id uuid;
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role <> 'founder' then
    raise exception 'Founder role required to review legacy payouts' using errcode = '42501';
  end if;
  if p_decision not in ('verified_paid', 'unpaid_due', 'released') then
    raise exception 'Choose verified_paid, unpaid_due, or released';
  end if;
  if length(coalesce(v_note, '')) < 10 or length(v_note) > 200 then
    raise exception 'Founder review requires a note between 10 and 200 characters';
  end if;
  if p_decision = 'verified_paid'
    and (v_ref is null or length(v_ref) not between 4 and 120
      or p_payout_channel not in ('bKash', 'Nagad', 'Bank', 'Cash')) then
    raise exception 'Verified payout requires a valid payout reference and channel';
  end if;

  v_operation := 'review_legacy_withdrawal:' || md5(concat_ws('|',
    p_request_id::text, p_decision, coalesce(v_ref, ''),
    coalesce(p_payout_channel, ''), v_note
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_actor, v_operation);
  if v_existing_id is not null then return jsonb_build_object('request_id', v_existing_id); end if;

  select * into v_request from public.wallet_requests
  where id = p_request_id and request_type = 'withdrawal'
    and legacy_payout_status = 'unverified'
  for update;
  if not found then raise exception 'Unverified legacy withdrawal not found'; end if;
  select * into v_wallet from public.wallets where user_id = v_request.user_id for update;
  if v_wallet.legacy_unverified_payout_balance < v_request.amount then
    raise exception 'Legacy payout liability is inconsistent';
  end if;

  if p_decision = 'verified_paid' then
    v_asset_account := case p_payout_channel
      when 'bKash' then '1110'
      when 'Nagad' then '1120'
      else '1130'
    end;
    update public.wallets
    set legacy_unverified_payout_balance = legacy_unverified_payout_balance - v_request.amount,
        updated_at = clock_timestamp()
    where user_id = v_request.user_id;
    v_journal_id := private.post_wallet_journal(
      'legacy_withdrawal_verified', 'legacy_wallet_request', v_request.id, null,
      v_request.id, v_request.user_id, v_actor, p_idempotency_key, v_ref, v_note,
      jsonb_build_array(
        jsonb_build_object('account_code', '2150', 'wallet_user_id', v_request.user_id, 'debit', v_request.amount, 'credit', 0),
        jsonb_build_object('account_code', v_asset_account, 'debit', 0, 'credit', v_request.amount)
      )
    );
    update public.wallet_requests
    set legacy_payout_status = 'verified_paid', payout_reference = v_ref,
        payout_channel = p_payout_channel, admin_note = v_note,
        status_updated_at = clock_timestamp()
    where id = v_request.id;
  elsif p_decision = 'unpaid_due' then
    update public.wallets
    set legacy_unverified_payout_balance = legacy_unverified_payout_balance - v_request.amount,
        reserved_balance = reserved_balance + v_request.amount,
        updated_at = clock_timestamp()
    where user_id = v_request.user_id;
    v_journal_id := private.post_wallet_journal(
      'legacy_withdrawal_reclassified', 'legacy_wallet_request', v_request.id, null,
      v_request.id, v_request.user_id, v_actor, p_idempotency_key, null, v_note,
      jsonb_build_array(
        jsonb_build_object('account_code', '2150', 'wallet_user_id', v_request.user_id, 'debit', v_request.amount, 'credit', 0),
        jsonb_build_object('account_code', '2120', 'wallet_user_id', v_request.user_id, 'debit', 0, 'credit', v_request.amount)
      )
    );
    update public.wallet_requests
    set legacy_payout_status = 'unpaid_due', status = 'approved',
        status_updated_at = clock_timestamp(), admin_note = v_note
    where id = v_request.id;
    insert into public.wallet_request_events (
      wallet_request_id, previous_status, new_status, actor_id, idempotency_key, note,
      metadata
    )
    values (
      v_request.id, v_request.status, 'approved', v_actor, p_idempotency_key, v_note,
      jsonb_build_object('legacy_payout_review', p_decision)
    );
  else
    if v_wallet.status = 'frozen' then
      update public.wallets
      set legacy_unverified_payout_balance = legacy_unverified_payout_balance - v_request.amount,
          frozen_balance = frozen_balance + v_request.amount,
          updated_at = clock_timestamp()
      where user_id = v_request.user_id;
    else
      update public.wallets
      set legacy_unverified_payout_balance = legacy_unverified_payout_balance - v_request.amount,
          balance = balance + v_request.amount,
          updated_at = clock_timestamp()
      where user_id = v_request.user_id;
    end if;
    select id into v_account_id from public.wallet_financial_accounts where account_code = '2150';
    insert into public.wallet_transactions (
      user_id, transaction_type, amount, balance_after, wallet_request_id,
      created_by, description, counter_account_id, reason_code, reference_id,
      related_transaction_id, idempotency_key
    )
    values (
      v_request.user_id, 'admin_credit', v_request.amount,
      case when v_wallet.status = 'frozen'
        then v_wallet.balance else v_wallet.balance + v_request.amount end,
      v_request.id, v_actor, v_note, v_account_id, 'LEGACY_PAYOUT_RELEASE',
      v_request.id::text,
      (select id from public.wallet_transactions
       where wallet_request_id = v_request.id and transaction_type = 'withdrawal'),
      p_idempotency_key
    ) returning id into v_source_transaction_id;
    select id into v_journal_id
    from public.wallet_journal_transactions
    where wallet_transaction_id = v_source_transaction_id;
    update public.wallet_requests
    set legacy_payout_status = 'released', admin_note = v_note,
        status_updated_at = clock_timestamp()
    where id = v_request.id;
  end if;

  insert into public.wallet_admin_audit_log (
    actor_id, wallet_user_id, wallet_request_id, journal_transaction_id,
    action, reason_code, note, metadata
  )
  values (
    v_actor, v_request.user_id, v_request.id, v_journal_id,
    'legacy_withdrawal_' || p_decision, 'LEGACY_PAYOUT_REVIEW', v_note,
    jsonb_build_object('amount', v_request.amount, 'payout_reference', v_ref)
  );
  perform private.finish_wallet_operation(p_idempotency_key, v_request.id, jsonb_build_object('request_id', v_request.id));
  return jsonb_build_object('request_id', v_request.id, 'decision', p_decision);
end;
$$;

revoke all on function public.review_legacy_withdrawal(uuid, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.review_legacy_withdrawal(uuid, text, text, text, text, uuid)
  to authenticated;

create or replace function public.create_wallet_refund_request(
  p_source_wallet_transaction_id uuid,
  p_amount numeric,
  p_reason text,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_source public.wallet_transactions%rowtype;
  v_source_journal_id uuid;
  v_reserved numeric(12, 2);
  v_request_id uuid;
  v_existing_id uuid;
  v_operation text;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 or p_amount <> round(p_amount, 2) then
    raise exception 'Enter a valid refund amount';
  end if;
  if length(coalesce(v_reason, '')) < 10 or length(v_reason) > 200 then
    raise exception 'Refund requests require a reason between 10 and 200 characters';
  end if;
  v_operation := 'create_wallet_refund_request:' || md5(concat_ws('|',
    p_source_wallet_transaction_id::text, p_amount::text, v_reason
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_user_id, v_operation);
  if v_existing_id is not null then return v_existing_id; end if;

  select * into v_source
  from public.wallet_transactions
  where id = p_source_wallet_transaction_id
    and user_id = v_user_id
    and transaction_type = 'tournament_entry_fee'
  for update;
  if not found then raise exception 'Refund source transaction was not found'; end if;
  select id into v_source_journal_id
  from public.wallet_journal_transactions
  where wallet_transaction_id = v_source.id;
  if v_source_journal_id is null then raise exception 'Refund source has no posted financial journal'; end if;

  select coalesce(sum(amount), 0) into v_reserved
  from public.wallet_refund_requests
  where source_journal_transaction_id = v_source_journal_id
    and status <> 'rejected';
  if p_amount > v_source.amount - v_reserved then
    raise exception 'Refund amount exceeds the unrefunded tournament entry amount';
  end if;
  if exists (
    select 1 from public.wallet_transactions
    where related_transaction_id = v_source.id and transaction_type = 'refund'
  ) or exists (
    select 1 from public.wallet_transactions existing_refund
    where existing_refund.tournament_registration_id = v_source.tournament_registration_id
      and existing_refund.transaction_type = 'tournament_refund'
  ) then raise exception 'This tournament entry has already been refunded'; end if;

  insert into public.wallet_refund_requests (
    user_id, source_journal_transaction_id, amount, reason,
    requested_by, idempotency_key
  )
  values (
    v_user_id, v_source_journal_id, p_amount, v_reason,
    v_user_id, p_idempotency_key
  )
  returning id into v_request_id;
  insert into public.wallet_refund_events (
    refund_request_id, previous_status, new_status, actor_id,
    idempotency_key, note
  )
  values (v_request_id, null, 'pending', v_user_id, p_idempotency_key, v_reason);
  perform private.finish_wallet_operation(
    p_idempotency_key, v_request_id, jsonb_build_object('refund_request_id', v_request_id)
  );
  return v_request_id;
end;
$$;
revoke all on function public.create_wallet_refund_request(uuid, numeric, text, uuid)
  from public, anon;
grant execute on function public.create_wallet_refund_request(uuid, numeric, text, uuid)
  to authenticated;

create or replace function public.admin_review_wallet_refund(
  p_refund_request_id uuid,
  p_decision text,
  p_note text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_request public.wallet_refund_requests%rowtype;
  v_source public.wallet_journal_transactions%rowtype;
  v_wallet public.wallets%rowtype;
  v_existing_id uuid;
  v_operation text;
  v_note text := nullif(btrim(p_note), '');
  v_new_status text;
  v_balance numeric(12, 2);
  v_journal_id uuid;
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject', 'complete') then raise exception 'Choose approve, reject, or complete'; end if;
  if length(coalesce(v_note, '')) > 200 then raise exception 'Admin note must be no more than 200 characters'; end if;
  v_operation := 'admin_review_wallet_refund:' || md5(concat_ws('|',
    p_refund_request_id::text, p_decision, coalesce(v_note, '')
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_actor, v_operation);
  if v_existing_id is not null then
    return jsonb_build_object('refund_request_id', v_existing_id, 'status', (
      select status from public.wallet_refund_requests where id = v_existing_id
    ));
  end if;

  select * into v_request from public.wallet_refund_requests
  where id = p_refund_request_id for update;
  if not found then raise exception 'Refund request not found'; end if;
  select * into v_source from public.wallet_journal_transactions
  where id = v_request.source_journal_transaction_id;
  select * into v_wallet from public.wallets where user_id = v_request.user_id for update;

  if p_decision = 'approve' then
    if v_request.status <> 'pending' then raise exception 'Only pending refunds can be approved'; end if;
    perform private.post_wallet_journal(
      'refund_approved', 'refund_request', v_request.id, null, null,
      v_request.user_id, v_actor, p_idempotency_key, v_source.reference_id,
      coalesce(v_note, v_request.reason),
      jsonb_build_array(
        jsonb_build_object('account_code', '2130', 'debit', v_request.amount, 'credit', 0),
        jsonb_build_object('account_code', '2140', 'debit', 0, 'credit', v_request.amount)
      )
    );
    v_new_status := 'approved';
  elsif p_decision = 'reject' then
    if v_request.status <> 'pending' then raise exception 'Only pending refunds can be rejected'; end if;
    v_new_status := 'rejected';
  else
    if v_request.status <> 'approved' then raise exception 'Only approved refunds can be completed'; end if;
    if v_wallet.status = 'frozen' then
      update public.wallets
      set frozen_balance = frozen_balance + v_request.amount,
          updated_at = clock_timestamp()
      where user_id = v_request.user_id;
    else
      update public.wallets
      set balance = balance + v_request.amount,
          updated_at = clock_timestamp()
      where user_id = v_request.user_id;
    end if;
    select balance into v_balance from public.wallets where user_id = v_request.user_id;
    insert into public.wallet_transactions (
      user_id, transaction_type, amount, balance_after, created_by,
      description, reference_id, related_transaction_id, idempotency_key
    )
    values (
      v_request.user_id, 'refund', v_request.amount, v_balance, v_actor,
      'Approved tournament refund', v_source.reference_id,
      v_source.wallet_transaction_id, p_idempotency_key
    )
    returning id into v_journal_id;
    v_new_status := 'completed';
  end if;

  update public.wallet_refund_requests
  set status = v_new_status, reviewed_by = v_actor,
      reviewed_at = clock_timestamp(), admin_note = v_note,
      updated_at = clock_timestamp()
  where id = v_request.id;
  insert into public.wallet_refund_events (
    refund_request_id, previous_status, new_status, actor_id,
    idempotency_key, note
  )
  values (v_request.id, v_request.status, v_new_status, v_actor, p_idempotency_key, v_note);
  insert into public.wallet_admin_audit_log (
    actor_id, wallet_user_id, action, note, metadata
  )
  values (
    v_actor, v_request.user_id, 'wallet_refund_' || p_decision, v_note,
    jsonb_build_object('refund_request_id', v_request.id, 'amount', v_request.amount)
  );
  perform private.finish_wallet_operation(
    p_idempotency_key, v_request.id,
    jsonb_build_object('refund_request_id', v_request.id, 'status', v_new_status)
  );
  return jsonb_build_object('refund_request_id', v_request.id, 'status', v_new_status);
end;
$$;
revoke all on function public.admin_review_wallet_refund(uuid, text, text, uuid)
  from public, anon;
grant execute on function public.admin_review_wallet_refund(uuid, text, text, uuid)
  to authenticated;

create or replace function public.run_wallet_reconciliation()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_run_id uuid := gen_random_uuid();
  v_role text;
  v_items jsonb;
  v_wallet_count integer;
  v_matched_count integer;
  v_mismatch_count integer;
  v_unmatched_count integer;
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;

  with expected as (
    select w.user_id, b.bucket,
      case b.bucket
        when 'available' then w.balance
        when 'reserved' then w.reserved_balance
        when 'frozen' then w.frozen_balance
        else w.legacy_unverified_payout_balance
      end as actual_balance,
      coalesce(sum(case when b.account_code in ('2100', '2110', '2120', '2150')
        then e.credit - e.debit else 0 end), 0) as expected_balance
    from public.wallets w
    cross join (values
      ('available', '2100'),
      ('frozen', '2110'),
      ('reserved', '2120'),
      ('legacy_unverified', '2150')
    ) as b(bucket, account_code)
    left join public.wallet_financial_accounts a on a.account_code = b.account_code
    left join public.wallet_journal_entries e
      on e.wallet_user_id = w.user_id and e.account_id = a.id
    group by w.user_id, b.bucket, b.account_code, w.balance,
      w.reserved_balance, w.frozen_balance, w.legacy_unverified_payout_balance
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'wallet_user_id', user_id,
      'balance_bucket', bucket,
      'expected_balance', expected_balance,
      'actual_balance', actual_balance,
      'status', case when expected_balance = actual_balance then 'matched' else 'mismatch' end
    ) order by user_id, bucket), '[]'::jsonb),
    count(distinct user_id),
    count(*) filter (where expected_balance = actual_balance),
    count(*) filter (where expected_balance <> actual_balance)
  into v_items, v_wallet_count, v_matched_count, v_mismatch_count
  from expected;

  select count(*) into v_unmatched_count
  from public.wallet_journal_entries e
  join public.wallet_financial_accounts a on a.id = e.account_id
  where a.account_code in ('2100', '2110', '2120', '2150')
    and e.wallet_user_id is null;

  insert into public.wallet_reconciliation_runs (
    id, started_by, status, wallet_count, matched_count, mismatch_count,
    unmatched_entry_count, details, completed_at
  )
  values (
    v_run_id, v_actor, 'completed', v_wallet_count, v_matched_count,
    v_mismatch_count, v_unmatched_count,
    coalesce((
      select jsonb_agg(item)
      from jsonb_array_elements(v_items) item
      where item->>'status' = 'mismatch'
    ), '[]'::jsonb),
    clock_timestamp()
  );

  insert into public.wallet_reconciliation_items (
    run_id, wallet_user_id, balance_bucket, expected_balance,
    actual_balance, status
  )
  select v_run_id, x.wallet_user_id, x.balance_bucket,
    x.expected_balance, x.actual_balance, x.status
  from jsonb_to_recordset(v_items) as x(
    wallet_user_id uuid,
    balance_bucket text,
    expected_balance numeric,
    actual_balance numeric,
    status text
  );

  if v_mismatch_count > 0 or v_unmatched_count > 0 then
    insert into public.wallet_security_alerts (
      alert_type, severity, description, details, dedup_key
    )
    values (
      'balance_mismatch', 'critical',
      'Wallet-to-ledger reconciliation found mismatches.',
      jsonb_build_object(
        'run_id', v_run_id, 'mismatch_count', v_mismatch_count,
        'unmatched_entry_count', v_unmatched_count
      ),
      'reconciliation:' || v_run_id::text
    );
  end if;

  return v_run_id;
end;
$$;
revoke all on function public.run_wallet_reconciliation() from public, anon;
grant execute on function public.run_wallet_reconciliation() to authenticated;

create or replace function public.get_admin_wallet_transaction_page(
  p_page integer default 1,
  p_page_size integer default 20,
  p_from date default null,
  p_to date default null,
  p_search text default null,
  p_transaction_type text default null,
  p_status text default null,
  p_user_type text default null,
  p_payment_method text default null,
  p_min_amount numeric default null,
  p_max_amount numeric default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := least(greatest(coalesce(p_page_size, 20), 1), 100);
  v_offset integer;
  v_search text := nullif(lower(btrim(p_search)), '');
  v_transactions jsonb;
  v_total bigint;
begin
  if not (select private.is_wallet_admin()) then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_from is not null and p_to is not null and p_from > p_to then
    raise exception 'Invalid date range';
  end if;
  if p_min_amount is not null and p_min_amount < 0 then raise exception 'Minimum amount cannot be negative'; end if;
  if p_max_amount is not null and p_max_amount < 0 then raise exception 'Maximum amount cannot be negative'; end if;
  if p_min_amount is not null and p_max_amount is not null and p_min_amount > p_max_amount then
    raise exception 'Minimum amount must not exceed maximum amount';
  end if;
  if length(coalesce(p_search, '')) > 120 then raise exception 'Search query is too long'; end if;
  v_offset := (v_page - 1) * v_page_size;

  with source_rows as (
    select
      t.id,
      t.user_id,
      coalesce(
        nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
        nullif(btrim(u.raw_user_meta_data->>'name'), ''),
        split_part(coalesce(u.email, ''), '@', 1),
        'Name unavailable'
      ) as user_name,
      coalesce(u.email, 'Email unavailable') as user_email,
      teams.team_name,
      teams.team_tag,
      coalesce(roles.role, 'customer') as user_type,
      t.transaction_type,
      t.amount,
      t.balance_after,
      t.description,
      t.created_at,
      t.wallet_request_id,
      t.reference_id,
      t.reason_code,
      t.counter_account_id,
      t.created_by,
      actor.email as actor_email,
      request.status as request_status,
      request.payment_method
    from public.wallet_transactions t
    join auth.users u on u.id = t.user_id
    left join public.teams teams on teams.owner_id = t.user_id
    left join public.user_roles roles on roles.user_id = t.user_id
    left join public.wallet_requests request on request.id = t.wallet_request_id
    left join auth.users actor on actor.id = t.created_by
  ),
  filtered as (
    select s.*,
      case
        when s.request_status is not null then s.request_status
        else 'completed'
      end as transaction_status
    from source_rows s
    where (p_from is null or s.created_at >= (p_from::timestamp at time zone 'Asia/Dhaka'))
      and (p_to is null or s.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Dhaka'))
      and (p_transaction_type is null or p_transaction_type = 'all' or s.transaction_type = p_transaction_type)
      and (p_status is null or p_status = 'all' or
        case when s.request_status is null then 'completed' else s.request_status end = p_status)
      and (p_user_type is null or p_user_type = 'all' or coalesce(s.user_type, 'customer') = p_user_type)
      and (p_payment_method is null or p_payment_method = 'all' or
        (p_payment_method = 'none' and s.payment_method is null) or s.payment_method = p_payment_method)
      and (p_min_amount is null or s.amount >= p_min_amount)
      and (p_max_amount is null or s.amount <= p_max_amount)
      and (
        v_search is null
        or s.id::text ilike '%' || v_search || '%'
        or coalesce(s.reference_id, '') ilike '%' || v_search || '%'
        or coalesce(s.description, '') ilike '%' || v_search || '%'
        or coalesce(s.user_name, '') ilike '%' || v_search || '%'
        or coalesce(s.user_email, '') ilike '%' || v_search || '%'
        or coalesce(s.team_name, '') ilike '%' || v_search || '%'
        or coalesce(s.team_tag, '') ilike '%' || v_search || '%'
      )
  ),
  counted as (
    select filtered.*, count(*) over() as total_count
    from filtered
  ),
  page_rows as (
    select * from counted
    order by created_at desc, id desc
    offset v_offset limit v_page_size
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', id,
      'user_id', user_id,
      'user_name', coalesce(user_name, 'Name unavailable'),
      'user_email', coalesce(user_email, 'Email unavailable'),
      'team_name', team_name,
      'team_tag', team_tag,
      'user_type', user_type,
      'transaction_type', transaction_type,
      'amount', amount,
      'balance_after', balance_after,
      'description', description,
      'created_at', created_at,
      'wallet_request_id', wallet_request_id,
      'status', transaction_status,
      'payment_method', payment_method,
      'reference_id', reference_id,
      'reason_code', reason_code,
      'counter_account', (
        select account_code from public.wallet_financial_accounts
        where id = counter_account_id
      ),
      'actor_email', actor_email
    ) order by created_at desc, id desc), '[]'::jsonb),
    coalesce(max(total_count), 0)
  into v_transactions, v_total
  from page_rows;

  return jsonb_build_object(
    'transactions', v_transactions,
    'page', v_page,
    'pageSize', v_page_size,
    'pageCount', greatest(1, ceil(v_total::numeric / v_page_size)::integer),
    'totalCount', v_total
  );
end;
$$;
revoke all on function public.get_admin_wallet_transaction_page(integer, integer, date, date, text, text, text, text, text, numeric, numeric)
  from public, anon;
grant execute on function public.get_admin_wallet_transaction_page(integer, integer, date, date, text, text, text, text, text, numeric, numeric)
  to authenticated;

create or replace function public.record_wallet_failed_attempt(
  p_operation text,
  p_failure_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
  v_bucket bigint;
  v_threshold integer;
  v_window_minutes integer;
  v_alert_enabled boolean;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_operation not in ('deposit', 'withdrawal', 'refund', 'manual_adjustment', 'payout', 'tournament') then
    raise exception 'Unsupported operation category';
  end if;
  if p_failure_code not in ('validation', 'insufficient_funds', 'duplicate', 'state_conflict', 'processing_error') then
    raise exception 'Unsupported failure category';
  end if;

  insert into public.wallet_failed_attempts (user_id, operation, failure_code)
  values (v_user_id, p_operation, p_failure_code);

  select enabled, coalesce(threshold, 5)::integer, coalesce(window_minutes, 10)
  into v_alert_enabled, v_threshold, v_window_minutes
  from public.wallet_alert_settings
  where alert_type = 'failed_attempts';
  v_alert_enabled := coalesce(v_alert_enabled, false);
  v_threshold := coalesce(v_threshold, 5);
  v_window_minutes := coalesce(v_window_minutes, 10);

  select count(*) into v_count
  from public.wallet_failed_attempts
  where user_id = v_user_id
    and created_at >= clock_timestamp() - make_interval(mins => v_window_minutes);
  if v_alert_enabled and v_count >= v_threshold then
    v_bucket := floor(extract(epoch from clock_timestamp()) / (v_window_minutes * 60));
    insert into public.wallet_security_alerts (
      alert_type, severity, wallet_user_id, description, details, dedup_key
    )
    values (
      'multiple_failed_transactions', 'warning', v_user_id,
      'Configured wallet operation failure threshold was exceeded.',
      jsonb_build_object('count', v_count, 'threshold', v_threshold, 'window_minutes', v_window_minutes),
      'failed-attempts:' || v_user_id::text || ':' || v_bucket::text
    )
    on conflict (dedup_key) where dedup_key is not null do nothing;
  end if;
end;
$$;
revoke all on function public.record_wallet_failed_attempt(text, text) from public, anon;
grant execute on function public.record_wallet_failed_attempt(text, text) to authenticated;

create or replace function public.join_tournament_idempotent(
  p_tournament_id uuid,
  p_team_snapshot jsonb,
  p_expected_entry_fee numeric,
  p_expected_rules text,
  p_rules_agreed boolean,
  p_terms_agreed boolean,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_existing_id uuid;
  v_registration_id uuid;
  v_operation text;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  v_operation := 'join_tournament:' || md5(concat_ws('|',
    p_tournament_id::text, p_team_snapshot::text, p_expected_entry_fee::text,
    p_expected_rules, p_rules_agreed::text, p_terms_agreed::text
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_actor, v_operation);
  if v_existing_id is not null then return v_existing_id; end if;

  v_registration_id := public.join_tournament(
    p_tournament_id, p_team_snapshot, p_expected_entry_fee,
    p_expected_rules, p_rules_agreed, p_terms_agreed
  );
  update public.tournament_registrations
  set idempotency_key = p_idempotency_key
  where id = v_registration_id;
  perform private.finish_wallet_operation(
    p_idempotency_key, v_registration_id,
    jsonb_build_object('registration_id', v_registration_id)
  );
  return v_registration_id;
end;
$$;
revoke all on function public.join_tournament(uuid, jsonb, numeric, text, boolean, boolean)
  from public, anon, authenticated;
revoke all on function public.join_tournament_idempotent(uuid, jsonb, numeric, text, boolean, boolean, uuid)
  from public, anon;
grant execute on function public.join_tournament_idempotent(uuid, jsonb, numeric, text, boolean, boolean, uuid)
  to authenticated;

create or replace function public.scan_wallet_security_alerts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_inserted integer := 0;
  v_count integer;
  v_high_threshold numeric(14, 2);
  v_unusual_multiple numeric(14, 2);
  v_unusual_fallback numeric(14, 2);
  v_unusual_window_minutes integer;
  v_pending_warning_hours integer;
  v_pending_escalation_hours integer;
  v_high_enabled boolean;
  v_unusual_enabled boolean;
  v_pending_warning_enabled boolean;
  v_pending_escalation_enabled boolean;
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;

  select enabled, coalesce(threshold, 50000) into v_high_enabled, v_high_threshold
  from public.wallet_alert_settings where alert_type = 'high_value_transaction';
  select enabled, coalesce(threshold, 3) into v_unusual_enabled, v_unusual_multiple
  from public.wallet_alert_settings where alert_type = 'unusual_transaction';
  select coalesce((configuration->>'fallback_amount')::numeric, 50000)
  into v_unusual_fallback
  from public.wallet_alert_settings where alert_type = 'unusual_transaction';
  select coalesce(window_minutes, 43200)
  into v_unusual_window_minutes
  from public.wallet_alert_settings where alert_type = 'unusual_transaction';
  select enabled, coalesce(threshold, 24)::integer
  into v_pending_warning_enabled, v_pending_warning_hours
  from public.wallet_alert_settings where alert_type = 'pending_withdrawal_warning';
  select enabled, coalesce(threshold, 48)::integer
  into v_pending_escalation_enabled, v_pending_escalation_hours
  from public.wallet_alert_settings where alert_type = 'pending_withdrawal_escalation';
  v_high_threshold := coalesce(v_high_threshold, 50000);
  v_unusual_multiple := coalesce(v_unusual_multiple, 3);
  v_unusual_fallback := coalesce(v_unusual_fallback, 50000);
  v_unusual_window_minutes := coalesce(v_unusual_window_minutes, 43200);
  v_pending_warning_hours := coalesce(v_pending_warning_hours, 24);
  v_pending_escalation_hours := coalesce(v_pending_escalation_hours, 48);
  v_high_enabled := coalesce(v_high_enabled, false);
  v_unusual_enabled := coalesce(v_unusual_enabled, false);
  v_pending_warning_enabled := coalesce(v_pending_warning_enabled, false);
  v_pending_escalation_enabled := coalesce(v_pending_escalation_enabled, false);

  with high_value as (
    select j.id, j.user_id, j.transaction_type, j.reference_id,
      coalesce(sum(e.debit), sum(e.credit), 0) as amount
    from public.wallet_journal_transactions j
    join public.wallet_journal_entries e on e.journal_transaction_id = j.id
    where v_high_enabled
    group by j.id
    having greatest(coalesce(sum(e.debit), 0), coalesce(sum(e.credit), 0)) >= v_high_threshold
  ),
  unusual as (
    select current_tx.id, current_tx.user_id, current_tx.transaction_type,
      current_tx.reference_id, current_tx.amount, history.average_amount
    from (
      select j.id, j.user_id, j.transaction_type, j.reference_id,
        greatest(coalesce(sum(e.debit), 0), coalesce(sum(e.credit), 0)) as amount,
        j.posted_at
      from public.wallet_journal_transactions j
      join public.wallet_journal_entries e on e.journal_transaction_id = j.id
      where j.user_id is not null
        and j.posted_at >= clock_timestamp() - make_interval(mins => v_unusual_window_minutes)
      group by j.id
    ) current_tx
    cross join lateral (
      select avg(category_tx.amount) as average_amount
      from (
        select hj.id,
          greatest(coalesce(sum(he.debit), 0), coalesce(sum(he.credit), 0)) as amount
        from public.wallet_journal_transactions hj
        join public.wallet_journal_entries he on he.journal_transaction_id = hj.id
        where hj.user_id = current_tx.user_id
          and hj.transaction_type = current_tx.transaction_type
          and hj.posted_at >= current_tx.posted_at - make_interval(mins => v_unusual_window_minutes)
          and hj.posted_at < current_tx.posted_at
        group by hj.id
      ) category_tx
    ) history
    where current_tx.amount >= greatest(coalesce(history.average_amount, 0) * v_unusual_multiple, v_unusual_fallback)
      and current_tx.amount < v_high_threshold
      and v_unusual_enabled
  ),
  candidates as (
    select id, user_id, transaction_type, reference_id, amount, 'high_value_transaction'::text as alert_type
    from high_value
    union all
    select id, user_id, transaction_type, reference_id, amount, 'unusual_transaction'::text
    from unusual
  )
  insert into public.wallet_security_alerts (
    alert_type, severity, wallet_user_id, journal_transaction_id,
    description, details, dedup_key
  )
  select
    h.alert_type,
    case when h.alert_type = 'high_value_transaction' then 'warning' else 'info' end,
    h.user_id, h.id,
    case when h.alert_type = 'high_value_transaction' then 'High-value wallet transaction detected.'
      else 'Wallet transaction is unusual compared with the prior 30-day category average.'
    end,
    jsonb_build_object('amount', h.amount, 'transaction_type', h.transaction_type, 'reference_id', h.reference_id),
    case when h.alert_type = 'high_value_transaction' then 'high-value:' || h.id::text else 'unusual:' || h.id::text end
  from candidates h
  on conflict (dedup_key) where dedup_key is not null do nothing;
  get diagnostics v_inserted = row_count;

  insert into public.wallet_security_alerts (
    alert_type, severity, wallet_user_id, wallet_request_id,
    description, details, dedup_key
  )
  select
    case when r.created_at <= clock_timestamp() - make_interval(hours => v_pending_escalation_hours)
      and v_pending_escalation_enabled
      then 'pending_withdrawal_escalation' else 'pending_withdrawal_warning' end,
    case when r.created_at <= clock_timestamp() - make_interval(hours => v_pending_escalation_hours)
      and v_pending_escalation_enabled
      then 'critical' else 'warning' end,
    r.user_id, r.id,
    case when r.created_at <= clock_timestamp() - make_interval(hours => v_pending_escalation_hours)
      and v_pending_escalation_enabled
      then 'Withdrawal has remained unresolved beyond the configured escalation threshold.'
      else 'Withdrawal has remained unresolved beyond the configured warning threshold.'
    end,
    jsonb_build_object('amount', r.amount, 'status', r.status, 'created_at', r.created_at),
    'pending-withdrawal:' || r.id::text || ':' ||
      case when r.created_at <= clock_timestamp() - make_interval(hours => v_pending_escalation_hours)
        and v_pending_escalation_enabled
        then 'escalation' else 'warning' end
  from public.wallet_requests r
  where r.request_type = 'withdrawal' and r.status in ('pending', 'approved', 'processing')
    and (
      (v_pending_warning_enabled and r.created_at <= clock_timestamp() - make_interval(hours => v_pending_warning_hours))
      or (v_pending_escalation_enabled and r.created_at <= clock_timestamp() - make_interval(hours => v_pending_escalation_hours))
    )
  on conflict (dedup_key) where dedup_key is not null do nothing;
  get diagnostics v_count = row_count;
  return v_inserted + v_count;
end;
$$;
revoke all on function public.scan_wallet_security_alerts() from public, anon;
grant execute on function public.scan_wallet_security_alerts() to authenticated;

create or replace function public.update_wallet_alert_settings(
  p_alert_type text,
  p_enabled boolean,
  p_threshold numeric,
  p_window_minutes integer,
  p_idempotency_key uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_existing_id uuid;
  v_operation text;
  v_valid boolean;
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose whether this alert is enabled'; end if;

  case p_alert_type
    when 'high_value_transaction' then
      v_valid := p_threshold between 0.01 and 100000000 and p_window_minutes is null;
    when 'failed_attempts' then
      v_valid := p_threshold between 1 and 100 and p_threshold = trunc(p_threshold)
        and p_window_minutes between 1 and 1440;
    when 'pending_withdrawal_warning', 'pending_withdrawal_escalation' then
      v_valid := p_threshold between 1 and 720 and p_threshold = trunc(p_threshold)
        and p_window_minutes is null;
    when 'unusual_transaction' then
      v_valid := p_threshold between 1 and 100 and p_window_minutes between 1 and 129600;
    else
      raise exception 'Unsupported wallet alert type';
  end case;
  if not coalesce(v_valid, false) then raise exception 'Alert threshold or time window is invalid'; end if;

  v_operation := 'update_wallet_alert_settings:' || md5(concat_ws('|',
    p_alert_type, p_enabled::text, p_threshold::text, p_window_minutes::text
  ));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_actor, v_operation);
  if v_existing_id is not null then return p_alert_type; end if;

  update public.wallet_alert_settings
  set enabled = p_enabled, threshold = p_threshold,
      window_minutes = p_window_minutes, updated_by = v_actor,
      updated_at = clock_timestamp()
  where alert_type = p_alert_type;
  if not found then raise exception 'Wallet alert setting was not found'; end if;
  insert into public.wallet_admin_audit_log (
    actor_id, action, reason_code, metadata
  )
  values (
    v_actor, 'wallet_alert_settings_updated', p_alert_type,
    jsonb_build_object(
      'enabled', p_enabled, 'threshold', p_threshold,
      'window_minutes', p_window_minutes
    )
  );
  perform private.finish_wallet_operation(p_idempotency_key, v_actor, null);
  return p_alert_type;
end;
$$;
revoke all on function public.update_wallet_alert_settings(text, boolean, numeric, integer, uuid)
  from public, anon;
grant execute on function public.update_wallet_alert_settings(text, boolean, numeric, integer, uuid)
  to authenticated;

create or replace function public.update_wallet_security_alert(
  p_alert_id uuid,
  p_status text,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_existing_id uuid;
  v_operation text;
begin
  select role into v_role from public.user_roles where user_id = v_actor;
  if v_actor is null or v_role not in ('admin', 'founder') then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_status not in ('acknowledged', 'resolved') then raise exception 'Choose acknowledged or resolved'; end if;
  v_operation := 'update_wallet_security_alert:' || md5(concat_ws('|', p_alert_id::text, p_status));
  v_existing_id := private.claim_wallet_operation(p_idempotency_key, v_actor, v_operation);
  if v_existing_id is not null then return v_existing_id; end if;

  update public.wallet_security_alerts
  set status = p_status, acknowledged_by = v_actor,
      acknowledged_at = coalesce(acknowledged_at, clock_timestamp()),
      resolved_at = case when p_status = 'resolved' then clock_timestamp() else resolved_at end
  where id = p_alert_id and status <> 'resolved';
  if not found then raise exception 'Open wallet alert not found'; end if;
  insert into public.wallet_admin_audit_log (
    actor_id, action, note, metadata
  )
  values (
    v_actor, 'wallet_alert_' || p_status, null,
    jsonb_build_object('alert_id', p_alert_id)
  );
  perform private.finish_wallet_operation(p_idempotency_key, p_alert_id, null);
  return p_alert_id;
end;
$$;
revoke all on function public.update_wallet_security_alert(uuid, text, uuid)
  from public, anon;
grant execute on function public.update_wallet_security_alert(uuid, text, uuid)
  to authenticated;

insert into public.wallet_financial_migration_versions (version, description)
values ('202611190002', 'Add secure idempotent wallet operations, adjustment controls, reconciliation and alert workflows')
on conflict (version) do nothing;

commit;
