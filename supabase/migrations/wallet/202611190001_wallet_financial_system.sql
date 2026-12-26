-- Wallet: adds financial accounts, the double-entry journal, balance buckets,
-- audit history, reconciliation/alert tables, and legacy transaction backfill.
-- Requires the core, Admin, and wallet-request setup migrations to be complete.
begin;

do $$
declare
  v_mismatch_count bigint;
  v_mismatch_sample text;
  v_unmatched_request_count bigint;
  v_unknown_types text;
begin
  select string_agg(distinct transaction_type, ', ' order by transaction_type)
  into v_unknown_types
  from public.wallet_transactions
  where transaction_type not in (
    'admin_credit',
    'tournament_entry_fee',
    'tournament_refund',
    'deposit',
    'withdrawal',
    'withdrawal_refund'
  );

  if v_unknown_types is not null then
    raise exception 'Wallet migration stopped: unsupported wallet transaction types: %', v_unknown_types;
  end if;

  with signed_transactions as (
    select user_id,
      sum(case
        when transaction_type in ('admin_credit', 'tournament_refund', 'deposit', 'withdrawal_refund')
          then amount
        else -amount
      end) as ledger_balance
    from public.wallet_transactions
    group by user_id
  ),
  mismatches as (
    select w.user_id, w.balance, coalesce(t.ledger_balance, 0) as ledger_balance
    from public.wallets w
    left join signed_transactions t on t.user_id = w.user_id
    where w.balance <> coalesce(t.ledger_balance, 0)
    union all
    select t.user_id, null::numeric, t.ledger_balance
    from signed_transactions t
    left join public.wallets w on w.user_id = t.user_id
    where w.user_id is null
  )
  select count(*)
  into v_mismatch_count
  from mismatches;

  with signed_transactions as (
    select user_id,
      sum(case
        when transaction_type in ('admin_credit', 'tournament_refund', 'deposit', 'withdrawal_refund')
          then amount
        else -amount
      end) as ledger_balance
    from public.wallet_transactions
    group by user_id
  ),
  mismatches as (
    select w.user_id, w.balance, coalesce(t.ledger_balance, 0) as ledger_balance
    from public.wallets w
    left join signed_transactions t on t.user_id = w.user_id
    where w.balance <> coalesce(t.ledger_balance, 0)
    union all
    select t.user_id, null::numeric, t.ledger_balance
    from signed_transactions t
    left join public.wallets w on w.user_id = t.user_id
    where w.user_id is null
  )
  select string_agg(
    format('%s (wallet=%s, ledger=%s)', user_id, coalesce(balance::text, 'missing'), ledger_balance),
    '; ' order by user_id
  )
  into v_mismatch_sample
  from (select * from mismatches order by user_id limit 10) sample;

  if v_mismatch_count > 0 then
    raise exception 'Wallet migration stopped: % wallet/ledger balance mismatch(es). First mismatches: %',
      v_mismatch_count, v_mismatch_sample;
  end if;

  select count(*) into v_unmatched_request_count
  from public.wallet_requests r
  where (
      r.request_type = 'deposit'
      and r.status = 'completed'
      and not exists (
        select 1 from public.wallet_transactions t
        where t.wallet_request_id = r.id and t.transaction_type = 'deposit'
      )
    )
    or (
      r.request_type = 'withdrawal'
      and r.status in ('pending', 'completed', 'rejected')
      and not exists (
        select 1 from public.wallet_transactions t
        where t.wallet_request_id = r.id and t.transaction_type = 'withdrawal'
      )
    );

  if v_unmatched_request_count > 0 then
    raise exception 'Wallet migration stopped: % completed deposit or withdrawal request(s) do not have their required ledger transaction. Investigate before retrying.',
      v_unmatched_request_count;
  end if;
end;
$$;

