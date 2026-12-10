-- Seed 24 additional 2025 dealership sales (SO-2525 to SO-2548, Jan-Dec 2025) and 5 new 2025 buyers.
-- Preserves all existing 2024, 2025, and 2026 sales, customer purchase links, and Table 1 sort order.
-- Safe to run repeatedly in Supabase SQL Editor.

do $$
declare
  buyers_2025 constant jsonb := '[
    {"first_name":"Patricia","last_name":"Dizon","email":"patricia.dizon@email.com","city":"Taguig","province":"Metro Manila","status":"Active","last_visit":"2025-12-27"},
    {"first_name":"Lorenzo","last_name":"Bautista","email":"lorenzo.bautista@email.com","city":"Ortigas","province":"Metro Manila","status":"Active","last_visit":"2025-11-29"},
    {"first_name":"Camille","last_name":"Ocampo","email":"camille.ocampo@email.com","city":"Iloilo City","province":"Iloilo","status":"Active","last_visit":"2025-11-17"},
    {"first_name":"Enrique","last_name":"Tan","email":"enrique.tan@email.com","city":"San Juan","province":"Metro Manila","status":"Active","last_visit":"2025-10-18"},
    {"first_name":"Nadine","last_name":"Soriano","email":"nadine.soriano@email.com","city":"Santa Rosa","province":"Laguna","status":"Follow-up","last_visit":"2025-09-27"},
    {"first_name":"Miguel","last_name":"Santos","email":"miguel.santos@email.com","city":"Makati","province":"Metro Manila","status":"Active","last_visit":"2024-11-18"},
    {"first_name":"Carla","last_name":"Mendoza","email":"carla.mendoza@email.com","city":"Quezon City","province":"Metro Manila","status":"Active","last_visit":"2024-12-09"},
    {"first_name":"Rafael","last_name":"Villanueva","email":"rafael.villanueva@email.com","city":"Pasig","province":"Metro Manila","status":"Active","last_visit":"2024-10-22"},
    {"first_name":"Beatrice","last_name":"Lim","email":"beatrice.lim@email.com","city":"BGC","province":"Metro Manila","status":"Active","last_visit":"2024-12-16"},
    {"first_name":"Gabriel","last_name":"Torres","email":"gabriel.torres@email.com","city":"Alabang","province":"Metro Manila","status":"Follow-up","last_visit":"2024-09-14"},
    {"first_name":"Hannah","last_name":"Aquino","email":"hannah.aquino@email.com","city":"Cebu City","province":"Cebu","status":"Active","last_visit":"2024-11-28"},
    {"first_name":"Jerome","last_name":"Navarro","email":"jerome.navarro@email.com","city":"Davao City","province":"Davao del Sur","status":"Active","last_visit":"2024-12-21"}
  ]'::jsonb;

  sales_2025_extra constant jsonb := '[
    {"reference":"SO-2548","customer_name":"Patricia Dizon","customer_email":"patricia.dizon@email.com","vehicle_name":"Alphard","sale_date":"2025-12-27","status":"Completed","amount":4691000},
    {"reference":"SO-2547","customer_name":"Beatrice Lim","customer_email":"beatrice.lim@email.com","vehicle_name":"Land Cruiser Prado","sale_date":"2025-12-15","status":"Completed","amount":4806000},
    {"reference":"SO-2546","customer_name":"Lorenzo Bautista","customer_email":"lorenzo.bautista@email.com","vehicle_name":"bZ4X","sale_date":"2025-11-29","status":"Completed","amount":2753000},
    {"reference":"SO-2545","customer_name":"Camille Ocampo","customer_email":"camille.ocampo@email.com","vehicle_name":"Super Grandia","sale_date":"2025-11-17","status":"Completed","amount":3080000},
    {"reference":"SO-2544","customer_name":"Enrique Tan","customer_email":"enrique.tan@email.com","vehicle_name":"GR Corolla","sale_date":"2025-10-18","status":"Completed","amount":3811000},
    {"reference":"SO-2543","customer_name":"Miguel Santos","customer_email":"miguel.santos@email.com","vehicle_name":"Corolla Cross","sale_date":"2025-10-05","status":"Completed","amount":1698000},
    {"reference":"SO-2542","customer_name":"Nadine Soriano","customer_email":"nadine.soriano@email.com","vehicle_name":"GL Grandia Tourer","sale_date":"2025-09-27","status":"Completed","amount":2649000},
    {"reference":"SO-2541","customer_name":"Gabriel Torres","customer_email":"gabriel.torres@email.com","vehicle_name":"Rush","sale_date":"2025-09-15","status":"Cancelled","amount":1118000},
    {"reference":"SO-2540","customer_name":"Carla Mendoza","customer_email":"carla.mendoza@email.com","vehicle_name":"RAV4","sale_date":"2025-08-19","status":"Completed","amount":2183000},
    {"reference":"SO-2539","customer_name":"Patricia Dizon","customer_email":"patricia.dizon@email.com","vehicle_name":"ATIV","sale_date":"2025-08-04","status":"Completed","amount":916000},
    {"reference":"SO-2538","customer_name":"Jerome Navarro","customer_email":"jerome.navarro@email.com","vehicle_name":"GR Yaris","sale_date":"2025-07-19","status":"Completed","amount":3391000},
    {"reference":"SO-2537","customer_name":"Lorenzo Bautista","customer_email":"lorenzo.bautista@email.com","vehicle_name":"Commuter Deluxe","sale_date":"2025-07-04","status":"Completed","amount":1686000},
    {"reference":"SO-2536","customer_name":"Hannah Aquino","customer_email":"hannah.aquino@email.com","vehicle_name":"Fortuner","sale_date":"2025-06-28","status":"Completed","amount":2298000},
    {"reference":"SO-2535","customer_name":"Enrique Tan","customer_email":"enrique.tan@email.com","vehicle_name":"Zenix","sale_date":"2025-06-14","status":"Completed","amount":1676000},
    {"reference":"SO-2534","customer_name":"Camille Ocampo","customer_email":"camille.ocampo@email.com","vehicle_name":"GR Supra","sale_date":"2025-05-29","status":"Completed","amount":5652000},
    {"reference":"SO-2533","customer_name":"Nadine Soriano","customer_email":"nadine.soriano@email.com","vehicle_name":"Avanza","sale_date":"2025-05-16","status":"Cancelled","amount":844000},
    {"reference":"SO-2532","customer_name":"Rafael Villanueva","customer_email":"rafael.villanueva@email.com","vehicle_name":"Hiace","sale_date":"2025-04-27","status":"Completed","amount":2398000},
    {"reference":"SO-2531","customer_name":"Patricia Dizon","customer_email":"patricia.dizon@email.com","vehicle_name":"Tamaraw","sale_date":"2025-04-14","status":"Completed","amount":937000},
    {"reference":"SO-2530","customer_name":"Enrique Tan","customer_email":"enrique.tan@email.com","vehicle_name":"Coaster","sale_date":"2025-03-26","status":"Completed","amount":4306000},
    {"reference":"SO-2529","customer_name":"Camille Ocampo","customer_email":"camille.ocampo@email.com","vehicle_name":"Hilux","sale_date":"2025-03-11","status":"Completed","amount":1598000},
    {"reference":"SO-2528","customer_name":"Lorenzo Bautista","customer_email":"lorenzo.bautista@email.com","vehicle_name":"Veloz","sale_date":"2025-02-24","status":"Completed","amount":1198000},
    {"reference":"SO-2527","customer_name":"Beatrice Lim","customer_email":"beatrice.lim@email.com","vehicle_name":"Lite Ace","sale_date":"2025-02-11","status":"Completed","amount":651000},
    {"reference":"SO-2526","customer_name":"Hannah Aquino","customer_email":"hannah.aquino@email.com","vehicle_name":"Yaris Cross","sale_date":"2025-01-28","status":"Completed","amount":1398000},
    {"reference":"SO-2525","customer_name":"Nadine Soriano","customer_email":"nadine.soriano@email.com","vehicle_name":"Vios","sale_date":"2025-01-15","status":"Completed","amount":898000}
  ]'::jsonb;
