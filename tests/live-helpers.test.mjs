import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildTimeDrillSeries } from "../src/lib/analytics/sales-series.ts";
import { navigation, pageConfig } from "../src/lib/config/dealership-pages.ts";
import {
  canReadPage,
  canWritePage,
  defaultPageForDepartment,
  DEPARTMENTS,
  readablePagesForDepartment,
  resolveDepartment,
  staffSelfEditError,
} from "../src/lib/config/roles.ts";
import { initialRows } from "../src/lib/data/demo-seed.ts";
import {
  buildLiveMaps,
  cat,
  contactPatch,
  defaultStockNumber,
  friendlyDbError,
  isMissingTableError,
  mutateLiveRow,
  num,
  parseWhen,
  removeLiveRow,
  statusClass,
  syncCustomerPurchases,
  syncVehicleUnits,
  toIso,
  validateFields,
  verifyStaffSignIn,
} from "../src/lib/supabase/live-helpers.ts";

test("contactPatch clears the opposite contact field", () => {
  assert.deepEqual(contactPatch("ana@toyota.ph"), {
    email: "ana@toyota.ph",
    phone: null,
  });
  assert.deepEqual(contactPatch("09171234567"), {
    email: null,
    phone: "09171234567",
  });
  assert.deepEqual(contactPatch("   "), { email: null, phone: null });
});

test("parseWhen handles Today, month-day strings, and fallback text", () => {
  const now = new Date(2026, 11, 4);
  assert.deepEqual(parseWhen("Today, 1:30 PM", now), {
    preferred_date: "2026-12-04",
    preferred_time: "1:30 PM",
  });
  assert.deepEqual(parseWhen("Nov 29, 11:30 AM", now), {
    preferred_date: "2026-11-29",
    preferred_time: "11:30 AM",
  });
  assert.deepEqual(parseWhen("Next week", now), {
    preferred_date: null,
    preferred_time: "Next week",
  });
});

test("num and cat normalize formatted prices and body types", () => {
  assert.equal(num("₱1,298,000.50"), 1298000.5);
  assert.equal(num("$38,450"), 38450);
  assert.equal(num(""), null);
  assert.equal(cat("Truck"), "Pickup");
  assert.equal(cat("suv"), "SUV");
  assert.equal(cat("Coupe"), "Other");
});

test("live mappers handle null columns and contact updates", () => {
  const maps = buildLiveMaps((n) => (n == null ? "—" : `PHP ${n}`));
  const customerPayload = maps.customers.to(
    {
      customer: "Maria Santos",
      contact: "09175550101",
      location: "Makati, Metro Manila",
      status: "Active",
      lastVisit: "Nov 22, 2025",
    },
    false,
  );
  assert.equal(customerPayload.email, null);
  assert.equal(customerPayload.phone, "09175550101");
  assert.equal(customerPayload.last_visit, "2025-11-22");

  const vehicleRow = maps.vehicles.from(
    {
      id: "v-1",
      model: "RAV4",
      year: 2025,
      stock_no: null,
      category: "SUV",
      status: "Available",
      price: 2150000,
      updated_at: null,
    },
    { salesByName: new Map() },
  );
  assert.equal(vehicleRow.stock, "");
  assert.equal(vehicleRow.year, "2025");
  assert.equal(vehicleRow.updated, "—");
  assert.equal(vehicleRow.price, "PHP 2150000");

  const vehicleUpdate = maps.vehicles.to(
    {
      vehicle: "RAV4 Hybrid XSE",
      year: "2026",
      stock: "TY-2408",
      type: "SUV",
      price: "PHP 2,290,000",
      status: "Available",
    },
    false,
  );
  assert.equal(vehicleUpdate.year, 2026);
  assert.equal(vehicleUpdate.price, 2290000);

  const saleUpdate = maps.sales.to(
    {
      reference: "SO-10900",
      customer: "Maria Santos",
      vehicle: "Camry XLE",
      date: "Nov 28, 2026",
      status: "Completed",
      amount: "1,950,000",
    },
    false,
  );
  assert.equal(saleUpdate.sale_date, "2026-11-28");
  assert.equal(saleUpdate.amount, 1950000);

  const activityRow = maps.activity.from(
    {
      id: "a-1",
      action: "Signed in",
      actor_name: "Ana",
      area: "Auth",
      created_at: null,
      status: "Complete",
    },
    { salesByName: new Map() },
  );
  assert.equal(activityRow.date, "—");
  assert.equal(activityRow.time, "—");
});

