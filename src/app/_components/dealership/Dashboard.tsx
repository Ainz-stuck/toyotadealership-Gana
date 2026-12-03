import { useMemo, useState } from "react";
import type { DataRow, PageKey } from "../../_lib/dealership";
import { formatCompactMoney, formatMoney } from "../../_lib/format";
import { buildDashboardAnalytics } from "../../_lib/sales-series";
import NavigationIcon from "./NavigationIcon";

type DashboardProps = {
  onNavigate: (page: PageKey) => void;
  onExportInventory: () => void;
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

function formatDelta(delta: number | null) {
  if (delta === null) return "Baseline period";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta}% vs prior`;
}

export default function Dashboard({
  onNavigate,
  onExportInventory,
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
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const analytics = useMemo(
    () =>
      buildDashboardAnalytics({
        sales: recentSales,
        inventoryRows,
        testDriveRequests,
        vehicles,
        months,
      }),
    [recentSales, inventoryRows, testDriveRequests, vehicles, months],
  );

  const chartMax = useMemo(() => {
    const values = analytics.series.flatMap((p) =>
      metric === "revenue"
        ? [p.currentRevenue, p.previousRevenue]
        : [p.currentDeals, p.previousDeals],
    );
    return Math.max(metric === "revenue" ? 1 : 4, ...values);
  }, [analytics.series, metric]);

  const yTicks = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
      const value = Math.round(chartMax * ratio);
      return metric === "revenue" ? formatCompactMoney(value) : String(value);
    });
  }, [chartMax, metric]);

  const activeDelta =
    metric === "revenue" ? analytics.revenueDeltaPct : analytics.dealsDeltaPct;
  const activePoint =
    hoveredIndex !== null ? analytics.series[hoveredIndex] ?? null : null;
  const maxModelTotal = Math.max(
    1,
    ...analytics.inventory.models.map((m) => m.total),
  );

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

      <section className="dashboard-bento-kpis" aria-label="Key dealership metrics">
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
                {formatDelta(analytics.revenueDeltaPct)}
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
                {analytics.series.slice(-6).map((point) => (
                  <span
                    key={point.month}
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

      <section className="dashboard-main-grid" aria-label="Sales and inventory analytics">
        <div className="bezel-shell">
          <article className="bezel-core admin-panel sales-performance">
            <div className="admin-panel-heading sales-panel-header">
              <div>
                <div className="panel-title-row">
                  <h2>Sales performance</h2>
                  <span
                    className={`delta-pill ${
                      activeDelta === null
                        ? "delta-neutral"
                        : activeDelta >= 0
                          ? "delta-positive"
                          : "delta-negative"
                    }`}
                  >
                    {formatDelta(activeDelta)}
                  </span>
                </div>
                <p>
                  {metric === "revenue"
                    ? `${formatMoney(analytics.periodRevenue)} closed`
                    : `${analytics.periodDeals} completed deals`}{" "}
                  over the last {months} months vs prior {months} months
                </p>
              </div>
              <div className="chart-toolbar">
                <div className="segmented-control" role="group" aria-label="Chart metric">
                  <button
                    type="button"
                    className={metric === "revenue" ? "is-active" : ""}
                    onClick={() => setMetric("revenue")}
                  >
                    Revenue
                  </button>
                  <button
                    type="button"
                    className={metric === "deals" ? "is-active" : ""}
                    onClick={() => setMetric("deals")}
                  >
                    Deals
                  </button>
                </div>
                <div className="segmented-control" role="group" aria-label="Chart period">
                  {([3, 6, 12] as const).map((windowMonths) => (
                    <button
                      key={windowMonths}
                      type="button"
                      className={months === windowMonths ? "is-active" : ""}
                      onClick={() => {
                        setMonths(windowMonths);
                        setHoveredIndex(null);
                      }}
                    >
                      {windowMonths}M
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sales-chart-subbar">
              <div className="sales-chart-legend">
                <span>
                  <i className="legend-current" /> Current period
                </span>
                <span>
                  <i className="legend-previous" /> Prior period
                </span>
              </div>
              <div className="chart-readout" aria-live="polite">
                {activePoint ? (
                  <>
                    <strong>{activePoint.month}</strong>
                    <span>
                      Current:{" "}
                      {metric === "revenue"
                        ? formatMoney(activePoint.currentRevenue)
                        : `${activePoint.currentDeals} deals`}
                    </span>
                    <span>
                      Prior:{" "}
                      {metric === "revenue"
                        ? formatMoney(activePoint.previousRevenue)
                        : `${activePoint.previousDeals} deals`}
                    </span>
                  </>
                ) : (
                  <span>Hover or focus any month for breakdown</span>
                )}
              </div>
            </div>

            <div
              className="sales-chart"
              role="img"
              aria-label={`Monthly ${metric} comparison for the last ${months} months`}
            >
              <div className="sales-chart-grid" aria-hidden="true">
                {yTicks.map((tick, index) => (
                  <span key={`${tick}-${index}`}>{tick}</span>
                ))}
              </div>
              <div
                className="sales-chart-columns"
                style={{
                  gridTemplateColumns: `repeat(${months}, minmax(0, 1fr))`,
                }}
              >
                {analytics.series.map((point, index) => {
                  const curVal =
                    metric === "revenue"
                      ? point.currentRevenue
                      : point.currentDeals;
                  const prevVal =
                    metric === "revenue"
                      ? point.previousRevenue
                      : point.previousDeals;
                  const curHeight = chartMax ? (curVal / chartMax) * 100 : 0;
                  const prevHeight = chartMax ? (prevVal / chartMax) * 100 : 0;
                  const isFocused = hoveredIndex === index;

                  return (
                    <div
                      key={`${point.month}-${index}`}
                      className={`sales-chart-month ${isFocused ? "is-hovered" : ""}`}
                      tabIndex={0}
                      onMouseEnter={() => setHoveredIndex(index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onFocus={() => setHoveredIndex(index)}
                      onBlur={() => setHoveredIndex(null)}
                      aria-label={`${point.month}: current ${formatMoney(point.currentRevenue)} (${point.currentDeals} deals), prior ${formatMoney(point.previousRevenue)} (${point.previousDeals} deals)`}
                    >
                      {isFocused && (
                        <div
                          className={`chart-tooltip ${
                            index === 0
                              ? "align-left"
                              : index === analytics.series.length - 1
                                ? "align-right"
                                : ""
                          }`}
                          role="status"
                        >
                          <strong>{point.month}</strong>
                          <div>
                            <span>Current</span>
                            <b>
                              {formatMoney(point.currentRevenue)} ·{" "}
                              {point.currentDeals}
                            </b>
                          </div>
                          <div>
                            <span>Prior</span>
                            <b>
                              {formatMoney(point.previousRevenue)} ·{" "}
                              {point.previousDeals}
                            </b>
                          </div>
                        </div>
                      )}
                      <div className="sales-bar-pair">
                        <span
                          className="sales-bar sales-bar-previous"
                          style={{ height: `${prevHeight}%` }}
                        />
                        <span
                          className="sales-bar sales-bar-current"
                          style={{ height: `${curHeight}%` }}
                        />
                      </div>
                      <span className="sales-month-label">{point.month}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </article>
        </div>

        <div className="bezel-shell">
          <article className="bezel-core admin-panel inventory-status">
            <div className="admin-panel-heading">
              <div>
                <h2>Inventory health</h2>
                <p>Available vs reserved allocation</p>
              </div>
              <button
                className="text-link"
                type="button"
                onClick={() => onNavigate("units")}
              >
                Manage ↗
              </button>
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

            <div className="vehicle-snapshot-list">
              {analytics.inventory.models.map((item) => (
                <div className="vehicle-snapshot-row" key={item.id}>
                  <div className="snapshot-model-label">
                    <span>{item.model}</span>
                    {item.year && <small>{item.year}</small>}
                  </div>
                  <div className="snapshot-track stacked" aria-hidden="true">
                    <i
                      className="bar-available"
                      style={{
                        width: `${(item.available / maxModelTotal) * 100}%`,
                      }}
                    />
                    <i
                      className="bar-reserved"
                      style={{
                        width: `${(item.reserved / maxModelTotal) * 100}%`,
                      }}
                    />
                  </div>
                  <strong>
                    {item.available}/{item.total}
                  </strong>
                </div>
              ))}
              {!analytics.inventory.models.length && (
                <p className="dashboard-empty">
                  No inventory records are available.
                </p>
              )}
            </div>
          </article>
        </div>
      </section>

      <section className="dashboard-analytics-secondary" aria-label="Pipeline and model revenue">
        <div className="bezel-shell">
          <article className="bezel-core admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Deal pipeline</h2>
                <p>Status mix by volume and share</p>
              </div>
              <button
                className="text-link"
                type="button"
                onClick={() => onNavigate("sales")}
              >
                Transactions ↗
              </button>
            </div>
            <div className="pipeline-list">
              {analytics.pipeline.map((bucket) => (
                <div className="pipeline-row" key={bucket.status}>
                  <div className="pipeline-row-head">
                    <span className={`pipeline-dot tone-${bucket.tone}`} />
                    <strong>{bucket.status}</strong>
                    <span className="pipeline-count">
                      {bucket.count} ({bucket.sharePct}%)
                    </span>
                    <b className="pipeline-amount">
                      {formatMoney(bucket.revenue)}
                    </b>
                  </div>
                  <div className="snapshot-track" aria-hidden="true">
                    <i
                      className={`pipeline-fill tone-${bucket.tone}`}
                      style={{ width: `${bucket.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>

        <div className="bezel-shell">
          <article className="bezel-core admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Top models by revenue</h2>
                <p>Share of non-cancelled vehicle sales</p>
              </div>
              <button
                className="text-link"
                type="button"
                onClick={() => onNavigate("vehicles")}
              >
                Catalog ↗
              </button>
            </div>
            <div className="model-revenue-list">
              {analytics.topModels.map((item) => (
                <div className="model-revenue-row" key={item.model}>
                  <div className="model-revenue-meta">
                    <strong>{item.model}</strong>
                    <small>
                      {item.deals} {item.deals === 1 ? "deal" : "deals"} ·{" "}
                      {item.sharePct}%
                    </small>
                  </div>
                  <div className="snapshot-track" aria-hidden="true">
                    <i style={{ width: `${item.sharePct}%` }} />
                  </div>
                  <b className="model-revenue-value">
                    {formatMoney(item.revenue)}
                  </b>
                </div>
              ))}
              {!analytics.topModels.length && (
                <p className="dashboard-empty">No sales data is available.</p>
              )}
            </div>
          </article>
        </div>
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

      <section className="dashboard-lower-grid" aria-label="Recent dealership activity">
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
                  {recentSales.slice(0, 4).map((sale) => (
                    <tr key={sale.id}>
                      <td>{sale.customer || "—"}</td>
                      <td>{sale.vehicle || "—"}</td>
                      <td className="tabular-cell">{sale.amount || "—"}</td>
                      <td>
                        <span
                          className={`status-badge ${dashboardStatus(sale.status)}`}
                        >
                          {sale.status || "Pending"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recentSales.length === 0 && (
                    <tr>
                      <td className="dashboard-empty" colSpan={4}>
                        No sales recorded yet.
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

function dashboardStatus(status = "") {
  const value = status.toLowerCase();
  if (value === "completed") return "status-positive";
  if (value === "processing" || value === "pending") return "status-pending";
  return "status-neutral";
}
