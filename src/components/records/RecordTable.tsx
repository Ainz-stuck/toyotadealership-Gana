import { useState } from "react";
import { statusClass } from "@/lib/supabase/live-helpers";
import type { DataRow, PageConfig } from "@/types/dealership";

export default function RecordTable({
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
              <th className="action-heading">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const deletable =
              !readOnly && Boolean(onDelete) && (canDelete?.(row) ?? true);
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
                      <span
                        className={`status-badge ${statusClass(row[column.key] ?? "")}`}
                      >
                        {row[column.key] || "Not set"}
                      </span>
                    ) : index === 0 ? (
                      <span className="primary-cell">
                        {row[column.key] || "Not set"}
                      </span>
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
              <td
                className="empty-table"
                colSpan={config.columns.length + (readOnly ? 0 : 1)}
              >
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
