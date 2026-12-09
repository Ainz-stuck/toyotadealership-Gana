-- Prune live public.vehicles and public.units to the exact 35 Customer Portal rows
-- exposed by public.public_vehicles (preserving all live statuses, prices, and specs).
-- Safe to run repeatedly in Supabase SQL Editor.

create schema if not exists private;

-- Ensure live vehicles <-> units sync helper and trigger exist before pruning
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

  if exists (
    select 1
    from public.units u
    where lower(btrim(coalesce(u.model, ''))) = lower(clean_model)
  ) then
    update public.units u
    set
      year = yr,
      available = avail,
      reserved = res,
      status = unit_status,
      updated_at = now()
    where lower(btrim(coalesce(u.model, ''))) = lower(clean_model)
      and (
        u.year is distinct from yr
        or u.available is distinct from avail
        or u.reserved is distinct from res
        or u.status is distinct from unit_status
      );
  else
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

revoke all on function private.sync_unit_for_model(text) from public, anon, authenticated;
revoke all on function private.tg_sync_vehicle_to_units() from public, anon, authenticated;

-- Guarded prune: keep strictly the 35 rows shown on the Customer Portal
do $$
declare
  kept_ids uuid[];
  m record;
begin
  select array_agg(pv.id)
  into kept_ids
  from public.public_vehicles pv;

  if coalesce(array_length(kept_ids, 1), 0) <> 35 then
    raise exception
      'Expected 35 rows in public.public_vehicles, found %. Aborting prune.',
      coalesce(array_length(kept_ids, 1), 0);
  end if;

  delete from public.vehicles v
  where not (v.id = any(kept_ids));

  delete from public.units u
  where not exists (
    select 1
    from public.vehicles v
    where lower(btrim(coalesce(v.model, ''))) = lower(btrim(coalesce(u.model, '')))
  )
  or coalesce(btrim(u.model), '') = '';

  delete from public.units u
  where exists (
    select 1
    from (
      select distinct on (lower(btrim(coalesce(model, '')))) id as keep_id,
        lower(btrim(coalesce(model, ''))) as model_key
      from public.units
      where coalesce(btrim(model), '') <> ''
      order by lower(btrim(coalesce(model, ''))), updated_at desc nulls last, id asc
    ) k
    where k.model_key = lower(btrim(coalesce(u.model, '')))
      and u.id <> k.keep_id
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

create index if not exists vehicles_model_lower_idx
  on public.vehicles (lower(btrim(model)))
  where coalesce(btrim(model), '') <> '';

create unique index if not exists units_model_lower_key
  on public.units (lower(btrim(model)))
  where coalesce(btrim(model), '') <> '';

-- Verification summary
select
  count(*)::int as total_vehicles,
  count(*) filter (where status = 'Available')::int as available_count,
  count(*) filter (where status = 'Reserved')::int as reserved_count,
  count(*) filter (where status = 'In service')::int as in_service_count,
  count(*) filter (where status = 'Sold')::int as sold_count,
  (select count(*)::int from public.units) as inventory_models
from public.vehicles;
