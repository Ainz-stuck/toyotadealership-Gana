import { useState } from "react";
import type { DataRow, PageKey } from "../../_lib/dealership";
import { salesBars } from "../../_lib/dealership";

const comparisonBars = [48, 64, 54, 72, 66, 92];

export default function Reports({
  onNavigate,
  salesRows,
  customerCount,
  vehicleCount,
}: {
  onNavigate: (page: PageKey) => void;
  salesRows: DataRow[];
  customerCount: number;
  vehicleCount: number;
}) {
  const [period, setPeriod] = useState("Last 6 months");
  const completedSales = salesRows.filter((sale) => sale.status === "Completed");
  const revenue = completedSales.reduce((total, sale) => total + amountValue(sale.amount), 0);
  const averageSale = completedSales.length ? Math.round(revenue / completedSales.length) : 0;
  const modelTotals = salesRows.reduce<Record<string, number>>((totals, sale) => {
    const model = sale.vehicle?.split(" ")[0] || "Other";
    totals[model] = (totals[model] ?? 0) + 1;
    return totals;
  }, {});
  const topModels = Object.entries(modelTotals).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const maxModelSales = Math.max(1, ...topModels.map(([, count]) => count));
  const selectedMonths = period === "Last 3 months" ? salesBars.slice(-3) : salesBars;
  const selectedComparison = period === "Last 3 months" ? comparisonBars.slice(-3) : comparisonBars;

  return (
    <div className="reports-content">
      <section className="report-controls" aria-label="Report filters">
        <div>
          <label htmlFor="report-type">Report type</label>
          <select
            id="report-type"
            value="Sales performance"
            onChange={(event) => {
              if (event.target.value === "Inventory overview") onNavigate("units");
            }}
          >
            <option>Sales performance</option>
            <option>Inventory overview</option>
          </select>
        </div>
        <div>
          <label htmlFor="report-period">Reporting period</label>
          <select id="report-period" value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option>Last 6 months</option><option>Last 3 months</option>
          </select>
        </div>
        <button className="button button-primary" onClick={() => onNavigate("sales")}>View sales data</button>
      </section>

      <section className="report-summary-grid" aria-label="Report summary">
        <article className="report-summary-card"><span>Completed sales</span><strong>{completedSales.length}</strong><small>From listed transactions</small></article>
        <article className="report-summary-card"><span>Revenue</span><strong>{formatMoney(revenue)}</strong><small>Completed transactions</small></article>
        <article className="report-summary-card"><span>Customers</span><strong>{customerCount}</strong><small>Customer records loaded</small></article>
        <article className="report-summary-card"><span>Vehicles</span><strong>{vehicleCount}</strong><small>Vehicle records loaded</small></article>
      </section>

      <section className="report-main-grid">
        <article className="admin-panel report-performance">
          <div className="admin-panel-heading">
            <div><h2>Sales performance</h2><p>Monthly comparison</p></div>
            <div className="sales-chart-legend">
              <span><i className="legend-current" /> Sales</span>
              <span><i className="legend-previous" /> Previous period</span>
            </div>
          </div>
          <div className="report-comparison-chart" role="img" aria-label="Monthly sales comparison">
            {selectedMonths.map((bar, index) => (
              <div className="report-comparison-month" key={bar.month}>
                <div className="report-comparison-bars">
                  <i className="sales-bar-previous" style={{ height: `${selectedComparison[index]}%` }} />
                  <i className="sales-bar-current" style={{ height: `${bar.value}%` }} />
                </div>
                <span>{bar.month}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="admin-panel report-models">
          <div className="admin-panel-heading">
            <div><h2>Sales by model</h2><p>Units in listed transactions</p></div>
          </div>
          <div className="report-model-list">
            {topModels.map(([model, count]) => (
              <div className="report-model-row" key={model}>
                <span>{model}</span>
                <div className="snapshot-track" aria-hidden="true"><i style={{ width: `${(count / maxModelSales) * 100}%` }} /></div>
                <strong>{count}</strong>
              </div>
            ))}
            {topModels.length === 0 && <p className="dashboard-empty">No sales data is available.</p>}
          </div>
        </article>
      </section>

      <section className="admin-panel report-data-panel">
        <div className="admin-panel-heading">
          <div><h2>Sales data</h2><p>Recent transaction records</p></div>
          <button className="text-link" onClick={() => onNavigate("sales")}>View all transactions</button>
        </div>
        <div className="dashboard-table-wrap">
          <table className="dashboard-table">
            <thead><tr><th>Reference</th><th>Customer</th><th>Vehicle</th><th>Date</th><th>Status</th><th>Amount</th></tr></thead>
            <tbody>
              {salesRows.slice(0, 5).map((sale) => (
                <tr key={sale.id}>
                  <td>{sale.reference || "—"}</td><td>{sale.customer || "—"}</td><td>{sale.vehicle || "—"}</td>
                  <td>{sale.date || "—"}</td><td><span className="report-status">{sale.status || "Pending"}</span></td><td>{sale.amount || "—"}</td>
                </tr>
              ))}
              {salesRows.length === 0 && <tr><td className="dashboard-empty" colSpan={6}>No sales data is available.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="report-footer-grid">
        <article className="admin-panel report-model-summary">
          <div className="admin-panel-heading"><div><h2>Model summary</h2><p>Vehicle sales represented in the current data</p></div></div>
          {topModels.map(([model, count]) => <div className="report-summary-row" key={model}><span>{model}</span><strong>{count} {count === 1 ? "sale" : "sales"}</strong></div>)}
          {!topModels.length && <p className="dashboard-empty">No model data is available.</p>}
        </article>
        <article className="admin-panel report-period-summary">
          <div className="admin-panel-heading"><div><h2>Report summary</h2><p>Current dataset totals</p></div></div>
          <div className="report-summary-row"><span>Transactions</span><strong>{salesRows.length}</strong></div>
          <div className="report-summary-row"><span>Average completed sale</span><strong>{formatMoney(averageSale)}</strong></div>
          <div className="report-summary-row"><span>Completed transactions</span><strong>{completedSales.length}</strong></div>
        </article>
      </section>
    </div>
  );
}

function amountValue(value = "") {
  return Number(value.replace(/[^\d.]/g, "")) || 0;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}