create table if not exists public.wallet_financial_accounts (
  id uuid primary key default gen_random_uuid(),
  account_code text not null unique,
  account_name text not null,
  account_type text not null check (account_type in ('asset', 'liability', 'equity', 'revenue', 'expense', 'suspense')),
  normal_balance text not null check (normal_balance in ('debit', 'credit')),
  is_system boolean not null default true,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.wallet_financial_accounts (account_code, account_name, account_type, normal_balance)
values
  ('1110', 'bKash Clearing', 'asset', 'debit'),
  ('1120', 'Nagad Clearing', 'asset', 'debit'),
  ('1130', 'Bank / Cash Settlement', 'asset', 'debit'),
  ('1190', 'Unclassified Clearing Suspense', 'suspense', 'debit'),
  ('2100', 'Customer Wallet - Available', 'liability', 'credit'),
  ('2110', 'Customer Wallet - Frozen', 'liability', 'credit'),
  ('2120', 'Customer Wallet - Withdrawal Reserve', 'liability', 'credit'),
  ('2130', 'Tournament Entry Clearing', 'liability', 'credit'),
  ('2140', 'Customer Refund Payable', 'liability', 'credit'),
  ('2150', 'Legacy Unverified Payout Liability', 'liability', 'credit'),
  ('2190', 'Unclassified Liability Suspense', 'suspense', 'credit'),
  ('4100', 'Wallet Transaction Fee Income (Disabled)', 'revenue', 'credit'),
  ('5100', 'Cashback Expense (Disabled)', 'expense', 'debit')
on conflict (account_code) do update
set account_name = excluded.account_name,
    account_type = excluded.account_type,
    normal_balance = excluded.normal_balance;

create table if not exists public.wallet_journal_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null,
  source_type text not null,
  source_id uuid,
  wallet_transaction_id uuid unique references public.wallet_transactions (id) on delete restrict,
  wallet_request_id uuid references public.wallet_requests (id) on delete restrict,
  user_id uuid references auth.users (id) on delete restrict,
  actor_id uuid references auth.users (id) on delete set null,
  idempotency_key uuid unique,
  reference_id text,
  description text not null,
  status text not null default 'posted' check (status in ('posted', 'reversed')),
  reverses_transaction_id uuid references public.wallet_journal_transactions (id) on delete restrict,
  posted_at timestamptz not null default clock_timestamp(),
  created_at timestamptz not null default clock_timestamp(),
  unique (source_type, source_id, transaction_type)
);

create table if not exists public.wallet_journal_entries (
  id uuid primary key default gen_random_uuid(),
  journal_transaction_id uuid not null references public.wallet_journal_transactions (id) on delete restrict,
  line_number smallint not null,
  account_id uuid not null references public.wallet_financial_accounts (id) on delete restrict,
  wallet_user_id uuid references auth.users (id) on delete restrict,
  debit numeric(14, 2) not null default 0 check (debit >= 0),
  credit numeric(14, 2) not null default 0 check (credit >= 0),
  description text,
  created_at timestamptz not null default clock_timestamp(),
  unique (journal_transaction_id, line_number),
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0))
);

create index if not exists wallet_journal_transactions_posted_at_idx
  on public.wallet_journal_transactions (posted_at desc);
create index if not exists wallet_journal_transactions_user_posted_idx
  on public.wallet_journal_transactions (user_id, posted_at desc);
create index if not exists wallet_journal_entries_account_wallet_idx
  on public.wallet_journal_entries (account_id, wallet_user_id);

alter table public.wallets
  add column if not exists status text not null default 'active',
  add column if not exists reserved_balance numeric(12, 2) not null default 0,
  add column if not exists frozen_balance numeric(12, 2) not null default 0,
  add column if not exists legacy_unverified_payout_balance numeric(12, 2) not null default 0,
  add column if not exists created_at timestamptz;

alter table public.wallets
  alter column created_at set default clock_timestamp();

alter table public.wallets
  drop constraint if exists wallets_status_check;
alter table public.wallets
  add constraint wallets_status_check check (status in ('active', 'frozen', 'closed'));
alter table public.wallets
  drop constraint if exists wallets_financial_buckets_nonnegative_check;
alter table public.wallets
  add constraint wallets_financial_buckets_nonnegative_check check (
    balance >= 0 and reserved_balance >= 0 and frozen_balance >= 0
    and legacy_unverified_payout_balance >= 0
  );

