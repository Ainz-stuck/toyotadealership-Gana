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

-- 0. Ensure all 35 live Customer Portal models exist in public.vehicles (existing rows untouched)
with customer_lineup(model, category, year, price, status) as (
  values
    ('Alphard', 'MPV', 2026, 4691000, 'Reserved'),
    ('ATIV', 'Sedan', 2026, 916000, 'Reserved'),
    ('Avanza', 'MPV', 2026, 844000, 'Reserved'),
    ('bZ4X', 'SUV', 2026, 2753000, 'Reserved'),
    ('Camry', 'Sedan', 2026, 2677000, 'Reserved'),
    ('Coaster', 'Van', 2026, 4306000, 'Reserved'),
    ('Commuter Deluxe', 'Van', 2026, 1686000, 'Reserved'),
    ('Corolla Altis', 'Sedan', 2026, 1213000, 'Reserved'),
    ('Corolla Cross', 'SUV', 2026, 1698000, 'Reserved'),
    ('Fortuner', 'SUV', 2026, 2298000, 'Available'),
    ('Fortuner GR-S', 'SUV', 2026, 2650000, 'Reserved'),
    ('GL Grandia', 'Van', 2026, 2417000, 'Reserved'),
    ('GL Grandia Tourer', 'Van', 2026, 2649000, 'Reserved'),
    ('GR 86', 'Other', 2026, 2736000, 'Reserved'),
    ('GR Corolla', 'Hatchback', 2026, 3811000, 'Reserved'),
    ('GR Supra', 'Other', 2026, 5652000, 'Reserved'),
    ('GR Yaris', 'Hatchback', 2026, 3391000, 'Reserved'),
    ('Hiace', 'Van', 2026, 2398000, 'Available'),
    ('Hilux', 'Pickup', 2026, 1598000, 'Available'),
    ('Innova', 'MPV', 2026, 1398000, 'Available'),
    ('Land Cruiser', 'SUV', 2026, 5773000, 'Reserved'),
    ('Land Cruiser FJ', 'SUV', 2027, null::numeric, 'Reserved'),
    ('Land Cruiser Prado', 'SUV', 2026, 4806000, 'Reserved'),
    ('Lite Ace', 'Van', 2026, 651000, 'Reserved'),
    ('Raize', 'SUV', 2026, 818000, 'Available'),
    ('RAV4', 'SUV', 2026, 2183000, 'Reserved'),
    ('Rush', 'SUV', 2026, 1118000, 'Reserved'),
    ('Super Grandia', 'Van', 2026, 3080000, 'Reserved'),
    ('Tamaraw', 'Other', 2026, 937000, 'Reserved'),
    ('Urban Cruiser', 'SUV', 2026, 2135000, 'Reserved'),
    ('Veloz', 'MPV', 2026, 1198000, 'Available'),
    ('Vios', 'Sedan', 2026, 898000, 'Available'),
    ('Wigo', 'Hatchback', 2026, 615000, 'Reserved'),
    ('Yaris Cross', 'SUV', 2026, 1398000, 'Available'),
    ('Zenix', 'MPV', 2026, 1676000, 'Reserved')
)
insert into public.vehicles (model, category, year, price, status)
select l.model, l.category, l.year, l.price, l.status
from customer_lineup l
where not exists (
  select 1
  from public.vehicles v
  where lower(btrim(coalesce(v.model, ''))) = lower(l.model)
);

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

-- 4. Keep public.units synced on future vehicle inserts, edits, and deletes
create or replace function private.sync_unit_for_model(target_model text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_model text := btrim(coalesce(target_model, ''));
  cnt int := 0;
  yr int;
  avail int := 0;
  res int := 0;
  unit_status text;
begin
  if clean_model = '' then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext(lower(clean_model)));

  select
    count(*)::int,
    coalesce(max(v.year), extract(year from current_date)::int),
    count(*) filter (where lower(coalesce(v.status, '')) = 'available')::int,
    count(*) filter (where lower(coalesce(v.status, '')) = 'reserved')::int
  into cnt, yr, avail, res
  from public.vehicles v
  where lower(btrim(coalesce(v.model, ''))) = lower(clean_model);

  if cnt = 0 then
    delete from public.units u
    where lower(btrim(coalesce(u.model, ''))) = lower(clean_model);
    return;
  end if;

  unit_status := case
    when avail > 1 then 'In stock'
    when avail = 1 then 'Low stock'
    else 'On order'
  end;

  update public.units u
  set
    year = yr,
    available = avail,
    reserved = res,
    status = unit_status,
    updated_at = now()
  where lower(btrim(coalesce(u.model, ''))) = lower(clean_model);

  if not found then
    insert into public.units (model, year, available, reserved, status)
    values (clean_model, yr, avail, res, unit_status);
  end if;
end;
$$;

create or replace function private.tg_sync_vehicle_to_units()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.sync_unit_for_model(old.model);
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.model is not distinct from new.model
      and old.year is not distinct from new.year
      and old.status is not distinct from new.status then
      return new;
    end if;
    if lower(btrim(coalesce(old.model, ''))) <> lower(btrim(coalesce(new.model, ''))) then
      perform private.sync_unit_for_model(old.model);
    end if;
  end if;

  perform private.sync_unit_for_model(new.model);
  return new;
end;
$$;

drop trigger if exists sync_vehicle_to_units on public.vehicles;
create trigger sync_vehicle_to_units
  after insert or update or delete on public.vehicles
  for each row
  execute function private.tg_sync_vehicle_to_units();

revoke all on function private.next_vehicle_stock_no() from public, anon, authenticated;
revoke all on function private.tg_assign_vehicle_stock_no() from public, anon, authenticated;
revoke all on function private.sync_unit_for_model(text) from public, anon, authenticated;
revoke all on function private.tg_sync_vehicle_to_units() from public, anon, authenticated;

-- Verification summary
select
  count(*) filter (where coalesce(btrim(stock_no), '') <> '')::int as vehicles_with_stock,
  (select count(*)::int from public.units) as inventory_models
from public.vehicles;