test("statusClass maps operational statuses to semantic badge classes", () => {
  assert.equal(statusClass("Completed"), "status-positive");
  assert.equal(statusClass("In stock"), "status-positive");
  assert.equal(statusClass("Low stock"), "status-pending");
  assert.equal(statusClass("On order"), "status-pending");
  assert.equal(statusClass("In progress"), "status-pending");
  assert.equal(statusClass("Cancelled"), "status-muted");
  assert.equal(statusClass("New"), "status-blue");
  assert.equal(statusClass("Follow-up"), "status-orange");
  assert.equal(statusClass("Waiting parts"), "status-orange");
  assert.equal(statusClass("Unknown"), "status-neutral");
});

test("validateFields checks required fields, emails, numbers, amounts, and dates", () => {
  const maxYear = new Date().getFullYear() + 1;
  const fields = [
    { key: "staff", label: "Team member", placeholder: "" },
    { key: "email", label: "Email", placeholder: "", type: "email" },
    { key: "year", label: "Model year", placeholder: "", type: "number", required: false, min: 1990, max: maxYear },
    { key: "price", label: "Listed price", placeholder: "" },
    { key: "date", label: "Sale date", placeholder: "", type: "date", required: false },
  ];

  assert.match(validateFields(fields, { staff: " ", email: "a@b.com", price: "100" }), /required/);
  assert.match(validateFields(fields, { staff: "Ana", email: "bad-email", price: "100" }), /email/);
  assert.match(validateFields(fields, { staff: "Ana", email: "a@b.com", price: "-5" }), /amount/);
  assert.match(validateFields(fields, { staff: "Ana", email: "a@b.com", year: String(maxYear + 1), price: "100" }), /at most/);
  assert.match(validateFields(fields, { staff: "Ana", email: "a@b.com", price: "100", date: "last week" }), /sale date/);
  assert.equal(validateFields(fields, { staff: "Ana", email: "a@b.com", year: String(maxYear), price: "PHP 38,450", date: "Today" }), "");
  assert.equal(toIso("Today", new Date(2026, 11, 5)), "2026-12-05");
  assert.equal(toIso("Yesterday", new Date(2026, 11, 5)), "2026-12-04");
  assert.equal(toIso("2026-12-07"), "2026-12-07");
});

