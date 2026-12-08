import type { DataRow, PageConfig, PageKey } from "../../types/dealership";

// shortcut: mirrors parseAmount in format.ts so node --experimental-strip-types --test can import this file directly without extensionless relative imports; unify when Node and tsconfig share .ts extensions.
const amountOf = (value = "") => Number(value.replace(/[^\d.-]/g, "")) || 0;

export type TimeLevel = "year" | "quarter" | "month" | "day";
export type TimeSlice = { year?: number; quarter?: number; month?: number };
export type ProductSlice = { category?: string; model?: string; vehicle?: string };
export type InventorySlice = { status?: string; model?: string };

export type SeriesPoint = {
  month: string;
  current: number;
  currentRevenue: number;
  previousRevenue: number;
  currentDeals: number;
  previousDeals: number;
  nextSlice?: TimeSlice | null;
};

export type ChartSeriesSummary = {
  peakLabel: string | null;
  peakValue: number;
  currentTotal: number;
  previousTotal: number;
  netDelta: number;
  avgPerInterval: number;
};

export function summarizeChartSeries(
  series: readonly SeriesPoint[],
  metric: "revenue" | "deals",
  isYearRoot = false,
): ChartSeriesSummary {
  let peakLabel: string | null = null;
  let peakValue = 0;
  let currentTotal = 0;
  let previousTotal = 0;

  for (const point of series) {
    const cur = metric === "revenue" ? point.currentRevenue : point.currentDeals;
    const prev =
      metric === "revenue" ? point.previousRevenue : point.previousDeals;
    currentTotal += cur;
    previousTotal += prev;
    if (cur > peakValue) {
      peakValue = cur;
      peakLabel = point.month;
    }
  }

  const latest = isYearRoot ? series.at(-1) : undefined;
  const comparisonCurrent = latest
    ? metric === "revenue"
      ? latest.currentRevenue
      : latest.currentDeals
    : currentTotal;
  const comparisonPrevious = latest
    ? metric === "revenue"
      ? latest.previousRevenue
      : latest.previousDeals
    : previousTotal;

  return {
    peakLabel,
    peakValue,
    currentTotal,
    previousTotal: comparisonPrevious,
    netDelta: comparisonCurrent - comparisonPrevious,
    avgPerInterval: series.length
      ? metric === "revenue"
        ? Math.round(currentTotal / series.length)
        : Math.round((currentTotal / series.length) * 10) / 10
      : 0,
  };
}

export type ProductBreakdownRow = {
  key: string;
  label: string;
  deals: number;
  revenue: number;
  sharePct: number;
  nextSlice: ProductSlice | null;
};

export type InventoryBreakdownRow = {
  key: string;
  label: string;
  modelsCount: number;
  available: number;
  reserved: number;
  total: number;
  utilizationPct: number;
  nextSlice: InventorySlice | null;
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
  filteredSales: DataRow[];
  productBreakdown: ProductBreakdownRow[];
  inventoryBreakdown: InventoryBreakdownRow[];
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

const toDate = (s: string, now = new Date()) => {
  const v = s.trim();
  if (/^today$/i.test(v)) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (/^yesterday$/i.test(v)) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  }
  return new Date(v.length === 10 ? `${v}T00:00:00` : v);
};

const pctDelta = (current: number, previous: number) =>
  previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;

// Completed-sale revenue & deal counts per calendar month for the last `months`
// months next to the prior `months` window. `current` stays 0-100 scaled.
export function buildSalesSeries(
  sales: DataRow[],
  months: number,
  now = new Date(),
): SeriesPoint[] {
  const buckets = new Map<string, { revenue: number; deals: number }>();
  for (const sale of sales) {
    if (sale.status !== "Completed") continue;
    const d = toDate(sale.dateIso || sale.date || "", now);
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
      nextSlice: {
        year: cur.d.getFullYear(),
        quarter: Math.floor(cur.d.getMonth() / 3) + 1,
        month: cur.d.getMonth(),
      },
    };
  });
  const max = Math.max(
    1,
    ...raw.flatMap((p) => [p.currentRevenue, p.previousRevenue]),
  );
  return raw.map((p) => ({
    ...p,
    current: Math.round((p.currentRevenue / max) * 100),
  }));
}

export function levelForTimeSlice(slice: TimeSlice): TimeLevel {
  if (slice.year != null && slice.month != null) return "day";
  if (slice.year != null && slice.quarter != null) return "month";
  if (slice.year != null) return "quarter";
  return "year";
}

