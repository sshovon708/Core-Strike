-- Wallet: creates manual bKash/Nagad deposit and withdrawal request workflows.
-- Requires core/202611180004_core_tournament_registration.sql and its user_roles table.

create or replace function private.is_wallet_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role in ('founder', 'admin')
  );
$$;
revoke all on function private.is_wallet_admin() from public, anon;
grant execute on function private.is_wallet_admin() to authenticated;
grant usage on schema private to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'wallet-receipts',
  'wallet-receipts',
  false,
  102400,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload their own wallet receipts" on storage.objects;
create policy "Users can upload their own wallet receipts"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'wallet-receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] = 'wallet'
);

drop policy if exists "Users and admins can view wallet receipts" on storage.objects;
create policy "Users and admins can view wallet receipts"
on storage.objects for select
to authenticated
using (
  bucket_id = 'wallet-receipts'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.is_wallet_admin())
  )
);

drop policy if exists "Users can delete their own wallet receipts" on storage.objects;
create policy "Users can delete their own wallet receipts"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'wallet-receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create table if not exists public.wallet_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_email text not null,
  request_type text not null check (request_type in ('deposit', 'withdrawal')),
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('bKash', 'Nagad')),
  account_number text not null,
  transaction_reference text,
  screenshot_path text,
  status text not null default 'pending' check (status in ('pending', 'completed', 'rejected')),
  admin_note text,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint wallet_requests_payment_reference_check check (
    (request_type = 'deposit' and transaction_reference is not null)
    or (request_type = 'withdrawal' and transaction_reference is null)
  )
);
alter table public.wallet_requests
  add column if not exists screenshot_path text;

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
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_registration_unique;
create unique index if not exists wallet_transactions_registration_type_unique_idx
  on public.wallet_transactions (tournament_registration_id, transaction_type)
  where tournament_registration_id is not null;
alter table public.wallet_transactions
  add column if not exists wallet_request_id uuid
  references public.wallet_requests (id) on delete cascade;

create index if not exists wallet_requests_user_created_idx
  on public.wallet_requests (user_id, created_at desc);
create index if not exists wallet_requests_pending_created_idx
  on public.wallet_requests (created_at)
  where status = 'pending';
drop index if exists public.wallet_requests_unique_deposit_reference_idx;
create unique index if not exists wallet_requests_unique_deposit_reference_idx
  on public.wallet_requests (lower(btrim(transaction_reference)))
  where request_type = 'deposit';
create unique index if not exists wallet_requests_unique_deposit_screenshot_idx
  on public.wallet_requests (screenshot_path)
  where request_type = 'deposit' and screenshot_path is not null;

alter table public.wallet_requests enable row level security;

drop policy if exists "Users and admins can view wallet requests" on public.wallet_requests;
create policy "Users and admins can view wallet requests"
on public.wallet_requests for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_wallet_admin()));

revoke all on public.wallet_requests from anon, authenticated;
grant select on public.wallet_requests to authenticated;

drop function if exists public.create_wallet_request(text, numeric, text, text, text);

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
declare
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
  v_account_number text := btrim(p_account_number);
  v_reference text := nullif(upper(btrim(p_transaction_reference)), '');
  v_screenshot_path text := nullif(btrim(p_screenshot_path), '');
  v_request_id uuid;
  v_balance numeric(12, 2);
  v_existing_status text;
