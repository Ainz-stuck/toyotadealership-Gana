-- Hardened Postgres indexes, RLS policies, self-lockout protection, and audit triggers
-- Run in Supabase SQL Editor or via `supabase db push`.

create schema if not exists private;

-- Single-evaluation staff check helper (keeps auth.uid() out of per-row policy scans)
create or replace function private.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff
    where user_id = (select auth.uid())
      and status = 'Active'
  );
$$;

revoke all on schema private from public, anon;
revoke all on function private.is_active_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_active_staff() to authenticated;

-- 1. Lookup & sort indexes matching client queries and RLS filters
create index if not exists staff_active_user_id_idx
  on public.staff (user_id)
  where status = 'Active';

create index if not exists staff_created_at_idx on public.staff (created_at desc);
create index if not exists vehicles_updated_at_idx on public.vehicles (updated_at desc);
create index if not exists units_updated_at_idx on public.units (updated_at desc);
create index if not exists customers_created_at_idx on public.customers (created_at desc);
create index if not exists sales_created_at_idx on public.sales (created_at desc);
create index if not exists sales_sale_date_idx on public.sales (sale_date desc);
create index if not exists sales_customer_lower_idx on public.sales (lower(customer_name));
create index if not exists test_drives_created_at_idx on public.test_drives (created_at desc);
create index if not exists activity_log_created_at_idx on public.activity_log (created_at desc);

-- 2. Enable RLS & enforce active-staff access across all tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'vehicles',
    'units',
    'customers',
    'sales',
    'test_drives'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists staff_full_access on public.%I', tbl);
    execute format(
      'create policy staff_full_access on public.%I for all to authenticated using ((select private.is_active_staff())) with check ((select private.is_active_staff()))',
      tbl
    );
  end loop;
end $$;

-- Activity log: read-only from PostgREST; written only by trigger
alter table public.activity_log enable row level security;
revoke insert, update, delete on public.activity_log from anon, authenticated;
drop policy if exists staff_read_activity on public.activity_log;
create policy staff_read_activity
  on public.activity_log
  for select
  to authenticated
  using ((select private.is_active_staff()));

-- Staff table: block deleting or deactivating your own active staff record
alter table public.staff enable row level security;
drop policy if exists staff_select_policy on public.staff;
create policy staff_select_policy
  on public.staff
  for select
  to authenticated
  using ((select private.is_active_staff()));

drop policy if exists staff_insert_policy on public.staff;
create policy staff_insert_policy
  on public.staff
  for insert
  to authenticated
  with check ((select private.is_active_staff()));

drop policy if exists staff_update_policy on public.staff;
create policy staff_update_policy
  on public.staff
  for update
  to authenticated
  using ((select private.is_active_staff()))
  with check (
    (select private.is_active_staff())
    and (user_id is distinct from (select auth.uid()) or status = 'Active')
  );

drop policy if exists staff_delete_policy on public.staff;
create policy staff_delete_policy
  on public.staff
  for delete
  to authenticated
  using (
    (select private.is_active_staff())
    and user_id is distinct from (select auth.uid())
  );

-- Prevent signed-in API callers from reassigning user_id or deactivating themselves via PATCH
create or replace function private.protect_staff_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'Staff user links cannot be changed from the client API.'
      using errcode = '42501';
  end if;
  if old.user_id = caller and new.status <> 'Active' then
    raise exception 'You cannot deactivate your own active staff account.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.protect_staff_identity() from public, anon, authenticated;

drop trigger if exists protect_staff_identity on public.staff;
create trigger protect_staff_identity
  before update on public.staff
  for each row execute function private.protect_staff_identity();

-- 3. Automatic activity_log trigger across mutable dealership tables
create or replace function private.log_dealership_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text;
  verb text;
  area_label text;
begin
  select full_name into actor
  from public.staff
  where user_id = (select auth.uid())
  limit 1;

  verb := case tg_op
    when 'INSERT' then 'Added'
    when 'UPDATE' then 'Updated'
    else 'Deleted'
  end;

  area_label := case tg_table_name
    when 'vehicles' then 'Vehicles'
    when 'units' then 'Units inventory'
    when 'customers' then 'Customers'
    when 'sales' then 'Sales & transactions'
    when 'test_drives' then 'Test drives'
    when 'staff' then 'Staff & access'
    when 'inquiries_services' then 'Inquiries & services'
    else initcap(replace(tg_table_name, '_', ' '))
  end;

  insert into public.activity_log (action, actor_name, area, status)
  values (verb || ' ' || lower(area_label), coalesce(actor, 'System'), area_label, 'Complete');

  return null;
end;
$$;

revoke all on function private.log_dealership_activity() from public, anon, authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'vehicles',
    'units',
    'customers',
    'sales',
    'test_drives',
    'staff'
  ] loop
    execute format('drop trigger if exists log_%I_activity on public.%I', tbl, tbl);
    execute format(
      'create trigger log_%I_activity after insert or update or delete on public.%I for each row execute function private.log_dealership_activity()',
      tbl,
      tbl
    );
  end loop;
end $$;