export function rollUpTimeSlice(slice: TimeSlice): TimeSlice {
  if (slice.month != null && slice.year != null) {
    return { year: slice.year, quarter: Math.floor(slice.month / 3) + 1 };
  }
  if (slice.quarter != null && slice.year != null) return { year: slice.year };
  return {};
}

export function rollUpProductSlice(slice: ProductSlice): ProductSlice {
  if (slice.vehicle) return { category: slice.category, model: slice.model };
  if (slice.model) return { category: slice.category };
  return {};
}

export function rollUpInventorySlice(slice: InventorySlice): InventorySlice {
  if (slice.model) return { status: slice.status };
  return {};
}

export function toggleInventoryModel(
  current: InventorySlice,
  model: string,
  models: InventoryModelHealth[],
): InventorySlice {
  if (current.model === model) return rollUpInventorySlice(current);
  const match = models.find((item) => item.model === model);
  return { status: current.status ?? match?.status, model };
}

function buildVehicleLookup(vehicles: DataRow[]) {
  const byName = new Map<string, string>();
  const byModel = new Map<string, string>();
  for (const v of vehicles) {
    const name = (v.vehicle || v.model || "").trim();
    const category = (v.type || "Other").trim() || "Other";
    if (!name) continue;
    byName.set(name.toLowerCase(), category);
    const modelLine = name.split(/\s+/)[0]?.toLowerCase();
    if (modelLine && !byModel.has(modelLine)) byModel.set(modelLine, category);
  }
  return { byName, byModel };
}

function saleProductInfo(
  sale: DataRow,
  lookup: ReturnType<typeof buildVehicleLookup>,
) {
  const vehicle = (sale.vehicle || "").trim() || "Other";
  const model = vehicle.split(/\s+/)[0] || "Other";
  const category =
    lookup.byName.get(vehicle.toLowerCase()) ??
    lookup.byModel.get(model.toLowerCase()) ??
    "Other";
  return { category, model, vehicle };
}

export function matchesTimeSlice(
  d: Date | null,
  slice: TimeSlice,
): boolean {
  if (slice.year == null && slice.quarter == null && slice.month == null) {
    return true;
  }
  if (!d || isNaN(+d)) return false;
  if (slice.year != null && d.getFullYear() !== slice.year) return false;
  if (
    slice.quarter != null &&
    Math.floor(d.getMonth() / 3) + 1 !== slice.quarter
  ) {
    return false;
  }
  if (slice.month != null && d.getMonth() !== slice.month) return false;
  return true;
}

export function filterSalesBySlice(
  sales: DataRow[],
  vehicles: DataRow[],
  timeSlice: TimeSlice = {},
  productSlice: ProductSlice = {},
  now = new Date(),
): DataRow[] {
  const hasTime =
    timeSlice.year != null ||
    timeSlice.quarter != null ||
    timeSlice.month != null;
  const hasProduct = Boolean(
    productSlice.category || productSlice.model || productSlice.vehicle,
  );
  if (!hasTime && !hasProduct) return sales;
  const lookup = buildVehicleLookup(vehicles);
  return sales.filter((sale) => {
    if (hasTime) {
      const d = toDate(sale.dateIso || sale.date || "", now);
      if (!matchesTimeSlice(isNaN(+d) ? null : d, timeSlice)) return false;
    }
    if (hasProduct) {
      const info = saleProductInfo(sale, lookup);
      if (productSlice.category && info.category !== productSlice.category) {
        return false;
      }
      if (productSlice.model && info.model !== productSlice.model) return false;
      if (productSlice.vehicle && info.vehicle !== productSlice.vehicle) {
        return false;
      }
    }
    return true;
  });
}

export function filterInventoryBySlice(
  inventoryRows: DataRow[],
  vehicles: DataRow[],
  slice: InventorySlice = {},
): { inventoryRows: DataRow[]; vehicles: DataRow[] } {
  if (!slice.status && !slice.model) return { inventoryRows, vehicles };
  const filteredRows = inventoryRows.filter((row) => {
    const status = (row.status || "In stock").trim();
    if (slice.status && status.toLowerCase() !== slice.status.toLowerCase()) {
      return false;
    }
    if (slice.model && (row.model || "").trim() !== slice.model) return false;
    return true;
  });
  if (!slice.model) {
    const modelNeedles = filteredRows
      .map((row) => (row.model || "").trim().toLowerCase())
      .filter(Boolean);
    return {
      inventoryRows: filteredRows,
      vehicles: vehicles.filter((v) => {
        const name = (v.vehicle || v.model || "").toLowerCase();
        return modelNeedles.some((needle) => name.includes(needle));
      }),
    };
  }
  const needle = slice.model.toLowerCase();
  return {
    inventoryRows: filteredRows,
    vehicles: vehicles.filter((v) =>
      (v.vehicle || v.model || "").toLowerCase().includes(needle),
    ),
  };
}

