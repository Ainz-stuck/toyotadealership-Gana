import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDashboardAnalytics,
  buildSalesSeries,
  summaryValue,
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
  assert.equal(analytics.topModels[0].model, "RAV4");
  assert.equal(analytics.topModels[0].revenue, 3000000);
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
