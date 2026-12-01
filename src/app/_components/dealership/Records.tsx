import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { DataRow, PageConfig, PageKey } from "../../_lib/dealership";
import NavigationIcon from "./NavigationIcon";
import { formatMoney } from "../../_lib/format";
import { csvToRecords, validateCsvFile } from "../../_lib/dealership-csv";

export function RecordSummary({ config, rows }: { config: PageConfig; rows: DataRow[] }) {
  if (!config.summaryStats?.length) return null;

  return (
    <section className="record-summary-grid" aria-label={`${config.title} summary`}>
      {config.summaryStats.map((stat) => (
        <article className="record-summary-card" key={stat.label}>
          <div className="record-summary-icon"><NavigationIcon name={stat.icon} /></div>
          <span>{stat.label}</span>
          <strong>{stat.value ?? summaryValue(config, stat.label, rows)}</strong>
          <small>{stat.note}</small>
        </article>
      ))}
    </section>
  );
}

function summaryValue(config: PageConfig, label: string, rows: DataRow[]) {
  const countStatus = (status: string) =>
    rows.filter((row) => row[config.statusKey ?? "status"]?.toLowerCase() === status.toLowerCase()).length;

  if (config.title === "Vehicles") {
    if (label === "Total vehicles") return String(rows.length);
    return String(countStatus(label));
  }
  if (config.title === "Units inventory") {
    if (label === "Total units") return String(rows.reduce((total, row) => total + numericValue(row.available) + numericValue(row.reserved), 0));
    if (label === "Available units") return String(rows.reduce((total, row) => total + numericValue(row.available), 0));
    if (label === "Reserved units") return String(rows.reduce((total, row) => total + numericValue(row.reserved), 0));
    return String(countStatus(label));
  }
  if (config.title === "Customers") {
    if (label === "Total customers") return String(rows.length);
    return String(countStatus(label));
  }
  if (config.title === "Sales & transactions") {
    const completed = rows.filter((row) => row.status?.toLowerCase() === "completed");
    const revenue = completed.reduce((total, row) => total + numericValue(row.amount), 0);
    if (label === "Total revenue") return formatMoney(revenue);
    if (label === "Completed sales") return String(completed.length);
    if (label === "Pending transactions") {
      return String(rows.filter((row) => ["pending", "processing"].includes(row.status?.toLowerCase() ?? "")).length);
    }
    return formatMoney(completed.length ? Math.round(revenue / completed.length) : 0);
  }
  if (config.title === "Staff & access") {
    if (label === "Total staff") return String(rows.length);
    if (label === "Active") return String(countStatus("Active"));
    if (label === "Roles") return String(new Set(rows.map((row) => row.role).filter(Boolean)).size);
    return String(countStatus("Invited"));
  }
  if (config.title === "Activity monitor") {
    if (label === "Total activities") return String(rows.length);
    if (label === "Today") return String(rows.filter((row) => row.date === "Today").length);
    if (label === "Active users") return String(new Set(rows.map((row) => row.user).filter(Boolean)).size);
    return String(countStatus("Review needed"));
  }
  if (config.title === "Test drives") {
    if (label === "Total test drives") return String(rows.length);
    return String(countStatus(label));
  }
  return String(rows.length);
}