update public.wallets w
set created_at = coalesce(
  (select min(t.created_at) from public.wallet_transactions t where t.user_id = w.user_id),
  w.updated_at,
  clock_timestamp()
)
where w.created_at is null;

alter table public.wallet_requests
  add column if not exists idempotency_key uuid,
  add column if not exists payout_reference text,
  add column if not exists payout_channel text,
  add column if not exists processing_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists legacy_payout_status text,
  add column if not exists status_updated_at timestamptz not null default clock_timestamp();

alter table public.wallet_requests
  drop constraint if exists wallet_requests_status_check;
alter table public.wallet_requests
  add constraint wallet_requests_status_check
  check (status in ('pending', 'approved', 'processing', 'completed', 'rejected', 'cancelled'));
alter table public.wallet_requests
  drop constraint if exists wallet_requests_legacy_payout_status_check;
alter table public.wallet_requests
  add constraint wallet_requests_legacy_payout_status_check
  check (
    legacy_payout_status is null
    or legacy_payout_status in ('unverified', 'verified_paid', 'unpaid_due', 'released')
  );
alter table public.wallet_requests
  drop constraint if exists wallet_requests_payout_reference_check;
alter table public.wallet_requests
  add constraint wallet_requests_payout_reference_check
  check (
    payout_reference is null
    or (request_type = 'withdrawal' and length(btrim(payout_reference)) between 4 and 120)
  );

create unique index if not exists wallet_requests_idempotency_key_unique_idx
  on public.wallet_requests (idempotency_key)
  where idempotency_key is not null;
create index if not exists wallet_requests_review_queue_idx
  on public.wallet_requests (request_type, status, created_at desc);
create index if not exists wallet_requests_legacy_payout_idx
  on public.wallet_requests (legacy_payout_status, created_at desc)
  where legacy_payout_status is not null;

alter table public.wallet_transactions
  add column if not exists idempotency_key uuid,
  add column if not exists counter_account_id uuid references public.wallet_financial_accounts (id) on delete restrict,
  add column if not exists reason_code text,
  add column if not exists reference_id text,
  add column if not exists related_transaction_id uuid references public.wallet_transactions (id) on delete restrict;

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_transaction_type_check
  check (transaction_type in (
    'admin_credit',
    'admin_debit',
    'tournament_entry_fee',
    'tournament_refund',
    'deposit',
    'withdrawal',
    'withdrawal_refund',
    'withdrawal_payout',
    'purchase_payment',
    'refund',
    'cashback',
    'transaction_fee',
    'balance_adjustment',
    'reversal'
  ));
create unique index if not exists wallet_transactions_idempotency_key_unique_idx
  on public.wallet_transactions (idempotency_key)
  where idempotency_key is not null;
create unique index if not exists wallet_transactions_admin_adjustment_reference_unique_idx
  on public.wallet_transactions (user_id, reason_code, reference_id)
  where transaction_type in ('admin_credit', 'admin_debit')
    and reason_code is not null and reference_id is not null;
create index if not exists wallet_transactions_user_created_idx
  on public.wallet_transactions (user_id, created_at desc);

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_wallet_request_id_fkey;
alter table public.wallet_transactions
  add constraint wallet_transactions_wallet_request_id_fkey
  foreign key (wallet_request_id) references public.wallet_requests (id) on delete restrict;

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_user_id_fkey;
alter table public.wallet_transactions
  add constraint wallet_transactions_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete restrict;
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_tournament_registration_id_fkey;
alter table public.wallet_transactions
  add constraint wallet_transactions_tournament_registration_id_fkey
  foreign key (tournament_registration_id)
  references public.tournament_registrations (id) on delete restrict;
alter table public.wallets
  drop constraint if exists wallets_user_id_fkey;
alter table public.wallets
  add constraint wallets_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete restrict;

alter table public.wallet_requests
  drop constraint if exists wallet_requests_user_id_fkey;
alter table public.wallet_requests
  add constraint wallet_requests_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete restrict;
alter table public.wallet_requests
  drop constraint if exists wallet_requests_reviewed_by_fkey;
