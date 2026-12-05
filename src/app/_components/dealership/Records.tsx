import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { DataRow, Field, PageConfig, PageKey } from "../../_lib/dealership";
import { formatMoney, parseAmount } from "../../_lib/format";
import { statusClass } from "../../_lib/live-helpers";
import NavigationIcon from "./NavigationIcon";

export function RecordSummary({ config, rows }: { config: PageConfig; rows: DataRow[] }) {
  if (!config.summaryStats?.length) return null;

  return (
    <section className="record-summary-grid" aria-label={`${config.title} summary`}>
      {config.summaryStats.map((stat) => (
        <div className="bezel-shell" key={stat.label}>
          <article className="bezel-core record-summary-card">
            <div className="record-summary-icon">
              <NavigationIcon name={stat.icon} />
            </div>
            <span>{stat.label}</span>
            <strong>{stat.value ?? summaryValue(config, stat.label, rows)}</strong>
            <small>{stat.note}</small>
          </article>
        </div>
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
    if (label === "Total units") return String(rows.reduce((total, row) => total + parseAmount(row.available) + parseAmount(row.reserved), 0));
    if (label === "Available units") return String(rows.reduce((total, row) => total + parseAmount(row.available), 0));
    if (label === "Reserved units") return String(rows.reduce((total, row) => total + parseAmount(row.reserved), 0));
    return String(countStatus(label));
  }
  if (config.title === "Customers") {
    if (label === "Total customers") return String(rows.length);
    return String(countStatus(label));
  }
  if (config.title === "Sales & transactions") {
    const completed = rows.filter((row) => row.status?.toLowerCase() === "completed");
    const revenue = completed.reduce((total, row) => total + parseAmount(row.amount), 0);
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
    const available = rows.reduce((total, row) => total + parseAmount(row.available), 0);
    const reserved = rows.reduce((total, row) => total + parseAmount(row.reserved), 0);
    const lowStock = rows.filter((row) => row.status?.toLowerCase() === "low stock").length;

    return (
      <section className="record-insights-grid" aria-label="Inventory summaries">
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading"><div><h2>Inventory health</h2><p>Totals from the listed units</p></div></div>
            <div className="insight-stat-list">
              <div><span>Available units</span><strong>{available}</strong></div>
              <div><span>Reserved units</span><strong>{reserved}</strong></div>
              <div><span>Models marked low stock</span><strong>{lowStock}</strong></div>
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading"><div><h2>Recent stock updates</h2><p>Latest changes in the inventory list</p></div></div>
            <div className="insight-row-list">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id}><strong>{row.model}</strong><span>{row.updated}</span></div>
              ))}
              {!rows.length && <p className="dashboard-empty">No inventory records are available.</p>}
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
            <div className="admin-panel-heading"><div><h2>Access by role</h2><p>Roles represented in the staff directory</p></div></div>
            <div className="insight-row-list">
              {Object.entries(roleCounts).slice(0, 4).map(([role, count]) => (
                <div key={role}><strong>{role}</strong><span>{count} {count === 1 ? "member" : "members"}</span></div>
              ))}
              {!Object.keys(roleCounts).length && <p className="dashboard-empty">No staff roles are available.</p>}
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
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
            <div className="admin-panel-heading"><div><h2>Activity by area</h2><p>Recorded updates by workspace section</p></div></div>
            <div className="insight-row-list">
              {Object.entries(areaCounts).map(([area, count]) => (
                <div key={area}><strong>{area}</strong><span>{count} {count === 1 ? "update" : "updates"}</span></div>
              ))}
              {!Object.keys(areaCounts).length && <p className="dashboard-empty">No activity records are available.</p>}
            </div>
          </article>
        </div>
        <div className="bezel-shell">
          <article className="bezel-core admin-panel insight-panel">
            <div className="admin-panel-heading"><div><h2>Latest activity</h2><p>Most recent workspace updates</p></div></div>
            <div className="insight-row-list">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id}><strong>{row.action}</strong><span>{row.user} · {row.date} {row.time}</span></div>
              ))}
              {!rows.length && <p className="dashboard-empty">No activity records are available.</p>}
            </div>
          </article>
        </div>
      </section>
    );
  }

  return null;
}

