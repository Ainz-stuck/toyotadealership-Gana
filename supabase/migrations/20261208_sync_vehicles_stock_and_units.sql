-- Backfill missing vehicle stock numbers, sync missing catalog models into units,
-- and auto-assign stock numbers / sync units on future vehicle inserts.
-- Safe to run repeatedly in Supabase SQL Editor.

create schema if not exists private;
create sequence if not exists private.vehicle_stock_seq start with 2601;

create or replace function private.next_vehicle_stock_no()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := 'TY-' || lpad(nextval('private.vehicle_stock_seq')::text, 4, '0');
    exit when not exists (
      select 1
      from public.vehicles v
      where lower(btrim(coalesce(v.stock_no, ''))) = lower(candidate)
    );
  end loop;
  return candidate;
end;
$$;

-- 1. Backfill blank/null stock numbers without altering existing stock numbers
update public.vehicles
set stock_no = private.next_vehicle_stock_no()
where coalesce(btrim(stock_no), '') = '';

-- 2. Sync missing vehicle models into public.units (existing unit rows untouched)
insert into public.units (model, year, available, reserved, status)
select
  grouped.model,
  grouped.year,
  grouped.available,
  grouped.reserved,
  case
    when grouped.available > 1 then 'In stock'
    when grouped.available = 1 then 'Low stock'
    else 'On order'
  end as status
from (
  select
    min(btrim(v.model)) as model,
    coalesce(max(v.year), extract(year from current_date)::int) as year,
    count(*) filter (where lower(coalesce(v.status, '')) = 'available')::int as available,
    count(*) filter (where lower(coalesce(v.status, '')) = 'reserved')::int as reserved
  from public.vehicles v
  where coalesce(btrim(v.model), '') <> ''
  group by lower(btrim(v.model))
) grouped
where not exists (
  select 1
  from public.units u
  where lower(btrim(coalesce(u.model, ''))) = lower(grouped.model)
);

-- 3. Auto-assign stock_no on future inserts and preserve/fill on blank updates
create or replace function private.tg_assign_vehicle_stock_no()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(btrim(new.stock_no), '') = '' then
    if tg_op = 'UPDATE' and coalesce(btrim(old.stock_no), '') <> '' then
      new.stock_no := btrim(old.stock_no);
    else
      new.stock_no := private.next_vehicle_stock_no();
    end if;
  else
    new.stock_no := btrim(new.stock_no);
  end if;
  return new;
end;
$$;

drop trigger if exists assign_vehicle_stock_no on public.vehicles;
create trigger assign_vehicle_stock_no
  before insert or update on public.vehicles
  for each row
  execute function private.tg_assign_vehicle_stock_no();

-- 4. Auto-sync missing model into public.units on future vehicle inserts
create or replace function private.tg_sync_vehicle_to_units()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_model text := btrim(coalesce(new.model, ''));
  is_avail boolean := lower(coalesce(new.status, '')) = 'available';
  is_res boolean := lower(coalesce(new.status, '')) = 'reserved';
begin
  if clean_model <> '' then
    perform pg_advisory_xact_lock(hashtext(lower(clean_model)));
    if not exists (
      select 1
      from public.units u
      where lower(btrim(coalesce(u.model, ''))) = lower(clean_model)
    ) then
      insert into public.units (model, year, available, reserved, status)
      values (
        clean_model,
        coalesce(new.year, extract(year from current_date)::int),
        case when is_avail then 1 else 0 end,
        case when is_res then 1 else 0 end,
        case when is_avail then 'Low stock' else 'On order' end
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_vehicle_to_units on public.vehicles;
create trigger sync_vehicle_to_units
  after insert on public.vehicles
  for each row
  execute function private.tg_sync_vehicle_to_units();

revoke all on function private.next_vehicle_stock_no() from public, anon, authenticated;
revoke all on function private.tg_assign_vehicle_stock_no() from public, anon, authenticated;
revoke all on function private.tg_sync_vehicle_to_units() from public, anon, authenticated;

-- Verification summary
select
  count(*) filter (where coalesce(btrim(stock_no), '') <> '')::int as vehicles_with_stock,
  (select count(*)::int from public.units) as inventory_models
from public.vehicles;
