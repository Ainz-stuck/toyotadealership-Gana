import { useMemo, useState } from "react";
import {
  DealPipelineCard,
  ModelStockList,
  TopModelsCard,
} from "@/components/dashboard/AnalyticsPanels";
import BiBreadcrumbs, {
  inventoryCrumbs,
  productCrumbs,
  timeCrumbs,
} from "@/components/dashboard/BiBreadcrumbs";
import SalesPerformanceChart, {
  formatDeltaLabel,
} from "@/components/dashboard/SalesPerformanceChart";
import NavigationIcon from "@/components/layout/NavigationIcon";
import {
  buildDashboardAnalytics,
  rollUpInventorySlice,
  rollUpProductSlice,
  rollUpTimeSlice,
  type InventorySlice,
  type ProductSlice,
  type TimeSlice,
} from "@/lib/analytics/sales-series";
import { formatMoney } from "@/lib/config/format";
import { statusClass } from "@/lib/supabase/live-helpers";
import type { DataRow, PageKey } from "@/types/dealership";

type DashboardProps = {
  onNavigate: (page: PageKey) => void;
  onExportInventory: () => void;
  onExportRows?: (page: PageKey, rows: DataRow[], filename?: string) => void;
  recentActivity: DataRow[];
  recentSales: DataRow[];
  inventoryRows: DataRow[];
  testDriveRequests: DataRow[];
  vehicles?: DataRow[];
  userName: string;
  vehicleCount: number;
  customerCount: number;
  staffCount: number;
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export default function Dashboard({
  onNavigate,
  onExportInventory,
  onExportRows,
  recentActivity,
  recentSales,
  inventoryRows,
  testDriveRequests,
  vehicles = [],
  userName,
  vehicleCount,
  customerCount,
  staffCount,
}: DashboardProps) {
  const [months, setMonths] = useState<3 | 6 | 12>(6);
  const [metric, setMetric] = useState<"revenue" | "deals">("revenue");
  const [useDrillSeries, setUseDrillSeries] = useState(false);
  const [timeSlice, setTimeSlice] = useState<TimeSlice>({});
  const [productSlice, setProductSlice] = useState<ProductSlice>({});
  const [inventorySlice, setInventorySlice] = useState<InventorySlice>({});

  const analytics = useMemo(
    () =>
      buildDashboardAnalytics({
        sales: recentSales,
        inventoryRows,
        testDriveRequests,
        vehicles,
        months,
        timeSlice,
        productSlice,
        inventorySlice,
        useDrillSeries,
      }),
    [
      recentSales,
      inventoryRows,
      testDriveRequests,
      vehicles,
      months,
      timeSlice,
      productSlice,
      inventorySlice,
      useDrillSeries,
    ],
  );

  const hasTimeSlice =
    timeSlice.year != null ||
    timeSlice.quarter != null ||
    timeSlice.month != null;
  const hasProductSlice = Boolean(
    productSlice.category || productSlice.model || productSlice.vehicle,
  );
  const hasInventorySlice = Boolean(
    inventorySlice.status || inventorySlice.model,
  );
  const hasActiveSlice = hasTimeSlice || hasProductSlice || hasInventorySlice;

  function rollUpActive() {
    if (hasTimeSlice) setTimeSlice(rollUpTimeSlice);
    else if (hasProductSlice) setProductSlice(rollUpProductSlice);
    else if (hasInventorySlice) setInventorySlice(rollUpInventorySlice);
  }

  function resetSlices() {
    setTimeSlice({});
    setProductSlice({});
    setInventorySlice({});
  }

  return (
    <div className="dashboard-content">
      <header className="dashboard-heading">
        <div className="dashboard-heading-copy">
          <span className="eyebrow">Dealership intelligence</span>
          <h1 suppressHydrationWarning>
            {greeting()}
            {userName ? `, ${userName}` : ""}
          </h1>
          <p>
            {analytics.completedCount} closed sales totaling{" "}
            {formatMoney(analytics.completedRevenue)} ·{" "}
            {analytics.testDrives.active} active test drives queued.
          </p>
        </div>
        <button
          className="button button-primary cta-pill"
          type="button"
          onClick={() => onNavigate("reports")}
        >
          <span>Full reports</span>
          <span className="cta-pill-icon" aria-hidden="true">
            ↗
          </span>
        </button>
      </header>

      <section
        className="dashboard-bento-kpis"
        aria-label="Key dealership metrics"
      >
        <div className="bezel-shell kpi-hero-shell">
          <article className="bezel-core kpi-hero">
            <div className="kpi-hero-top">
              <span className="kpi-eyebrow">Completed revenue</span>
              <span
                className={`delta-pill ${
                  analytics.revenueDeltaPct === null
                    ? "delta-neutral"
                    : analytics.revenueDeltaPct >= 0
                      ? "delta-positive"
                      : "delta-negative"
                }`}
              >
                {formatDeltaLabel(analytics.revenueDeltaPct)}
              </span>
            </div>
            <strong className="kpi-hero-value">
              {formatMoney(analytics.completedRevenue)}
            </strong>
            <div className="kpi-hero-bottom">
              <div className="kpi-hero-meta">
                <span>
                  Open pipeline: <b>{formatMoney(analytics.pipelineRevenue)}</b> (
                  {analytics.pipelineCount} active)
                </span>
                <small>{analytics.completedCount} completed transactions</small>
              </div>
              <div className="kpi-sparkbars" aria-hidden="true">
                {analytics.series.slice(-6).map((point, index) => (
                  <span
                    key={`${point.month}-${index}`}
                    style={{
                      height: `${Math.max(18, point.current)}%`,
                    }}
                  />
                ))}
              </div>
            </div>
          </article>
        </div>

        <div className="kpi-secondary-grid">
          <div className="bezel-shell">
            <article className="bezel-core dashboard-metric">
              <div className="metric-head">
                <span>Avg deal value</span>
                <span className="metric-glyph">
                  <NavigationIcon name="sales" />
                </span>
              </div>
              <strong>{formatMoney(analytics.avgDealValue)}</strong>
              <small>
                {analytics.conversionPct}% close rate across{" "}
                {analytics.totalSalesCount} deals
              </small>
            </article>
          </div>

          <div className="bezel-shell">
            <article className="bezel-core dashboard-metric">
              <div className="metric-head">
                <span>Unit allocation</span>
                <span className="metric-glyph">
                  <NavigationIcon name="inventory" />
                </span>
              </div>
              <strong>{analytics.inventory.utilizationPct}% reserved</strong>
              <small>
                {analytics.inventory.availableUnits} ready ·{" "}
                {analytics.inventory.reservedUnits} reserved
              </small>
            </article>
          </div>

          <div className="bezel-shell">
            <article className="bezel-core dashboard-metric">
              <div className="metric-head">
                <span>Test-drive queue</span>
                <span className="metric-glyph">
                  <NavigationIcon name="test-drives" />
                </span>
              </div>
              <strong>{analytics.testDrives.active} active</strong>
              <small>
                {analytics.testDrives.completed} completed ·{" "}
                {analytics.testDrives.reschedule} reschedule
              </small>
            </article>
          </div>
        </div>
      </section>

      <BiBreadcrumbs
        groups={[
          {
            title: "Time",
            steps: timeCrumbs(timeSlice, (next) => {
              setUseDrillSeries(true);
              setTimeSlice(next);
            }),
          },
          {
            title: "Product",
            steps: productCrumbs(productSlice, setProductSlice),
          },
          {
            title: "Inventory",
            steps: inventoryCrumbs(inventorySlice, setInventorySlice),
          },
        ]}
        hasActiveSlice={hasActiveSlice}
        onRollUp={rollUpActive}
        onReset={resetSlices}
        onExport={
          onExportRows
            ? () =>
                onExportRows(
                  "sales",
                  analytics.filteredSales,
                  "sales-slice.csv",
                )
            : undefined
        }
        exportLabel="Export slice"
      />

      <section
        className="dashboard-main-grid"
        aria-label="Sales and inventory analytics"
      >
        <SalesPerformanceChart
          analytics={analytics}
          months={months}
          onMonthsChange={setMonths}
          metric={metric}
          onMetricChange={setMetric}
          useDrillSeries={useDrillSeries}
          onToggleDrillSeries={(enabled) => {
            setUseDrillSeries(enabled);
            if (!enabled) setTimeSlice({});
          }}
          timeSlice={timeSlice}
          onDrillTime={(next) => {
            setUseDrillSeries(true);
            setTimeSlice(next);
          }}
          onRollUpTime={() => setTimeSlice(rollUpTimeSlice)}
        />

        <div className="bezel-shell">
          <article className="bezel-core admin-panel inventory-status">
            <div className="admin-panel-heading">
              <div>
                <h2>Inventory health</h2>
                <p>
                  {inventorySlice.model
                    ? `Filtered to ${inventorySlice.model}`
                    : inventorySlice.status
                      ? `Status: ${inventorySlice.status}`
                      : "Click a model to drill down"}
                </p>
              </div>
              <div className="panel-heading-actions">
                {hasInventorySlice && (
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => setInventorySlice(rollUpInventorySlice)}
                  >
                    ↑ Roll up
                  </button>
                )}
                <button
                  className="text-link"
                  type="button"
                  onClick={() => onNavigate("units")}
                >
                  Manage ↗
                </button>
              </div>
            </div>

            <div className="inventory-total">
              <div>
                <strong>{analytics.inventory.totalUnits}</strong>
                <span>Total units</span>
              </div>
              {analytics.catalog.total > 0 && (
                <span className="inventory-catalog-pill">
                  {analytics.catalog.available} ready ·{" "}
                  {analytics.catalog.inService} service
                </span>
              )}
            </div>

            <div className="utilization-meter">
              <div className="utilization-track" aria-hidden="true">
                <span
                  className="utilization-available"
                  style={{
                    width: `${
                      analytics.inventory.totalUnits
                        ? (analytics.inventory.availableUnits /
                            analytics.inventory.totalUnits) *
                          100
                        : 0
                    }%`,
                  }}
                />
                <span
                  className="utilization-reserved"
                  style={{
                    width: `${
                      analytics.inventory.totalUnits
                        ? (analytics.inventory.reservedUnits /
                            analytics.inventory.totalUnits) *
                          100
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="utilization-legend">
                <span>
                  <i className="dot-available" />
                  Available ({analytics.inventory.availableUnits})
                </span>
                <span>
                  <i className="dot-reserved" />
                  Reserved ({analytics.inventory.reservedUnits})
                </span>
                {(analytics.inventory.lowStockCount > 0 ||
                  analytics.inventory.onOrderCount > 0) && (
                  <span className="utilization-alert">
                    {analytics.inventory.lowStockCount} low ·{" "}
                    {analytics.inventory.onOrderCount} on order
                  </span>
                )}
              </div>
            </div>

            <ModelStockList
              models={analytics.inventory.models}
              onSelectModel={(model) => {
                const match = analytics.inventory.models.find(
                  (item) => item.model === model,
                );
                setInventorySlice((cur) =>
                  cur.model === model
                    ? {}
                    : { status: cur.status ?? match?.status, model },
                );
              }}
            />
          </article>
        </div>
      </section>

      <section
        className="dashboard-analytics-secondary"
        aria-label="Pipeline and model revenue"
      >
        <DealPipelineCard
          pipeline={analytics.pipeline}
          onAction={() => onNavigate("sales")}
          actionLabel="Transactions ↗"
        />
        <TopModelsCard
          topModels={analytics.topModels}
          breakdown={analytics.productBreakdown}
          productSlice={productSlice}
          onDrillProduct={setProductSlice}
          onRollUpProduct={() => setProductSlice(rollUpProductSlice)}
          onAction={() => onNavigate("vehicles")}
          actionLabel="Catalog ↗"
        />
      </section>

      <div className="bezel-shell">
        <section
          className="bezel-core dashboard-quick-actions"
          aria-label="Quick actions"
        >
          <div>
            <h2>Quick actions</h2>
            <p>Jump straight to common dealership tasks</p>
          </div>
          <div className="quick-action-pills">
            <button type="button" onClick={() => onNavigate("vehicles")}>
              <NavigationIcon name="vehicles" />
              <span>Add vehicle</span>
              <i className="pill-arrow" aria-hidden="true">
                ↗
              </i>
            </button>
            <button type="button" onClick={() => onNavigate("customers")}>
              <NavigationIcon name="customers" />
              <span>Add customer</span>
              <i className="pill-arrow" aria-hidden="true">
                ↗
              </i>
            </button>
            <button type="button" onClick={() => onNavigate("sales")}>
              <NavigationIcon name="sales" />
              <span>Record a sale</span>
              <i className="pill-arrow" aria-hidden="true">
                ↗
              </i>
            </button>
            <button type="button" onClick={() => onNavigate("test-drives")}>
              <NavigationIcon name="test-drives" />
              <span>Schedule drive</span>
              <i className="pill-arrow" aria-hidden="true">
                ↗
              </i>
            </button>
            <button type="button" onClick={onExportInventory}>
              <NavigationIcon name="inventory" />
              <span>Export CSV</span>
              <i className="pill-arrow" aria-hidden="true">
                ↓
              </i>
            </button>
          </div>
        </section>
      </div>

      <section
        className="dashboard-lower-grid"
        aria-label="Recent dealership activity"
      >
        <div className="bezel-shell">
          <article className="bezel-core admin-panel recent-sales">
            <div className="admin-panel-heading">
              <div>
                <h2>Recent sales</h2>
                <p>Latest dealership transactions</p>
              </div>
              <button
                className="text-link"
                type="button"
                onClick={() => onNavigate("sales")}
              >
                View all ↗
              </button>
            </div>
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Vehicle</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.filteredSales.slice(0, 4).map((sale) => (
                    <tr key={sale.id}>
                      <td>{sale.customer || "—"}</td>
                      <td>{sale.vehicle || "—"}</td>
                      <td className="tabular-cell">{sale.amount || "—"}</td>
                      <td>
                        <span
                          className={`status-badge ${statusClass(sale.status ?? "")}`}
                        >
                          {sale.status || "Pending"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {analytics.filteredSales.length === 0 && (
                    <tr>
                      <td className="dashboard-empty" colSpan={4}>
                        No matching sales recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <div className="bezel-shell">
          <article className="bezel-core admin-panel recent-activity">
            <div className="admin-panel-heading">
              <div>
                <h2>Recent activity</h2>
                <p>Latest updates across your team</p>
              </div>
              <button
                className="text-link"
                type="button"
                onClick={() => onNavigate("activity")}
              >
                View all ↗
              </button>
            </div>
            <div className="dashboard-activity-list">
              {recentActivity.slice(0, 4).map((item) => (
                <div className="dashboard-activity-row" key={item.id}>
                  <span className="activity-dot" aria-hidden="true" />
                  <div>
                    <strong>{item.action}</strong>
                    <span>
                      {item.user} · {item.area}
                    </span>
                  </div>
                  <time>{item.date === "Today" ? item.time : item.date}</time>
                </div>
              ))}
              {recentActivity.length === 0 && (
                <p className="dashboard-empty">No activity recorded yet.</p>
              )}
            </div>
            <div className="operations-strip">
              <span>{vehicleCount} vehicles</span>
              <span>{customerCount} customers</span>
              <span>{staffCount} staff</span>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