test("live mappers define explicit column projections and omit staff user_id", () => {
  const maps = buildLiveMaps((n) => String(n ?? ""));
  for (const [key, mapper] of Object.entries(maps)) {
    assert.ok(mapper.columns && !mapper.columns.includes("*"), `${key} uses explicit columns`);
  }
  assert.equal(/\buser_id\b/.test(maps.staff.columns), false);

  const inquiryRow = maps["inquiries-services"].from(
    {
      id: "is-1",
      customer_name: "Daniel Brooks",
      vehicle_name: "Tacoma TRD Sport",
      category: "Service & repair",
      details: "Brake pad replacement",
      email: "daniel@email.com",
      phone: null,
      service_date: "2026-12-07",
      status: "In progress",
    },
    { salesByName: new Map() },
  );
  assert.equal(inquiryRow.type, "Service & repair");
  assert.equal(inquiryRow.contact, "daniel@email.com");
  assert.equal(inquiryRow.date, "Dec 7, 2026");

  const inquiryPayload = maps["inquiries-services"].to(
    {
      customer: "Emily Carter",
      vehicle: "RAV4 Hybrid XSE",
      type: "Car inquiry",
      details: "Financing quote",
      contact: "09171234567",
      date: "Dec 7, 2026",
      status: "New",
    },
    true,
  );
  assert.equal(inquiryPayload.category, "Car inquiry");
  assert.equal(inquiryPayload.phone, "09171234567");
  assert.equal(inquiryPayload.email, null);
  assert.equal(inquiryPayload.service_date, "2026-12-07");

  assert.match(
    validateFields(
      [{ key: "type", label: "Type", placeholder: "", options: ["Car inquiry", "Service & repair"] }],
      { type: "Invalid" },
    ),
    /Select a valid type/,
  );

  const unitPayload = maps.units.to(
    { model: "RAV4", year: "2026", available: "5", reserved: "2", status: "In stock" },
    true,
  );
  assert.deepEqual(unitPayload, {
    model: "RAV4",
    year: 2026,
    available: 5,
    reserved: 2,
    status: "In stock",
  });

  const staffPayload = maps.staff.to(
    { staff: "Ana Reyes", email: " ANA@Toyota.PH ", role: "", department: "", status: "Active" },
    true,
  );
  assert.equal(staffPayload.email, "ana@toyota.ph");
  assert.equal(staffPayload.role, "Sales advisor");
  assert.equal(staffPayload.department, "Sales");
  assert.equal(staffPayload.access_level, "staff");

  const tdRow = maps["test-drives"].from(
    {
      id: "td-1",
      customer_name: "Marco",
      vehicle_name: "Camry",
      preferred_date: "2026-12-07",
      preferred_time: "2:00 PM",
      advisor_name: null,
      email: null,
      phone: "09170001111",
      status: "Scheduled",
    },
    { salesByName: new Map() },
  );
  assert.equal(tdRow.advisor, "Unassigned");
  assert.equal(tdRow.contact, "09170001111");
  assert.equal(maps["test-drives"].to({ ...tdRow, date: "Dec 7, 2:00 PM" }, false).advisor_name, null);

  assert.match(friendlyDbError("duplicate key value violates unique constraint"), /already exists/);
  assert.match(friendlyDbError("violates foreign key constraint"), /referenced by other records/);
  assert.match(friendlyDbError("new row violates row-level security policy"), /permission/);
  assert.match(
    friendlyDbError("Could not find the table 'public.inquiries_services' in the schema cache"),
    /20261207_inquiries_services\.sql/,
  );
  assert.equal(isMissingTableError({ code: "PGRST205", message: "" }), true);
  assert.equal(
    isMissingTableError({ message: "Could not find the table 'public.inquiries_services' in the schema cache" }),
    true,
  );
  assert.equal(isMissingTableError({ message: "permission denied" }), false);
});

test("mutateLiveRow, removeLiveRow, and verifyStaffSignIn enforce guards and clean up failed logins", async () => {
  const maps = buildLiveMaps((n) => String(n ?? ""));

  await assert.rejects(
    mutateLiveRow(maps.activity, { action: "Test" }, true, async () => ({ data: [], error: null })),
    /read-only/,
  );
  await assert.rejects(
    mutateLiveRow(maps.vehicles, { vehicle: "RAV4", stock: "S1", type: "SUV", price: "100", status: "Available" }, true, async () => ({
      data: [],
      error: null,
    })),
    /could not be created/,
  );
  await assert.rejects(
    mutateLiveRow(maps.vehicles, { vehicle: "RAV4", stock: "S1", type: "SUV", price: "100", status: "Available" }, false, async () => ({
      data: [],
      error: null,
    })),
    /could not be updated/,
  );
  const created = await mutateLiveRow(
    maps.vehicles,
    { vehicle: "RAV4", stock: "S1", type: "SUV", price: "100", status: "Available" },
    true,
    async () => ({ data: [{ id: "v-1" }], error: null }),
  );
  assert.equal(created.id, "v-1");

  await assert.rejects(
    removeLiveRow(maps.vehicles, async () => ({ data: [], error: null })),
    /could not be deleted/,
  );

  let signedOut = false;
  await assert.rejects(
    verifyStaffSignIn(
      async () => null,
      async () => {},
      async () => {
        signedOut = true;
        return { error: null };
      },
    ),
    /doesn't have staff access/,
  );
  assert.equal(signedOut, true);
});

