import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDashboardAnalytics,
  buildInventoryBreakdown,
  buildProductBreakdown,
  buildSalesSeries,
  buildTimeDrillSeries,
  filterInventoryBySlice,
  filterSalesBySlice,
  rollUpInventorySlice,
  rollUpProductSlice,
  rollUpTimeSlice,
  summarizeChartSeries,
  summaryValue,
  toggleInventoryModel,
} from "../src/lib/analytics/sales-series.ts";

test("buildSalesSeries computes current and prior period revenue and deal counts", () => {
  const now = new Date(2026, 11, 4);
  const sales = [
    { id: "1", vehicle: "RAV4 Hybrid", date: "Dec 2, 2026", status: "Completed", amount: "₱1,000,000" },
    { id: "2", vehicle: "Camry XLE", date: "Sep 10, 2026", status: "Completed", amount: "₱500,000" },
    { id: "3", vehicle: "Vios", date: "Dec 3, 2026", status: "Pending", amount: "₱900,000" },
    { id: "4", vehicle: "Hilux", date: "Today", status: "Completed", amount: "₱500,000" },
  ];

  const series = buildSalesSeries(sales, 3, now);
  assert.equal(series.length, 3);
  assert.equal(series[2].month, "Dec");
  assert.equal(series[2].currentRevenue, 1500000);
  assert.equal(series[2].currentDeals, 2);
  assert.equal(series[2].previousRevenue, 500000);
  assert.equal(series[2].previousDeals, 1);
  assert.equal(series[2].current, 100);
});

test("buildDashboardAnalytics aggregates pipeline, top models, inventory, and test drives", () => {
  const now = new Date(2026, 11, 4);
  const analytics = buildDashboardAnalytics({
    sales: [
      { id: "1", vehicle: "RAV4 Hybrid", date: "Dec 2, 2026", status: "Completed", amount: "₱2,000,000" },
      { id: "2", vehicle: "Camry XLE", date: "Nov 15, 2026", status: "Processing", amount: "₱1,500,000" },
      { id: "3", vehicle: "RAV4 LE", date: "Aug 10, 2026", status: "Completed", amount: "₱1,000,000" },
      { id: "4", vehicle: "Vios", date: "Dec 1, 2026", status: "Cancelled", amount: "₱800,000" },
    ],
    inventoryRows: [
      { id: "u1", model: "RAV4", year: "2026", available: "10", reserved: "5", status: "In stock" },
      { id: "u2", model: "Prius", year: "2026", available: "1", reserved: "4", status: "Low stock" },
    ],
    testDriveRequests: [
      { id: "td1", status: "Scheduled" },
      { id: "td2", status: "Confirmed" },
      { id: "td3", status: "Completed" },
      { id: "td4", status: "Reschedule" },
    ],
    vehicles: [
      { id: "v1", status: "Available" },
      { id: "v2", status: "In service" },
    ],
    months: 3,
    now,
  });

  assert.equal(analytics.completedRevenue, 3000000);
  assert.equal(analytics.pipelineRevenue, 1500000);
  assert.equal(analytics.avgDealValue, 1500000);
  assert.equal(analytics.conversionPct, 50);
  assert.equal(analytics.revenueDeltaPct, 100);
  assert.equal(analytics.productBreakdown[0].deals, 3);
  assert.equal(analytics.productBreakdown[0].revenue, 4500000);
  assert.equal(analytics.inventory.totalUnits, 20);
  assert.equal(analytics.inventory.utilizationPct, 45);
  assert.equal(analytics.inventory.lowStockCount, 1);
  assert.equal(analytics.testDrives.active, 2);
  assert.equal(analytics.catalog.available, 1);
  assert.equal(analytics.catalog.inService, 1);
});

test("summaryValue computes counts and revenue metrics by PageKey", () => {
  const baseConfig = { title: "Renamed", description: "", columns: [], fields: [], statusKey: "status" };
  const inquiries = [
    { id: "1", type: "Car inquiry", status: "New" },
    { id: "2", type: "Service & repair", status: "Completed" },
  ];
  assert.equal(summaryValue("inquiries-services", baseConfig, "Total entries", inquiries), "2");
  assert.equal(summaryValue("inquiries-services", baseConfig, "Car inquiries", inquiries), "1");
  assert.equal(summaryValue("inquiries-services", baseConfig, "Service & repair", inquiries), "1");
  assert.equal(summaryValue("inquiries-services", baseConfig, "Completed", inquiries), "1");

  const sales = [
    { id: "s1", status: "Completed", amount: "1,200" },
    { id: "s2", status: "Processing", amount: "800" },
  ];
  assert.equal(summaryValue("sales", baseConfig, "Total revenue", sales, (n) => `PHP ${n}`), "PHP 1200");
  assert.equal(summaryValue("sales", baseConfig, "Pending transactions", sales), "1");
});

