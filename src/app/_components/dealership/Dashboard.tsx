import { useState } from "react";
import type { DataRow, PageKey } from "../../_lib/dealership";
import { salesBars } from "../../_lib/dealership";
import NavigationIcon from "./NavigationIcon";

type DashboardProps = {
  onNavigate: (page: PageKey) => void;
  onExportInventory: () => void;
  recentActivity: DataRow[];
  recentSales: DataRow[];
  inventoryRows: DataRow[];
  testDriveRequests: DataRow[];
};

const previousPeriod = [48, 64, 54, 72, 66, 92];

export default function Dashboard({
  onNavigate,
  onExportInventory,
  recentActivity,
  recentSales,
  inventoryRows,
  testDriveRequests,
}: DashboardProps) {
  const [salesPeriod, setSalesPeriod] = useState("Last 6 months");
  const selectedMonths = salesPeriod === "Last 3 months" ? salesBars.slice(-3) : salesBars;
  const selectedPrevious = salesPeriod === "Last 3 months" ? previousPeriod.slice(-3) : previousPeriod;
  const inventorySnapshot = inventoryRows.map((row) => ({
    model: row.model ?? "Model",
    units: numericValue(row.available) + numericValue(row.reserved),
  }));
  const inventoryTotal = inventorySnapshot.reduce((total, item) => total + item.units, 0);
  const salesSnapshot = recentSales.reduce<Record<string, number>>((totals, sale) => {
    const model = sale.vehicle?.split(" ")[0] || "Other";
    totals[model] = (totals[model] ?? 0) + 1;
    return totals;
  }, {});

  return (
    <div className="dashboard-content">
      <header className="dashboard-heading">
        <div>
          <h1>Good morning, Administrator</h1>
          <p>Here&apos;s an overview of your dealership today.</p>
        </div>
        <button className="button button-outline" onClick={() => onNavigate("reports")}>
          <NavigationIcon name="reports" />
          View reports
        </button>
      </header>

      <section className="dashboard-metrics" aria-label="Dealership overview">
        <article className="dashboard-metric">
          <span>Total vehicles</span>
          <strong>128</strong>
          <small>Across dealership inventory</small>
        </article>
        <article className="dashboard-metric">
          <span>Total customers</span>
          <strong>642</strong>
          <small>Customer records</small>
        </article>
        <article className="dashboard-metric">
          <span>Sales records</span>
          <strong>{recentSales.length}</strong>
          <small>Transactions in this dataset</small>
        </article>
        <article className="dashboard-metric">
          <span>Test drives</span>
          <strong>{testDriveRequests.length}</strong>
          <small>Bookings in this workspace</small>
        </article>
      </section>

      <section className="dashboard-main-grid" aria-label="Sales and inventory">
        <article className="admin-panel sales-performance">
          <div className="admin-panel-heading">
            <div>
              <h2>Sales performance</h2>
              <p>Monthly sales comparison</p>
            </div>
            <label className="select-control">
              <span className="sr-only">Sales chart period</span>
              <select value={salesPeriod} onChange={(event) => setSalesPeriod(event.target.value)}>
                <option>Last 6 months</option>
                <option>Last 3 months</option>
              </select>
            </label>
          </div>
          <div className="sales-chart-legend">
            <span><i className="legend-current" /> Sales</span>
            <span><i className="legend-previous" /> Previous period</span>
          </div>
          <div className="sales-chart" role="img" aria-label={`Sales comparison for the last ${selectedMonths.length} months`}>
            <div className="sales-chart-grid" aria-hidden="true">
              <span>100</span><span>75</span><span>50</span><span>25</span><span>0</span>
            </div>
            <div className="sales-chart-columns">
              {selectedMonths.map((month, index) => (
                <div className="sales-chart-month" key={month.month}>
                  <div className="sales-bar-pair">
                    <span className="sales-bar sales-bar-previous" style={{ height: `${selectedPrevious[index]}%` }} />
                    <span className="sales-bar sales-bar-current" style={{ height: `${month.value}%` }} />
                  </div>
                  <span>{month.month}</span>
                </div>
              ))}
            </div>
          </div>
        </article>

        <article className="admin-panel inventory-status">
          <div className="admin-panel-heading">
            <div>
              <h2>Inventory status</h2>
              <p>Vehicle allocation by model</p>
            </div>
            <button className="text-link" onClick={() => onNavigate("units")}>View inventory</button>
          </div>
          <div className="inventory-total">
            <strong>{inventoryTotal}</strong>
            <span>Total units</span>
          </div>
          <div className="vehicle-snapshot-list">
            {inventorySnapshot.map((item) => (
              <div className="vehicle-snapshot-row" key={item.model}>
                <span>{item.model}</span>
                <div className="snapshot-track" aria-hidden="true">
                  <i style={{ width: `${inventoryTotal ? (item.units / inventoryTotal) * 100 : 0}%` }} />
                </div>
                <strong>{item.units}</strong>
              </div>
            ))}
            {!inventorySnapshot.length && <p className="dashboard-empty">No inventory records are available.</p>}
          </div>
        </article>
      </section>

      <section className="dashboard-quick-actions" aria-label="Quick actions">
        <h2>Quick actions</h2>
        <div>
          <button onClick={() => onNavigate("vehicles")}><NavigationIcon name="vehicles" />Add vehicle</button>
          <button onClick={() => onNavigate("customers")}><NavigationIcon name="customers" />Add customer</button>
          <button onClick={() => onNavigate("sales")}><NavigationIcon name="sales" />Record a sale</button>
          <button onClick={() => onNavigate("test-drives")}><NavigationIcon name="test-drives" />Schedule test drive</button>
          <button onClick={onExportInventory}><NavigationIcon name="inventory" />Export inventory</button>
        </div>
      </section>

      <section className="dashboard-lower-grid" aria-label="Recent dealership activity">
        <article className="admin-panel recent-sales">
          <div className="admin-panel-heading">
            <div>
              <h2>Recent sales</h2>
              <p>Latest dealership transactions</p>
            </div>
            <button className="text-link" onClick={() => onNavigate("sales")}>View all</button>
          </div>
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead><tr><th>Customer</th><th>Vehicle</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {recentSales.slice(0, 4).map((sale) => (
                  <tr key={sale.id}>
                    <td>{sale.customer || "—"}</td>
                    <td>{sale.vehicle || "—"}</td>
                    <td>{sale.amount || "—"}</td>
                    <td><span className={`status-badge ${dashboardStatus(sale.status)}`}>{sale.status || "Pending"}</span></td>
                  </tr>
                ))}
                {recentSales.length === 0 && <tr><td className="dashboard-empty" colSpan={4}>No sales recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </article>

        <article className="admin-panel recent-activity">
          <div className="admin-panel-heading">
            <div>
              <h2>Recent activity</h2>
              <p>Latest updates from your team</p>
            </div>
            <button className="text-link" onClick={() => onNavigate("activity")}>View all</button>
          </div>
          <div className="dashboard-activity-list">
            {recentActivity.slice(0, 4).map((item) => (
              <div className="dashboard-activity-row" key={item.id}>
                <span className="activity-dot" aria-hidden="true" />
                <div><strong>{item.action}</strong><span>{item.user} · {item.area}</span></div>
                <time>{item.date === "Today" ? item.time : item.date}</time>
              </div>
            ))}
            {recentActivity.length === 0 && <p className="dashboard-empty">No activity recorded yet.</p>}
          </div>
        </article>
      </section>

      <section className="dashboard-bottom-grid" aria-label="Vehicle sales and operations">
        <article className="admin-panel vehicle-sales-snapshot">
          <div className="admin-panel-heading">
            <div>
              <h2>Vehicle sales snapshot</h2>
              <p>Inventory breakdown by model</p>
            </div>
            <button className="text-link" onClick={() => onNavigate("vehicles")}>View vehicles</button>
          </div>
          <div className="vehicle-sales-list">
            {Object.entries(salesSnapshot).slice(0, 4).map(([model, sales]) => (
              <div key={model}><span>{model}</span><strong>{sales}</strong></div>
            ))}
            {!Object.keys(salesSnapshot).length && <p className="dashboard-empty">No sales data is available.</p>}
          </div>
        </article>
        <article className="admin-panel operations-status">
          <div className="admin-panel-heading">
            <div>
              <h2>Dealership operational status</h2>
              <p>Workspace records and access</p>
            </div>
          </div>
          <div className="operations-list">
            <div><span>Vehicle catalog</span><strong><i />Operational</strong></div>
            <div><span>Customer records</span><strong><i />Operational</strong></div>
            <div><span>Transactions</span><strong><i />Operational</strong></div>
            <div><span>Staff access</span><strong><i />Operational</strong></div>
          </div>
        </article>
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

function numericValue(value = "") {
  return Number(value.replace(/[^\d.-]/g, "")) || 0;
}