begin
  -- 1. Seed 2025 buyers (plus 2024 historical fallback) without altering existing customer records
  insert into public.customers (
    first_name, last_name, email, city, province, status, source, last_visit
  )
  select
    b.first_name,
    b.last_name,
    b.email,
    b.city,
    b.province,
    b.status,
    'Website',
    b.last_visit
  from jsonb_to_recordset(buyers_2025) as b(
    first_name text, last_name text, email text, city text, province text, status text, last_visit date
  )
  where not exists (
    select 1
    from public.customers c
    where lower(btrim(coalesce(c.email, ''))) = lower(b.email)
  );

  -- 2. Insert 24 additional 2025 deals linked by customer_id and vehicle_id; historical created_at keeps 2026 first
  insert into public.sales (
    reference, customer_id, vehicle_id, customer_name, vehicle_name, sale_date, status, amount, created_at
  )
  select
    d.reference,
    (select c.id from public.customers c where lower(btrim(coalesce(c.email, ''))) = lower(d.customer_email) limit 1),
    (select v.id from public.vehicles v where lower(btrim(coalesce(v.model, ''))) = lower(d.vehicle_name) limit 1),
    d.customer_name,
    d.vehicle_name,
    d.sale_date,
    d.status,
    d.amount,
    (d.sale_date::timestamp + time '10:00') at time zone 'Asia/Manila'
  from jsonb_to_recordset(sales_2025_extra) as d(
    reference text, customer_name text, customer_email text, vehicle_name text, sale_date date, status text, amount numeric
  )
  on conflict (reference) do nothing;
end;
$$;

-- Verification summary across years
select
  extract(year from sale_date)::int as sale_year,
  count(*)::int as total_deals,
  count(*) filter (where status = 'Completed')::int as completed_deals,
  coalesce(sum(amount) filter (where status = 'Completed'), 0)::numeric(14,2) as completed_revenue
from public.sales
group by extract(year from sale_date)::int
order by sale_year desc;
