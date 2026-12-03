import { useMemo, useState } from "react";
import type { DataRow, PageKey } from "../../_lib/dealership";
import { formatMoney } from "../../_lib/format";
import { buildDashboardAnalytics } from "../../_lib/sales-series";
import SalesPerformanceChart, { formatDeltaLabel } from "./SalesPerformanceChart";

export default function Reports({
  onNavigate,
  salesRows,
  customerCount,
  vehicleCount,
  inventoryRows = [],
  vehicles = [],
}: {
  onNavigate: (page: PageKey) => void;
  salesRows: DataRow[];
  customerCount: number;
  vehicleCount: number;
  inventoryRows?: DataRow[];
  vehicles?: DataRow[];
}) {
  const [reportType, setReportType] = useState<"sales" | "inventory">("sales");
  const [months, setMonths] = useState<3 | 6 | 12>(6);
  const [metric, setMetric] = useState<"revenue" | "deals">("revenue");

  const analytics = useMemo(
    () =>
      buildDashboardAnalytics({
        sales: salesRows,
        inventoryRows,
        testDriveRequests: [],
        vehicles,
        months,
      }),
    [salesRows, inventoryRows, vehicles, months],
  );

  const maxModelTotal = Math.max(
    1,
    ...analytics.inventory.models.map((m) => m.total),
  );
  const catalogStatuses = ["Available", "Reserved", "In service", "Sold"].map(
    (status) => ({
      status,
      count: vehicles.filter((v) => v.status === status).length,
    }),
  );

  return (
    <div className="reports-content">
      <div className="bezel-shell">
        <section className="bezel-core report-controls" aria-label="Report filters">
          <div className="report-control-group">
            <span>Report view</span>
            <div className="segmented-control" role="group" aria-label="Report type">
              <button
                type="button"
                className={reportType === "sales" ? "is-active" : ""}
                onClick={() => setReportType("sales")}
              >
                Sales performance
              </button>
              <button
                type="button"
                className={reportType === "inventory" ? "is-active" : ""}
                onClick={() => setReportType("inventory")}
              >
                Inventory overview
              </button>
            </div>
          </div>

          {reportType === "sales" && (
            <div className="report-control-group">
              <span>Reporting period</span>
              <div className="segmented-control" role="group" aria-label="Reporting period">
                {([3, 6, 12] as const).map((windowMonths) => (
                  <button
                    key={windowMonths}
                    type="button"
                    className={months === windowMonths ? "is-active" : ""}
                    onClick={() => setMonths(windowMonths)}
                  >
                    Last {windowMonths}M
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            className="button button-primary cta-pill"
            type="button"
            onClick={() =>
              onNavigate(reportType === "sales" ? "sales" : "units")
            }
          >
            <span>
              {reportType === "sales" ? "View sales data" : "Manage inventory"}
            </span>
            <span className="cta-pill-icon" aria-hidden="true">
              ↗
            </span>
          </button>
        </section>
      </div>

      {reportType === "sales" ? (
        <>
          <section className="report-summary-grid" aria-label="Sales report summary">
            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <div className="report-card-head">
                  <span>Completed revenue</span>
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
                <strong>{formatMoney(analytics.completedRevenue)}</strong>
                <small>{analytics.completedCount} completed transactions</small>
              </article>
            </div>

            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Average sale</span>
                <strong>{formatMoney(analytics.avgDealValue)}</strong>
                <small>{analytics.conversionPct}% close rate across deals</small>
              </article>
            </div>

            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Active pipeline</span>
                <strong>{formatMoney(analytics.pipelineRevenue)}</strong>
                <small>{analytics.pipelineCount} deals in progress</small>
              </article>
            </div>

            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Workspace coverage</span>
                <strong>{customerCount + vehicleCount}</strong>
                <small>
                  {customerCount} customers · {vehicleCount} vehicles
                </small>
              </article>
            </div>
          </section>

          <section className="report-main-grid">
            <SalesPerformanceChart
              analytics={analytics}
              months={months}
              onMonthsChange={setMonths}
              metric={metric}
              onMetricChange={setMetric}
            />

            <div className="bezel-shell">
              <article className="bezel-core admin-panel report-models">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Sales by model</h2>
                    <p>Revenue share across non-cancelled deals</p>
                  </div>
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
                  {analytics.topModels.length === 0 && (
                    <p className="dashboard-empty">No sales data is available.</p>
                  )}
                </div>
              </article>
            </div>
          </section>

          <div className="bezel-shell">
            <section className="bezel-core admin-panel report-data-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Sales data</h2>
                  <p>Recent transaction records</p>
                </div>
                <button
                  className="text-link"
                  type="button"
                  onClick={() => onNavigate("sales")}
                >
                  View all transactions ↗
                </button>
              </div>
              <div className="dashboard-table-wrap">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Customer</th>
                      <th>Vehicle</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesRows.slice(0, 5).map((sale) => (
                      <tr key={sale.id}>
                        <td>{sale.reference || "—"}</td>
                        <td>{sale.customer || "—"}</td>
                        <td>{sale.vehicle || "—"}</td>
                        <td>{sale.date || "—"}</td>
                        <td>
                          <span className="status-badge report-status">
                            {sale.status || "Pending"}
                          </span>
                        </td>
                        <td className="tabular-cell">{sale.amount || "—"}</td>
                      </tr>
                    ))}
                    {salesRows.length === 0 && (
                      <tr>
                        <td className="dashboard-empty" colSpan={6}>
                          No sales data is available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="report-footer-grid">
            <div className="bezel-shell">
              <article className="bezel-core admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Deal pipeline</h2>
                    <p>Transaction status breakdown</p>
                  </div>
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
              <article className="bezel-core admin-panel report-period-summary">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Report summary</h2>
                    <p>Current dataset totals</p>
                  </div>
                </div>
                <div className="report-summary-row">
                  <span>Transactions</span>
                  <strong>{salesRows.length}</strong>
                </div>
                <div className="report-summary-row">
                  <span>Average completed sale</span>
                  <strong>{formatMoney(analytics.avgDealValue)}</strong>
                </div>
                <div className="report-summary-row">
                  <span>Completed transactions</span>
                  <strong>{analytics.completedCount}</strong>
                </div>
                <div className="report-summary-row">
                  <span>Last {months}M closed revenue</span>
                  <strong>{formatMoney(analytics.periodRevenue)}</strong>
                </div>
              </article>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="report-summary-grid" aria-label="Inventory report summary">
            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Total fleet units</span>
                <strong>{analytics.inventory.totalUnits}</strong>
                <small>{analytics.inventory.models.length} model lines</small>
              </article>
            </div>

            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Available units</span>
                <strong>{analytics.inventory.availableUnits}</strong>
                <small>Ready for allocation or delivery</small>
              </article>
            </div>

            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Reserved allocation</span>
                <strong>{analytics.inventory.utilizationPct}%</strong>
                <small>{analytics.inventory.reservedUnits} units reserved</small>
              </article>
            </div>

            <div className="bezel-shell">
              <article className="bezel-core report-summary-card">
                <span>Stock alerts</span>
                <strong>
                  {analytics.inventory.lowStockCount +
                    analytics.inventory.onOrderCount}
                </strong>
                <small>
                  {analytics.inventory.lowStockCount} low stock ·{" "}
                  {analytics.inventory.onOrderCount} on order
                </small>
              </article>
            </div>
          </section>

          <section className="report-main-grid">
            <div className="bezel-shell">
              <article className="bezel-core admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Model stock allocation</h2>
                    <p>Available vs reserved units by model</p>
                  </div>
                </div>
                <div className="vehicle-snapshot-list" style={{ marginTop: 18 }}>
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

            <div className="bezel-shell">
              <article className="bezel-core admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Catalog readiness</h2>
                    <p>Vehicle status distribution</p>
                  </div>
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => onNavigate("vehicles")}
                  >
                    Catalog ↗
                  </button>
                </div>
                <div className="report-summary-list">
                  {catalogStatuses.map((item) => (
                    <div className="report-summary-row" key={item.status}>
                      <span>{item.status}</span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </section>

          <div className="bezel-shell">
            <section className="bezel-core admin-panel report-data-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Units inventory</h2>
                  <p>Stock levels across dealership models</p>
                </div>
                <button
                  className="text-link"
                  type="button"
                  onClick={() => onNavigate("units")}
                >
                  Open inventory ↗
                </button>
              </div>
              <div className="dashboard-table-wrap">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Year</th>
                      <th>Available</th>
                      <th>Reserved</th>
                      <th>Status</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventoryRows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.model || "—"}</td>
                        <td>{row.year || "—"}</td>
                        <td className="tabular-cell">{row.available || "0"}</td>
                        <td className="tabular-cell">{row.reserved || "0"}</td>
                        <td>
                          <span className="status-badge report-status">
                            {row.status || "In stock"}
                          </span>
                        </td>
                        <td>{row.updated || "—"}</td>
                      </tr>
                    ))}
                    {inventoryRows.length === 0 && (
                      <tr>
                        <td className="dashboard-empty" colSpan={6}>
                          No inventory records are available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