alter table public.wallet_requests
  add constraint wallet_requests_reviewed_by_fkey
  foreign key (reviewed_by) references auth.users (id) on delete set null;

create table if not exists public.wallet_operation_keys (
  idempotency_key uuid primary key,
  actor_id uuid not null references auth.users (id) on delete restrict,
  operation text not null,
  resource_id uuid,
  result jsonb,
  created_at timestamptz not null default clock_timestamp()
);

create table if not exists public.wallet_request_events (
  id uuid primary key default gen_random_uuid(),
  wallet_request_id uuid not null references public.wallet_requests (id) on delete restrict,
  previous_status text,
  new_status text not null,
  actor_id uuid references auth.users (id) on delete set null,
  idempotency_key uuid unique,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists wallet_request_events_request_created_idx
  on public.wallet_request_events (wallet_request_id, created_at desc);

create table if not exists public.wallet_admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  wallet_user_id uuid references auth.users (id) on delete restrict,
  wallet_request_id uuid references public.wallet_requests (id) on delete restrict,
  journal_transaction_id uuid references public.wallet_journal_transactions (id) on delete restrict,
  action text not null,
  reason_code text,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists wallet_admin_audit_log_created_idx
  on public.wallet_admin_audit_log (created_at desc);

create table if not exists public.wallet_refund_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  source_journal_transaction_id uuid references public.wallet_journal_transactions (id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  reason text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'processing', 'completed', 'rejected')),
  idempotency_key uuid unique,
  requested_by uuid references auth.users (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  admin_note text,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists wallet_refund_requests_status_created_idx
  on public.wallet_refund_requests (status, created_at desc);

create table if not exists public.wallet_reconciliation_runs (
  id uuid primary key default gen_random_uuid(),
  started_by uuid references auth.users (id) on delete set null,
  status text not null check (status in ('completed', 'failed')),
  wallet_count integer not null default 0,
  matched_count integer not null default 0,
  mismatch_count integer not null default 0,
  unmatched_entry_count integer not null default 0,
  details jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz
);
create index if not exists wallet_reconciliation_runs_started_idx
  on public.wallet_reconciliation_runs (started_at desc);

create table if not exists public.wallet_alert_settings (
  alert_type text primary key,
  enabled boolean not null default true,
  threshold numeric(14, 2),
  window_minutes integer,
  configuration jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default clock_timestamp()
);
insert into public.wallet_alert_settings (alert_type, threshold, window_minutes, configuration)
values
  ('high_value_transaction', 50000, null, '{"currency":"BDT"}'::jsonb),
  ('failed_attempts', 5, 10, '{"count":5,"minutes":10}'::jsonb),
  ('pending_withdrawal_warning', 24, null, '{"hours":24}'::jsonb),
  ('pending_withdrawal_escalation', 48, null, '{"hours":48}'::jsonb),
  ('unusual_transaction', 3, 43200, '{"multiple_of_30_day_average":3,"fallback_amount":50000}'::jsonb)
on conflict (alert_type) do nothing;

create table if not exists public.wallet_security_alerts (
  id uuid primary key default gen_random_uuid(),
  alert_type text not null,
  severity text not null check (severity in ('info', 'warning', 'critical')),
  wallet_user_id uuid references auth.users (id) on delete restrict,
  wallet_request_id uuid references public.wallet_requests (id) on delete restrict,
  journal_transaction_id uuid references public.wallet_journal_transactions (id) on delete restrict,
  description text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  acknowledged_by uuid references auth.users (id) on delete set null,
  acknowledged_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  resolved_at timestamptz
);
create index if not exists wallet_security_alerts_status_created_idx
  on public.wallet_security_alerts (status, created_at desc);

create or replace function private.is_wallet_founder()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'founder'
  );
$$;

create or replace function private.is_wallet_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role in ('founder', 'admin')
  );
$$;

revoke all on function private.is_wallet_founder() from public, anon;
revoke all on function private.is_wallet_admin() from public, anon;
grant execute on function private.is_wallet_founder() to authenticated;
grant execute on function private.is_wallet_admin() to authenticated;

create or replace function private.reject_wallet_financial_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Wallet financial history is immutable';
end;
$$;