export function RecordInsights({
  page,
  rows,
  activityRows,
}: {
  page: PageKey;
  rows: DataRow[];
  activityRows: DataRow[];
}) {
  if (page === "units") {
    const available = rows.reduce((total, row) => total + numericValue(row.available), 0);
    const reserved = rows.reduce((total, row) => total + numericValue(row.reserved), 0);
    const lowStock = rows.filter((row) => row.status?.toLowerCase() === "low stock").length;

    return (
      <section className="record-insights-grid" aria-label="Inventory summaries">
        <article className="admin-panel insight-panel">
          <div className="admin-panel-heading"><div><h2>Inventory health</h2><p>Totals from the listed units</p></div></div>
          <div className="insight-stat-list">
            <div><span>Available units</span><strong>{available}</strong></div>
            <div><span>Reserved units</span><strong>{reserved}</strong></div>
            <div><span>Models marked low stock</span><strong>{lowStock}</strong></div>
          </div>
        </article>
        <article className="admin-panel insight-panel">
          <div className="admin-panel-heading"><div><h2>Recent stock updates</h2><p>Latest changes in the inventory list</p></div></div>
          <div className="insight-row-list">
            {rows.slice(0, 4).map((row) => (
              <div key={row.id}><strong>{row.model}</strong><span>{row.updated}</span></div>
            ))}
            {!rows.length && <p className="dashboard-empty">No inventory records are available.</p>}
          </div>
        </article>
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
        <article className="admin-panel insight-panel">
          <div className="admin-panel-heading"><div><h2>Access by role</h2><p>Roles represented in the staff directory</p></div></div>
          <div className="insight-row-list">
            {Object.entries(roleCounts).slice(0, 4).map(([role, count]) => (
              <div key={role}><strong>{role}</strong><span>{count} {count === 1 ? "member" : "members"}</span></div>
            ))}
            {!Object.keys(roleCounts).length && <p className="dashboard-empty">No staff roles are available.</p>}
          </div>
        </article>
        <article className="admin-panel insight-panel">
          <div className="admin-panel-heading"><div><h2>Recent staff activity</h2><p>Latest changes across the workspace</p></div></div>
          <div className="insight-row-list">
            {activityRows.filter((item) => item.area?.toLowerCase().includes("staff")).slice(0, 4).map((item) => (
              <div key={item.id}><strong>{item.action}</strong><span>{item.date} · {item.user}</span></div>
            ))}
            {!activityRows.some((item) => item.area?.toLowerCase().includes("staff")) && (
              <p className="dashboard-empty">No staff activity is available.</p>
            )}
          </div>
        </article>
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
        <article className="admin-panel insight-panel">
          <div className="admin-panel-heading"><div><h2>Activity by area</h2><p>Recorded updates by workspace section</p></div></div>
          <div className="insight-row-list">
            {Object.entries(areaCounts).map(([area, count]) => (
              <div key={area}><strong>{area}</strong><span>{count} {count === 1 ? "update" : "updates"}</span></div>
            ))}
            {!Object.keys(areaCounts).length && <p className="dashboard-empty">No activity records are available.</p>}
          </div>
        </article>
        <article className="admin-panel insight-panel">
          <div className="admin-panel-heading"><div><h2>Latest activity</h2><p>Most recent workspace updates</p></div></div>
          <div className="insight-row-list">
            {rows.slice(0, 4).map((row) => (
              <div key={row.id}><strong>{row.action}</strong><span>{row.user} · {row.date} {row.time}</span></div>
            ))}
            {!rows.length && <p className="dashboard-empty">No activity records are available.</p>}
          </div>
        </article>
      </section>
    );
  }

  return null;
}

function numericValue(value = "") {
  return Number(value.replace(/[^\d.-]/g, "")) || 0;
}