export function RecordTable({
  config,
  rows,
  readOnly = false,
  canDelete,
  onEdit,
  onDelete,
}: {
  config: PageConfig;
  rows: DataRow[];
  readOnly?: boolean;
  canDelete?: (row: DataRow) => boolean;
  onEdit: (row: DataRow) => void;
  onDelete?: (row: DataRow) => void | Promise<void>;
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function confirmRowDelete(row: DataRow) {
    if (!onDelete || deletingId) return;
    setDeletingId(row.id);
    try {
      await onDelete(row);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {config.columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
            {!readOnly && (
              <th className="action-heading"><span className="sr-only">Actions</span></th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const deletable = !readOnly && Boolean(onDelete) && (canDelete?.(row) ?? true);
            const confirming = confirmDeleteId === row.id;
            const deleting = deletingId === row.id;

            return (
              <tr
                key={row.id}
                onClick={readOnly ? undefined : () => onEdit(row)}
                tabIndex={readOnly ? undefined : 0}
                onKeyDown={
                  readOnly
                    ? undefined
                    : (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onEdit(row);
                        }
                      }
                }
              >
                {config.columns.map((column, index) => (
                  <td key={column.key}>
                    {column.key === config.statusKey ? (
                      <span className={`status-badge ${statusClass(row[column.key] ?? "")}`}>
                        {row[column.key] || "Not set"}
                      </span>
                    ) : index === 0 ? (
                      <span className="primary-cell">{row[column.key] || "Not set"}</span>
                    ) : (
                      <span className={index === 1 ? "secondary-cell" : ""}>
                        {row[column.key] || "—"}
                      </span>
                    )}
                  </td>
                ))}
                {!readOnly && (
                  <td
                    className="row-action"
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <div className="row-action-group">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            className="row-delete-confirm"
                            disabled={deleting}
                            onClick={() => void confirmRowDelete(row)}
                          >
                            {deleting ? "Deleting..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            className="row-edit-pill"
                            disabled={deleting}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="row-edit row-edit-pill"
                            onClick={() => onEdit(row)}
                          >
                            <span>Edit</span>
                            <span aria-hidden="true">↗</span>
                          </button>
                          {deletable && (
                            <button
                              type="button"
                              className="row-edit row-delete-pill"
                              aria-label={`Delete ${row[config.columns[0]?.key ?? ""] || "record"}`}
                              onClick={() => setConfirmDeleteId(row.id)}
                            >
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td className="empty-table" colSpan={config.columns.length + (readOnly ? 0 : 1)}>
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

function validateFields(fields: Field[], values: Record<string, string>) {
  for (const field of fields) {
    const raw = (values[field.key] ?? "").trim();
    if (field.required !== false && !raw) {
      return "Complete all required fields before saving.";
    }
    if (!raw) continue;
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      return `Enter a valid ${field.label.toLowerCase()}.`;
    }
    if (field.type === "number") {
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        return `${field.label} must be a valid number.`;
      }
      if (field.min !== undefined && value < field.min) {
        return `${field.label} must be at least ${field.min}.`;
      }
      if (field.max !== undefined && value > field.max) {
        return `${field.label} must be at most ${field.max}.`;
      }
    }
    if (field.key === "price" || field.key === "amount") {
      const cleaned = raw.replace(/[^0-9.-]/g, "");
      const value = Number(cleaned);
      if (!/\d/.test(cleaned) || !Number.isFinite(value) || value < 0) {
        return `${field.label} must be a valid non-negative amount.`;
      }
    }
  }
  return "";
}

export function RecordDialog({
  config,
  row,
  canDelete = true,
  deleteBlockedReason,
  onClose,
  onSave,
  onDelete,
}: {
  config: PageConfig;
  row: DataRow | null;
  canDelete?: boolean;
  deleteBlockedReason?: string;
  onClose: () => void;
  onSave: (values: Record<string, string>, status: string) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      config.fields.map((field) => {
        const val = row?.[field.key] ?? "";
        return [field.key, val === "—" ? "" : val];
      }),
    ),
  );
  const [status, setStatus] = useState(row?.[config.statusKey ?? ""] ?? config.statuses?.[0] ?? "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>("input, select, button")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose, submitting]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const validationError = validateFields(config.fields, values);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await onSave(values, status);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!onDelete || submitting) return;
    setSubmitting(true);
    try {
      await onDelete();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bezel-shell dialog-bezel">
        <section
          ref={dialogRef}
          className="bezel-core dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
          aria-busy={submitting}
        >
          <div className="dialog-heading">
            <div>
              <p className="eyebrow">{row ? "Record details" : "New record"}</p>
              <h2 id="dialog-title">{row ? "Edit record" : config.actionLabel}</h2>
            </div>
            <button
              type="button"
              className="icon-button dialog-close"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close dialog"
            >
              ×
            </button>
          </div>
          <form onSubmit={submit}>
            <div className="dialog-fields">
              {config.fields.map((field) => (
                <label className="form-field" key={field.key}>
                  <span>{field.label}</span>
                  <input
                    type={field.type ?? "text"}
                    min={field.min}
                    max={field.max}
                    value={values[field.key] ?? ""}
                    placeholder={field.placeholder}
                    disabled={submitting}
                    onChange={(event) => {
                      setValues({ ...values, [field.key]: event.target.value });
                      if (error) setError("");
                    }}
                  />
                </label>
              ))}
              {config.statuses && (
                <label className="form-field">
                  <span>Status</span>
                  <select
                    value={status}
                    disabled={submitting}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    {config.statuses.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
              )}
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className={`dialog-actions${row ? " dialog-actions-split" : ""}`}>
              {row && (
                <div className="dialog-delete-group">
                  {onDelete && canDelete ? (
                    confirmDelete ? (
                      <>
                        <button
                          type="button"
                          className="button button-danger"
                          disabled={submitting}
                          onClick={() => void handleDelete()}
                        >
                          {submitting ? "Deleting..." : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          className="button button-outline"
                          disabled={submitting}
                          onClick={() => setConfirmDelete(false)}
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="button button-outline button-danger-outline"
                        disabled={submitting}
                        onClick={() => setConfirmDelete(true)}
                      >
                        Delete record
                      </button>
                    )
                  ) : deleteBlockedReason ? (
                    <span className="dialog-delete-note">{deleteBlockedReason}</span>
                  ) : null}
                </div>
              )}
              <div className="dialog-submit-group">
                <button type="button" className="button button-outline" onClick={onClose} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary cta-pill" disabled={submitting}>
                  <span>{submitting ? "Saving..." : row ? "Save changes" : "Create record"}</span>
                  <span className="cta-pill-icon" aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
