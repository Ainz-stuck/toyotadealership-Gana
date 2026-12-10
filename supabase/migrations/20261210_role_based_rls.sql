-- Department-scoped RBAC across staff, RLS policies, and sign-in activity tracking
-- Roles: Management (admin full overview), Sales, Inventory, Service
-- Safe to run repeatedly in Supabase SQL Editor.

create schema if not exists private;

-- 1. Normalize public.staff departments (only rows that differ), enforce check constraint, and add Inventory slot if missing
with normalized as (
  select
    id,
    case
      when access_level = 'admin' or lower(btrim(coalesce(department, ''))) = 'management' then 'Management'
      when lower(btrim(coalesce(department, ''))) = 'sales' then 'Sales'
      when lower(btrim(coalesce(department, ''))) = 'inventory' then 'Inventory'
      when lower(btrim(coalesce(department, ''))) = 'service' then 'Service'
      when lower(coalesce(role, '')) ~ 'inventory|stock|unit' then 'Inventory'
      when lower(coalesce(role, '')) ~ 'service|repair|advisor|mechanic' then 'Service'
      else 'Sales'
    end as next_dept
  from public.staff
)
update public.staff s
set department = n.next_dept
from normalized n
where s.id = n.id
  and s.department is distinct from n.next_dept;

update public.staff
set access_level = case when department = 'Management' then 'admin' else 'staff' end
where access_level is distinct from case when department = 'Management' then 'admin' else 'staff' end;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'staff_department_check'
      and conrelid = 'public.staff'::regclass
  ) then
    alter table public.staff
      add constraint staff_department_check
      check (department is null or department in ('Management', 'Sales', 'Inventory', 'Service'));
  end if;
end $$;

-- Invite a placeholder Inventory account if no Inventory staff row exists yet
insert into public.staff (full_name, email, role, department, access_level, status)
select 'Casey Johnson', 'inventory@example.com', 'Inventory specialist', 'Inventory', 'staff', 'Invited'
where not exists (
  select 1 from public.staff where lower(btrim(coalesce(department, ''))) = 'inventory'
)
and not exists (
  select 1 from public.staff where lower(email) = 'inventory@example.com'
);

-- 2. Partial index & private role helpers (wrapped auth.uid() for RLS initPlan caching)
create index if not exists staff_active_user_dept_idx
  on public.staff (user_id, department, access_level)
  where status = 'Active';

create or replace function private.staff_department()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when s.access_level = 'admin' or lower(btrim(coalesce(s.department, ''))) = 'management' then 'Management'
    when lower(btrim(coalesce(s.department, ''))) in ('sales', 'inventory', 'service') then initcap(btrim(s.department))
    when lower(coalesce(s.role, '')) ~ 'inventory|stock|unit' then 'Inventory'
    when lower(coalesce(s.role, '')) ~ 'service|repair|advisor|mechanic' then 'Service'
    else 'Sales'
  end
  from public.staff s
  where s.user_id = (select auth.uid())
    and s.status = 'Active'
  limit 1;
$$;

create or replace function private.is_management()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.staff_department() = 'Management', false);
$$;

revoke all on schema private from public, anon;
revoke all on function private.staff_department() from public, anon;
revoke all on function private.is_management() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.staff_department() to authenticated;
grant execute on function private.is_management() to authenticated;

-- Keep access_level synced when department changes on public.staff
create or replace function private.protect_staff_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if new.department is distinct from old.department and new.department is not null then
    new.access_level := case when new.department = 'Management' then 'admin' else 'staff' end;
  end if;
  if caller is null then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'Staff user links cannot be changed from the client API.'
      using errcode = '42501';
  end if;
  if old.user_id = caller and (
    new.status <> 'Active'
    or (old.department = 'Management' and new.department is distinct from 'Management')
  ) then
    raise exception 'You cannot deactivate or demote your own active Management account.'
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

-- 3. Drop broad legacy staff policies while preserving Customer Portal policies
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
    'inquiries_services'
  ] loop
    execute format('drop policy if exists "staff full access" on public.%I', tbl);
    execute format('drop policy if exists staff_full_access on public.%I', tbl);
    execute format('drop policy if exists staff_read_access on public.%I', tbl);
    execute format('drop policy if exists staff_insert_access on public.%I', tbl);
    execute format('drop policy if exists staff_update_access on public.%I', tbl);
    execute format('drop policy if exists staff_delete_access on public.%I', tbl);
  end loop;
end $$;

-- Vehicles: all 4 roles can read; Management & Inventory can write
create policy staff_read_access
  on public.vehicles for select to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales', 'Inventory', 'Service'));