test("defaultStockNumber generates sequential codes and skips collisions", () => {
  assert.equal(defaultStockNumber(2026), "TY-2601");
  assert.equal(defaultStockNumber(2026, ["ty-2601", "TY-2602"]), "TY-2603");
  assert.equal(defaultStockNumber(2025, ["TY-2601"]), "TY-2501");

  const vehicleFields = pageConfig.vehicles?.fields ?? [];
  assert.ok(vehicleFields.length > 0);
  assert.equal(
    validateFields(vehicleFields, { vehicle: "GR86", stock: "", type: "SUV", price: "" }),
    "",
  );
  assert.match(
    validateFields(vehicleFields, { vehicle: "GR86", type: "SUV", price: "-5" }),
    /amount/,
  );

  const maps = buildLiveMaps((n) => String(n ?? ""));
  const unpricedPayload = maps.vehicles.to(
    { vehicle: "Land Cruiser FJ", year: "2027", stock: " ", type: "SUV", price: "", status: "Reserved" },
    true,
  );
  assert.equal(unpricedPayload.stock_no, null);
  assert.equal(unpricedPayload.price, null);

  const added = syncVehicleUnits(
    [{ id: "u1", model: "RAV4", year: "2026", available: "0", reserved: "1", status: "On order" }],
    [
      { id: "v1", vehicle: "RAV4", year: "2026", status: "Reserved" },
      { id: "v2", vehicle: "GR86", year: "2026", status: "Available" },
    ],
    ["GR86"],
  );
  assert.equal(added[0].model, "GR86");
  assert.equal(added[0].status, "Low stock");

  const edited = syncVehicleUnits(
    added,
    [
      { id: "v1", vehicle: "RAV4", year: "2026", status: "Available" },
      { id: "v3", vehicle: "RAV4", year: "2026", status: "Available" },
    ],
    ["rav4", "GR86"],
  );
  assert.equal(edited.length, 1);
  assert.equal(edited[0].model, "RAV4");
  assert.equal(edited[0].available, "2");
  assert.equal(edited[0].status, "In stock");

  const inService = syncVehicleUnits(
    edited,
    [{ id: "v1", vehicle: "  RAV4 ", year: "2026", status: "In service" }],
    ["rav4"],
  );
  assert.equal(inService[0].model, "RAV4");
  assert.equal(inService[0].available, "0");
  assert.equal(inService[0].reserved, "0");
  assert.equal(inService[0].status, "On order");

  const updatedCustomers = syncCustomerPurchases(
    [
      { id: "c1", customer: "Emily Carter", purchases: "None" },
      { id: "c2", customer: "Marcus Lee", purchases: "2 vehicles" },
    ],
    [
      { id: "s1", customer: "emily carter" },
      { id: "s2", customer: "Emily Carter" },
    ],
  );
  assert.equal(updatedCustomers[0].purchases, "2 vehicles");
  assert.equal(updatedCustomers[1].purchases, "None");
});

test("demo seed includes all 35 Customer Portal vehicles and units with unique stocks", () => {
  const vehicles = initialRows.vehicles ?? [];
  const units = initialRows.units ?? [];
  assert.equal(vehicles.length, 35);
  assert.equal(units.length, 35);
  assert.equal(vehicles.filter((v) => v.status === "Available").length, 8);
  assert.equal(vehicles.filter((v) => v.status === "Reserved").length, 27);
  assert.equal(new Set(vehicles.map((v) => v.stock).filter(Boolean)).size, 35);
  assert.deepEqual(
    units.map((u) => u.model),
    vehicles.map((v) => v.vehicle),
  );
});

