import type { DataRow } from "../../types/dealership";

// shortcut: mirrors parseAmount in format.ts so node --experimental-strip-types --test can import this file directly without extensionless relative imports; unify when Node and tsconfig share .ts extensions.
const amountOf = (value = "") => Number(value.replace(/[^\d.-]/g, "")) || 0;

export type SeriesPoint = {
  month: string;
  current: number;
  previous: number;
  currentRevenue: number;
  previousRevenue: number;
  currentDeals: number;
  previousDeals: number;
};

export type PipelineBucket = {
  status: string;
  count: number;
  revenue: number;
  sharePct: number;
  tone: "positive" | "pending" | "warning" | "muted";
};

export type ModelRevenue = {
  model: string;
  deals: number;
  revenue: number;
  sharePct: number;
};

export type InventoryModelHealth = {
  id: string;
  model: string;
  year: string;
  available: number;
  reserved: number;
  total: number;
  status: string;
};

export type DashboardAnalytics = {
  completedRevenue: number;
  pipelineRevenue: number;
  avgDealValue: number;
  completedCount: number;
  pipelineCount: number;
  totalSalesCount: number;
  conversionPct: number;
  revenueDeltaPct: number | null;
  dealsDeltaPct: number | null;
  periodRevenue: number;
  previousPeriodRevenue: number;
  periodDeals: number;
  previousPeriodDeals: number;
  series: SeriesPoint[];
  pipeline: PipelineBucket[];
  topModels: ModelRevenue[];
  inventory: {
    totalUnits: number;
    availableUnits: number;
    reservedUnits: number;
    utilizationPct: number;
    lowStockCount: number;
    onOrderCount: number;
    models: InventoryModelHealth[];
  };
  testDrives: {
    total: number;
    active: number;
    completed: number;
    reschedule: number;
  };
  catalog: {
    total: number;
    available: number;
    inService: number;
  };
};

