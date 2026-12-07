import { useMemo, useState } from "react";
import {
  DealPipelineCard,
  InventoryHierarchyCard,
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
import {
  buildDashboardAnalytics,
  filterInventoryBySlice,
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

export default function Reports({
  onNavigate,
  onExportRows,
  salesRows,
  customerCount,
  vehicleCount,
  inventoryRows = [],
  vehicles = [],
}: {
  onNavigate: (page: PageKey) => void;
  onExportRows?: (page: PageKey, rows: DataRow[], filename?: string) => void;
  salesRows: DataRow[];
  customerCount: number;
  vehicleCount: number;
  inventoryRows?: DataRow[];
  vehicles?: DataRow[];
}) {
  const [reportType, setReportType] = useState<"sales" | "inventory">("sales");
  const [months, setMonths] = useState<3 | 6 | 12>(6);
  const [metric, setMetric] = useState<"revenue" | "deals">("revenue");
  const [useDrillSeries, setUseDrillSeries] = useState(false);
  const [timeSlice, setTimeSlice] = useState<TimeSlice>({});
  const [productSlice, setProductSlice] = useState<ProductSlice>({});
  const [inventorySlice, setInventorySlice] = useState<InventorySlice>({});

  const analytics = useMemo(
    () =>
      buildDashboardAnalytics({
        sales: salesRows,
        inventoryRows,
        testDriveRequests: [],
        vehicles,
        months,
        timeSlice,
        productSlice,
        inventorySlice,
        useDrillSeries,
      }),
    [
      salesRows,
      inventoryRows,
      vehicles,
      months,
      timeSlice,
      productSlice,
      inventorySlice,
      useDrillSeries,
    ],
  );

  const scopedInventory = useMemo(
    () => filterInventoryBySlice(inventoryRows, vehicles, inventorySlice),
    [inventoryRows, vehicles, inventorySlice],
  );

  const catalogStatuses = ["Available", "Reserved", "In service", "Sold"].map(
    (status) => ({
      status,
      count: scopedInventory.vehicles.filter((v) => v.status === status).length,
    }),
  );

  const hasSalesSlice =
    timeSlice.year != null ||
    timeSlice.quarter != null ||
    timeSlice.month != null ||
    Boolean(productSlice.category || productSlice.model || productSlice.vehicle);
  const hasInventorySlice = Boolean(
    inventorySlice.status || inventorySlice.model,
  );

  return (
    <div className="reports-content">
      <div className="bezel-shell">
        <section
          className="bezel-core report-controls"
          aria-label="Report filters"
        >
          <div className="report-control-group">
            <span>Report view</span>
            <div
              className="segmented-control"
              role="group"
              aria-label="Report type"
            >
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
              <div
                className="segmented-control"
                role="group"
                aria-label="Reporting period"
              >
                {([3, 6, 12] as const).map((windowMonths) => (
                  <button
                    key={windowMonths}
                    type="button"
                    className={
                      !useDrillSeries && months === windowMonths
                        ? "is-active"
                        : ""
                    }
                    onClick={() => {
                      setUseDrillSeries(false);
                      setTimeSlice({});
                      setMonths(windowMonths);
                    }}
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
            ]}
            hasActiveSlice={hasSalesSlice}
            onRollUp={() => {
              if (
                timeSlice.year != null ||
                timeSlice.quarter != null ||
                timeSlice.month != null
              ) {
                setTimeSlice(rollUpTimeSlice);
              } else {
                setProductSlice(rollUpProductSlice);
              }
            }}
            onReset={() => {
              setTimeSlice({});
              setProductSlice({});
            }}
            onExport={
              onExportRows
                ? () =>
                    onExportRows(
                      "sales",
                      analytics.filteredSales,
                      "sales-report-slice.csv",
                    )
                : undefined
            }
            exportLabel="Export slice"
          />
          <section
            className="report-summary-grid"
            aria-label="Sales report summary"
          >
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

            <TopModelsCard
              topModels={analytics.topModels}
              breakdown={analytics.productBreakdown}
              productSlice={productSlice}
              onDrillProduct={setProductSlice}
              onRollUpProduct={() => setProductSlice(rollUpProductSlice)}
              title="Sales by model"
              subtitle="Revenue share across non-cancelled deals"
              className="report-models"
            />
          </section>

          <div className="bezel-shell">
            <section className="bezel-core admin-panel report-data-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Sales data</h2>
                  <p>
                    {analytics.filteredSales.length} matching{" "}
                    {analytics.filteredSales.length === 1 ? "record" : "records"}
                  </p>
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
                    {analytics.filteredSales.slice(0, 8).map((sale) => (
                      <tr key={sale.id}>
                        <td>{sale.reference || "—"}</td>
                        <td>{sale.customer || "—"}</td>
                        <td>{sale.vehicle || "—"}</td>
                        <td>{sale.date || "—"}</td>
                        <td>
                          <span
                            className={`status-badge ${statusClass(sale.status ?? "")}`}
                          >
                            {sale.status || "Pending"}
                          </span>
                        </td>
                        <td className="tabular-cell">{sale.amount || "—"}</td>
                      </tr>
                    ))}
                    {analytics.filteredSales.length === 0 && (
                      <tr>
                        <td className="dashboard-empty" colSpan={6}>
                          No matching sales data is available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="report-footer-grid">
            <DealPipelineCard
              pipeline={analytics.pipeline}
              subtitle="Transaction status breakdown"
            />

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
                  <strong>{analytics.filteredSales.length}</strong>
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
          <BiBreadcrumbs
            groups={[
              {
                title: "Inventory",
                steps: inventoryCrumbs(inventorySlice, setInventorySlice),
              },
            ]}
            hasActiveSlice={hasInventorySlice}
            onRollUp={() => setInventorySlice(rollUpInventorySlice)}
            onReset={() => setInventorySlice({})}
            onExport={
              onExportRows
                ? () =>
                    onExportRows(
                      "units",
                      scopedInventory.inventoryRows,
                      "inventory-report-slice.csv",
                    )
                : undefined
            }
            exportLabel="Export slice"
          />
          <section
            className="report-summary-grid"
            aria-label="Inventory report summary"
          >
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
            <InventoryHierarchyCard
              rows={analytics.inventoryBreakdown}
              slice={inventorySlice}
              onDrill={setInventorySlice}
              onRollUp={() => setInventorySlice(rollUpInventorySlice)}
            />

            <div className="bezel-shell">
              <article className="bezel-core admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Model stock allocation</h2>
                    <p>Click a model to focus · available vs reserved units</p>
                  </div>
                </div>
                <div style={{ marginTop: 18 }}>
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
                </div>
              </article>
            </div>
          </section>

          <section className="report-main-grid">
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

            <div className="bezel-shell">
              <section className="bezel-core admin-panel report-data-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Units inventory</h2>
                    <p>
                      {scopedInventory.inventoryRows.length} matching stock{" "}
                      {scopedInventory.inventoryRows.length === 1
                        ? "line"
                        : "lines"}
                    </p>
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
                      {scopedInventory.inventoryRows.map((row) => (
                        <tr key={row.id}>
                          <td>{row.model || "—"}</td>
                          <td>{row.year || "—"}</td>
                          <td className="tabular-cell">
                            {row.available || "0"}
                          </td>
                          <td className="tabular-cell">
                            {row.reserved || "0"}
                          </td>
                          <td>
                            <span
                              className={`status-badge ${statusClass(row.status ?? "")}`}
                            >
                              {row.status || "In stock"}
                            </span>
                          </td>
                          <td>{row.updated || "—"}</td>
                        </tr>
                      ))}
                      {scopedInventory.inventoryRows.length === 0 && (
                        <tr>
                          <td className="dashboard-empty" colSpan={6}>
                            No matching inventory records are available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