test("department roles enforce page visibility, write boundaries, and admin overview", () => {
  assert.equal(resolveDepartment(null, "admin", "Sales advisor"), "Management");
  assert.equal(resolveDepartment(" inventory ", "staff", ""), "Inventory");
  assert.equal(resolveDepartment(null, "staff", "Service advisor"), "Service");

  assert.equal(defaultPageForDepartment("Management"), "overview");
  assert.equal(defaultPageForDepartment("Sales"), "sales");
  assert.equal(defaultPageForDepartment("Inventory"), "units");
  assert.equal(defaultPageForDepartment("Service"), "inquiries-services");

  assert.equal(canReadPage("Management", "overview"), true);
  assert.equal(canReadPage("Management", "staff"), true);
  assert.equal(canWritePage("Management", "staff", true), true);
  assert.equal(canWritePage("Management", "activity", true), false);

  assert.equal(canReadPage("Sales", "overview"), false);
  assert.equal(canReadPage("Sales", "sales"), true);
  assert.equal(canWritePage("Sales", "sales", true), true);
  assert.equal(canReadPage("Sales", "vehicles"), true);
  assert.equal(canWritePage("Sales", "vehicles", true), false);

  assert.equal(canReadPage("Inventory", "units"), true);
  assert.equal(canWritePage("Inventory", "units", true), true);
  assert.equal(canReadPage("Inventory", "sales"), false);

  assert.equal(canReadPage("Service", "inquiries-services"), true);
  assert.equal(canWritePage("Service", "inquiries-services", true), true);
  assert.equal(canReadPage("Service", "customers"), true);
  assert.equal(canWritePage("Service", "customers", true), false);

  assert.deepEqual(readablePagesForDepartment("Inventory"), ["units", "vehicles"]);

  const deptField = pageConfig.staff?.fields.find((f) => f.key === "department");
  assert.deepEqual(deptField?.options, [...DEPARTMENTS]);

  const maps = buildLiveMaps((n) => String(n ?? ""));
  assert.equal(
    maps.staff.to({ staff: "Alex", email: "A@B.COM", role: "Owner", department: "Management", status: "Active" }, true).access_level,
    "admin",
  );
  assert.equal(
    maps.staff.to({ staff: "Casey", email: "c@b.com", role: "Inventory specialist", department: "Inventory", status: "Active" }, true).access_level,
    "staff",
  );

  assert.equal(staffSelfEditError(true, "Active", "Management"), "");
  assert.match(staffSelfEditError(true, "Suspended", "Management"), /deactivated/);
  assert.match(staffSelfEditError(true, "Active", "Sales"), /Management/);
  assert.equal(staffSelfEditError(false, "Suspended", "Sales"), "");

  for (const navItem of navigation.flatMap((g) => g.items)) {
    assert.equal(canReadPage("Management", navItem.key), true);
  }
  for (const dept of DEPARTMENTS) {
    const landing = defaultPageForDepartment(dept);
    assert.equal(canReadPage(dept, landing), true);
    assert.equal(canWritePage(dept, landing, true), dept !== "Management");
  }
});

test("SQL restore migration lineup and RLS invariants stay in sync with app config", () => {
  const restoreSql = readFileSync(
    new URL("../supabase/migrations/20261211_restore_35_customer_vehicles.sql", import.meta.url),
    "utf8",
  );
  const lineupMatch = restoreSql.match(/lineup constant jsonb := '(\[[\s\S]*?\])'::jsonb;/);
  assert.ok(lineupMatch, "20261211 migration must define the JSON lineup constant");
  const sqlLineup = JSON.parse(lineupMatch[1]);
  const demoVehicles = initialRows.vehicles ?? [];
  assert.equal(sqlLineup.length, demoVehicles.length);
  assert.deepEqual(
    sqlLineup.map((row) => [row.model, String(row.year), row.category]),
    demoVehicles.map((row) => [row.vehicle, row.year, row.type]),
  );
  assert.match(restoreSql, /create sequence if not exists private\.vehicle_stock_seq/);
  assert.match(restoreSql, /create trigger assign_vehicle_stock_no/);
  assert.match(restoreSql, /create trigger sync_vehicle_to_units/);
  assert.match(restoreSql, /create index if not exists vehicles_model_lower_idx/);
  assert.match(restoreSql, /create unique index if not exists units_model_lower_key/);
  assert.match(restoreSql, /grant select on public\.public_vehicles to anon, authenticated/);

  const rlsSql = readFileSync(
    new URL("../supabase/migrations/20261210_role_based_rls.sql", import.meta.url),
    "utf8",
  );
  assert.match(rlsSql, /create trigger protect_staff_identity/);
  assert.match(rlsSql, /drop policy if exists "staff full access"/);
  assert.match(rlsSql, /status = 'Active' and department = 'Management'/);
  assert.match(rlsSql, /create or replace function public\.touch_staff_last_active/);
});

