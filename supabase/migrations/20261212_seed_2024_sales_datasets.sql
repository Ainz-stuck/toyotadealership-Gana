-- Seed historical 2024 buyers and 30 dealership sales (Jan-Dec 2024) in public.sales
-- Preserves all existing 2025/2026 sales, customer purchase links, and Table 1 sort order.
-- Safe to run repeatedly in Supabase SQL Editor.

do $$
declare
  buyers_2024 constant jsonb := '[
    {"first_name":"Miguel","last_name":"Santos","email":"miguel.santos@email.com","city":"Makati","province":"Metro Manila","status":"Active","last_visit":"2024-11-18"},
    {"first_name":"Carla","last_name":"Mendoza","email":"carla.mendoza@email.com","city":"Quezon City","province":"Metro Manila","status":"Active","last_visit":"2024-12-09"},
    {"first_name":"Rafael","last_name":"Villanueva","email":"rafael.villanueva@email.com","city":"Pasig","province":"Metro Manila","status":"Active","last_visit":"2024-10-22"},
    {"first_name":"Beatrice","last_name":"Lim","email":"beatrice.lim@email.com","city":"BGC","province":"Metro Manila","status":"Active","last_visit":"2024-12-16"},
    {"first_name":"Gabriel","last_name":"Torres","email":"gabriel.torres@email.com","city":"Alabang","province":"Metro Manila","status":"Follow-up","last_visit":"2024-09-14"},
    {"first_name":"Hannah","last_name":"Aquino","email":"hannah.aquino@email.com","city":"Cebu City","province":"Cebu","status":"Active","last_visit":"2024-11-28"},
    {"first_name":"Jerome","last_name":"Navarro","email":"jerome.navarro@email.com","city":"Davao City","province":"Davao del Sur","status":"Active","last_visit":"2024-12-21"}
  ]'::jsonb;

  sales_2024 constant jsonb := '[
    {"reference":"SO-2430","customer_name":"Jerome Navarro","customer_email":"jerome.navarro@email.com","vehicle_name":"Fortuner","sale_date":"2024-12-21","status":"Completed","amount":2298000},
    {"reference":"SO-2429","customer_name":"Beatrice Lim","customer_email":"beatrice.lim@email.com","vehicle_name":"RAV4","sale_date":"2024-12-16","status":"Completed","amount":2183000},
    {"reference":"SO-2428","customer_name":"Carla Mendoza","customer_email":"carla.mendoza@email.com","vehicle_name":"Vios","sale_date":"2024-12-09","status":"Completed","amount":898000},
    {"reference":"SO-2427","customer_name":"Hannah Aquino","customer_email":"hannah.aquino@email.com","vehicle_name":"Zenix","sale_date":"2024-11-28","status":"Completed","amount":1676000},
    {"reference":"SO-2426","customer_name":"Miguel Santos","customer_email":"miguel.santos@email.com","vehicle_name":"Hilux","sale_date":"2024-11-18","status":"Completed","amount":1598000},
    {"reference":"SO-2425","customer_name":"Gabriel Torres","customer_email":"gabriel.torres@email.com","vehicle_name":"Corolla Altis","sale_date":"2024-11-06","status":"Cancelled","amount":1213000},
    {"reference":"SO-2424","customer_name":"Rafael Villanueva","customer_email":"rafael.villanueva@email.com","vehicle_name":"Innova","sale_date":"2024-10-22","status":"Completed","amount":1398000},
    {"reference":"SO-2423","customer_name":"Carla Mendoza","customer_email":"carla.mendoza@email.com","vehicle_name":"Yaris Cross","sale_date":"2024-10-14","status":"Completed","amount":1398000},
    {"reference":"SO-2422","customer_name":"Miguel Santos","customer_email":"miguel.santos@email.com","vehicle_name":"Wigo","sale_date":"2024-10-04","status":"Completed","amount":615000},
    {"reference":"SO-2421","customer_name":"Beatrice Lim","customer_email":"beatrice.lim@email.com","vehicle_name":"Camry","sale_date":"2024-09-24","status":"Completed","amount":2677000},
    {"reference":"SO-2420","customer_name":"Gabriel Torres","customer_email":"gabriel.torres@email.com","vehicle_name":"Veloz","sale_date":"2024-09-14","status":"Completed","amount":1198000},
    {"reference":"SO-2419","customer_name":"Jerome Navarro","customer_email":"jerome.navarro@email.com","vehicle_name":"Hiace","sale_date":"2024-08-26","status":"Completed","amount":2398000},
    {"reference":"SO-2418","customer_name":"Hannah Aquino","customer_email":"hannah.aquino@email.com","vehicle_name":"Corolla Cross","sale_date":"2024-08-15","status":"Completed","amount":1698000},
    {"reference":"SO-2417","customer_name":"Miguel Santos","customer_email":"miguel.santos@email.com","vehicle_name":"Raize","sale_date":"2024-08-05","status":"Completed","amount":818000},
    {"reference":"SO-2416","customer_name":"Rafael Villanueva","customer_email":"rafael.villanueva@email.com","vehicle_name":"Fortuner GR-S","sale_date":"2024-07-23","status":"Completed","amount":2650000},
    {"reference":"SO-2415","customer_name":"Carla Mendoza","customer_email":"carla.mendoza@email.com","vehicle_name":"Avanza","sale_date":"2024-07-09","status":"Completed","amount":844000},
    {"reference":"SO-2414","customer_name":"Beatrice Lim","customer_email":"beatrice.lim@email.com","vehicle_name":"GL Grandia","sale_date":"2024-06-25","status":"Completed","amount":2417000},
    {"reference":"SO-2413","customer_name":"Jerome Navarro","customer_email":"jerome.navarro@email.com","vehicle_name":"Hilux","sale_date":"2024-06-14","status":"Completed","amount":1598000},
    {"reference":"SO-2412","customer_name":"Gabriel Torres","customer_email":"gabriel.torres@email.com","vehicle_name":"Rush","sale_date":"2024-06-04","status":"Cancelled","amount":1118000},
    {"reference":"SO-2411","customer_name":"Hannah Aquino","customer_email":"hannah.aquino@email.com","vehicle_name":"Vios","sale_date":"2024-05-21","status":"Completed","amount":898000},
    {"reference":"SO-2410","customer_name":"Miguel Santos","customer_email":"miguel.santos@email.com","vehicle_name":"Tamaraw","sale_date":"2024-05-08","status":"Completed","amount":937000},
    {"reference":"SO-2409","customer_name":"Rafael Villanueva","customer_email":"rafael.villanueva@email.com","vehicle_name":"Innova","sale_date":"2024-04-24","status":"Completed","amount":1398000},
    {"reference":"SO-2408","customer_name":"Carla Mendoza","customer_email":"carla.mendoza@email.com","vehicle_name":"Raize","sale_date":"2024-04-12","status":"Completed","amount":818000},
    {"reference":"SO-2407","customer_name":"Beatrice Lim","customer_email":"beatrice.lim@email.com","vehicle_name":"Corolla Cross","sale_date":"2024-04-03","status":"Completed","amount":1698000},
    {"reference":"SO-2406","customer_name":"Jerome Navarro","customer_email":"jerome.navarro@email.com","vehicle_name":"Veloz","sale_date":"2024-03-22","status":"Completed","amount":1198000},
    {"reference":"SO-2405","customer_name":"Hannah Aquino","customer_email":"hannah.aquino@email.com","vehicle_name":"Yaris Cross","sale_date":"2024-03-11","status":"Completed","amount":1398000},
    {"reference":"SO-2404","customer_name":"Gabriel Torres","customer_email":"gabriel.torres@email.com","vehicle_name":"Wigo","sale_date":"2024-02-20","status":"Completed","amount":615000},
    {"reference":"SO-2403","customer_name":"Rafael Villanueva","customer_email":"rafael.villanueva@email.com","vehicle_name":"Avanza","sale_date":"2024-02-08","status":"Cancelled","amount":844000},
    {"reference":"SO-2402","customer_name":"Carla Mendoza","customer_email":"carla.mendoza@email.com","vehicle_name":"Fortuner","sale_date":"2024-01-24","status":"Completed","amount":2298000},
    {"reference":"SO-2401","customer_name":"Miguel Santos","customer_email":"miguel.santos@email.com","vehicle_name":"Vios","sale_date":"2024-01-12","status":"Completed","amount":898000}
  ]'::jsonb;
begin
  -- 1. Seed 2024 buyers without altering existing customer records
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
  from jsonb_to_recordset(buyers_2024) as b(
    first_name text, last_name text, email text, city text, province text, status text, last_visit date
  )
  where not exists (
    select 1
    from public.customers c
    where lower(btrim(coalesce(c.email, ''))) = lower(b.email)
  );

  -- 2. Insert 2024 deals linked by customer_id and vehicle_id; historical created_at keeps 2026 first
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
  from jsonb_to_recordset(sales_2024) as d(
    reference text, customer_name text, customer_email text, vehicle_name text, sale_date date, status text, amount numeric
  )
  on conflict (reference) do nothing;

  -- 3. Seed rows are not staff actions: remove the audit entries the triggers wrote in this transaction
  delete from public.activity_log where actor_name = 'System' and created_at = now();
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
