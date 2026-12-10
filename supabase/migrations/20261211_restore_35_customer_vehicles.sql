-- Restore any hidden Customer Portal lineup row, insert missing models,
-- install continuous vehicles <-> units sync triggers, and prune public.vehicles
-- & public.units to the exact 35 Customer Portal models.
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

revoke all on function private.next_vehicle_stock_no() from public, anon, authenticated;
revoke all on function private.tg_assign_vehicle_stock_no() from public, anon, authenticated;

-- 0. Deduplicate public.units before creating the unique expression index for ON CONFLICT
delete from public.units u
where coalesce(btrim(u.model), '') = ''
  or exists (
    select 1
    from (
      select distinct on (lower(btrim(model)))
        id as keep_id,
        lower(btrim(model)) as model_key
      from public.units
      where coalesce(btrim(model), '') <> ''
      order by lower(btrim(model)), updated_at desc nulls last, id asc
    ) k
    where k.model_key = lower(btrim(u.model))
      and u.id <> k.keep_id
  );

create index if not exists vehicles_model_lower_idx
  on public.vehicles (lower(btrim(model)))
  where coalesce(btrim(model), '') <> '';

create unique index if not exists units_model_lower_key
  on public.units (lower(btrim(model)))
  where coalesce(btrim(model), '') <> '';

-- 1. Continuous vehicles <-> units sync helper and trigger (expression-matched for index use + atomic ON CONFLICT)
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
  where lower(btrim(v.model)) = lower(clean_model)
    and coalesce(btrim(v.model), '') <> '';

  if cnt = 0 then
    delete from public.units u
    where lower(btrim(u.model)) = lower(clean_model)
      and coalesce(btrim(u.model), '') <> '';
    return;
  end if;

  unit_status := case
    when avail > 1 then 'In stock'
    when avail = 1 then 'Low stock'
    else 'On order'
  end;

  insert into public.units (model, year, available, reserved, status)
  values (clean_model, yr, avail, res, unit_status)
  on conflict ((lower(btrim(model)))) where coalesce(btrim(model), '') <> ''
  do update set
    year = excluded.year,
    available = excluded.available,
    reserved = excluded.reserved,
    status = excluded.status,
    updated_at = now()
  where
    public.units.year is distinct from excluded.year
    or public.units.available is distinct from excluded.available
    or public.units.reserved is distinct from excluded.reserved
    or public.units.status is distinct from excluded.status;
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

revoke all on function private.sync_unit_for_model(text) from public, anon, authenticated;
revoke all on function private.tg_sync_vehicle_to_units() from public, anon, authenticated;

-- 2. Restore, insert, backfill stock_no, prune to exact 35 Customer Portal rows, and sync Inventory
do $$
declare
  lineup constant jsonb := '[
    {"model":"Alphard","category":"MPV","year":2026,"price":4691000},
    {"model":"ATIV","category":"Sedan","year":2026,"price":916000},
    {"model":"Avanza","category":"MPV","year":2026,"price":844000},
    {"model":"bZ4X","category":"SUV","year":2026,"price":2753000},
    {"model":"Camry","category":"Sedan","year":2026,"price":2677000},
    {"model":"Coaster","category":"Van","year":2026,"price":4306000},
    {"model":"Commuter Deluxe","category":"Van","year":2026,"price":1686000},
    {"model":"Corolla Altis","category":"Sedan","year":2026,"price":1213000},
    {"model":"Corolla Cross","category":"SUV","year":2026,"price":1698000},
    {"model":"Fortuner","category":"SUV","year":2026,"price":2298000},
    {"model":"Fortuner GR-S","category":"SUV","year":2026,"price":2650000},
    {"model":"GL Grandia","category":"Van","year":2026,"price":2417000},
    {"model":"GL Grandia Tourer","category":"Van","year":2026,"price":2649000},
    {"model":"GR 86","category":"Other","year":2026,"price":2736000},
    {"model":"GR Corolla","category":"Hatchback","year":2026,"price":3811000},
    {"model":"GR Supra","category":"Other","year":2026,"price":5652000},
    {"model":"GR Yaris","category":"Hatchback","year":2026,"price":3391000},
    {"model":"Hiace","category":"Van","year":2026,"price":2398000},
    {"model":"Hilux","category":"Pickup","year":2026,"price":1598000},
    {"model":"Innova","category":"MPV","year":2026,"price":1398000},
    {"model":"Land Cruiser","category":"SUV","year":2026,"price":5773000},
    {"model":"Land Cruiser FJ","category":"SUV","year":2027,"price":null},
    {"model":"Land Cruiser Prado","category":"SUV","year":2026,"price":4806000},
    {"model":"Lite Ace","category":"Van","year":2026,"price":651000},
    {"model":"Raize","category":"SUV","year":2026,"price":818000},
    {"model":"RAV4","category":"SUV","year":2026,"price":2183000},
    {"model":"Rush","category":"SUV","year":2026,"price":1118000},
    {"model":"Super Grandia","category":"Van","year":2026,"price":3080000},
    {"model":"Tamaraw","category":"Other","year":2026,"price":937000},
    {"model":"Urban Cruiser","category":"SUV","year":2026,"price":2135000},
    {"model":"Veloz","category":"MPV","year":2026,"price":1198000},
    {"model":"Vios","category":"Sedan","year":2026,"price":898000},
    {"model":"Wigo","category":"Hatchback","year":2026,"price":615000},
    {"model":"Yaris Cross","category":"SUV","year":2026,"price":1398000},
    {"model":"Zenix","category":"MPV","year":2026,"price":1676000}
  ]'::jsonb;
  kept_ids uuid[];
  m record;