drop trigger if exists wallet_transactions_immutable on public.wallet_transactions;
create trigger wallet_transactions_immutable
before update or delete on public.wallet_transactions
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_journal_transactions_immutable on public.wallet_journal_transactions;
create trigger wallet_journal_transactions_immutable
before update or delete on public.wallet_journal_transactions
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_journal_entries_immutable on public.wallet_journal_entries;
create trigger wallet_journal_entries_immutable
before update or delete on public.wallet_journal_entries
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_request_events_immutable on public.wallet_request_events;
create trigger wallet_request_events_immutable
before update or delete on public.wallet_request_events
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_requests_no_delete on public.wallet_requests;
create trigger wallet_requests_no_delete
before delete on public.wallet_requests
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_admin_audit_log_immutable on public.wallet_admin_audit_log;
create trigger wallet_admin_audit_log_immutable
before update or delete on public.wallet_admin_audit_log
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_reconciliation_runs_immutable on public.wallet_reconciliation_runs;
create trigger wallet_reconciliation_runs_immutable
before update or delete on public.wallet_reconciliation_runs
for each row execute function private.reject_wallet_financial_history_mutation();

drop trigger if exists wallet_security_alerts_no_delete on public.wallet_security_alerts;
create trigger wallet_security_alerts_no_delete
before delete on public.wallet_security_alerts
for each row execute function private.reject_wallet_financial_history_mutation();

