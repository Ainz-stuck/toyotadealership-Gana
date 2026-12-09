-- Restore any hidden Customer Portal lineup row and insert any missing model
-- so live public.vehicles, public.public_vehicles, and public.units match all 35 models.
-- Existing visible Available/Reserved vehicles are kept untouched.
-- Safe to run repeatedly in Supabase SQL Editor.

-- 1. Restore hidden (published = false or In service / Sold) lineup rows when no visible row exists
with customer_lineup(model, category, year, price) as (
  values
    ('Alphard', 'MPV', 2026, 4691000::numeric),
    ('ATIV', 'Sedan', 2026, 916000::numeric),
    ('Avanza', 'MPV', 2026, 844000::numeric),
    ('bZ4X', 'SUV', 2026, 2753000::numeric),
    ('Camry', 'Sedan', 2026, 2677000::numeric),
    ('Coaster', 'Van', 2026, 4306000::numeric),
    ('Commuter Deluxe', 'Van', 2026, 1686000::numeric),
    ('Corolla Altis', 'Sedan', 2026, 1213000::numeric),
    ('Corolla Cross', 'SUV', 2026, 1698000::numeric),
    ('Fortuner', 'SUV', 2026, 2298000::numeric),
    ('Fortuner GR-S', 'SUV', 2026, 2650000::numeric),
    ('GL Grandia', 'Van', 2026, 2417000::numeric),
    ('GL Grandia Tourer', 'Van', 2026, 2649000::numeric),
    ('GR 86', 'Other', 2026, 2736000::numeric),
    ('GR Corolla', 'Hatchback', 2026, 3811000::numeric),
    ('GR Supra', 'Other', 2026, 5652000::numeric),
    ('GR Yaris', 'Hatchback', 2026, 3391000::numeric),
    ('Hiace', 'Van', 2026, 2398000::numeric),
    ('Hilux', 'Pickup', 2026, 1598000::numeric),
    ('Innova', 'MPV', 2026, 1398000::numeric),
    ('Land Cruiser', 'SUV', 2026, 5773000::numeric),
    ('Land Cruiser FJ', 'SUV', 2027, null::numeric),
    ('Land Cruiser Prado', 'SUV', 2026, 4806000::numeric),
    ('Lite Ace', 'Van', 2026, 651000::numeric),
    ('Raize', 'SUV', 2026, 818000::numeric),
    ('RAV4', 'SUV', 2026, 2183000::numeric),
    ('Rush', 'SUV', 2026, 1118000::numeric),
    ('Super Grandia', 'Van', 2026, 3080000::numeric),
    ('Tamaraw', 'Other', 2026, 937000::numeric),
    ('Urban Cruiser', 'SUV', 2026, 2135000::numeric),
    ('Veloz', 'MPV', 2026, 1198000::numeric),
    ('Vios', 'Sedan', 2026, 898000::numeric),
    ('Wigo', 'Hatchback', 2026, 615000::numeric),
    ('Yaris Cross', 'SUV', 2026, 1398000::numeric),
    ('Zenix', 'MPV', 2026, 1676000::numeric)
)
update public.vehicles v
set
  published = true,
  status = case
    when v.status in ('Available', 'Reserved') then v.status
    else 'Reserved'
  end
from customer_lineup l
where lower(btrim(coalesce(v.model, ''))) = lower(l.model)
  and (
    v.published is distinct from true
    or v.status not in ('Available', 'Reserved')
  )
  and not exists (
    select 1
    from public.vehicles vis
    where lower(btrim(coalesce(vis.model, ''))) = lower(l.model)
      and vis.published
      and vis.status in ('Available', 'Reserved')
  );

