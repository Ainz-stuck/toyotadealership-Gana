import { parseAmount } from "@/lib/config/format";
import type { DataRow, PageKey } from "@/types/dealership";

export default function RecordInsights({
  page,
  rows,
  activityRows,
}: {
  page: PageKey;
  rows: DataRow[];
  activityRows: DataRow[];
}) {
  if (page === "units") {
    const available = rows.reduce(
      (total, row) => total + parseAmount(row.available),
      0,
    );
    const reserved = rows.reduce(
      (total, row) => total + parseAmount(row.reserved),
      0,
    );
    const lowStock = rows.filter(
      (row) => row.status?.toLowerCase() === "low stock",
    ).length;

    return (
      <section className="record-insights-grid" aria-label="Inventory summaries">
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Inventory health</h2>
                <p>Totals from the listed units</p>
              </div>
            </div>
            <div className="insight-stat-list">
              <div>
                <span>Available units</span>
                <strong>{available}</strong>
              </div>
              <div>
                <span>Reserved units</span>
                <strong>{reserved}</strong>
              </div>
              <div>
                <span>Models marked low stock</span>
                <strong>{lowStock}</strong>
              </div>
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Recent stock updates</h2>
                <p>Latest changes in the inventory list</p>
              </div>
            </div>
            <div className="insight-row-list">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id}>
                  <strong>{row.model}</strong>
                  <span>{row.updated}</span>
                </div>
              ))}
              {!rows.length && (
                <p className="dashboard-empty">
                  No inventory records are available.
                </p>
              )}
            </div>
          </article>
        </div>
      </section>
    );
  }

  if (page === "staff") {
    const roleCounts = rows.reduce<Record<string, number>>((counts, row) => {
      const role = row.role || "Unassigned";
      counts[role] = (counts[role] ?? 0) + 1;
      return counts;
    }, {});

    return (
      <section className="record-insights-grid" aria-label="Staff summaries">
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Access by role</h2>
                <p>Roles represented in the staff directory</p>
              </div>
            </div>
            <div className="insight-row-list">
              {Object.entries(roleCounts)
                .slice(0, 4)
                .map(([role, count]) => (
                  <div key={role}>
                    <strong>{role}</strong>
                    <span>
                      {count} {count === 1 ? "member" : "members"}
                    </span>
                  </div>
                ))}
              {!Object.keys(roleCounts).length && (
                <p className="dashboard-empty">No staff roles are available.</p>
              )}
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Recent staff activity</h2>
                <p>Latest changes across the workspace</p>
              </div>
            </div>
            <div className="insight-row-list">
              {activityRows
                .filter((item) => item.area?.toLowerCase().includes("staff"))
                .slice(0, 4)
                .map((item) => (
                  <div key={item.id}>
                    <strong>{item.action}</strong>
                    <span>
                      {item.date} · {item.user}
                    </span>
                  </div>
                ))}
              {!activityRows.some((item) =>
                item.area?.toLowerCase().includes("staff"),
              ) && (
                <p className="dashboard-empty">
                  No staff activity is available.
                </p>
              )}
            </div>
          </article>
        </div>
      </section>
    );
  }

  if (page === "activity") {
    const areaCounts = rows.reduce<Record<string, number>>((counts, row) => {
      const area = row.area || "Other";
      counts[area] = (counts[area] ?? 0) + 1;
      return counts;
    }, {});

    return (
      <section className="record-insights-grid" aria-label="Activity summaries">
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Activity by area</h2>
                <p>Recorded updates by workspace section</p>
              </div>
            </div>
            <div className="insight-row-list">
              {Object.entries(areaCounts).map(([area, count]) => (
                <div key={area}>
                  <strong>{area}</strong>
                  <span>
                    {count} {count === 1 ? "update" : "updates"}
                  </span>
                </div>
              ))}
              {!Object.keys(areaCounts).length && (
                <p className="dashboard-empty">
                  No activity records are available.
                </p>
              )}
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Latest activity</h2>
                <p>Most recent workspace updates</p>
              </div>
            </div>
            <div className="insight-row-list">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id}>
                  <strong>{row.action}</strong>
                  <span>
                    {row.user} · {row.date} {row.time}
                  </span>
                </div>
              ))}
              {!rows.length && (
                <p className="dashboard-empty">
                  No activity records are available.
                </p>
              )}
            </div>
          </article>
        </div>
      </section>
    );
  }

  if (page === "inquiries-services") {
    const inquiryCount = rows.filter((row) => row.type === "Car inquiry").length;
    const serviceCount = rows.filter((row) => row.type === "Service & repair").length;
    const openCount = rows.filter(
      (row) => row.status?.toLowerCase() !== "completed",
    ).length;

    return (
      <section
        className="record-insights-grid"
        aria-label="Inquiries and service summaries"
      >
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Queue by category</h2>
                <p>Customer vehicle inquiries vs service jobs</p>
              </div>
            </div>
            <div className="insight-stat-list">
              <div>
                <span>Car inquiries</span>
                <strong>{inquiryCount}</strong>
              </div>
              <div>
                <span>Service &amp; repair requests</span>
                <strong>{serviceCount}</strong>
              </div>
              <div>
                <span>Open items requiring follow-up</span>
                <strong>{openCount}</strong>
              </div>
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Recent requests</h2>
                <p>Latest inquiries and repair updates</p>
              </div>
            </div>
            <div className="insight-row-list">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id}>
                  <strong>
                    {row.customer} · {row.vehicle}
                  </strong>
                  <span>
                    {row.type} · {row.status}
                  </span>
                </div>
              ))}
              {!rows.length && (
                <p className="dashboard-empty">
                  No inquiry or service records are available.
                </p>
              )}
            </div>
          </article>
        </div>
      </section>
    );
  }

  return null;
}