test("3-year sales dataset covers 2024, 2025, and 2026 in demo seed and SQL migration", () => {
  const demoSales = initialRows.sales ?? [];
  const demoCustomers = initialRows.customers ?? [];
  assert.deepEqual(
    demoCustomers,
    syncCustomerPurchases(demoCustomers, demoSales),
  );

  const now = new Date(2026, 11, 11);
  const years = buildTimeDrillSeries(demoSales, {}, now);
  assert.deepEqual(years.map((y) => y.month), ["2024", "2025", "2026"]);
  for (const yearPoint of years) {
    assert.ok(yearPoint.currentRevenue > 0, `Expected ${yearPoint.month} revenue > 0`);
    assert.ok(yearPoint.currentDeals > 0, `Expected ${yearPoint.month} deals > 0`);
  }
  const q2024 = buildTimeDrillSeries(demoSales, { year: 2024 }, now);
  assert.equal(q2024.length, 4);
  for (const quarter of q2024) {
    assert.ok(quarter.currentDeals > 0, `Expected 2024 ${quarter.month} deals > 0`);
  }
  const q2025 = buildTimeDrillSeries(demoSales, { year: 2025 }, now);
  assert.equal(q2025.length, 4);
  for (const quarter of q2025) {
    assert.ok(quarter.currentDeals > 0, `Expected 2025 ${quarter.month} deals > 0`);
  }

  const sql2024 = readFileSync(
    new URL("../supabase/migrations/20261212_seed_2024_sales_datasets.sql", import.meta.url),
    "utf8",
  );
  const salesMatch = sql2024.match(/sales_2024 constant jsonb := '(\[[\s\S]*?\])'::jsonb;/);
  assert.ok(salesMatch, "20261212 migration must define sales_2024 JSON constant");
  const sqlSales = JSON.parse(salesMatch[1]);
  assert.equal(sqlSales.length, 30);
  assert.equal(new Set(sqlSales.map((r) => r.sale_date.slice(0, 7))).size, 12);
  const demo2024Refs = demoSales.filter((s) => s.date.endsWith("2024")).map((s) => s.reference);
  assert.deepEqual(demo2024Refs, sqlSales.map((r) => r.reference));

  const sql2025 = readFileSync(
    new URL("../supabase/migrations/20261213_seed_additional_2025_sales_datasets.sql", import.meta.url),
    "utf8",
  );
  const sales2025Match = sql2025.match(/sales_2025_extra constant jsonb := '(\[[\s\S]*?\])'::jsonb;/);
  assert.ok(sales2025Match, "20261213 migration must define sales_2025_extra JSON constant");
  const sql2025Sales = JSON.parse(sales2025Match[1]);
  assert.equal(sql2025Sales.length, 24);
  assert.equal(new Set(sql2025Sales.map((r) => r.sale_date.slice(0, 7))).size, 12);
  assert.equal(sql2025Sales.filter((r) => r.status === "Completed").length, 22);
  assert.equal(sql2025Sales.filter((r) => r.status === "Cancelled").length, 2);

  const demo2025 = demoSales.filter((s) => s.date.endsWith("2025"));
  assert.equal(demo2025.length, 48);
  const demo2025ByRef = new Map(demo2025.map((s) => [s.reference, s]));
  for (const row of sql2025Sales) {
    const match = demo2025ByRef.get(row.reference);
    assert.ok(match, `Missing ${row.reference} in demo-seed.ts`);
    assert.deepEqual(
      {
        customer: match.customer,
        vehicle: match.vehicle,
        date: toIso(match.date),
        status: match.status,
        amount: num(match.amount),
      },
      {
        customer: row.customer_name,
        vehicle: row.vehicle_name,
        date: row.sale_date,
        status: row.status,
        amount: row.amount,
      },
    );
  }
  assert.equal(new Set(demoSales.map((s) => s.reference)).size, demoSales.length);

  for (const buyer of demoCustomers.filter((c) => /^c(6|7|8|9|10|11|12)$/.test(c.id))) {
    assert.ok(buyer.lastVisit.endsWith("2025"), `Expected ${buyer.customer} lastVisit in 2025`);
  }
  const saleDateField = pageConfig.sales?.fields.find((f) => f.key === "date");
  assert.notEqual(saleDateField?.required, false);
  for (const sql of [sql2024, sql2025]) {
    assert.match(sql, /delete from public\.activity_log where actor_name = 'System' and created_at = now\(\);/);
  }
  assert.match(sql2025, /select s\.customer_id, max\(s\.sale_date\) as max_date\s+from public\.sales s/);
});
