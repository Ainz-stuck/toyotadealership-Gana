-- Customer car inquiries and vehicle service/repair requests table
-- Safe to run in Supabase SQL Editor alongside 20261206_postgres_rls_and_indexes.sql and Customer Portal SQL.

create schema if not exists private;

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

create table if not exists public.inquiries_services (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  vehicle_name text not null,
  category text not null check (category in ('Car inquiry', 'Service & repair')),
  details text not null,
  email text,
  phone text,
  service_date date,
  status text not null default 'New',
  created_at timestamptz not null default now()
);

alter table public.inquiries_services
  add column if not exists customer_id uuid references public.customers(id) on delete set null;

create index if not exists inquiries_services_created_at_idx
  on public.inquiries_services (created_at desc);

create index if not exists inquiries_services_status_created_idx
  on public.inquiries_services (status, created_at desc);

create index if not exists inquiries_services_customer_created_idx
  on public.inquiries_services (customer_id, created_at desc);

alter table public.inquiries_services enable row level security;

revoke all on table public.inquiries_services from anon;
grant select, insert, update, delete on table public.inquiries_services to authenticated;

drop policy if exists "staff full access" on public.inquiries_services;
drop policy if exists staff_full_access on public.inquiries_services;
create policy staff_full_access
  on public.inquiries_services
  for all
  to authenticated
  using ((select private.is_active_staff()))
  with check ((select private.is_active_staff()));

do $$
begin
  if to_regprocedure('public.my_customer_id()') is not null then
    drop policy if exists "own inquiries services read" on public.inquiries_services;
    create policy "own inquiries services read"
      on public.inquiries_services
      for select
      to authenticated
      using (customer_id = (select public.my_customer_id()));
  end if;

  if to_regprocedure('private.log_dealership_activity()') is not null then
    drop trigger if exists log_inquiries_services_activity on public.inquiries_services;
    create trigger log_inquiries_services_activity
      after insert or update or delete on public.inquiries_services
      for each row execute function private.log_dealership_activity();
  end if;

  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'inquiries_services'
     ) then
    execute 'alter publication supabase_realtime add table public.inquiries_services';
  end if;
end $$;

notify pgrst, 'reload schema';
