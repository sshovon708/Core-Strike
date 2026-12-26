-- Misc: stores Contact Us messages and limits message management to the Founder.
-- Requires core/202611180003_core_tournaments.sql for user_roles.

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  email text not null check (
    length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  whatsapp text check (
    whatsapp is null
    or (length(whatsapp) <= 40 and whatsapp ~ '^[+()0-9 .-]+$')
  ),
  subject text not null check (length(btrim(subject)) between 1 and 160),
  message text not null check (length(btrim(message)) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);
create index if not exists contact_messages_email_created_at_idx
  on public.contact_messages (lower(email), created_at desc);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select, delete on public.contact_messages to authenticated;

drop policy if exists "Admins can view contact messages" on public.contact_messages;
drop policy if exists "Admins and moderators can view contact messages" on public.contact_messages;
drop policy if exists "Admins and moderators can delete contact messages" on public.contact_messages;
drop policy if exists "Admins and Founder can view contact messages" on public.contact_messages;
drop policy if exists "Founder can view contact messages" on public.contact_messages;
drop policy if exists "Founder can delete contact messages" on public.contact_messages;
drop function if exists private.is_contact_admin();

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
grant usage on schema private to authenticated;
grant execute on function private.can_manage_contact_messages() to authenticated;

create policy "Founder can view contact messages"
on public.contact_messages for select
to authenticated
using ((select private.can_manage_contact_messages()));

create policy "Founder can delete contact messages"
on public.contact_messages for delete
to authenticated
using (
  exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'founder'
  )
);

create or replace function public.submit_contact_message(
  p_name text,
  p_email text,
  p_whatsapp text,
  p_subject text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(p_name);
  v_email text := lower(btrim(p_email));
  v_whatsapp text := nullif(btrim(p_whatsapp), '');
  v_subject text := btrim(p_subject);
  v_message text := btrim(p_message);
  v_recent_count integer;
  v_message_id uuid;
begin
  if v_name is null or length(v_name) not between 1 and 100 then
    raise exception 'Enter a valid name';
  end if;
  if v_email is null
    or length(v_email) > 254
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if v_whatsapp is null
    or length(v_whatsapp) > 40
    or v_whatsapp !~ '^[+()0-9 .-]+$' then
    raise exception 'Enter a valid WhatsApp number';
  end if;
  if v_subject is null or length(v_subject) not between 1 and 160 then
    raise exception 'Enter a valid subject';
  end if;
  if v_message is null or length(v_message) not between 1 and 5000 then
    raise exception 'Enter a valid message';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
  select count(*) into v_recent_count
  from public.contact_messages
  where lower(email) = v_email
    and created_at > now() - interval '10 minutes';
  if v_recent_count >= 3 then
    raise exception 'Please wait before submitting another message';
  end if;

  insert into public.contact_messages (name, email, whatsapp, subject, message)
  values (v_name, v_email, v_whatsapp, v_subject, v_message)
  returning id into v_message_id;

  return v_message_id;
end;
$$;

revoke all on function public.submit_contact_message(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_contact_message(text, text, text, text, text)
  to anon, authenticated;
