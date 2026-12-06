-- Customer car inquiries and vehicle service/repair requests table
-- Apply after 20261206_postgres_rls_and_indexes.sql (relies on private.is_active_staff()).

create table if not exists public.inquiries_services (
  id uuid primary key default gen_random_uuid(),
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

create index if not exists inquiries_services_created_at_idx
  on public.inquiries_services (created_at desc);

create index if not exists inquiries_services_status_created_idx
  on public.inquiries_services (status, created_at desc);

alter table public.inquiries_services enable row level security;

do $$
begin
  if to_regprocedure('private.is_active_staff()') is not null then
    drop policy if exists staff_full_access on public.inquiries_services;
    create policy staff_full_access
      on public.inquiries_services
      for all
      to authenticated
      using ((select private.is_active_staff()))
      with check ((select private.is_active_staff()));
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
