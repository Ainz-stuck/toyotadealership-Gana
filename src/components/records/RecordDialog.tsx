import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { validateFields } from "@/lib/supabase/live-helpers";
import type { DataRow, PageConfig } from "@/types/dealership";

export default function RecordDialog({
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
  onSave: (
    values: Record<string, string>,
    status: string,
  ) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      config.fields.map((field) => {
        // New records start required dates at today so staff only type a date when it differs.
        const today =
          !row && field.type === "date" && field.required !== false
            ? new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
            : "";
        const val = row?.[field.key] ?? field.options?.[0] ?? today;
        return [field.key, val === "—" ? "" : val];
      }),
    ),
  );
  const [status, setStatus] = useState(
    row?.[config.statusKey ?? ""] ?? config.statuses?.[0] ?? "",
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeRef = useRef(onClose);
  const submittingRef = useRef(submitting);

  useEffect(() => {
    closeRef.current = onClose;
    submittingRef.current = submitting;
  }, [onClose, submitting]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogRef.current
      ?.querySelector<HTMLElement>("input, select, button")
      ?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submittingRef.current) closeRef.current();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, []);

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
              <h2 id="dialog-title">
                {row ? "Edit record" : config.actionLabel}
              </h2>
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
                  {field.options?.length ? (
                    <select
                      value={values[field.key] ?? field.options[0]}
                      disabled={submitting}
                      onChange={(event) => {
                        setValues({ ...values, [field.key]: event.target.value });
                        if (error) setError("");
                      }}
                    >
                      {field.options.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={
                        field.type === "date" ? "text" : (field.type ?? "text")
                      }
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
                  )}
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
                    {config.statuses.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div
              className={`dialog-actions${row ? " dialog-actions-split" : ""}`}
            >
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
                    <span className="dialog-delete-note">
                      {deleteBlockedReason}
                    </span>
                  ) : null}
                </div>
              )}
              <div className="dialog-submit-group">
                <button
                  type="button"
                  className="button button-outline"
                  onClick={onClose}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary cta-pill"
                  disabled={submitting}
                >
                  <span>
                    {submitting
                      ? "Saving..."
                      : row
                        ? "Save changes"
                        : "Create record"}
                  </span>
                  <span className="cta-pill-icon" aria-hidden="true">
                    ↗
                  </span>
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
