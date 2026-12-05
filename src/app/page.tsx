"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Dashboard from "./_components/dealership/Dashboard";
import Login from "./_components/dealership/Login";
import NavigationIcon from "./_components/dealership/NavigationIcon";
import { RecordDialog, RecordInsights, RecordSummary, RecordTable } from "./_components/dealership/Records";
import Reports from "./_components/dealership/Reports";
import {
  getRowsSnapshot,
  getServerRows,
  navigation,
  pageConfig,
  subscribeToRows,
  updateRows,
} from "./_lib/dealership-data";
import type { DataRow, PageKey } from "./_lib/dealership";
import { deleteRow, demoMode, live, restoreStaff, saveRow, signOutStaff } from "./_lib/dealership-live";
import { formatMoney, parseAmount } from "./_lib/format";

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

export default function Home() {
  const [activePage, setActivePage] = useState<PageKey>("overview");
  const rows = useSyncExternalStore(subscribeToRows, getRowsSnapshot, getServerRows);
  // Live (Supabase) mode requires a real staff sign-in; demo mode skips it.
  const [signedIn, setSignedIn] = useState(demoMode);
  const [ready, setReady] = useState(!live);
  const [userName, setUserName] = useState(demoMode ? "Demo user" : "");
  const [userRole, setUserRole] = useState(demoMode ? "Demo user" : "");
  const [userStaffId, setUserStaffId] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<DataRow | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const [notice, setNotice] = useState("");
  const [tablePage, setTablePage] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);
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

  useEffect(() => {
    function handleSearchShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleSearchShortcut);
    return () => window.removeEventListener("keydown", handleSearchShortcut);
  }, []);

  const config = pageConfig[activePage];
  const currentRows = rows[activePage] ?? [];
  const visibleRows = currentRows.filter((row) => {
    const matchesSearch = Object.values(row).join(" ").toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus =
      statusFilter === "All statuses" ||
      !config?.statusKey ||
      row[config.statusKey] === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const safePage = Math.min(tablePage, pageCount);
  const pageRows = visibleRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstVisibleRow = visibleRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const lastVisibleRow = Math.min(safePage * pageSize, visibleRows.length);
  const profileName = userName;
  const profileInitials =
    userName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const pendingTestDrives = (rows["test-drives"] ?? []).filter((r) => r.status === "Scheduled").length;

  async function handleLogout() {
    try {
      if (live) await signOutStaff();
      setUserStaffId("");
      setSignedIn(false);
      setSidebarOpen(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not sign out. Please try again.");
    }
  }

  function navigate(page: PageKey) {
    setActivePage(page);
    setSearch("");
    setStatusFilter("All statuses");
    setTablePage(1);
    setSidebarOpen(false);
  }

  function exportRows() {
    if (!config) return;
    const csvRows = [
      config.columns.map((column) => column.label),
      ...visibleRows.map((row) =>
        config.columns.map((column) => row[column.key] ?? ""),
      ),
    ];
    const csv = csvRows
      .map((line) => line.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activePage}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Your CSV export is ready.");
  }

  function exportInventory() {
    const inventoryConfig = pageConfig.vehicles;
    if (!inventoryConfig) return;
    const csvRows = [
      inventoryConfig.columns.map((column) => column.label),
      ...(rows.vehicles ?? []).map((row) =>
        inventoryConfig.columns.map((column) => row[column.key] ?? ""),
      ),
    ];
    const csv = csvRows
      .map((line) => line.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "vehicles.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Your vehicle export is ready.");
  }

  const isReadOnlyActivity = live && activePage === "activity";

  function canDeleteRow(row: DataRow) {
    if (isReadOnlyActivity) return false;
    if (activePage === "staff") {
      return userStaffId
        ? row.id !== userStaffId
        : row.staff.trim().toLowerCase() !== userName.trim().toLowerCase();
    }
    return true;
  }

  async function saveRecord(values: Record<string, string>, status: string) {
    if (!config || isReadOnlyActivity) return;
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim()]),
    );
    if (live) {
      try {
        await saveRow(
          activePage,
          { ...(editingRow ?? { id: "" }), ...trimmed, ...(config.statusKey ? { [config.statusKey]: status } : {}) },
          !editingRow,
        );
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Could not save this record.");
        return;
      }
      setDialogOpen(false);
      setEditingRow(null);
      setNotice(editingRow ? "Record updated." : "Record added.");
      return;
    }
    const now = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const formatted = { ...trimmed };
    if (activePage === "vehicles" && formatted.price) {
      formatted.price = formatMoney(parseAmount(formatted.price));
    }
    if (activePage === "sales" && formatted.amount) {
      formatted.amount = formatMoney(parseAmount(formatted.amount));
    }
    if (activePage === "test-drives" && !formatted.advisor) {
      formatted.advisor = "Unassigned";
    }
    const updated: DataRow = {
      ...(editingRow ?? { id: `${activePage}-${Date.now()}` }),
      ...formatted,
      ...(activePage === "customers" ? { purchases: editingRow?.purchases ?? "None" } : {}),
      ...(config.statusKey ? { [config.statusKey]: status } : {}),
      ...(config.dateKey && !formatted[config.dateKey] ? { [config.dateKey]: editingRow?.[config.dateKey] || now } : {}),
    };
    const activityEntry: DataRow = {
      id: `activity-${Date.now()}`,
      action: `${editingRow ? "Updated" : "Added"} ${config.title.toLowerCase()}`,
      user: profileName,
      area: config.title,
      date: "Today",
      time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      status: "Complete",
    };
    try {
      updateRows((current) => {
        const next = {
          ...current,
          [activePage]: editingRow
            ? (current[activePage] ?? []).map((item) => item.id === editingRow.id ? updated : item)
            : [updated, ...(current[activePage] ?? [])],
        };
        if (activePage !== "activity") next.activity = [activityEntry, ...(current.activity ?? [])];
        return next;
      });
    } catch (error) {
      console.error("Could not save dealership record.", error);
      setNotice("Your changes could not be saved in this browser.");
      return;
    }
    setDialogOpen(false);
    setEditingRow(null);
    setNotice(editingRow ? "Record updated." : "Record added.");
  }

  async function deleteRecord(row: DataRow) {
    if (!config || !canDeleteRow(row)) return;
    if (live) {
      try {
        await deleteRow(activePage, row.id);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Could not delete this record.");
        return;
      }
      if (editingRow?.id === row.id) {
        setDialogOpen(false);
        setEditingRow(null);
      }
      setNotice("Record deleted.");
      return;
    }
    const activityEntry: DataRow = {
      id: `activity-${Date.now()}`,
      action: `Deleted ${config.title.toLowerCase()}`,
      user: profileName,
      area: config.title,
      date: "Today",
      time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      status: "Complete",
    };
    try {
      updateRows((current) => {
        const next = {
          ...current,
          [activePage]: (current[activePage] ?? []).filter((item) => item.id !== row.id),
        };
        if (activePage !== "activity") next.activity = [activityEntry, ...(current.activity ?? [])];
        return next;
      });
    } catch (error) {
      console.error("Could not delete dealership record.", error);
      setNotice("Your changes could not be saved in this browser.");
      return;
    }
    if (editingRow?.id === row.id) {
      setDialogOpen(false);
      setEditingRow(null);
    }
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
          setSignedIn(true);
          setNotice(`Welcome, ${user.name}.`);
        }}
      />
    );
  }

  return (
    <main className="app-shell">
      {sidebarOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside id="primary-navigation" className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <a
          className="brand-lockup"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate("overview");
          }}
        >
          <span className="toyota-mark">T</span>
          <span className="brand-name">
            TOYOTA
            <small>DEALER MANAGEMENT</small>
          </span>
        </a>
        <nav className="side-navigation" aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.group}>
              <p>{group.group}</p>
              {group.items.map((item) => (
                <button
                  className={`nav-item ${activePage === item.key ? "nav-item-active" : ""}`}
                  key={item.key}
                  onClick={() => navigate(item.key)}
                >
                  <span className="nav-glyph">
                    <NavigationIcon name={item.glyph} />
                  </span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            aria-controls="primary-navigation"
            onClick={() => setSidebarOpen((open) => !open)}
          ><span /><span /><span /></button>
          <div className="breadcrumbs">
            <span>Toyota Dealership Management System</span>
            <span className="crumb-slash">/</span>
            <strong>{activePage === "overview" ? "Overview" : config?.title}</strong>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <span>
                <NavigationIcon name="search" />
              </span>
              <input
                ref={searchRef}
                aria-label="Search current page"
                placeholder="Search anything..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setTablePage(1);
                }}
              />
              <kbd>⌘ K</kbd>
            </label>
            <button
              className="notification-button"
              aria-label={`Notifications, ${pendingTestDrives} test drive requests awaiting confirmation`}
              onClick={() => setNotice(pendingTestDrives ? `${pendingTestDrives} test drive request${pendingTestDrives > 1 ? "s" : ""} awaiting confirmation.` : "No new notifications.")}
            >
              <NavigationIcon name="bell" />
              {pendingTestDrives > 0 && <span />}
            </button>
            <button
              className="theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              onClick={() => updateStoredTheme(theme === "dark" ? "light" : "dark")}
            >
              <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
              <span className="theme-toggle-label">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <div className="top-profile">
              <span className="top-profile-avatar">{profileInitials}</span>
              <span className="top-profile-info"><strong>{profileName}</strong><small>{userRole}</small></span>
            </div>
            <button className="logout-button" type="button" onClick={() => void handleLogout()}>
              <span aria-hidden="true">↪</span><span>Logout</span>
            </button>
          </div>
        </header>

        <div className="content-area">
          {activePage === "overview" ? (
            <Dashboard
              onNavigate={navigate}
              onExportInventory={exportInventory}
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
                {config.actionLabel && !isReadOnlyActivity && (
                  <button
                    className="button button-primary cta-pill"
                    type="button"
                    onClick={() => {
                      setEditingRow(null);
                      setDialogOpen(true);
                    }}
                  >
                    <span>{config.actionLabel}</span>
                    <span className="cta-pill-icon" aria-hidden="true">+</span>
                  </button>
                )}
              </div>
              {activePage === "reports" ? (
                <Reports
                  onNavigate={navigate}
                  salesRows={rows.sales ?? []}
                  customerCount={rows.customers?.length ?? 0}
                  vehicleCount={rows.vehicles?.length ?? 0}
                  inventoryRows={rows.units ?? []}
                  vehicles={rows.vehicles ?? []}
                />
              ) : (
                <>
                  <RecordSummary config={config} rows={currentRows} />
                  <div className="bezel-shell">
                    <div className="bezel-core records-panel">
                      <div className="records-toolbar">
                        <div className="record-table-heading">
                          <h2>{config.tableTitle ?? config.title}</h2>
                          <span>{visibleRows.length} records</span>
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
                              {config.statuses?.map((status) => <option key={status}>{status}</option>)}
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
                        key={activePage}
                        config={config}
                        rows={pageRows}
                        readOnly={isReadOnlyActivity}
                        canDelete={canDeleteRow}
                        onEdit={(row) => {
                          if (isReadOnlyActivity) return;
                          setEditingRow(row);
                          setDialogOpen(true);
                        }}
                        onDelete={deleteRecord}
                      />
                      <div className="table-footer">
                        <span>Showing {firstVisibleRow}–{lastVisibleRow} of {visibleRows.length} matching records</span>
                        <div>
                          <button
                            disabled={safePage <= 1}
                            aria-label="Previous page"
                            onClick={() => setTablePage(Math.max(1, safePage - 1))}
                          >
                            ‹
                          </button>
                          <span className="page-number" aria-live="polite">{safePage} / {pageCount}</span>
                          <button
                            disabled={safePage >= pageCount}
                            aria-label="Next page"
                            onClick={() => setTablePage(Math.min(pageCount, safePage + 1))}
                          >
                            ›
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <RecordInsights page={activePage} rows={currentRows} activityRows={rows.activity ?? []} />
                </>
              )}
            </section>
          ) : null}
        </div>
      </section>

      {dialogOpen && config && (
        <RecordDialog
          config={config}
          row={editingRow}
          canDelete={editingRow ? canDeleteRow(editingRow) : true}
          deleteBlockedReason={
            activePage === "staff" && editingRow && !canDeleteRow(editingRow)
              ? "Active signed-in staff account cannot be deleted."
              : undefined
          }
          onClose={() => {
            setDialogOpen(false);
            setEditingRow(null);
          }}
          onSave={saveRecord}
          onDelete={editingRow ? () => deleteRecord(editingRow) : undefined}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <span className="toast-check">✓</span>
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss notification">
            ×
          </button>
        </div>
      )}
    </main>
  );
}