export function RecordTable({
  config,
  rows,
  onEdit,
  selectedIds,
  onToggleRow,
  onToggleAll,
  readOnly = false,
}: {
  config: PageConfig;
  rows: DataRow[];
  onEdit: (row: DataRow) => void;
  selectedIds?: Set<string>;
  onToggleRow?: (id: string) => void;
  onToggleAll?: () => void;
  readOnly?: boolean;
}) {
  const selectable = Boolean(selectedIds && onToggleRow && onToggleAll);
  const allSelected = Boolean(rows.length && rows.every((row) => selectedIds?.has(row.id)));

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {selectable && (
              <th className="selection-cell">
                <input
                  type="checkbox"
                  aria-label="Select all records on this page"
                  checked={allSelected}
                  onChange={onToggleAll}
                />
              </th>
            )}
            {config.columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
            {!readOnly && <th className="action-heading"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={row.archivedAt ? "archived-row" : ""}
              onClick={readOnly ? undefined : () => onEdit(row)}
              tabIndex={readOnly ? undefined : 0}
              onKeyDown={readOnly ? undefined : (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onEdit(row);
                }
              }}
            >
              {selectable && (
                <td className="selection-cell">
                  <input
                    type="checkbox"
                    aria-label={`Select ${row[config.columns[0]?.key ?? "id"] || "record"}`}
                    checked={selectedIds?.has(row.id) ?? false}
                    onClick={(event) => event.stopPropagation()}
                    onChange={() => onToggleRow?.(row.id)}
                  />
                </td>
              )}
              {config.columns.map((column, index) => (
                <td key={column.key}>
                  {column.key === config.statusKey ? (
                    <span className={`status-badge ${statusClass(row[column.key] ?? "")}`}>
                      {row[column.key] || "Not set"}
                    </span>
                  ) : index === 0 ? (
                    <>
                      <span className="primary-cell">{row[column.key] || "Not set"}</span>
                      {row.archivedAt && <span className="archived-tag">Archived</span>}
                    </>
                  ) : (
                    <span className={index === 1 ? "secondary-cell" : ""}>
                      {row[column.key] || "—"}
                    </span>
                  )}
                </td>
              ))}
              {!readOnly && (
                <td className="row-action">
                  <button
                    className="row-edit"
                    onClick={(event) => {
                      event.stopPropagation();
                      onEdit(row);
                    }}
                  >
                    Edit
                  </button>
                  <span aria-hidden="true">→</span>
                </td>
              )}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td className="empty-table" colSpan={config.columns.length + (readOnly ? 0 : 1) + (selectable ? 1 : 0)}>
                <strong>No matching records</strong>
                <span>Try changing your search or status filter.</span>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function CsvImportDialog({
  config,
  onClose,
  onImport,
}: {
  config: PageConfig;
  onClose: () => void;
  onImport: (rows: DataRow[]) => Promise<void>;
}) {
  const [records, setRecords] = useState<DataRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFile(file?: File) {
    setRecords(null);
    setError("");
    if (!file) return;
    try {
      validateCsvFile(file);
      setRecords(csvToRecords(await file.text(), config));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read this CSV file.");
    }
  }

  async function submit() {
    if (!records) return;
    setBusy(true);
    try {
      await onImport(records);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not import these records.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section className="dialog import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">CSV IMPORT</p>
            <h2 id="import-title">Import {config.title.toLowerCase()}</h2>
          </div>
          <button className="icon-button dialog-close" onClick={onClose} aria-label="Close dialog" disabled={busy}>×</button>
        </div>
        <p className="import-help">Choose a CSV exported from this page. Imports are limited to 500 records per file.</p>
        <label className="import-file">
          <span>Choose CSV file</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              void handleFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {records && (
          <div className="import-preview" role="status">
            <strong>{records.length} records ready to import</strong>
            <span>Preview: {records.slice(0, 3).map((row) => row[config.columns[0]?.key ?? ""] || "Unnamed").join(", ")}</span>
          </div>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button button-outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="button button-primary" onClick={() => void submit()} disabled={!records || busy}>
            {busy ? "Importing…" : "Import records"}
          </button>
        </div>
      </section>
    </div>
  );
}

function statusClass(status: string) {
  const value = status.toLowerCase();
  if (["available", "active", "completed", "confirmed", "complete", "in stock"].includes(value)) {
    return "status-positive";
  }
  if (["reserved", "processing", "scheduled", "invited", "low stock"].includes(value)) {
    return "status-pending";
  }
  if (["sold", "suspended", "cancelled", "review needed", "reschedule"].includes(value)) {
    return "status-muted";
  }
  if (value === "new") return "status-blue";
  if (value === "follow-up") return "status-orange";
  return "status-neutral";
}

export function RecordDialog({
  config,
  row,
  onClose,
  onSave,
}: {
  config: PageConfig;
  row: DataRow | null;
  onClose: () => void;
  onSave: (values: Record<string, string>, status: string) => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(config.fields.map((field) => [field.key, row?.[field.key] ?? ""])),
  );
  const [status, setStatus] = useState(row?.[config.statusKey ?? ""] ?? config.statuses?.[0] ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>("input, select, button")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (config.fields.some((field) => !values[field.key]?.trim())) {
      setError("Complete each field before saving.");
      return;
    }
    onSave(values, status);
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">{row ? "RECORD DETAILS" : "NEW RECORD"}</p>
            <h2 id="dialog-title">{row ? "Edit record" : config.actionLabel}</h2>
          </div>
          <button className="icon-button dialog-close" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="dialog-fields">
            {config.fields.map((field) => (
              <label className="form-field" key={field.key}>
                <span>{field.label}</span>
                <input
                  value={values[field.key] ?? ""}
                  placeholder={field.placeholder}
                  onChange={(event) => {
                    setValues({ ...values, [field.key]: event.target.value });
                  }}
                />
              </label>
            ))}
            {config.statuses && (
              <label className="form-field">
                <span>Status</span>
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                  {config.statuses.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
            )}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="button button-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button button-primary">
              {row ? "Save changes" : "Create record"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