create or replace function private.post_wallet_journal(
  p_transaction_type text,
  p_source_type text,
  p_source_id uuid,
  p_wallet_transaction_id uuid,
  p_wallet_request_id uuid,
  p_user_id uuid,
  p_actor_id uuid,
  p_idempotency_key uuid,
  p_reference_id text,
  p_description text,
  p_entries jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_journal_id uuid;
  v_debits numeric(14, 2);
  v_credits numeric(14, 2);
  v_entry_count integer;
begin
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Journal entries must be an array';
  end if;

  select count(*),
    coalesce(sum((entry->>'debit')::numeric), 0),
    coalesce(sum((entry->>'credit')::numeric), 0)
  into v_entry_count, v_debits, v_credits
  from jsonb_array_elements(p_entries) as entry;

  if v_entry_count < 2 or v_debits <= 0 or v_debits <> v_credits then
    raise exception 'Journal transaction must contain at least two balanced entries';
  end if;

  insert into public.wallet_journal_transactions (
    transaction_type, source_type, source_id, wallet_transaction_id,
    wallet_request_id, user_id, actor_id, idempotency_key, reference_id, description
  )
  values (
    p_transaction_type, p_source_type, p_source_id, p_wallet_transaction_id,
    p_wallet_request_id, p_user_id, p_actor_id, p_idempotency_key,
    nullif(btrim(p_reference_id), ''), left(btrim(p_description), 500)
  )
  on conflict do nothing
  returning id into v_journal_id;

  if v_journal_id is null then
    select id into v_journal_id
    from public.wallet_journal_transactions
    where (p_idempotency_key is not null and idempotency_key = p_idempotency_key)
       or (p_source_id is not null and source_type = p_source_type
           and source_id = p_source_id and transaction_type = p_transaction_type)
       or (p_wallet_transaction_id is not null
           and wallet_transaction_id = p_wallet_transaction_id)
    limit 1;
    if v_journal_id is null then
      raise exception 'Journal idempotency key conflicts with another operation';
    end if;
    return v_journal_id;
  end if;

  insert into public.wallet_journal_entries (
    journal_transaction_id, line_number, account_id, wallet_user_id,
    debit, credit, description
  )
  select
    v_journal_id,
    entry.ordinality::smallint,
    account.id,
    nullif(entry.value->>'wallet_user_id', '')::uuid,
    coalesce(nullif(entry.value->>'debit', '')::numeric, 0),
    coalesce(nullif(entry.value->>'credit', '')::numeric, 0),
    nullif(entry.value->>'description', '')
  from jsonb_array_elements(p_entries) with ordinality as entry(value, ordinality)
  join public.wallet_financial_accounts account
    on account.account_code = entry.value->>'account_code'
   and account.is_enabled;

  if (select count(*) from public.wallet_journal_entries
      where journal_transaction_id = v_journal_id) <> v_entry_count then
    raise exception 'Journal contains an unknown or disabled financial account';
  end if;

  return v_journal_id;
end;
$$;

revoke all on function private.post_wallet_journal(
  text, text, uuid, uuid, uuid, uuid, uuid, uuid, text, text, jsonb
) from public, anon, authenticated;

create or replace function private.wallet_transaction_journal_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wallet public.wallets%rowtype;
  v_request public.wallet_requests%rowtype;
  v_debit_account text;
  v_credit_account text;
  v_journal_type text;
  v_lines jsonb;
  v_asset_account text;
begin
  select * into v_wallet
  from public.wallets
  where user_id = new.user_id
  for update;
  if not found then
    raise exception 'Wallet does not exist for ledger transaction';
  end if;

  if new.wallet_request_id is not null then
    select * into v_request
    from public.wallet_requests
    where id = new.wallet_request_id;
  end if;

  v_journal_type := new.transaction_type;
  v_lines := '[]'::jsonb;
  case new.transaction_type
    when 'deposit' then
      v_asset_account := case v_request.payment_method
        when 'bKash' then '1110'
        when 'Nagad' then '1120'
        else '1190'
      end;
      v_credit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', v_asset_account, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_credit_account, 'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount)
      );
    when 'admin_credit' then
      v_credit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', coalesce(
          (select account_code from public.wallet_financial_accounts where id = new.counter_account_id),
          '1190'
        ), 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_credit_account, 'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount)
      );
    when 'admin_debit' then
      v_debit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', v_debit_account, 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', coalesce(
          (select account_code from public.wallet_financial_accounts where id = new.counter_account_id),
          '1190'
        ), 'debit', 0, 'credit', new.amount)
      );
    when 'tournament_entry_fee' then
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2100', 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', '2130', 'debit', 0, 'credit', new.amount)
      );
    when 'tournament_refund' then
      v_credit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2130', 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_credit_account, 'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount)
      );
    when 'withdrawal' then
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2100', 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object(
          'account_code',
          case
            when v_request.status = 'completed' and v_request.legacy_payout_status = 'unverified' then '2150'
            else '2120'
          end,
          'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount
        )
      );
      if v_request.status = 'pending' then
        update public.wallets
        set reserved_balance = reserved_balance + new.amount,
            updated_at = clock_timestamp()
        where user_id = new.user_id;
      elsif v_request.status = 'completed' and v_request.legacy_payout_status = 'unverified' then
        update public.wallets
        set legacy_unverified_payout_balance = legacy_unverified_payout_balance + new.amount,
            updated_at = clock_timestamp()
        where user_id = new.user_id;
      end if;
    when 'withdrawal_refund' then
      v_credit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2120', 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_credit_account, 'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount)
      );
      update public.wallets
      set reserved_balance = greatest(reserved_balance - new.amount, 0),
          updated_at = clock_timestamp()
      where user_id = new.user_id;
    when 'withdrawal_payout' then
      if v_request.payout_reference is null then
        raise exception 'A verified payout reference is required';
      end if;
      v_asset_account := case v_request.payout_channel
        when 'bKash' then '1110'
        when 'Nagad' then '1120'
        else '1130'
      end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2120', 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_asset_account, 'debit', 0, 'credit', new.amount)
      );
      update public.wallets
      set reserved_balance = reserved_balance - new.amount,
          updated_at = clock_timestamp()
      where user_id = new.user_id and reserved_balance >= new.amount;
      if not found then raise exception 'Withdrawal reserve is inconsistent'; end if;
    when 'refund' then
      v_credit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2140', 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_credit_account, 'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount)
      );
    when 'purchase_payment' then
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2100', 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', '2130', 'debit', 0, 'credit', new.amount)
      );
    when 'cashback' then
      v_credit_account := case when v_wallet.status = 'frozen' then '2110' else '2100' end;
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '5100', 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', v_credit_account, 'wallet_user_id', new.user_id, 'debit', 0, 'credit', new.amount)
      );
    when 'transaction_fee' then
      v_lines := jsonb_build_array(
        jsonb_build_object('account_code', '2100', 'wallet_user_id', new.user_id, 'debit', new.amount, 'credit', 0),
        jsonb_build_object('account_code', '4100', 'debit', 0, 'credit', new.amount)
      );
    when 'balance_adjustment' then
      raise exception 'Unclassified balance adjustments are disabled; use a reason-coded adjustment RPC';
    when 'reversal' then
      raise exception 'Reversal entries must reference and reverse a journal transaction';
    else
      raise exception 'Unsupported wallet transaction type: %', new.transaction_type;
  end case;

  perform private.post_wallet_journal(
    v_journal_type,
    'wallet_transaction',
    new.id,
    new.id,
    new.wallet_request_id,
    new.user_id,
    new.created_by,
    new.idempotency_key,
    coalesce(new.reference_id, new.description),
    coalesce(new.description, new.transaction_type),
    v_lines
  );

  return new;