begin
  if v_user_id is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if p_request_type is null or p_request_type not in ('deposit', 'withdrawal') then
    raise exception 'Choose a valid wallet request type';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000
    or p_amount <> round(p_amount, 2) then
    raise exception 'Amount must be between BDT 0.01 and BDT 10,000,000 with up to 2 decimals';
  end if;
  if p_request_type = 'deposit' and p_amount < 50 then
    raise exception 'Minimum deposit amount is BDT 50';
  end if;
  if p_request_type = 'withdrawal' and p_amount < 100 then
    raise exception 'Minimum withdrawal amount is BDT 100';
  end if;
  if p_payment_method is null or p_payment_method not in ('bKash', 'Nagad') then
    raise exception 'Choose bKash or Nagad';
  end if;
  if v_account_number !~ '^01[3-9][0-9]{8}$' then
    raise exception 'Enter a valid Bangladesh mobile number';
  end if;
  if p_request_type = 'deposit' then
    if v_reference is null or length(v_reference) < 4 or length(v_reference) > 100 then
      raise exception 'Enter a valid payment transaction ID';
    end if;
    if v_screenshot_path is null or v_screenshot_path !~ (
      '^' || v_user_id::text || '/wallet/[0-9a-f-]{36}\.(png|jpg|webp)$'
    ) then
      raise exception 'Upload the payment screenshot';
    end if;
    if not exists (
      select 1
      from storage.objects
      where bucket_id = 'wallet-receipts'
        and name = v_screenshot_path
    ) then
      raise exception 'Payment screenshot upload was not found';
    end if;
  end if;
  if p_request_type = 'withdrawal' and (v_reference is not null or v_screenshot_path is not null) then
    raise exception 'Withdrawal requests cannot include deposit payment details';
  end if;
  if v_email is null or length(v_email) > 254 then
    raise exception 'Account email is unavailable';
  end if;

  insert into public.wallets (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  select balance into v_balance
  from public.wallets
  where user_id = v_user_id
  for update;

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
  end if;

  if p_request_type = 'deposit'
    and exists (
      select 1
      from public.wallet_requests
      where user_id = v_user_id
        and request_type = 'deposit'
        and created_at > now() - interval '10 minutes'
    ) then
    raise exception 'Wait 10 minutes between deposit requests';
  end if;

  if p_request_type = 'withdrawal' then
    if v_balance < p_amount then
      raise exception 'Insufficient wallet balance';
    end if;
  end if;

  insert into public.wallet_requests (
    user_id, user_email, request_type, amount, payment_method,
    account_number, transaction_reference, screenshot_path
  )
  values (
    v_user_id, v_email, p_request_type, p_amount, p_payment_method,
    v_account_number, v_reference, v_screenshot_path
  )
  returning id into v_request_id;

  if p_request_type = 'withdrawal' then
    update public.wallets
    set balance = balance - p_amount, updated_at = now()
    where user_id = v_user_id
    returning balance into v_balance;

    insert into public.wallet_transactions (
      user_id, transaction_type, amount, balance_after, wallet_request_id,
      created_by, description
    )
    values (
      v_user_id, 'withdrawal', p_amount, v_balance, v_request_id,
      v_user_id, 'Withdrawal request (' || p_payment_method || ')'
    );
  end if;

  return v_request_id;
end;
$$;

revoke all on function public.create_wallet_request(text, numeric, text, text, text, text)
  from public, anon;
grant execute on function public.create_wallet_request(text, numeric, text, text, text, text)
  to authenticated;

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
  v_admin_id uuid := auth.uid();
  v_request public.wallet_requests%rowtype;
  v_balance numeric(12, 2);
  v_note text := nullif(btrim(p_admin_note), '');
begin
  if v_admin_id is null or not (select private.is_wallet_admin()) then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'Choose approve or reject';
  end if;
  if v_note is not null and length(v_note) > 200 then
    raise exception 'Admin note must be no more than 200 characters';
  end if;

  select * into v_request
  from public.wallet_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'Wallet request not found';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'This wallet request has already been reviewed';
  end if;

  if v_request.request_type = 'deposit' and p_decision = 'approve' then
    insert into public.wallets (user_id) values (v_request.user_id)
    on conflict (user_id) do nothing;
    select balance into v_balance
    from public.wallets
    where user_id = v_request.user_id
    for update;
    update public.wallets
    set balance = balance + v_request.amount, updated_at = now()
    where user_id = v_request.user_id
    returning balance into v_balance;

    insert into public.wallet_transactions (
      user_id, transaction_type, amount, balance_after, wallet_request_id,
      created_by, description
    )
    values (
      v_request.user_id, 'deposit', v_request.amount, v_balance, v_request.id,
      v_admin_id, 'Deposit approved (' || v_request.payment_method || ')'
    );
  elsif v_request.request_type = 'withdrawal' and p_decision = 'reject' then
    select balance into v_balance
    from public.wallets
    where user_id = v_request.user_id
    for update;
    update public.wallets
    set balance = balance + v_request.amount, updated_at = now()
    where user_id = v_request.user_id
    returning balance into v_balance;

    insert into public.wallet_transactions (
      user_id, transaction_type, amount, balance_after, wallet_request_id,
      created_by, description
    )
    values (
      v_request.user_id, 'withdrawal_refund', v_request.amount, v_balance,
      v_request.id, v_admin_id, 'Withdrawal request rejected; funds returned'
    );
  end if;

  update public.wallet_requests
  set status = case when p_decision = 'approve' then 'completed' else 'rejected' end,
      admin_note = v_note,
      reviewed_by = v_admin_id,
      reviewed_at = now()
  where id = v_request.id;

  if v_balance is null then
    select balance into v_balance
    from public.wallets
    where user_id = v_request.user_id;
  end if;
  return coalesce(v_balance, 0);
end;
$$;

revoke all on function public.review_wallet_request(uuid, text, text) from public, anon;
grant execute on function public.review_wallet_request(uuid, text, text) to authenticated;