create policy staff_insert_access
  on public.vehicles for insert to authenticated
  with check ((select private.staff_department()) in ('Management', 'Inventory'));
create policy staff_update_access
  on public.vehicles for update to authenticated
  using ((select private.staff_department()) in ('Management', 'Inventory'))
  with check ((select private.staff_department()) in ('Management', 'Inventory'));
create policy staff_delete_access
  on public.vehicles for delete to authenticated
  using ((select private.staff_department()) in ('Management', 'Inventory'));

-- Units (Inventory): Management, Sales & Inventory can read; Management & Inventory can write
create policy staff_read_access
  on public.units for select to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales', 'Inventory'));
create policy staff_insert_access
  on public.units for insert to authenticated
  with check ((select private.staff_department()) in ('Management', 'Inventory'));
create policy staff_update_access
  on public.units for update to authenticated
  using ((select private.staff_department()) in ('Management', 'Inventory'))
  with check ((select private.staff_department()) in ('Management', 'Inventory'));
create policy staff_delete_access
  on public.units for delete to authenticated
  using ((select private.staff_department()) in ('Management', 'Inventory'));

-- Customers: Management, Sales & Service can read; Management & Sales can write
create policy staff_read_access
  on public.customers for select to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales', 'Service'));
create policy staff_insert_access
  on public.customers for insert to authenticated
  with check ((select private.staff_department()) in ('Management', 'Sales'));
create policy staff_update_access
  on public.customers for update to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales'))
  with check ((select private.staff_department()) in ('Management', 'Sales'));
create policy staff_delete_access
  on public.customers for delete to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales'));

-- Sales: Management & Sales full access
drop policy if exists staff_sales_access on public.sales;
create policy staff_sales_access
  on public.sales for all to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales'))
  with check ((select private.staff_department()) in ('Management', 'Sales'));

-- Test drives: Management & Sales full access (Customer Portal "own test drives" stays intact)
drop policy if exists staff_test_drives_access on public.test_drives;
create policy staff_test_drives_access
  on public.test_drives for all to authenticated
  using ((select private.staff_department()) in ('Management', 'Sales'))
  with check ((select private.staff_department()) in ('Management', 'Sales'));

-- Inquiries & services: Management & Service full access (Customer Portal read policy stays intact)
drop policy if exists staff_inquiries_services_access on public.inquiries_services;
create policy staff_inquiries_services_access
  on public.inquiries_services for all to authenticated
  using ((select private.staff_department()) in ('Management', 'Service'))
  with check ((select private.staff_department()) in ('Management', 'Service'));

-- Activity log: Management read-only
drop policy if exists "staff read log" on public.activity_log;
drop policy if exists staff_read_activity on public.activity_log;
create policy staff_read_activity
  on public.activity_log for select to authenticated
  using ((select private.is_management()));

-- Staff directory: everyone can read their own row on login; only Management reads all & manages staff
drop policy if exists "staff read" on public.staff;
drop policy if exists "admin insert staff" on public.staff;
drop policy if exists "admin update staff" on public.staff;
drop policy if exists "admin delete staff" on public.staff;
drop policy if exists staff_select_policy on public.staff;
drop policy if exists staff_insert_policy on public.staff;
drop policy if exists staff_update_policy on public.staff;
drop policy if exists staff_delete_policy on public.staff;

create policy staff_select_policy
  on public.staff for select to authenticated
  using ((select private.is_management()) or user_id = (select auth.uid()));
create policy staff_insert_policy
  on public.staff for insert to authenticated
  with check ((select private.is_management()));
create policy staff_update_policy
  on public.staff for update to authenticated
  using ((select private.is_management()))
  with check (
    (select private.is_management())
    and (
      user_id is distinct from (select auth.uid())
      or (status = 'Active' and department = 'Management')
    )
  );
create policy staff_delete_policy
  on public.staff for delete to authenticated
  using (
    (select private.is_management())
    and user_id is distinct from (select auth.uid())
  );

-- 4. Allow any active signed-in staff member to stamp only their own last_active timestamp
create or replace function public.touch_staff_last_active()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.staff
  set last_active = now()
  where user_id = (select auth.uid())
    and status = 'Active';
end;
$$;

revoke all on function public.touch_staff_last_active() from public, anon;
grant execute on function public.touch_staff_last_active() to authenticated;

notify pgrst, 'reload schema';

-- Verification summary
select
  full_name,
  email,
  role,
  department,
  access_level,
  status,
  (user_id is not null) as auth_linked
from public.staff
order by
  case department
    when 'Management' then 1
    when 'Sales' then 2
    when 'Inventory' then 3
    else 4
  end,
  full_name;