end;
$$;

drop trigger if exists wallet_transaction_post_to_journal on public.wallet_transactions;
create trigger wallet_transaction_post_to_journal
after insert on public.wallet_transactions
for each row execute function private.wallet_transaction_journal_trigger();

update public.wallet_requests r
set legacy_payout_status = 'unverified'
where r.request_type = 'withdrawal'
  and r.status = 'completed'
  and r.payout_reference is null
  and r.legacy_payout_status is null;

update public.wallet_requests
set completed_at = coalesce(completed_at, reviewed_at),
    status_updated_at = coalesce(reviewed_at, created_at)
where status in ('completed', 'rejected', 'cancelled');

update public.wallets w
set reserved_balance = coalesce((
      select sum(r.amount)
      from public.wallet_requests r
      where r.user_id = w.user_id and r.request_type = 'withdrawal' and r.status = 'pending'
    ), 0),
    legacy_unverified_payout_balance = coalesce((
      select sum(r.amount)
      from public.wallet_requests r
      where r.user_id = w.user_id and r.request_type = 'withdrawal'
        and r.legacy_payout_status = 'unverified'
    ), 0);

insert into public.wallet_journal_transactions (
  transaction_type, source_type, source_id, wallet_transaction_id, wallet_request_id,
  user_id, actor_id, reference_id, description, posted_at
)
select
  t.transaction_type,
  'wallet_transaction',
  t.id,
  t.id,
  t.wallet_request_id,
  t.user_id,
  t.created_by,
  coalesce(t.reference_id, t.description),
  coalesce(t.description, t.transaction_type),
  t.created_at
from public.wallet_transactions t
on conflict do nothing;

insert into public.wallet_journal_entries (
  journal_transaction_id, line_number, account_id, wallet_user_id, debit, credit, description
)
select
  j.id,
  lines.line_number,
  a.id,
  lines.wallet_user_id,
  lines.debit,
  lines.credit,
  lines.description
from public.wallet_transactions t
join public.wallet_journal_transactions j
  on j.wallet_transaction_id = t.id
left join public.wallet_requests r on r.id = t.wallet_request_id
cross join lateral (
  select 1::smallint as line_number,
    case t.transaction_type
      when 'deposit' then case r.payment_method when 'bKash' then '1110' when 'Nagad' then '1120' else '1190' end
      when 'admin_credit' then '1190'
      when 'tournament_entry_fee' then '2100'
      when 'tournament_refund' then '2130'
      when 'withdrawal' then '2100'
      when 'withdrawal_refund' then '2120'
    end as account_code,
    case when t.transaction_type in ('tournament_entry_fee', 'withdrawal', 'withdrawal_refund')
      then t.user_id else null end as wallet_user_id,
    t.amount as debit,
    0::numeric as credit,
    t.description
  union all
  select 2::smallint,
    case t.transaction_type
      when 'deposit' then '2100'
      when 'admin_credit' then '2100'
      when 'tournament_entry_fee' then '2130'
      when 'tournament_refund' then '2100'
      when 'withdrawal' then case
        when r.status = 'completed' and r.legacy_payout_status = 'unverified' then '2150'
        else '2120'
      end
      when 'withdrawal_refund' then '2100'
    end,
    case when t.transaction_type in ('deposit', 'admin_credit', 'tournament_refund', 'withdrawal_refund', 'withdrawal')
      then t.user_id else null end,
    0::numeric,
    t.amount,
    t.description
) lines
join public.wallet_financial_accounts a on a.account_code = lines.account_code
where not exists (
  select 1 from public.wallet_journal_entries existing
  where existing.journal_transaction_id = j.id
);