// Roll-up / Drill-down series across Year -> Quarter -> Month -> Day.
export function buildTimeDrillSeries(
  sales: DataRow[],
  slice: TimeSlice = {},
  now = new Date(),
): SeriesPoint[] {
  const level = levelForTimeSlice(slice);
  const completed = sales
    .filter((s) => s.status === "Completed")
    .map((s) => ({
      d: toDate(s.dateIso || s.date || "", now),
      amount: amountOf(s.amount),
    }))
    .filter((s) => !isNaN(+s.d));

  const sumWhere = (pred: (d: Date) => boolean) => {
    let revenue = 0;
    let deals = 0;
    for (const item of completed) {
      if (pred(item.d)) {
        revenue += item.amount;
        deals += 1;
      }
    }
    return { revenue, deals };
  };

  let raw: Omit<SeriesPoint, "current">[] = [];
  if (level === "year") {
    const years = Array.from(
      new Set([
        now.getFullYear(),
        ...completed.map((item) => item.d.getFullYear()),
      ]),
    ).sort((a, b) => a - b);
    raw = years.map((y) => {
      const cur = sumWhere((d) => d.getFullYear() === y);
      const prev = sumWhere((d) => d.getFullYear() === y - 1);
      return {
        month: String(y),
        currentRevenue: cur.revenue,
        previousRevenue: prev.revenue,
        currentDeals: cur.deals,
        previousDeals: prev.deals,
        nextSlice: { year: y },
      };
    });
  } else if (level === "quarter" && slice.year != null) {
    const y = slice.year;
    raw = [1, 2, 3, 4].map((q) => {
      const cur = sumWhere(
        (d) => d.getFullYear() === y && Math.floor(d.getMonth() / 3) + 1 === q,
      );
      const prev = sumWhere(
        (d) =>
          d.getFullYear() === y - 1 && Math.floor(d.getMonth() / 3) + 1 === q,
      );
      return {
        month: `Q${q}`,
        currentRevenue: cur.revenue,
        previousRevenue: prev.revenue,
        currentDeals: cur.deals,
        previousDeals: prev.deals,
        nextSlice: { year: y, quarter: q },
      };
    });
  } else if (level === "month" && slice.year != null && slice.quarter != null) {
    const y = slice.year;
    const start = (slice.quarter - 1) * 3;
    raw = [0, 1, 2].map((offset) => {
      const m = start + offset;
      const cur = sumWhere((d) => d.getFullYear() === y && d.getMonth() === m);
      const prev = sumWhere(
        (d) => d.getFullYear() === y - 1 && d.getMonth() === m,
      );
      return {
        month: new Date(y, m, 1).toLocaleDateString("en-US", {
          month: "short",
        }),
        currentRevenue: cur.revenue,
        previousRevenue: prev.revenue,
        currentDeals: cur.deals,
        previousDeals: prev.deals,
        nextSlice: { year: y, quarter: slice.quarter, month: m },
      };
    });
  } else if (slice.year != null && slice.month != null) {
    const y = slice.year;
    const m = slice.month;
    const days = new Date(y, m + 1, 0).getDate();
    const prevRef = new Date(y, m - 1, 1);
    const py = prevRef.getFullYear();
    const pm = prevRef.getMonth();
    raw = Array.from({ length: days }, (_, idx) => {
      const dayNum = idx + 1;
      const cur = sumWhere(
        (d) =>
          d.getFullYear() === y && d.getMonth() === m && d.getDate() === dayNum,
      );
      const prev = sumWhere(
        (d) =>
          d.getFullYear() === py &&
          d.getMonth() === pm &&
          d.getDate() === dayNum,
      );
      return {
        month: String(dayNum),
        currentRevenue: cur.revenue,
        previousRevenue: prev.revenue,
        currentDeals: cur.deals,
        previousDeals: prev.deals,
        nextSlice: null,
      };
    });
  }

  const max = Math.max(
    1,
    ...raw.flatMap((p) => [p.currentRevenue, p.previousRevenue]),
  );
  return raw.map((p) => ({
    ...p,
    current: Math.round((p.currentRevenue / max) * 100),
  }));
}

