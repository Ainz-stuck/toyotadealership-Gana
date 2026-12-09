"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Login from "@/components/auth/Login";
import Dashboard from "@/components/dashboard/Dashboard";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import RecordDialog from "@/components/records/RecordDialog";
import RecordInsights from "@/components/records/RecordInsights";
import RecordSummary from "@/components/records/RecordSummary";
import RecordTable from "@/components/records/RecordTable";
import Reports from "@/components/reports/Reports";
import { pageConfig } from "@/lib/config/dealership-pages";
import { formatMoney, parseAmount } from "@/lib/config/format";
import {
  canReadPage,
  canWritePage,
  defaultPageForDepartment,
  DEMO_ROLE_TITLES,
  staffSelfEditError,
  type Department,
} from "@/lib/config/roles";
import {
  getRowsSnapshot,
  getServerRows,
  subscribeToRows,
  updateRows,
} from "@/lib/data/rows-store";
import {
  deleteRow,
  demoMode,
  isInquiriesTableMissing,
  live,
  refreshRows,
  restoreStaff,
  saveRow,
  signOutStaff,
} from "@/lib/supabase/client";
import {
  defaultStockNumber,
  syncCustomerPurchases,
  syncVehicleUnits,
  toIso,
} from "@/lib/supabase/live-helpers";
import type { Column, DataRow, PageKey } from "@/types/dealership";

const THEME_KEY = "toyota-admin-theme";
const themeListeners = new Set<() => void>();
let memoryTheme: "light" | "dark" = "light";

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeSnapshot(): "light" | "dark" {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return memoryTheme;
  }
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

function updateStoredTheme(next: "light" | "dark") {
  memoryTheme = next;
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    // Keep the in-memory theme if storage writes are blocked.
  }
  themeListeners.forEach((listener) => listener());
}

