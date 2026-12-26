-- Admin: installs Founder/Admin/Moderator roles and shared permission helpers.
-- Requires core 0003-0004, misc/202611180006, and wallet/202611180007.

alter table public.user_roles
  drop constraint if exists user_roles_role_check;

alter table public.user_roles
  add constraint user_roles_role_check
  check (role in ('founder', 'admin', 'moderator'));

do $$
begin
  if (
    select count(*)
    from public.user_roles
    where role = 'founder'
  ) > 1 then
    raise exception 'More than one Founder role exists. Resolve duplicate Founder rows before applying this migration.';
  end if;
end;
$$;

create unique index if not exists user_roles_single_founder_idx
  on public.user_roles (role)
  where role = 'founder';

create or replace function private.is_founder()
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

revoke all on function private.is_founder() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_founder() to authenticated;

create or replace function private.can_manage_tournaments()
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
      and role in ('founder', 'admin', 'moderator')
  );
$$;

create or replace function private.is_tournament_admin()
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

revoke all on function private.can_manage_tournaments() from public, anon;
revoke all on function private.is_tournament_admin() from public, anon;
grant execute on function private.can_manage_tournaments() to authenticated;
grant execute on function private.is_tournament_admin() to authenticated;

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
      and role = 'founder'
  );
$$;

revoke all on function private.is_wallet_admin() from public, anon;
grant execute on function private.is_wallet_admin() to authenticated;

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
declare
  v_admin_id uuid := auth.uid();
  v_user_id uuid;
  v_balance numeric(12, 2);
begin
  if v_admin_id is null or not (select private.is_wallet_admin()) then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if nullif(btrim(p_email), '') is null or length(p_email) > 254 then
    raise exception 'Enter the account email address';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000
    or p_amount <> round(p_amount, 2) then
    raise exception 'Top-up amount must be between BDT 0.01 and BDT 10,000,000 with up to 2 decimals';
  end if;
  if nullif(btrim(p_description), '') is null or length(p_description) > 200 then
    raise exception 'Enter a top-up reason of no more than 200 characters';
  end if;

  select id into v_user_id
  from auth.users
  where lower(email) = lower(btrim(p_email));
  if v_user_id is null then
    raise exception 'No account found for that email address';
  end if;

  insert into public.wallets (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  select balance into v_balance
  from public.wallets
  where user_id = v_user_id
  for update;

  update public.wallets
  set balance = balance + p_amount,
      updated_at = now()
  where user_id = v_user_id
  returning balance into v_balance;

  insert into public.wallet_transactions (
    user_id,
    transaction_type,
    amount,
    balance_after,
    created_by,
    description
  )
  values (
    v_user_id,
    'admin_credit',
    p_amount,
    v_balance,
    v_admin_id,
    btrim(p_description)
  );

  return v_balance;
end;
$$;

revoke all on function public.admin_credit_wallet(text, numeric, text) from public, anon;
grant execute on function public.admin_credit_wallet(text, numeric, text) to authenticated;

create or replace function private.can_manage_contact_messages()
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
      and role = 'founder'
  );
$$;

revoke all on function private.can_manage_contact_messages() from public, anon;
grant execute on function private.can_manage_contact_messages() to authenticated;

drop policy if exists "Admins can view contact messages" on public.contact_messages;
drop policy if exists "Admins and moderators can view contact messages" on public.contact_messages;
drop policy if exists "Admins and Founder can view contact messages" on public.contact_messages;
drop policy if exists "Founder can view contact messages" on public.contact_messages;
drop policy if exists "Admins and moderators can delete contact messages" on public.contact_messages;
drop policy if exists "Founder can delete contact messages" on public.contact_messages;

create policy "Founder can view contact messages"
on public.contact_messages for select
to authenticated
using ((select private.can_manage_contact_messages()));

create policy "Founder can delete contact messages"
on public.contact_messages for delete
to authenticated
using ((select private.is_founder()));

-- Developer-only Founder assignment: replace the UUID with the intended auth.users.id
-- and run this statement manually. The application never offers Founder assignment.
-- insert into public.user_roles (user_id, role)
-- values ('AUTH_USER_UUID', 'founder')
-- on conflict (user_id) do update set role = excluded.role;