test("OLAP roll-up and drill-down cover time, product, and inventory hierarchies", () => {
  const now = new Date(2026, 11, 8);
  const vehicles = [
    { id: "v1", vehicle: "RAV4 Hybrid XSE", type: "SUV", status: "Available" },
    { id: "v2", vehicle: "Camry XLE", type: "Sedan", status: "Reserved" },
    { id: "v3", vehicle: "Tacoma TRD Sport", type: "Pickup", status: "Available" },
  ];
  const sales = [
    { id: "s1", vehicle: "RAV4 Hybrid XSE", dateIso: "2026-12-07", status: "Completed", amount: "2,000" },
    { id: "s2", vehicle: "RAV4 LE", dateIso: "2026-10-15", status: "Completed", amount: "1,000" },
    { id: "s3", vehicle: "Camry XLE", dateIso: "2025-12-07", status: "Completed", amount: "500" },
    { id: "s4", vehicle: "RAV4 Hybrid XSE", dateIso: "2026-12-02", status: "Cancelled", amount: "999" },
  ];

  // Year -> Quarter -> Month -> Day
  const years = buildTimeDrillSeries(sales, {}, now);
  assert.deepEqual(years.map((y) => y.month), ["2025", "2026"]);
  assert.equal(years[1].currentRevenue, 3000);
  assert.equal(years[1].previousRevenue, 500);

  const quarters = buildTimeDrillSeries(sales, { year: 2026 }, now);
  assert.equal(quarters.length, 4);
  assert.equal(quarters[3].month, "Q4");
  assert.equal(quarters[3].currentRevenue, 3000);

  const months = buildTimeDrillSeries(sales, { year: 2026, quarter: 4 }, now);
  assert.deepEqual(months.map((m) => m.month), ["Oct", "Nov", "Dec"]);
  assert.equal(months[0].currentRevenue, 1000);
  assert.equal(months[2].currentRevenue, 2000);
  assert.equal(months[2].previousRevenue, 500);

  const days = buildTimeDrillSeries(sales, { year: 2026, quarter: 4, month: 11 }, now);
  assert.equal(days.length, 31);
  assert.equal(days[6].currentRevenue, 2000);
  assert.equal(days[6].nextSlice, null);
  assert.deepEqual(rollUpTimeSlice({ year: 2026, quarter: 4, month: 11 }), { year: 2026, quarter: 4 });
  assert.deepEqual(rollUpTimeSlice({ year: 2026, quarter: 4 }), { year: 2026 });
  assert.deepEqual(rollUpTimeSlice({ year: 2026 }), {});

  // Body type -> Model -> Trim
  const categories = buildProductBreakdown(sales, vehicles, {});
  assert.equal(categories[0].label, "SUV");
  assert.equal(categories[0].revenue, 3000);
  const models = buildProductBreakdown(sales, vehicles, { category: "SUV" });
  assert.equal(models[0].label, "RAV4");
  const trims = buildProductBreakdown(sales, vehicles, { category: "SUV", model: "RAV4" });
  assert.deepEqual(trims.map((t) => t.label), ["RAV4 Hybrid XSE", "RAV4 LE"]);
  assert.deepEqual(rollUpProductSlice({ category: "SUV", model: "RAV4", vehicle: "RAV4 LE" }), {
    category: "SUV",
    model: "RAV4",
  });

  // Inventory Status -> Model + slice filtering
  const units = [
    { id: "u1", model: "RAV4", available: "8", reserved: "2", status: "In stock" },
    { id: "u2", model: "Tacoma", available: "1", reserved: "3", status: "Low stock" },
  ];
  const invStatus = buildInventoryBreakdown(units, {});
  assert.equal(invStatus[0].label, "In stock");
  const invModels = buildInventoryBreakdown(units, { status: "Low stock" });
  assert.equal(invModels[0].label, "Tacoma");
  assert.deepEqual(rollUpInventorySlice({ status: "Low stock", model: "Tacoma" }), {
    status: "Low stock",
  });

  const scopedStatusInv = filterInventoryBySlice(units, vehicles, { status: "Low stock" });
  assert.equal(scopedStatusInv.inventoryRows.length, 1);
  assert.deepEqual(scopedStatusInv.vehicles.map((v) => v.vehicle), ["Tacoma TRD Sport"]);
  assert.deepEqual(
    toggleInventoryModel({ status: "Low stock", model: "Tacoma" }, "Tacoma", [
      { id: "u2", model: "Tacoma", year: "2026", available: 1, reserved: 3, total: 4, status: "Low stock" },
    ]),
    { status: "Low stock" },
  );

  const scopedSales = filterSalesBySlice(sales, vehicles, { year: 2026, quarter: 4, month: 11 }, { category: "SUV" }, now);
  assert.equal(scopedSales.length, 2);
  const scopedInv = filterInventoryBySlice(units, vehicles, { status: "In stock", model: "RAV4" });
  assert.equal(scopedInv.inventoryRows.length, 1);
  assert.equal(scopedInv.vehicles.length, 1);

  const rootYearDrilled = buildDashboardAnalytics({
    sales,
    inventoryRows: units,
    testDriveRequests: [],
    vehicles,
    months: 6,
    timeSlice: {},
    useDrillSeries: true,
    now,
  });
  // Latest year (2026: 3000) vs prior year (2025: 500) = +500% without double-counting 2025
  assert.equal(rootYearDrilled.revenueDeltaPct, 500);

  const drilled = buildDashboardAnalytics({
    sales,
    inventoryRows: units,
    testDriveRequests: [],
    vehicles,
    months: 6,
    timeSlice: { year: 2026, quarter: 4 },
    productSlice: { category: "SUV" },
    useDrillSeries: true,
    now,
  });
  assert.equal(drilled.completedRevenue, 3000);
  assert.equal(drilled.series[2].previousRevenue, 0);

  const yearDrilled = buildDashboardAnalytics({
    sales,
    inventoryRows: units,
    testDriveRequests: [],
    vehicles,
    months: 6,
    timeSlice: { year: 2026, quarter: 4 },
    useDrillSeries: true,
    now,
  });
  assert.equal(yearDrilled.series[2].previousRevenue, 500);
});