export function buildProductBreakdown(
  sales: DataRow[],
  vehicles: DataRow[],
  slice: ProductSlice = {},
): ProductBreakdownRow[] {
  const lookup = buildVehicleLookup(vehicles);
  const groups = new Map<
    string,
    { deals: number; revenue: number; nextSlice: ProductSlice | null }
  >();

  for (const sale of sales) {
    if (sale.status === "Cancelled") continue;
    const info = saleProductInfo(sale, lookup);
    if (slice.category && info.category !== slice.category) continue;
    if (slice.model && info.model !== slice.model) continue;
    if (slice.vehicle && info.vehicle !== slice.vehicle) continue;

    let label = info.category;
    let nextSlice: ProductSlice | null = { category: info.category };
    if (slice.category && !slice.model) {
      label = info.model;
      nextSlice = { category: slice.category, model: info.model };
    } else if (slice.category && slice.model) {
      label = info.vehicle;
      nextSlice = slice.vehicle
        ? null
        : { category: slice.category, model: slice.model, vehicle: info.vehicle };
    }

    const prev = groups.get(label) ?? { deals: 0, revenue: 0, nextSlice };
    prev.deals += 1;
    prev.revenue += amountOf(sale.amount);
    groups.set(label, prev);
  }

  const totalRevenue = Math.max(
    1,
    Array.from(groups.values()).reduce((sum, item) => sum + item.revenue, 0),
  );
  return Array.from(groups.entries())
    .map(([label, item]) => ({
      key: label,
      label,
      deals: item.deals,
      revenue: item.revenue,
      sharePct: Math.round((item.revenue / totalRevenue) * 100),
      nextSlice: item.nextSlice,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.deals - a.deals);
}

export function buildInventoryBreakdown(
  inventoryRows: DataRow[],
  slice: InventorySlice = {},
): InventoryBreakdownRow[] {
  const groups = new Map<
    string,
    {
      modelsCount: number;
      available: number;
      reserved: number;
      nextSlice: InventorySlice | null;
    }
  >();

  for (const row of inventoryRows) {
    const status = (row.status || "In stock").trim();
    const model = (row.model || "Model").trim();
    if (slice.status && status.toLowerCase() !== slice.status.toLowerCase()) {
      continue;
    }
    if (slice.model && model !== slice.model) continue;

    const label = slice.status ? model : status;
    const nextSlice: InventorySlice | null = !slice.status
      ? { status }
      : slice.model
        ? null
        : { status: slice.status, model };

    const entry = groups.get(label) ?? {
      modelsCount: 0,
      available: 0,
      reserved: 0,
      nextSlice,
    };
    entry.modelsCount += 1;
    entry.available += amountOf(row.available);
    entry.reserved += amountOf(row.reserved);
    groups.set(label, entry);
  }

  return Array.from(groups.entries())
    .map(([label, item]) => {
      const total = item.available + item.reserved;
      return {
        key: label,
        label,
        modelsCount: item.modelsCount,
        available: item.available,
        reserved: item.reserved,
        total,
        utilizationPct: total ? Math.round((item.reserved / total) * 100) : 0,
        nextSlice: item.nextSlice,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function buildDashboardAnalytics({
  sales,
  inventoryRows,
  testDriveRequests,
  vehicles = [],
  months,
  timeSlice = {},
  productSlice = {},
  inventorySlice = {},
  useDrillSeries = false,
  now = new Date(),
}: {
  sales: DataRow[];
  inventoryRows: DataRow[];
  testDriveRequests: DataRow[];
  vehicles?: DataRow[];
  months: number;
  timeSlice?: TimeSlice;
  productSlice?: ProductSlice;
  inventorySlice?: InventorySlice;
  useDrillSeries?: boolean;
  now?: Date;
}): DashboardAnalytics {
  const productScopedSales = filterSalesBySlice(
    sales,
    vehicles,
    {},
    productSlice,
    now,
  );
  const scopedSales = filterSalesBySlice(
    productScopedSales,
    vehicles,
    timeSlice,
    {},
    now,
  );
  const scopedInventory = filterInventoryBySlice(
    inventoryRows,
    vehicles,
    inventorySlice,
  );
  const series = useDrillSeries
    ? buildTimeDrillSeries(productScopedSales, timeSlice, now)
    : buildSalesSeries(productScopedSales, months, now);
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

  for (const sale of scopedSales) {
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

  const totalSalesCount = scopedSales.length;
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

  const models: InventoryModelHealth[] = scopedInventory.inventoryRows.map(
    (row) => {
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

  const availableVehicles = scopedInventory.vehicles.filter(
    (v) => v.status === "Available",
  ).length;
  const inServiceVehicles = scopedInventory.vehicles.filter(
    (v) => v.status === "In service",
  ).length;

  const isYearRoot = useDrillSeries && levelForTimeSlice(timeSlice) === "year";
  const latestYear = isYearRoot ? series.at(-1) : undefined;
  const revenueDeltaPct = latestYear
    ? pctDelta(latestYear.currentRevenue, latestYear.previousRevenue)
    : pctDelta(periodRevenue, previousPeriodRevenue);
  const dealsDeltaPct = latestYear
    ? pctDelta(latestYear.currentDeals, latestYear.previousDeals)
    : pctDelta(periodDeals, previousPeriodDeals);

  return {
    completedRevenue,
    pipelineRevenue,
    avgDealValue,
    completedCount,
    pipelineCount,
    totalSalesCount,
    conversionPct,
    revenueDeltaPct,
    dealsDeltaPct,
    periodRevenue,
    previousPeriodRevenue,
    periodDeals,
    previousPeriodDeals,
    series,
    pipeline,
    topModels,
    filteredSales: scopedSales,
    productBreakdown: buildProductBreakdown(scopedSales, vehicles, productSlice),
    inventoryBreakdown: buildInventoryBreakdown(inventoryRows, inventorySlice),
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
      total: scopedInventory.vehicles.length,
      available: availableVehicles,
      inService: inServiceVehicles,
    },
  };
}

export function summaryValue(
  page: PageKey,
  config: PageConfig,
  label: string,
  rows: DataRow[],
  money: (n: number) => string = (n) => String(n),
): string {
  const countStatus = (status: string) =>
    rows.filter(
      (row) =>
        row[config.statusKey ?? "status"]?.toLowerCase() ===
        status.toLowerCase(),
    ).length;

  if (page === "vehicles") {
    return label === "Total vehicles" ? String(rows.length) : String(countStatus(label));
  }
  if (page === "units") {
    if (label === "Total units") {
      return String(
        rows.reduce((t, r) => t + amountOf(r.available) + amountOf(r.reserved), 0),
      );
    }
    if (label === "Available units") {
      return String(rows.reduce((t, r) => t + amountOf(r.available), 0));
    }
    if (label === "Reserved units") {
      return String(rows.reduce((t, r) => t + amountOf(r.reserved), 0));
    }
    return String(countStatus(label));
  }
  if (page === "customers") {
    return label === "Total customers" ? String(rows.length) : String(countStatus(label));
  }
  if (page === "sales") {
    const completed = rows.filter((r) => r.status?.toLowerCase() === "completed");
    const revenue = completed.reduce((t, r) => t + amountOf(r.amount), 0);
    if (label === "Total revenue") return money(revenue);
    if (label === "Completed sales") return String(completed.length);
    if (label === "Pending transactions") {
      return String(
        rows.filter((r) => ["pending", "processing"].includes(r.status?.toLowerCase() ?? ""))
          .length,
      );
    }
    return money(completed.length ? Math.round(revenue / completed.length) : 0);
  }
  if (page === "staff") {
    if (label === "Total staff") return String(rows.length);
    if (label === "Active") return String(countStatus("Active"));
    if (label === "Roles") return String(new Set(rows.map((r) => r.role).filter(Boolean)).size);
    return String(countStatus("Invited"));
  }
  if (page === "activity") {
    if (label === "Total activities") return String(rows.length);
    if (label === "Today") return String(rows.filter((r) => r.date === "Today").length);
    if (label === "Active users") return String(new Set(rows.map((r) => r.user).filter(Boolean)).size);
    return String(countStatus("Review needed"));
  }
  if (page === "test-drives") {
    return label === "Total test drives" ? String(rows.length) : String(countStatus(label));
  }
  if (page === "inquiries-services") {
    if (label === "Total entries") return String(rows.length);
    if (label === "Car inquiries") {
      return String(rows.filter((r) => r.type === "Car inquiry").length);
    }
    if (label === "Service & repair") {
      return String(rows.filter((r) => r.type === "Service & repair").length);
    }
    return String(countStatus(label));
  }
  return String(rows.length);
}