export default function AdminApp() {
  const [activePage, setActivePage] = useState<PageKey>("overview");
  const rows = useSyncExternalStore(
    subscribeToRows,
    getRowsSnapshot,
    getServerRows,
  );
  // Live (Supabase) mode requires a real staff sign-in; demo mode skips it.
  const [signedIn, setSignedIn] = useState(demoMode);
  const [ready, setReady] = useState(!live);
  const [userName, setUserName] = useState(demoMode ? "Dealer Administrator" : "");
  const [userRole, setUserRole] = useState(demoMode ? "Owner" : "");
  const [userDepartment, setUserDepartment] = useState<Department>("Management");
  const [userStaffId, setUserStaffId] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<DataRow | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const [notice, setNotice] = useState("");
  const [tablePage, setTablePage] = useState(1);
  const pageSize = 5;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!live) return;
    restoreStaff()
      .then((staff) => {
        if (staff) {
          setUserStaffId(staff.id ?? "");
          setUserName(staff.name);
          setUserRole(staff.role);
          setUserDepartment(staff.department);
          setActivePage(defaultPageForDepartment(staff.department));
          setSignedIn(true);
        }
      })
      .catch((error) => {
        console.error("Could not restore the staff session.", error);
        setRestoreError("Could not verify staff access. Please try again.");
      })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const effectivePage: PageKey = canReadPage(userDepartment, activePage)
    ? activePage
    : defaultPageForDepartment(userDepartment);
  const isReadOnlyPage = !canWritePage(userDepartment, effectivePage, live);
  const config = pageConfig[effectivePage];
  const currentRows = useMemo(
    () => rows[effectivePage] ?? [],
    [rows, effectivePage],
  );
  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return currentRows.filter((row) => {
      const matchesSearch =
        !query || Object.values(row).join(" ").toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "All statuses" ||
        !config?.statusKey ||
        row[config.statusKey] === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [currentRows, search, statusFilter, config]);
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const safePage = Math.min(tablePage, pageCount);
  const pageRows = visibleRows.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const firstVisibleRow =
    visibleRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const lastVisibleRow = Math.min(safePage * pageSize, visibleRows.length);
  const profileName = userName;
  const profileInitials =
    userName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?";
  const pendingTestDrives = canReadPage(userDepartment, "test-drives")
    ? (rows["test-drives"] ?? []).filter((r) => r.status === "Scheduled").length
    : 0;
  const newInquiries = canReadPage(userDepartment, "inquiries-services")
    ? (rows["inquiries-services"] ?? []).filter((r) => r.status === "New").length
    : 0;
  const pendingNotifications = pendingTestDrives + newInquiries;

  async function handleLogout() {
    try {
      if (live) await signOutStaff();
      setUserStaffId("");
      setUserDepartment("Management");
      setActivePage("overview");
      setSignedIn(false);
      setSidebarOpen(false);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not sign out. Please try again.",
      );
    }
  }

  function navigate(page: PageKey, openDialog = false) {
    if (!canReadPage(userDepartment, page)) {
      setNotice(`Your ${userDepartment} role does not have access to that section.`);
      return;
    }
    setActivePage(page);
    setSearch("");
    setStatusFilter("All statuses");
    setTablePage(1);
    setSidebarOpen(false);
    setEditingRow(null);
    setDialogOpen(openDialog && canWritePage(userDepartment, page, live));
    if (live && (page === "inquiries-services" || page === "test-drives")) {
      void refreshRows([page])
        .then(() => {
          if (page === "inquiries-services" && isInquiriesTableMissing()) {
            setNotice(
              "Run 20261207_inquiries_services.sql in the Supabase SQL Editor to enable Inquiries & services.",
            );
          }
        })
        .catch((error) => {
          setNotice(
            error instanceof Error
              ? error.message
              : "Could not load records.",
          );
        });
    }
  }

  function downloadCsv(
    columns: Column[],
    sourceRows: DataRow[],
    filename: string,
    message: string,
  ) {
    const csvRows = [
      columns.map((column) => column.label),
      ...sourceRows.map((row) =>
        columns.map((column) => row[column.key] ?? ""),
      ),
    ];
    const csv = csvRows
      .map((line) =>
        line
          .map((value) => {
            const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
            return `"${safe.replace(/"/g, '""')}"`;
          })
          .join(","),
      )
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(message);
  }

  function exportPageRows(
    pageKey: PageKey,
    sourceRows: DataRow[],
    filename?: string,
  ) {
    const targetConfig = pageConfig[pageKey];
    if (!targetConfig) return;
    downloadCsv(
      targetConfig.columns,
      sourceRows,
      filename ?? `${pageKey}.csv`,
      "Your CSV export is ready.",
    );
  }

  function switchDemoDepartment(department: Department) {
    if (live) return;
    setUserDepartment(department);
    setUserRole(DEMO_ROLE_TITLES[department]);
    setActivePage((prev) =>
      canReadPage(department, prev) ? prev : defaultPageForDepartment(department),
    );
    setSearch("");
    setStatusFilter("All statuses");
    setTablePage(1);
    setDialogOpen(false);
    setEditingRow(null);
    setNotice(`Switched preview to ${department} role.`);
  }

  function exportRows() {
    exportPageRows(effectivePage, visibleRows);
  }

  function exportInventory() {
    if (!canReadPage(userDepartment, "vehicles")) return;
    exportPageRows("vehicles", rows.vehicles ?? [], "vehicles.csv");
  }

  function isOwnStaffRow(row: DataRow) {
    return userStaffId
      ? row.id === userStaffId
      : row.staff.trim().toLowerCase() === userName.trim().toLowerCase();
  }

  function canDeleteRow(row: DataRow) {
    if (isReadOnlyPage) return false;
    return effectivePage === "staff" ? !isOwnStaffRow(row) : true;
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditingRow(null);
  }

  function demoActivityEntry(action: string, area: string): DataRow {
    return {
      id: `activity-${Date.now()}`,
      action,
      user: profileName,
      area,
      date: "Today",
      time: new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
      status: "Complete",
    };
  }

  async function saveRecord(values: Record<string, string>, status: string) {
    if (!config || isReadOnlyPage) return;
    if (effectivePage === "staff" && editingRow) {
      const selfError = staffSelfEditError(
        isOwnStaffRow(editingRow),
        status,
        values.department,
      );
      if (selfError) {
        setNotice(selfError);
        return;
      }
    }
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim()]),
    );
    if (!live && effectivePage === "vehicles" && !trimmed.stock) {
      trimmed.stock =
        editingRow?.stock?.trim() ||
        defaultStockNumber(
          Number(trimmed.year) || new Date().getFullYear(),
          (rows.vehicles ?? []).map((item) => item.stock),
        );
    }
    if (live) {
      try {
        await saveRow(
          effectivePage,
          {
            ...(editingRow ?? { id: "" }),
            ...trimmed,
            ...(config.statusKey ? { [config.statusKey]: status } : {}),
          },
          !editingRow,
        );
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Could not save this record.",
        );
        return;
      }
      closeDialog();
      setNotice(editingRow ? "Record updated." : "Record added.");
      return;
    }
    const now = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const formatted = { ...trimmed };
    if (effectivePage === "vehicles") {
      formatted.price = formatted.price
        ? formatMoney(parseAmount(formatted.price), 2)
        : "—";
    }
    if (effectivePage === "sales" && formatted.amount) {
      formatted.amount = formatMoney(parseAmount(formatted.amount), 2);
    }
    if (effectivePage === "test-drives" && !formatted.advisor) {
      formatted.advisor = "Unassigned";
    }
    for (const field of config.fields) {
      if (field.type !== "date") continue;
      if (!formatted[field.key]) {
        if (effectivePage === "sales") formatted.dateIso = "";
        continue;
      }
      const iso = toIso(formatted[field.key]);
      if (iso) {
        formatted[field.key] = new Date(`${iso}T00:00:00`).toLocaleDateString(
          "en-US",
          { month: "short", day: "numeric", year: "numeric" },
        );
        if (effectivePage === "sales") formatted.dateIso = iso;
      }
    }
    const updated: DataRow = {
      ...(editingRow ?? { id: `${effectivePage}-${Date.now()}` }),
      ...formatted,
      ...(effectivePage === "customers"
        ? { purchases: editingRow?.purchases ?? "None" }
        : {}),
      ...(config.statusKey ? { [config.statusKey]: status } : {}),
      ...(!editingRow && config.dateKey && !formatted[config.dateKey]
        ? {
            [config.dateKey]: now,
            ...(effectivePage === "sales" ? { dateIso: toIso("today") ?? "" } : {}),
          }
        : {}),
    };
    const activityEntry = demoActivityEntry(
      `${editingRow ? "Updated" : "Added"} ${config.title.toLowerCase()}`,
      config.title,
    );
    try {
      updateRows((current) => {
        const next = {
          ...current,
          [effectivePage]: editingRow
            ? (current[effectivePage] ?? []).map((item) =>
                item.id === editingRow.id ? updated : item,
              )
            : [updated, ...(current[effectivePage] ?? [])],
        };
        if (
          effectivePage === "vehicles" &&
          (!editingRow ||
            editingRow.vehicle !== updated.vehicle ||
            editingRow.year !== updated.year ||
            editingRow.status !== updated.status)
        ) {
          next.units = syncVehicleUnits(current.units ?? [], next.vehicles ?? [], [
            editingRow?.vehicle,
            updated.vehicle,
          ]);
        }
        if (effectivePage === "sales" || effectivePage === "customers") {
          next.customers = syncCustomerPurchases(
            next.customers ?? current.customers ?? [],
            next.sales ?? current.sales ?? [],
          );
        }
        if (effectivePage !== "activity")
          next.activity = [activityEntry, ...(current.activity ?? [])];
        return next;
      });
    } catch (error) {
      console.error("Could not save dealership record.", error);
      setNotice("Your changes could not be saved in this browser.");
      return;
    }
    closeDialog();
    setNotice(editingRow ? "Record updated." : "Record added.");
  }

  async function deleteRecord(row: DataRow) {
    if (!config || !canDeleteRow(row)) return;
    if (live) {
      try {
        await deleteRow(effectivePage, row.id);
      } catch (error) {
        setNotice(
          error instanceof Error
            ? error.message
            : "Could not delete this record.",
        );
        return;
      }
      if (editingRow?.id === row.id) closeDialog();
      setNotice("Record deleted.");
      return;
    }
    const activityEntry = demoActivityEntry(
      `Deleted ${config.title.toLowerCase()}`,
      config.title,
    );
    try {
      updateRows((current) => {
        const next = {
          ...current,
          [effectivePage]: (current[effectivePage] ?? []).filter(
            (item) => item.id !== row.id,
          ),
        };
        if (effectivePage === "vehicles") {
          next.units = syncVehicleUnits(current.units ?? [], next.vehicles ?? [], [
            row.vehicle,
          ]);
        }
        if (effectivePage === "sales") {
          next.customers = syncCustomerPurchases(
            current.customers ?? [],
            next.sales ?? [],
          );
        }
        if (effectivePage !== "activity")
          next.activity = [activityEntry, ...(current.activity ?? [])];
        return next;
      });
    } catch (error) {
      console.error("Could not delete dealership record.", error);
      setNotice("Your changes could not be saved in this browser.");
      return;
    }
    if (editingRow?.id === row.id) closeDialog();
    setNotice("Record deleted.");
  }

  if (!ready) return null;

  if (!signedIn) {
    return (
      <Login
        initialError={restoreError}
        onLogin={(user) => {
          setUserStaffId(user.id ?? "");
          setUserName(user.name);
          setUserRole(user.role);
          setUserDepartment(user.department);
          setActivePage(defaultPageForDepartment(user.department));
          setSignedIn(true);
          setNotice(`Welcome, ${user.name}.`);
        }}
      />
    );
  }

  return (
    <main className="app-shell">
      <Sidebar
        activePage={effectivePage}
        department={userDepartment}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNavigate={navigate}
      />

      <section className="main-column">
        <Topbar
          pageTitle={effectivePage === "overview" ? "Overview" : (config?.title ?? "")}
          sidebarOpen={sidebarOpen}
          pendingNotifications={pendingNotifications}
          theme={theme}
          profileInitials={profileInitials}
          profileName={profileName}
          userRole={userRole}
          userDepartment={userDepartment}
          onSwitchDemoDepartment={!live ? switchDemoDepartment : undefined}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onNotify={() => {
            const parts: string[] = [];
            if (pendingTestDrives) {
              parts.push(
                `${pendingTestDrives} test drive${pendingTestDrives > 1 ? "s" : ""}`,
              );
            }
            if (newInquiries) {
              parts.push(
                `${newInquiries} new inquir${newInquiries > 1 ? "ies" : "y"}`,
              );
            }
            setNotice(
              parts.length
                ? `${parts.join(" and ")} awaiting review.`
                : "No new notifications.",
            );
          }}
          onToggleTheme={() =>
            updateStoredTheme(theme === "dark" ? "light" : "dark")
          }
          onLogout={() => void handleLogout()}
        />

        <div className="content-area">
          {effectivePage === "overview" ? (
            <Dashboard
              onNavigate={navigate}
              onExportInventory={exportInventory}
              onExportRows={exportPageRows}
              userName={userName}
              vehicleCount={rows.vehicles?.length ?? 0}
              customerCount={rows.customers?.length ?? 0}
              staffCount={rows.staff?.length ?? 0}
              vehicles={rows.vehicles ?? []}
              recentActivity={rows.activity ?? []}
              recentSales={rows.sales ?? []}
              inventoryRows={rows.units ?? []}
              testDriveRequests={rows["test-drives"] ?? []}
            />
          ) : config ? (
            <section className="records-page">
              <div className="records-heading">
                <div>
                  <span className="eyebrow">Dealership workspace</span>
                  <h1>{config.title}</h1>
                  <p>{config.description}</p>
                </div>
                {config.actionLabel && !isReadOnlyPage && (
                  <button
                    className="button button-primary cta-pill"
                    type="button"
                    onClick={() => {
                      setEditingRow(null);
                      setDialogOpen(true);
                    }}
                  >
                    <span>{config.actionLabel}</span>
                    <span className="cta-pill-icon" aria-hidden="true">
                      +
                    </span>
                  </button>
                )}
              </div>
              {effectivePage === "reports" ? (
                <Reports
                  onNavigate={navigate}
                  onExportRows={exportPageRows}
                  salesRows={rows.sales ?? []}
                  customerCount={rows.customers?.length ?? 0}
                  vehicleCount={rows.vehicles?.length ?? 0}
                  inventoryRows={rows.units ?? []}
                  vehicles={rows.vehicles ?? []}
                />
              ) : (
                <>
                  <RecordSummary
                    page={effectivePage}
                    config={config}
                    rows={currentRows}
                  />
                  <div className="bezel-shell">
                    <div className="bezel-core records-panel">
                      <div className="records-toolbar">
                        <div className="record-table-heading">
                          <h2>{config.tableTitle ?? config.title}</h2>
                          <span>
                            {visibleRows.length} records
                            {isReadOnlyPage && effectivePage !== "activity"
                              ? " · View only"
                              : ""}
                          </span>
                        </div>
                        <div className="table-tools">
                          <label className="table-search">
                            <span>⌕</span>
                            <input
                              aria-label={`Search ${config.title}`}
                              placeholder="Search records"
                              value={search}
                              onChange={(event) => {
                                setSearch(event.target.value);
                                setTablePage(1);
                              }}
                            />
                          </label>
                          {config.statusKey && (
                            <select
                              className="filter-select"
                              aria-label="Filter by status"
                              value={statusFilter}
                              onChange={(event) => {
                                setStatusFilter(event.target.value);
                                setTablePage(1);
                              }}
                            >
                              <option>All statuses</option>
                              {config.statuses?.map((status) => (
                                <option key={status}>{status}</option>
                              ))}
                            </select>
                          )}
                          <button
                            className="button button-outline export-button"
                            onClick={exportRows}
                          >
                            <span>↓</span> Export
                          </button>
                        </div>
                      </div>
                      <RecordTable
                        key={`${effectivePage}-${safePage}-${search}-${statusFilter}`}
                        config={config}
                        rows={pageRows}
                        readOnly={isReadOnlyPage}
                        canDelete={canDeleteRow}
                        onEdit={(row) => {
                          setEditingRow(row);
                          setDialogOpen(true);
                        }}
                        onDelete={deleteRecord}
                      />
                      <div className="table-footer">
                        <span>
                          Showing {firstVisibleRow}–{lastVisibleRow} of{" "}
                          {visibleRows.length} matching records
                        </span>
                        <div>
                          <button
                            disabled={safePage <= 1}
                            aria-label="Previous page"
                            onClick={() =>
                              setTablePage(Math.max(1, safePage - 1))
                            }
                          >
                            ‹
                          </button>
                          <span className="page-number" aria-live="polite">
                            {safePage} / {pageCount}
                          </span>
                          <button
                            disabled={safePage >= pageCount}
                            aria-label="Next page"
                            onClick={() =>
                              setTablePage(Math.min(pageCount, safePage + 1))
                            }
                          >
                            ›
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <RecordInsights
                    page={effectivePage}
                    rows={currentRows}
                    activityRows={rows.activity ?? []}
                  />
                </>
              )}
            </section>
          ) : null}
        </div>
      </section>

      {dialogOpen && !isReadOnlyPage && config && (
        <RecordDialog
          config={config}
          row={editingRow}
          canDelete={editingRow ? canDeleteRow(editingRow) : true}
          deleteBlockedReason={
            effectivePage === "staff" && editingRow && !canDeleteRow(editingRow)
              ? "Active signed-in staff account cannot be deleted."
              : undefined
          }
          onClose={closeDialog}
          onSave={saveRecord}
          onDelete={editingRow ? () => deleteRecord(editingRow) : undefined}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <span className="toast-check">✓</span>
          {notice}
          <button
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}
    </main>
  );
}