begin
  -- Restore at most one hidden row per lineup model when no visible row exists
  with candidates as (
    select distinct on (lower(l.model)) v.id
    from jsonb_to_recordset(lineup) as l(model text, category text, year int, price numeric)
    join public.vehicles v
      on lower(btrim(v.model)) = lower(l.model)
     and coalesce(btrim(v.model), '') <> ''
    where not exists (
      select 1
      from public.vehicles vis
      where lower(btrim(vis.model)) = lower(l.model)
        and coalesce(btrim(vis.model), '') <> ''
        and vis.published
        and vis.status in ('Available', 'Reserved')
    )
    order by lower(l.model), v.year desc nulls last, v.updated_at desc nulls last, v.id asc
  )
  update public.vehicles v
  set
    published = true,
    status = case
      when v.status in ('Available', 'Reserved') then v.status
      else 'Reserved'
    end
  from candidates c
  where v.id = c.id;

  -- Insert any completely missing lineup model as Reserved + published
  insert into public.vehicles (model, category, year, price, status, published)
  select l.model, l.category, l.year, l.price, 'Reserved', true
  from jsonb_to_recordset(lineup) as l(model text, category text, year int, price numeric)
  where not exists (
    select 1
    from public.vehicles v
    where lower(btrim(v.model)) = lower(l.model)
      and coalesce(btrim(v.model), '') <> ''
  );

  -- Backfill any blank stock numbers using sequence helper above
  update public.vehicles
  set stock_no = private.next_vehicle_stock_no()
  where coalesce(btrim(stock_no), '') = '';

  -- Keep strictly one published Available/Reserved row for each of the 35 lineup models
  select array_agg(picked.id)
  into kept_ids
  from (
    select distinct on (lower(l.model)) v.id
    from jsonb_to_recordset(lineup) as l(model text, category text, year int, price numeric)
    join public.vehicles v
      on lower(btrim(v.model)) = lower(l.model)
     and coalesce(btrim(v.model), '') <> ''
    where v.published
      and v.status in ('Available', 'Reserved')
    order by
      lower(l.model),
      (v.year = l.year) desc,
      v.year desc nulls last,
      (jsonb_array_length(coalesce(v.variant_details, '[]'::jsonb)) > 0) desc,
      v.price asc nulls last,
      v.id asc
  ) picked;

  if coalesce(array_length(kept_ids, 1), 0) <> 35 then
    raise exception
      'Expected 35 kept customer vehicles, found %. Aborting prune.',
      coalesce(array_length(kept_ids, 1), 0);
  end if;

  delete from public.vehicles v
  where not (v.id = any(kept_ids));

  -- Prune orphan units and recompute Inventory counts across the 35 kept models
  delete from public.units u
  where coalesce(btrim(u.model), '') = ''
    or not exists (
      select 1
      from public.vehicles v
      where lower(btrim(v.model)) = lower(btrim(u.model))
        and coalesce(btrim(v.model), '') <> ''
    );

  for m in (
    select distinct btrim(v.model) as model
    from public.vehicles v
    where coalesce(btrim(v.model), '') <> ''
  ) loop
    perform private.sync_unit_for_model(m.model);
  end loop;
end;
$$;

-- 3. Ensure anonymous and signed-in sessions share the exact same 35-vehicle view & policy
drop policy if exists "public can view published vehicles" on public.vehicles;
create policy "public can view published vehicles"
  on public.vehicles for select to anon, authenticated
  using (published and status in ('Available', 'Reserved'));

grant select on public.public_vehicles to anon, authenticated;

-- Verification summary
select
  count(*)::int as total_vehicles,
  count(*) filter (where coalesce(btrim(stock_no), '') <> '')::int as vehicles_with_stock,
  count(*) filter (where status = 'Available')::int as available_count,
  count(*) filter (where status = 'Reserved')::int as reserved_count,
  count(*) filter (where status = 'In service')::int as in_service_count,
  count(*) filter (where status = 'Sold')::int as sold_count,
  (select count(*)::int from public.units) as inventory_models,
  (select count(*)::int from public.public_vehicles) as public_portal_vehicles
from public.vehicles;
