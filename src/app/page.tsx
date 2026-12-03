"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import Dashboard from "./_components/dealership/Dashboard";
import Login from "./_components/dealership/Login";
import NavigationIcon from "./_components/dealership/NavigationIcon";
import { CsvImportDialog, RecordDialog, RecordInsights, RecordSummary, RecordTable } from "./_components/dealership/Records";
import Reports from "./_components/dealership/Reports";
import {
  getRowsSnapshot,
  getServerRows,
  navigation,
  pageConfig,
  subscribeToRows,
  updateRows,
} from "./_lib/dealership-data";
import type { DataRow, PageKey, SavedView } from "./_lib/dealership";
import {
  deleteSavedView,
  getSavedViews,
  importRows,
  live,
  restoreStaff,
  saveRow,
  saveSavedView,
  setRowsArchived,
  setRowsStatus,
  signOutStaff,
} from "./_lib/dealership-live";

export default function Home() {
  const [activePage, setActivePage] = useState<PageKey>("overview");
  const rows = useSyncExternalStore(subscribeToRows, getRowsSnapshot, getServerRows);
  // Live (Supabase) mode requires a real staff sign-in; demo mode skips it.
  const [signedIn, setSignedIn] = useState(!live);
  const [ready, setReady] = useState(!live);
  const [userName, setUserName] = useState(live ? "" : "Demo user");
  const [userRole, setUserRole] = useState(live ? "" : "Demo user");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<DataRow | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [notice, setNotice] = useState("");
  const [tablePage, setTablePage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [selectedViewId, setSelectedViewId] = useState("");
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [savedViewName, setSavedViewName] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const pageSize = 5;

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("toyota-admin-theme");
    if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("toyota-admin-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!live) return;
    restoreStaff()
      .then((staff) => {
        if (staff) {
          setUserName(staff.name);
          setUserRole(staff.role);
          setSignedIn(true);
        }
      })
      .catch(console.error)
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
  const activeRows = currentRows.filter((row) => !row.archivedAt);
  const recordsForFilter = currentRows.filter((row) =>
    showArchived ? Boolean(row.archivedAt) : !row.archivedAt,
  );
  const visibleRows = recordsForFilter.filter((row) => {
    const matchesSearch = Object.values(row).join(" ").toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus =
      statusFilter === "All statuses" ||
      !config?.statusKey ||
      row[config.statusKey] === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const pageRows = visibleRows.slice((tablePage - 1) * pageSize, tablePage * pageSize);
  const firstVisibleRow = visibleRows.length === 0 ? 0 : (tablePage - 1) * pageSize + 1;
  const lastVisibleRow = Math.min(tablePage * pageSize, visibleRows.length);
  const profileName = userName;
  const profileInitials =
    userName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const pendingTestDrives = (rows["test-drives"] ?? []).filter((r) => r.status === "Scheduled" && !r.archivedAt).length;
  const isRecordPage = Boolean(config && activePage !== "reports");
  const canManageRecords = isRecordPage && activePage !== "activity";
  const selectedCount = currentRows.filter((row) => selectedIds.includes(row.id)).length;

  useEffect(() => {
    if (!signedIn || !isRecordPage) return;
    let active = true;
    (async () => {
      try {
        const views = live
          ? await getSavedViews(activePage)
          : (JSON.parse(window.localStorage.getItem("toyota-admin-saved-views") ?? "[]") as SavedView[])
              .filter((view) => view.page === activePage);
        if (active) setSavedViews(views);
      } catch (error) {
        if (active) {
          setNotice(error instanceof Error ? error.message : "Could not load saved views.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [activePage, isRecordPage, signedIn]);

  async function handleLogout() {
    try {
      if (live) await signOutStaff();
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
    setShowArchived(false);
    setSelectedIds([]);
    setSavedViews([]);
    setSelectedViewId("");
    setTablePage(1);
    setSidebarOpen(false);
  }

  function demoActivity(action: string, area: string): DataRow {
    return {
      id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action,
      user: profileName,
      area,
      date: "Today",
      time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      status: "Complete",
    };
  }

  function toggleRow(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  function togglePageSelection() {
    const pageIds = pageRows.map((row) => row.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) =>
      allSelected
        ? current.filter((id) => !pageIds.includes(id))
        : [...new Set([...current, ...pageIds])],
    );
  }

  async function updateSelectedStatus() {
    if (!config?.statusKey || !bulkStatus || !selectedIds.length) return;
    try {
      if (live) {
        await setRowsStatus(activePage, selectedIds, bulkStatus);
      } else {
        updateRows((current) => ({
          ...current,
          [activePage]: (current[activePage] ?? []).map((row) =>
            selectedIds.includes(row.id) ? { ...row, [config.statusKey!]: bulkStatus } : row,
          ),
          activity: [
            demoActivity(`Updated ${selectedIds.length} ${config.title.toLowerCase()} status${selectedIds.length === 1 ? "" : "es"}`, config.title),
            ...(current.activity ?? []),
          ],
        }));
      }
      setNotice(`Updated ${selectedIds.length} record${selectedIds.length === 1 ? "" : "s"}.`);
      setSelectedIds([]);
      setBulkStatus("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update these records.");
    }
  }

  async function updateSelectedArchive(archived: boolean) {
    if (!selectedIds.length) return;
    try {
      if (live) {
        await setRowsArchived(activePage, selectedIds, archived);
      } else {
        const archivedAt = archived ? new Date().toISOString() : "";
        updateRows((current) => ({
          ...current,
          [activePage]: (current[activePage] ?? []).map((row) =>
            selectedIds.includes(row.id) ? { ...row, archivedAt } : row,
          ),
          activity: [
            demoActivity(`${archived ? "Archived" : "Restored"} ${selectedIds.length} ${config?.title.toLowerCase() ?? "records"}`, config?.title ?? activePage),
            ...(current.activity ?? []),
          ],
        }));
      }
      setNotice(`${archived ? "Archived" : "Restored"} ${selectedIds.length} record${selectedIds.length === 1 ? "" : "s"}.`);
      setSelectedIds([]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update these records.");
    }
  }

  async function importCsvRecords(imported: DataRow[]) {
    if (live) {
      await importRows(activePage, imported);
    } else {
      updateRows((current) => ({
        ...current,
        [activePage]: [
          ...imported.map((row, index) => ({
            ...row,
            id: `${activePage}-${Date.now()}-${index}`,
            archivedAt: "",
          })),
          ...(current[activePage] ?? []),
        ],
        activity: [
          demoActivity(`Imported ${imported.length} ${config?.title.toLowerCase() ?? "records"}`, config?.title ?? activePage),
          ...(current.activity ?? []),
        ],
      }));
    }
    setNotice(`Imported ${imported.length} record${imported.length === 1 ? "" : "s"}.`);
  }

  async function saveCurrentView(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = savedViewName.trim();
    if (!name) return;
    try {
      const saved = live
        ? await saveSavedView(activePage, name, search, statusFilter, showArchived)
        : {
            id: crypto.randomUUID(),
            name,
            page: activePage,
            search,
            status: statusFilter,
            showArchived,
          };
      if (!live) {
        const allViews = JSON.parse(window.localStorage.getItem("toyota-admin-saved-views") ?? "[]") as SavedView[];
        const nextViews = [...allViews.filter((view) => !(view.page === activePage && view.name.toLowerCase() === name.toLowerCase())), saved];
        window.localStorage.setItem("toyota-admin-saved-views", JSON.stringify(nextViews));
      }
      setSavedViews((current) => [
        ...current.filter((view) => view.name.toLowerCase() !== saved.name.toLowerCase()),
        saved,
      ]);
      setSelectedViewId(saved.id);
      setSavedViewName("");
      setSaveViewOpen(false);
      setNotice(`Saved view “${saved.name}”.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save this view.");
    }
  }

  async function removeSavedView() {
    const view = savedViews.find((saved) => saved.id === selectedViewId);
    if (!view) return;
    try {
      if (live) {
        await deleteSavedView(view.id);
      } else {
        const allViews = JSON.parse(window.localStorage.getItem("toyota-admin-saved-views") ?? "[]") as SavedView[];
        window.localStorage.setItem(
          "toyota-admin-saved-views",
          JSON.stringify(allViews.filter((saved) => saved.id !== view.id)),
        );
      }
      setSavedViews((current) => current.filter((saved) => saved.id !== view.id));
      setSelectedViewId("");
      setNotice(`Removed saved view “${view.name}”.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove this view.");
    }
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

  async function saveRecord(values: Record<string, string>, status: string) {
    if (!config) return;
    if (live) {
      try {
        await saveRow(
          activePage,
          { ...(editingRow ?? { id: "" }), ...values, ...(config.statusKey ? { [config.statusKey]: status } : {}) },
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
    const updated: DataRow = {
      ...(editingRow ?? { id: `${activePage}-${Date.now()}` }),
      ...values,
      ...(config.statusKey ? { [config.statusKey]: status } : {}),
      ...(config.dateKey && !editingRow && !values[config.dateKey] ? { [config.dateKey]: now } : {}),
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

  if (!ready) return null;

  if (!signedIn) {
    return (
      <Login
        onLogin={(user) => {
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
                  setSelectedIds([]);
                  setTablePage(1);
                }}
              />
            </label>
            <button
              className="notification-button"
              aria-label={`Notifications, ${pendingTestDrives} test drive requests awaiting confirmation`}
              onClick={() => {
                if (!pendingTestDrives) {
                  setNotice("No new notifications.");
                  return;
                }
                navigate("test-drives");
                setStatusFilter("Scheduled");
                setNotice(`Showing ${pendingTestDrives} scheduled test drive request${pendingTestDrives === 1 ? "" : "s"}.`);
              }}
            >
              <NavigationIcon name="bell" />
              {pendingTestDrives > 0 && <span />}
            </button>
            <button
              className="theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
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
              recentActivity={rows.activity ?? []}
              recentSales={rows.sales ?? []}
              inventoryRows={rows.units ?? []}
              testDriveRequests={rows["test-drives"] ?? []}
            />
          ) : config ? (
            <section className="records-page">
              <div className="records-heading">
                <div>
                  <h1>{config.title}</h1>
                  <p>{config.description}</p>
                </div>
                {config.actionLabel && !(live && activePage === "activity") && (
                  <button
                    className="button button-primary"
                    onClick={() => {
                      setEditingRow(null);
                      setDialogOpen(true);
                    }}
                  >
                    <span className="plus-mark">+</span>
                    {config.actionLabel}
                  </button>
                )}
              </div>
              {activePage === "reports" ? (
                <Reports
                  onNavigate={navigate}
                  salesRows={rows.sales ?? []}
                  customerCount={rows.customers?.length ?? 0}
                  vehicleCount={rows.vehicles?.length ?? 0}
                />
              ) : (
                <>
                  <RecordSummary config={config} rows={activeRows} />
                  <div className="records-panel">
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
                              setSelectedIds([]);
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
                              setSelectedIds([]);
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
                    <div className="records-management-bar">
                      <div className="saved-view-controls">
                        <select
                          className="filter-select"
                          aria-label="Saved views"
                          value={selectedViewId}
                          onChange={(event) => {
                            const view = savedViews.find((saved) => saved.id === event.target.value);
                            setSelectedViewId(view?.id ?? "");
                            if (!view) return;
                            setSearch(view.search);
                            setStatusFilter(view.status);
                            setShowArchived(view.showArchived);
                            setSelectedIds([]);
                            setTablePage(1);
                          }}
                        >
                          <option value="">Saved views</option>
                          {savedViews.map((view) => <option key={view.id} value={view.id}>{view.name}</option>)}
                        </select>
                        {selectedViewId && (
                          <button className="text-button" onClick={() => void removeSavedView()}>Remove view</button>
                        )}
                        <button
                          className="button button-outline management-button"
                          onClick={() => setSaveViewOpen((open) => !open)}
                        >
                          {saveViewOpen ? "Cancel" : "Save view"}
                        </button>
                      </div>
                      <div className="record-actions">
                        {canManageRecords && (
                          <button
                            className="button button-outline management-button"
                            onClick={() => {
                              setShowArchived((show) => !show);
                              setSelectedIds([]);
                              setTablePage(1);
                            }}
                          >
                            {showArchived ? "View active" : "View archived"}
                          </button>
                        )}
                        {selectedCount > 0 && canManageRecords && (
                          <div className="bulk-actions">
                            <span>{selectedCount} selected</span>
                            {config.statusKey && (
                              <>
                                <select
                                  className="filter-select"
                                  aria-label="Set selected records status"
                                  value={bulkStatus}
                                  onChange={(event) => setBulkStatus(event.target.value)}
                                >
                                  <option value="">Set status…</option>
                                  {config.statuses?.map((status) => <option key={status}>{status}</option>)}
                                </select>
                                <button className="button button-outline management-button" disabled={!bulkStatus} onClick={() => void updateSelectedStatus()}>
                                  Update
                                </button>
                              </>
                            )}
                            <button className="button button-outline management-button" onClick={() => void updateSelectedArchive(!showArchived)}>
                              {showArchived ? "Restore" : "Archive"}
                            </button>
                          </div>
                        )}
                        {canManageRecords && (
                          <button className="button button-outline management-button" onClick={() => setImportOpen(true)}>Import CSV</button>
                        )}
                      </div>
                    </div>
                    {saveViewOpen && (
                      <form className="save-view-form" onSubmit={(event) => void saveCurrentView(event)}>
                        <label>
                          <span>View name</span>
                          <input
                            autoFocus
                            value={savedViewName}
                            maxLength={60}
                            onChange={(event) => setSavedViewName(event.target.value)}
                            placeholder="e.g. Follow-up this week"
                            required
                          />
                        </label>
                        <button className="button button-primary management-button" type="submit">Save current filters</button>
                      </form>
                    )}
                    <RecordTable
                      config={config}
                      rows={pageRows}
                      selectedIds={canManageRecords ? new Set(selectedIds) : undefined}
                      onToggleRow={canManageRecords ? toggleRow : undefined}
                      onToggleAll={canManageRecords ? togglePageSelection : undefined}
                      readOnly={live && activePage === "activity"}
                      onEdit={(row) => {
                        setEditingRow(row);
                        setDialogOpen(true);
                      }}
                    />
                    <div className="table-footer">
                      <span>Showing {firstVisibleRow}–{lastVisibleRow} of {visibleRows.length} matching records</span>
                      <div>
                        <button
                          disabled={tablePage <= 1}
                          aria-label="Previous page"
                          onClick={() => setTablePage((page) => Math.max(1, page - 1))}
                        >
                          ‹
                        </button>
                        <span className="page-number" aria-live="polite">{tablePage} / {pageCount}</span>
                        <button
                          disabled={tablePage >= pageCount}
                          aria-label="Next page"
                          onClick={() => setTablePage((page) => Math.min(pageCount, page + 1))}
                        >
                          ›
                        </button>
                      </div>
                    </div>
                  </div>
                  <RecordInsights page={activePage} rows={activeRows} activityRows={rows.activity ?? []} />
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
          onClose={() => {
            setDialogOpen(false);
            setEditingRow(null);
          }}
          onSave={saveRecord}
        />
      )}
      {importOpen && config && (
        <CsvImportDialog
          config={config}
          onClose={() => setImportOpen(false)}
          onImport={importCsvRecords}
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