test("summarizeChartSeries computes peak, totals, variance, and averages", () => {
  const series = [
    { month: "Oct", current: 50, currentRevenue: 4000, previousRevenue: 3000, currentDeals: 2, previousDeals: 1 },
    { month: "Nov", current: 100, currentRevenue: 8000, previousRevenue: 5000, currentDeals: 5, previousDeals: 3 },
  ];

  const rev = summarizeChartSeries(series, "revenue");
  assert.equal(rev.peakLabel, "Nov");
  assert.equal(rev.peakValue, 8000);
  assert.equal(rev.currentTotal, 12000);
  assert.equal(rev.previousTotal, 8000);
  assert.equal(rev.netDelta, 4000);
  assert.equal(rev.avgPerInterval, 6000);

  const deals = summarizeChartSeries(series, "deals");
  assert.equal(deals.peakLabel, "Nov");
  assert.equal(deals.peakValue, 5);
  assert.equal(deals.netDelta, 3);
  assert.equal(deals.avgPerInterval, 3.5);

  const empty = summarizeChartSeries([], "revenue");
  assert.equal(empty.peakLabel, null);
  assert.equal(empty.avgPerInterval, 0);

  const multiYear = [
    { month: "2025", current: 50, currentRevenue: 10000, previousRevenue: 0, currentDeals: 4, previousDeals: 0 },
    { month: "2026", current: 100, currentRevenue: 15000, previousRevenue: 10000, currentDeals: 6, previousDeals: 4 },
  ];
  const rootRev = summarizeChartSeries(multiYear, "revenue", true);
  assert.equal(rootRev.previousTotal, 10000);
  assert.equal(rootRev.netDelta, 5000);
  assert.equal(rootRev.avgPerInterval, 12500);

  const rootDeals = summarizeChartSeries(multiYear, "deals", true);
  assert.equal(rootDeals.previousTotal, 4);
  assert.equal(rootDeals.netDelta, 2);

  const crossSales = [
    { id: "x1", vehicle: "Corolla Cross LE", status: "Completed", amount: "1500" },
    { id: "x2", vehicle: "Corolla Altis", status: "Completed", amount: "1200" },
  ];
  const crossVehicles = [
    { id: "v1", vehicle: "Corolla Cross LE", type: "SUV" },
    { id: "v2", vehicle: "Corolla Altis", type: "SUV" },
  ];
  const crossUnits = [
    { id: "u1", model: "Corolla Cross" },
    { id: "u2", model: "Corolla" },
  ];
  const crossModels = buildProductBreakdown(
    crossSales,
    crossVehicles,
    { category: "SUV" },
    crossUnits,
  );
  assert.deepEqual(
    crossModels.map((row) => row.label),
    ["Corolla Cross", "Corolla"],
  );
  assert.equal(
    filterSalesBySlice(crossSales, crossVehicles, {}, { category: "SUV", model: "Corolla Cross" }, new Date(), crossUnits).length,
    1,
  );
});