-- 2. Insert any completely missing lineup model as Reserved + published
with customer_lineup(model, category, year, price) as (
  values
    ('Alphard', 'MPV', 2026, 4691000::numeric),
    ('ATIV', 'Sedan', 2026, 916000::numeric),
    ('Avanza', 'MPV', 2026, 844000::numeric),
    ('bZ4X', 'SUV', 2026, 2753000::numeric),
    ('Camry', 'Sedan', 2026, 2677000::numeric),
    ('Coaster', 'Van', 2026, 4306000::numeric),
    ('Commuter Deluxe', 'Van', 2026, 1686000::numeric),
    ('Corolla Altis', 'Sedan', 2026, 1213000::numeric),
    ('Corolla Cross', 'SUV', 2026, 1698000::numeric),
    ('Fortuner', 'SUV', 2026, 2298000::numeric),
    ('Fortuner GR-S', 'SUV', 2026, 2650000::numeric),
    ('GL Grandia', 'Van', 2026, 2417000::numeric),
    ('GL Grandia Tourer', 'Van', 2026, 2649000::numeric),
    ('GR 86', 'Other', 2026, 2736000::numeric),
    ('GR Corolla', 'Hatchback', 2026, 3811000::numeric),
    ('GR Supra', 'Other', 2026, 5652000::numeric),
    ('GR Yaris', 'Hatchback', 2026, 3391000::numeric),
    ('Hiace', 'Van', 2026, 2398000::numeric),
    ('Hilux', 'Pickup', 2026, 1598000::numeric),
    ('Innova', 'MPV', 2026, 1398000::numeric),
    ('Land Cruiser', 'SUV', 2026, 5773000::numeric),
    ('Land Cruiser FJ', 'SUV', 2027, null::numeric),
    ('Land Cruiser Prado', 'SUV', 2026, 4806000::numeric),
    ('Lite Ace', 'Van', 2026, 651000::numeric),
    ('Raize', 'SUV', 2026, 818000::numeric),
    ('RAV4', 'SUV', 2026, 2183000::numeric),
    ('Rush', 'SUV', 2026, 1118000::numeric),
    ('Super Grandia', 'Van', 2026, 3080000::numeric),
    ('Tamaraw', 'Other', 2026, 937000::numeric),
    ('Urban Cruiser', 'SUV', 2026, 2135000::numeric),
    ('Veloz', 'MPV', 2026, 1198000::numeric),
    ('Vios', 'Sedan', 2026, 898000::numeric),
    ('Wigo', 'Hatchback', 2026, 615000::numeric),
    ('Yaris Cross', 'SUV', 2026, 1398000::numeric),
    ('Zenix', 'MPV', 2026, 1676000::numeric)
)
insert into public.vehicles (model, category, year, price, status, published)
select l.model, l.category, l.year, l.price, 'Reserved', true
from customer_lineup l
where not exists (
  select 1
  from public.vehicles v
  where lower(btrim(coalesce(v.model, ''))) = lower(l.model)
);

-- 3. Guarded prune and Inventory (units) sync to exact 35 Customer Portal rows
do $$
declare
  kept_ids uuid[];
  m record;
begin
  if to_regprocedure('private.next_vehicle_stock_no()') is not null then
    update public.vehicles
    set stock_no = private.next_vehicle_stock_no()
    where coalesce(btrim(stock_no), '') = '';
  end if;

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

  if to_regprocedure('private.sync_unit_for_model(text)') is not null then
    for m in (
      select distinct btrim(v.model) as model
      from public.vehicles v
      where coalesce(btrim(v.model), '') <> ''
    ) loop
      perform private.sync_unit_for_model(m.model);
    end loop;
  else
    insert into public.units (model, year, available, reserved, status)
    select
      min(btrim(v.model)) as model,
      coalesce(max(v.year), extract(year from current_date)::int) as year,
      count(*) filter (where lower(coalesce(v.status, '')) = 'available')::int as available,
      count(*) filter (where lower(coalesce(v.status, '')) = 'reserved')::int as reserved,
      case
        when count(*) filter (where lower(coalesce(v.status, '')) = 'available') > 1 then 'In stock'
        when count(*) filter (where lower(coalesce(v.status, '')) = 'available') = 1 then 'Low stock'
        else 'On order'
      end as status
    from public.vehicles v
    where coalesce(btrim(v.model), '') <> ''
      and not exists (
        select 1
        from public.units u
        where lower(btrim(coalesce(u.model, ''))) = lower(btrim(v.model))
      )
    group by lower(btrim(v.model));
  end if;
end;
$$;

-- Verification summary
select
  count(*)::int as total_vehicles,
  count(*) filter (where status = 'Available')::int as available_count,
  count(*) filter (where status = 'Reserved')::int as reserved_count,
  count(*) filter (where status = 'In service')::int as in_service_count,
  count(*) filter (where status = 'Sold')::int as sold_count,
  (select count(*)::int from public.units) as inventory_models,
  (select count(*)::int from public.public_vehicles) as public_portal_vehicles
from public.vehicles;