const toDate = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00` : s);

const pctDelta = (current: number, previous: number) =>
  previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;

// Completed-sale revenue & deal counts per calendar month for the last `months`
// months next to the prior `months` window. `current`/`previous` stay 0-100 scaled.
export function buildSalesSeries(
  sales: DataRow[],
  months: number,
  now = new Date(),
): SeriesPoint[] {
  const buckets = new Map<string, { revenue: number; deals: number }>();
  for (const sale of sales) {
    if (sale.status !== "Completed") continue;
    const d = toDate(sale.dateIso ?? sale.date ?? "");
    if (isNaN(+d)) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const prev = buckets.get(key) ?? { revenue: 0, deals: 0 };
    buckets.set(key, {
      revenue: prev.revenue + amountOf(sale.amount),
      deals: prev.deals + 1,
    });
  }
  const monthAt = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const data = buckets.get(`${d.getFullYear()}-${d.getMonth()}`) ?? {
      revenue: 0,
      deals: 0,
    };
    return { d, ...data };
  };
  const raw = Array.from({ length: months }, (_, i) => {
    const offset = months - 1 - i;
    const cur = monthAt(offset);
    const prev = monthAt(offset + months);
    return {
      month: cur.d.toLocaleDateString("en-US", { month: "short" }),
      currentRevenue: cur.revenue,
      previousRevenue: prev.revenue,
      currentDeals: cur.deals,
      previousDeals: prev.deals,
    };
  });
  const max = Math.max(
    1,
    ...raw.flatMap((p) => [p.currentRevenue, p.previousRevenue]),
  );
  return raw.map((p) => ({
    ...p,
    current: Math.round((p.currentRevenue / max) * 100),
    previous: Math.round((p.previousRevenue / max) * 100),
  }));
}

export function buildDashboardAnalytics({
  sales,
  inventoryRows,
  testDriveRequests,
  vehicles = [],
  months,
  now = new Date(),
}: {
  sales: DataRow[];
  inventoryRows: DataRow[];
  testDriveRequests: DataRow[];
  vehicles?: DataRow[];
  months: number;
  now?: Date;
}): DashboardAnalytics {
  const series = buildSalesSeries(sales, months, now);
  const periodRevenue = series.reduce((sum, p) => sum + p.currentRevenue, 0);
  const previousPeriodRevenue = series.reduce(
    (sum, p) => sum + p.previousRevenue,
    0,
  );
  const periodDeals = series.reduce((sum, p) => sum + p.currentDeals, 0);
  const previousPeriodDeals = series.reduce(
    (sum, p) => sum + p.previousDeals,
    0,
  );

  let completedRevenue = 0;
  let pipelineRevenue = 0;
  let completedCount = 0;
  let pipelineCount = 0;
  const statusMap = new Map<string, { count: number; revenue: number }>();
  const modelMap = new Map<string, { deals: number; revenue: number }>();

  for (const sale of sales) {
    const status = sale.status || "Pending";
    const amount = amountOf(sale.amount);
    const entry = statusMap.get(status) ?? { count: 0, revenue: 0 };
    entry.count += 1;
    entry.revenue += amount;
    statusMap.set(status, entry);

    if (status === "Completed") {
      completedCount += 1;
      completedRevenue += amount;
    } else if (status === "Processing" || status === "Pending") {
      pipelineCount += 1;
      pipelineRevenue += amount;
    }

    if (status !== "Cancelled") {
      const model = sale.vehicle?.split(" ")[0] || "Other";
      const m = modelMap.get(model) ?? { deals: 0, revenue: 0 };
      m.deals += 1;
      m.revenue += amount;
      modelMap.set(model, m);
    }
  }

  const totalSalesCount = sales.length;
  const conversionPct = totalSalesCount
    ? Math.round((completedCount / totalSalesCount) * 100)
    : 0;
  const avgDealValue = completedCount
    ? Math.round(completedRevenue / completedCount)
    : 0;

  const pipelineSpecs: {
    status: string;
    tone: PipelineBucket["tone"];
  }[] = [
    { status: "Completed", tone: "positive" },
    { status: "Processing", tone: "pending" },
    { status: "Pending", tone: "warning" },
    { status: "Cancelled", tone: "muted" },
  ];
  const pipeline: PipelineBucket[] = pipelineSpecs.map(({ status, tone }) => {
    const hit = statusMap.get(status) ?? { count: 0, revenue: 0 };
    return {
      status,
      count: hit.count,
      revenue: hit.revenue,
      sharePct: totalSalesCount
        ? Math.round((hit.count / totalSalesCount) * 100)
        : 0,
      tone,
    };
  });

  const totalModelRevenue = Math.max(
    1,
    Array.from(modelMap.values()).reduce((sum, m) => sum + m.revenue, 0),
  );
  const topModels: ModelRevenue[] = Array.from(modelMap.entries())
    .map(([model, data]) => ({
      model,
      deals: data.deals,
      revenue: data.revenue,
      sharePct: Math.round((data.revenue / totalModelRevenue) * 100),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const models: InventoryModelHealth[] = inventoryRows.map((row) => {
    const available = amountOf(row.available);
    const reserved = amountOf(row.reserved);
    return {
      id: row.id,
      model: row.model ?? "Model",
      year: row.year ?? "",
      available,
      reserved,
      total: available + reserved,
      status: row.status ?? "In stock",
    };
  });
  const availableUnits = models.reduce((sum, m) => sum + m.available, 0);
  const reservedUnits = models.reduce((sum, m) => sum + m.reserved, 0);
  const totalUnits = availableUnits + reservedUnits;
  const utilizationPct = totalUnits
    ? Math.round((reservedUnits / totalUnits) * 100)
    : 0;
  const lowStockCount = models.filter(
    (m) => m.status.toLowerCase() === "low stock",
  ).length;
  const onOrderCount = models.filter(
    (m) => m.status.toLowerCase() === "on order",
  ).length;

  const activeDrives = testDriveRequests.filter((r) =>
    ["Scheduled", "Confirmed"].includes(r.status),
  ).length;
  const completedDrives = testDriveRequests.filter(
    (r) => r.status === "Completed",
  ).length;
  const rescheduleDrives = testDriveRequests.filter(
    (r) => r.status === "Reschedule",
  ).length;

  const availableVehicles = vehicles.filter(
    (v) => v.status === "Available",
  ).length;
  const inServiceVehicles = vehicles.filter(
    (v) => v.status === "In service",
  ).length;

  return {
    completedRevenue,
    pipelineRevenue,
    avgDealValue,
    completedCount,
    pipelineCount,
    totalSalesCount,
    conversionPct,
    revenueDeltaPct: pctDelta(periodRevenue, previousPeriodRevenue),
    dealsDeltaPct: pctDelta(periodDeals, previousPeriodDeals),
    periodRevenue,
    previousPeriodRevenue,
    periodDeals,
    previousPeriodDeals,
    series,
    pipeline,
    topModels,
    inventory: {
      totalUnits,
      availableUnits,
      reservedUnits,
      utilizationPct,
      lowStockCount,
      onOrderCount,
      models,
    },
    testDrives: {
      total: testDriveRequests.length,
      active: activeDrives,
      completed: completedDrives,
      reschedule: rescheduleDrives,
    },
    catalog: {
      total: vehicles.length,
      available: availableVehicles,
      inService: inServiceVehicles,
    },
  };
}