insert into public.wallet_request_events (
  wallet_request_id, previous_status, new_status, actor_id, note, metadata, created_at
)
select
  id,
  null,
  status,
  reviewed_by,
  admin_note,
  jsonb_build_object('legacy_record', true),
  coalesce(reviewed_at, created_at)
from public.wallet_requests
on conflict do nothing;

insert into public.wallet_security_alerts (
  alert_type, severity, wallet_user_id, wallet_request_id, description, details
)
select
  'legacy_withdrawal_unverified',
  'critical',
  r.user_id,
  r.id,
  'Legacy withdrawal is marked completed but has no verifiable payout reference.',
  jsonb_build_object('amount', r.amount, 'payment_method', r.payment_method)
from public.wallet_requests r
where r.legacy_payout_status = 'unverified';

create table if not exists public.wallet_financial_migration_versions (
  version text primary key,
  applied_at timestamptz not null default clock_timestamp(),
  description text not null
);
insert into public.wallet_financial_migration_versions (version, description)
values ('202611190001', 'Add double-entry wallet ledger, immutable history, reconciliation and security monitoring schema')
on conflict (version) do nothing;

alter table public.wallet_financial_accounts enable row level security;
alter table public.wallet_journal_transactions enable row level security;
alter table public.wallet_journal_entries enable row level security;
alter table public.wallet_operation_keys enable row level security;
alter table public.wallet_request_events enable row level security;
alter table public.wallet_admin_audit_log enable row level security;
alter table public.wallet_refund_requests enable row level security;
alter table public.wallet_reconciliation_runs enable row level security;
alter table public.wallet_alert_settings enable row level security;
alter table public.wallet_security_alerts enable row level security;

create policy "Wallet admins can read financial accounts"
on public.wallet_financial_accounts for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Wallet admins can read journal transactions"
on public.wallet_journal_transactions for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Wallet admins can read journal entries"
on public.wallet_journal_entries for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Users and admins can read request events"
on public.wallet_request_events for select to authenticated
using (
  exists (
    select 1 from public.wallet_requests r
    where r.id = wallet_request_id
      and (r.user_id = (select auth.uid()) or (select private.is_wallet_admin()))
  )
);
create policy "Wallet admins can read audit logs"
on public.wallet_admin_audit_log for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Users and admins can read refund requests"
on public.wallet_refund_requests for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_wallet_admin()));
create policy "Wallet admins can read reconciliation runs"
on public.wallet_reconciliation_runs for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Wallet admins can read alert settings"
on public.wallet_alert_settings for select to authenticated
using ((select private.is_wallet_admin()));
create policy "Wallet admins can read security alerts"
on public.wallet_security_alerts for select to authenticated
using ((select private.is_wallet_admin()));

revoke all on public.wallet_financial_accounts,
  public.wallet_journal_transactions,
  public.wallet_journal_entries,
  public.wallet_operation_keys,
  public.wallet_request_events,
  public.wallet_admin_audit_log,
  public.wallet_refund_requests,
  public.wallet_reconciliation_runs,
  public.wallet_alert_settings,
  public.wallet_security_alerts
from public, anon, authenticated;
grant select on public.wallet_financial_accounts,
  public.wallet_journal_transactions,
  public.wallet_journal_entries,
  public.wallet_request_events,
  public.wallet_admin_audit_log,
  public.wallet_refund_requests,
  public.wallet_reconciliation_runs,
  public.wallet_alert_settings,
  public.wallet_security_alerts
to authenticated;
revoke insert, update, delete on public.wallet_transactions from anon, authenticated;
revoke insert, update, delete on public.wallet_requests from anon, authenticated;

commit;
