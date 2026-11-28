"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";

type PageKey =
  | "overview"
  | "vehicles"
  | "units"
  | "customers"
  | "sales"
  | "reports"
  | "staff"
  | "activity"
  | "test-drives";

type DataRow = Record<string, string> & { id: string };

type Column = {
  key: string;
  label: string;
};

type Field = {
  key: string;
  label: string;
  placeholder: string;
};

type PageConfig = {
  title: string;
  description: string;
  columns: Column[];
  fields: Field[];
  statusKey?: string;
  dateKey?: string;
  statuses?: string[];
  actionLabel?: string;
};

const navigation: { group: string; items: { key: PageKey; label: string; glyph: string }[] }[] = [
  {
    group: "WORKSPACE",
    items: [
      { key: "overview", label: "Overview", glyph: "◫" },
      { key: "vehicles", label: "Vehicles", glyph: "▣" },
      { key: "units", label: "Units inventory", glyph: "▤" },
      { key: "customers", label: "Customers", glyph: "♙" },
      { key: "sales", label: "Sales & transactions", glyph: "↗" },
      { key: "test-drives", label: "Test drives", glyph: "⌁" },
    ],
  },
  {
    group: "MANAGEMENT",
    items: [
      { key: "reports", label: "Reports & KPIs", glyph: "▥" },
      { key: "staff", label: "Staff & access", glyph: "♧" },
      { key: "activity", label: "Activity monitor", glyph: "◷" },
    ],
  },
];

const pageConfig: Partial<Record<PageKey, PageConfig>> = {
  reports: {
    title: "Reports & KPIs",
    description: "Understand performance across your dealership.",
    columns: [],
    fields: [],
  },
  vehicles: {
    title: "Vehicles",
    description: "Manage your listings, pricing, and vehicle details.",
    columns: [
      { key: "vehicle", label: "Vehicle" },
      { key: "stock", label: "Stock no." },
      { key: "type", label: "Body type" },
      { key: "status", label: "Status" },
      { key: "price", label: "Price" },
      { key: "updated", label: "Last updated" },
    ],
    fields: [
      { key: "vehicle", label: "Vehicle name", placeholder: "e.g. RAV4 Hybrid XSE" },
      { key: "stock", label: "Stock number", placeholder: "e.g. TY-2408" },
      { key: "type", label: "Body type", placeholder: "SUV, sedan, truck..." },
      { key: "price", label: "Listed price", placeholder: "e.g. $38,450" },
    ],
    statusKey: "status",
    dateKey: "updated",
    statuses: ["Available", "Reserved", "In service", "Sold"],
    actionLabel: "Add vehicle",
  },
  units: {
    title: "Units inventory",
    description: "Track stock levels and allocation across your Toyota range.",
    columns: [
      { key: "model", label: "Model" },
      { key: "year", label: "Model year" },
      { key: "available", label: "Available" },
      { key: "reserved", label: "Reserved" },
      { key: "status", label: "Stock status" },
      { key: "updated", label: "Updated" },
    ],
    fields: [
      { key: "model", label: "Model", placeholder: "e.g. Corolla Cross" },
      { key: "year", label: "Model year", placeholder: "e.g. 2025" },
      { key: "available", label: "Available units", placeholder: "e.g. 12" },
      { key: "reserved", label: "Reserved units", placeholder: "e.g. 3" },
    ],
    statusKey: "status",
    dateKey: "updated",
    statuses: ["In stock", "Low stock", "On order"],
    actionLabel: "Add units",
  },
  customers: {
    title: "Customers",
    description: "Keep customer details and follow-ups together.",
    columns: [
      { key: "customer", label: "Customer" },
      { key: "contact", label: "Contact" },
      { key: "location", label: "Location" },
      { key: "status", label: "Status" },
      { key: "lastVisit", label: "Last visit" },
      { key: "purchases", label: "Purchases" },
    ],
    fields: [
      { key: "customer", label: "Customer name", placeholder: "Full name" },
      { key: "contact", label: "Email or phone", placeholder: "name@example.com" },
      { key: "location", label: "Location", placeholder: "City or branch" },
      { key: "purchases", label: "Purchases", placeholder: "e.g. 1 vehicle" },
    ],
    statusKey: "status",
    dateKey: "lastVisit",
    statuses: ["Active", "New", "Follow-up"],
    actionLabel: "Add customer",
  },
  sales: {
    title: "Sales & transactions",
    description: "Review completed sales and transactions in progress.",
    columns: [
      { key: "reference", label: "Reference" },
      { key: "customer", label: "Customer" },
      { key: "vehicle", label: "Vehicle" },
      { key: "date", label: "Date" },
      { key: "status", label: "Status" },
      { key: "amount", label: "Amount" },
    ],
    fields: [
      { key: "reference", label: "Reference number", placeholder: "e.g. SO-10842" },
      { key: "customer", label: "Customer", placeholder: "Customer name" },
      { key: "vehicle", label: "Vehicle", placeholder: "Vehicle model" },
      { key: "amount", label: "Sale amount", placeholder: "e.g. $34,250" },
    ],
    statusKey: "status",
    dateKey: "date",
    statuses: ["Completed", "Processing", "Pending", "Cancelled"],
    actionLabel: "Add transaction",
  },
  staff: {
    title: "Staff & access",
    description: "Manage dealership team members and their workspace roles.",
    columns: [
      { key: "staff", label: "Team member" },
      { key: "email", label: "Email" },
      { key: "role", label: "Role" },
      { key: "department", label: "Department" },
      { key: "status", label: "Access" },
      { key: "lastActive", label: "Last active" },
    ],
    fields: [
      { key: "staff", label: "Team member", placeholder: "Full name" },
      { key: "email", label: "Email", placeholder: "name@dealership.com" },
      { key: "role", label: "Role", placeholder: "Sales manager, advisor..." },
      { key: "department", label: "Department", placeholder: "Sales, service..." },
    ],
    statusKey: "status",
    dateKey: "lastActive",
    statuses: ["Active", "Invited", "Suspended"],
    actionLabel: "Add team member",
  },
  activity: {
    title: "Activity monitor",
    description: "A recent record of changes made across this workspace.",
    columns: [
      { key: "action", label: "Activity" },
      { key: "user", label: "Team member" },
      { key: "area", label: "Area" },
      { key: "date", label: "Date" },
      { key: "time", label: "Time" },
      { key: "status", label: "Result" },
    ],
    fields: [
      { key: "action", label: "Activity", placeholder: "What happened?" },
      { key: "user", label: "Team member", placeholder: "Name" },
      { key: "area", label: "Area", placeholder: "Vehicles, customers..." },
      { key: "time", label: "Time", placeholder: "e.g. 10:42 AM" },
    ],
    statusKey: "status",
    dateKey: "date",
    statuses: ["Complete", "Review needed"],
    actionLabel: "Log activity",
  },
  "test-drives": {
    title: "Test drives",
    description: "Schedule visits and keep every drive on track.",
    columns: [
      { key: "customer", label: "Customer" },
      { key: "vehicle", label: "Vehicle" },
      { key: "date", label: "Date & time" },
      { key: "advisor", label: "Advisor" },
      { key: "status", label: "Status" },
      { key: "contact", label: "Contact" },
    ],
    fields: [
      { key: "customer", label: "Customer", placeholder: "Full name" },
      { key: "vehicle", label: "Vehicle", placeholder: "Vehicle model" },
      { key: "date", label: "Date & time", placeholder: "e.g. Nov 29, 1:30 PM" },
      { key: "advisor", label: "Advisor", placeholder: "Team member" },
      { key: "contact", label: "Contact", placeholder: "Email or phone" },
    ],
    statusKey: "status",
    dateKey: "date",
    statuses: ["Scheduled", "Confirmed", "Completed", "Reschedule"],
    actionLabel: "Schedule a drive",
  },
};

const initialRows: Partial<Record<PageKey, DataRow[]>> = {
  vehicles: [
    { id: "v1", vehicle: "RAV4 Hybrid XSE", stock: "TY-2408", type: "SUV", status: "Available", price: "$38,450", updated: "Today" },
    { id: "v2", vehicle: "Camry XLE", stock: "TY-2396", type: "Sedan", status: "Reserved", price: "$34,120", updated: "Today" },
    { id: "v3", vehicle: "Tacoma TRD Sport", stock: "TY-2388", type: "Truck", status: "Available", price: "$42,890", updated: "Yesterday" },
    { id: "v4", vehicle: "Corolla Cross LE", stock: "TY-2371", type: "SUV", status: "In service", price: "$27,650", updated: "Nov 25, 2025" },
    { id: "v5", vehicle: "Prius Limited", stock: "TY-2364", type: "Hatchback", status: "Available", price: "$36,280", updated: "Nov 24, 2025" },
    { id: "v6", vehicle: "Highlander Hybrid", stock: "TY-2352", type: "SUV", status: "Sold", price: "$46,790", updated: "Nov 22, 2025" },
  ],
  units: [
    { id: "u1", model: "RAV4", year: "2025", available: "18", reserved: "6", status: "In stock", updated: "Today" },
    { id: "u2", model: "Camry", year: "2025", available: "12", reserved: "4", status: "In stock", updated: "Today" },
    { id: "u3", model: "Tacoma", year: "2025", available: "4", reserved: "8", status: "Low stock", updated: "Yesterday" },
    { id: "u4", model: "Corolla Cross", year: "2025", available: "9", reserved: "2", status: "In stock", updated: "Nov 25, 2025" },
    { id: "u5", model: "Prius", year: "2025", available: "0", reserved: "5", status: "On order", updated: "Nov 24, 2025" },
  ],
  customers: [
    { id: "c1", customer: "Emily Carter", contact: "emily.carter@email.com", location: "North District", status: "Active", lastVisit: "Today", purchases: "2 vehicles" },
    { id: "c2", customer: "Marcus Lee", contact: "marcus.lee@email.com", location: "Westside", status: "Follow-up", lastVisit: "Yesterday", purchases: "1 vehicle" },
    { id: "c3", customer: "Sophia Nguyen", contact: "sophia.nguyen@email.com", location: "Downtown", status: "New", lastVisit: "Nov 26, 2025", purchases: "No purchases" },
    { id: "c4", customer: "Daniel Brooks", contact: "daniel.brooks@email.com", location: "North District", status: "Active", lastVisit: "Nov 24, 2025", purchases: "3 vehicles" },
    { id: "c5", customer: "Ava Patel", contact: "ava.patel@email.com", location: "Eastside", status: "Active", lastVisit: "Nov 22, 2025", purchases: "1 vehicle" },
  ],
  sales: [
    { id: "s1", reference: "SO-10842", customer: "Emily Carter", vehicle: "RAV4 Hybrid XSE", date: "Nov 28, 2025", status: "Completed", amount: "$38,450" },
    { id: "s2", reference: "SO-10841", customer: "Marcus Lee", vehicle: "Camry XLE", date: "Nov 28, 2025", status: "Processing", amount: "$34,120" },
    { id: "s3", reference: "SO-10839", customer: "Daniel Brooks", vehicle: "Tacoma TRD Sport", date: "Nov 27, 2025", status: "Completed", amount: "$42,890" },
    { id: "s4", reference: "SO-10835", customer: "Ava Patel", vehicle: "Prius Limited", date: "Nov 26, 2025", status: "Pending", amount: "$36,280" },
    { id: "s5", reference: "SO-10832", customer: "Owen Miller", vehicle: "Corolla Cross LE", date: "Nov 25, 2025", status: "Completed", amount: "$27,650" },
  ],
  staff: [
    { id: "st1", staff: "Jordan Ramirez", email: "j.ramirez@toyota.com", role: "Sales manager", department: "Sales", status: "Active", lastActive: "Now" },
    { id: "st2", staff: "Taylor Kim", email: "t.kim@toyota.com", role: "Sales advisor", department: "Sales", status: "Active", lastActive: "12 min ago" },
    { id: "st3", staff: "Morgan Ellis", email: "m.ellis@toyota.com", role: "Service advisor", department: "Service", status: "Active", lastActive: "1 hr ago" },
    { id: "st4", staff: "Casey Johnson", email: "c.johnson@toyota.com", role: "Inventory specialist", department: "Inventory", status: "Invited", lastActive: "Not active" },
  ],
  activity: [
    { id: "a1", action: "Updated vehicle price", user: "Jordan Ramirez", area: "Vehicles", date: "Today", time: "10:42 AM", status: "Complete" },
    { id: "a2", action: "Added a new customer", user: "Taylor Kim", area: "Customers", date: "Today", time: "10:18 AM", status: "Complete" },
    { id: "a3", action: "Reserved a vehicle", user: "Jordan Ramirez", area: "Sales", date: "Today", time: "9:56 AM", status: "Complete" },
    { id: "a4", action: "Changed access role", user: "Jordan Ramirez", area: "Staff", date: "Yesterday", time: "4:32 PM", status: "Review needed" },
    { id: "a5", action: "Confirmed a test drive", user: "Morgan Ellis", area: "Test drives", date: "Yesterday", time: "3:07 PM", status: "Complete" },
  ],
  "test-drives": [
    { id: "td1", customer: "Sophia Nguyen", vehicle: "RAV4 Hybrid XSE", date: "Today, 1:30 PM", advisor: "Taylor Kim", status: "Confirmed", contact: "sophia.nguyen@email.com" },
    { id: "td2", customer: "Marcus Lee", vehicle: "Camry XLE", date: "Today, 3:00 PM", advisor: "Jordan Ramirez", status: "Scheduled", contact: "marcus.lee@email.com" },
    { id: "td3", customer: "Ava Patel", vehicle: "Prius Limited", date: "Tomorrow, 10:00 AM", advisor: "Taylor Kim", status: "Scheduled", contact: "ava.patel@email.com" },
    { id: "td4", customer: "Owen Miller", vehicle: "Tacoma TRD Sport", date: "Nov 29, 11:30 AM", advisor: "Jordan Ramirez", status: "Reschedule", contact: "owen.miller@email.com" },
  ],
};

const salesBars = [
  { month: "Jun", value: 42 },
  { month: "Jul", value: 58 },
  { month: "Aug", value: 49 },
  { month: "Sep", value: 73 },
  { month: "Oct", value: 64 },
  { month: "Nov", value: 88 },
];

function getStoredRows(): Partial<Record<PageKey, DataRow[]>> {
  try {
    const stored = window.localStorage.getItem("toyota-dealership-rows");
    if (stored) return JSON.parse(stored) as Partial<Record<PageKey, DataRow[]>>;
  } catch (error) {
    console.error("Could not load saved dealership records.", error);
  }
  return initialRows;
}

let cachedRows: Partial<Record<PageKey, DataRow[]>> | null = null;
const rowSubscribers = new Set<() => void>();

function getRowsSnapshot() {
  if (typeof window === "undefined") return initialRows;
  if (!cachedRows) cachedRows = getStoredRows();
  return cachedRows;
}

function subscribeToRows(listener: () => void) {
  rowSubscribers.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === "toyota-dealership-rows") {
      cachedRows = null;
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    rowSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function updateRows(updater: (current: Partial<Record<PageKey, DataRow[]>>) => Partial<Record<PageKey, DataRow[]>>) {
  const next = updater(getRowsSnapshot());
  window.localStorage.setItem("toyota-dealership-rows", JSON.stringify(next));
  cachedRows = next;
  rowSubscribers.forEach((listener) => listener());
}

function Dashboard({
  userName,
  onNavigate,
  onExportInventory,
  recentActivity,
}: {
  userName: string;
  onNavigate: (page: PageKey) => void;
  onExportInventory: () => void;
  recentActivity: DataRow[];
}) {
  const [inventoryOptionsOpen, setInventoryOptionsOpen] = useState(false);
  const [salesPeriod, setSalesPeriod] = useState("Last 6 months");
  const chartBars = salesPeriod === "Last 3 months" ? salesBars.slice(-3) : salesBars;

  return (
    <div className="dashboard-content">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">FRIDAY, NOVEMBER 28, 2025</p>
          <h1>Good morning, {userName}</h1>
          <p className="welcome-copy">Here&apos;s what&apos;s happening at your dealership today.</p>
        </div>
        <button className="button button-outline" onClick={() => onNavigate("reports")}>
          <span className="button-glyph">▥</span>
          View reports
        </button>
      </section>

      <section className="metric-grid" aria-label="Dealership performance summary">
        <article className="metric-card">
          <div className="metric-topline"><span>Vehicle inventory</span><span className="metric-icon red">▣</span></div>
          <div className="metric-number">128</div>
          <div className="metric-foot"><span className="metric-change">+8.2%</span><span>from last month</span></div>
          <div className="metric-spark spark-red"><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
        <article className="metric-card">
          <div className="metric-topline"><span>Sales this month</span><span className="metric-icon green">↗</span></div>
          <div className="metric-number">42</div>
          <div className="metric-foot"><span className="metric-change">+12.5%</span><span>from last month</span></div>
          <div className="metric-spark spark-green"><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
        <article className="metric-card">
          <div className="metric-topline"><span>Revenue this month</span><span className="metric-icon orange">$</span></div>
          <div className="metric-number">$1.24M</div>
          <div className="metric-foot"><span className="metric-change">+6.8%</span><span>from last month</span></div>
          <div className="metric-spark spark-orange"><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
        <article className="metric-card">
          <div className="metric-topline"><span>Test drives</span><span className="metric-icon blue">⌁</span></div>
          <div className="metric-number">18</div>
          <div className="metric-foot"><span className="metric-change">+3 today</span><span>scheduled this week</span></div>
          <div className="metric-spark spark-blue"><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel sales-panel">
          <div className="panel-heading">
            <div><h2>Sales overview</h2><p>Monthly performance at a glance</p></div>
            <label className="select-control">
              <select className="select-button" aria-label="Sales chart period" value={salesPeriod} onChange={(event) => setSalesPeriod(event.target.value)}>
                <option>Last 6 months</option>
                <option>Last 3 months</option>
              </select>
              <span aria-hidden="true">⌄</span>
            </label>
          </div>
          <div className="chart-summary"><strong>$1,240,850</strong><span className="metric-change">+6.8%</span><span className="muted">vs. previous period</span></div>
          <div className="bar-chart" role="img" aria-label={`Sales from ${chartBars[0].month} to ${chartBars[chartBars.length - 1].month}`}>
            <div className="chart-scale"><span>$250k</span><span>$180k</span><span>$110k</span><span>$40k</span></div>
            <div className="chart-plot">
              <div className="chart-grid-lines"><i /><i /><i /><i /></div>
              <div className="bar-list" style={{ gridTemplateColumns: `repeat(${chartBars.length}, minmax(0, 1fr))` }}>
                {chartBars.map((bar) => (
                  <div className="bar-column" key={bar.month}>
                    <span className="bar-value" style={{ height: `${bar.value}%` }} />
                    <span className="bar-month">{bar.month}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>

        <article className="panel inventory-panel">
          <div className="panel-heading">
            <div><h2>Inventory snapshot</h2><p>Available units by model</p></div>
            <div className="inventory-options">
              <button
                className="icon-button"
                aria-label="More inventory options"
                aria-expanded={inventoryOptionsOpen}
                onClick={() => setInventoryOptionsOpen((open) => !open)}
              >
                ···
              </button>
              {inventoryOptionsOpen && (
                <div className="inventory-options-menu">
                  <button onClick={() => { onNavigate("vehicles"); setInventoryOptionsOpen(false); }}>View vehicles</button>
                  <button onClick={() => { onExportInventory(); setInventoryOptionsOpen(false); }}>Export vehicles</button>
                </div>
              )}
            </div>
          </div>
          <div className="inventory-total"><strong>128</strong><span>total vehicles</span></div>
          <div className="inventory-list">
            <div className="inventory-row"><span className="model-mark rav">R</span><span className="model-name">RAV4</span><span className="inventory-count">38</span><span className="inventory-share">30%</span></div>
            <div className="inventory-row"><span className="model-mark cam">C</span><span className="model-name">Camry</span><span className="inventory-count">26</span><span className="inventory-share">20%</span></div>
            <div className="inventory-row"><span className="model-mark tac">T</span><span className="model-name">Tacoma</span><span className="inventory-count">22</span><span className="inventory-share">17%</span></div>
            <div className="inventory-row"><span className="model-mark oth">+</span><span className="model-name">Other models</span><span className="inventory-count">42</span><span className="inventory-share">33%</span></div>
          </div>
          <button className="text-link" onClick={() => onNavigate("units")}>View all inventory <span>→</span></button>
        </article>
      </section>

      <section className="dashboard-grid lower-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div><h2>Recent activity</h2><p>Latest updates from your team</p></div>
            <button className="text-link" onClick={() => onNavigate("activity")}>View all <span>→</span></button>
          </div>
          <div className="activity-list">
            {recentActivity.slice(0, 4).map((item, index) => {
              const user = item.user ?? "Workspace";
              const initials = user.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase();
              const displayTime = item.date === "Today" ? item.time : item.date;
              return (
              <div className="activity-row" key={item.id}>
                <span className={`avatar avatar-${["coral", "blue", "green", "violet"][index % 4]}`}>{initials}</span>
                <div className="activity-details"><strong>{item.action}</strong><span>{user} · {item.area}</span></div>
                <time>{displayTime}</time>
              </div>
              );
            })}
            {recentActivity.length === 0 && <div className="empty-table">No activity recorded yet.</div>}
          </div>
        </article>
        <article className="panel schedule-panel">
          <div className="panel-heading">
            <div><h2>Today&apos;s test drives</h2><p>3 appointments scheduled</p></div>
            <button className="text-link" onClick={() => onNavigate("test-drives")}>View all <span>→</span></button>
          </div>
          <div className="schedule-list">
            <div className="schedule-row"><time>1:30 PM</time><span className="schedule-rule" /><div><strong>Sophia Nguyen</strong><span>RAV4 Hybrid XSE</span></div><span className="status-badge status-confirmed">Confirmed</span></div>
            <div className="schedule-row"><time>3:00 PM</time><span className="schedule-rule" /><div><strong>Marcus Lee</strong><span>Camry XLE</span></div><span className="status-badge status-scheduled">Scheduled</span></div>
            <div className="schedule-row"><time>4:15 PM</time><span className="schedule-rule" /><div><strong>Olivia Chen</strong><span>Corolla Cross LE</span></div><span className="status-badge status-scheduled">Scheduled</span></div>
          </div>
        </article>
      </section>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (name: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }
    const name = email.split("@")[0].split(/[._-]/)[0];
    onLogin(name.charAt(0).toUpperCase() + name.slice(1));
  }

  return (
    <main className="login-screen">
      <div className="login-aside">
        <div className="login-brand"><span className="toyota-mark">T</span><span>TOYOTA <small>DEALER MANAGEMENT</small></span></div>
        <div className="login-aside-copy">
          <p className="eyebrow">DEALERSHIP OPERATIONS</p>
          <h1>Everything in<br />one place.</h1>
          <p>Manage your inventory, customers, and team with a clearer view of your business.</p>
        </div>
        <span className="login-aside-foot">A better way to run your dealership.</span>
      </div>
      <div className="login-main">
        <form className="login-form" onSubmit={submit}>
          <span className="login-mobile-mark"><span className="toyota-mark">T</span> TOYOTA</span>
          <p className="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your account</h2>
          <p className="login-intro">Enter your details to access your dealership workspace.</p>
          <label className="form-field"><span>Email address</span><input autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@dealership.com" /></label>
          <label className="form-field"><span>Password</span><input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary login-submit" type="submit">Sign in <span>→</span></button>
          <p className="demo-notice">Demo workspace. Use any email and password to continue.</p>
          <p className="login-help">Need access? <a href="mailto:admin@toyota.example">Contact your administrator</a></p>
        </form>
        <span className="login-copyright">© 2025 Toyota Dealership Management</span>
      </div>
    </main>
  );
}

function RecordTable({
  config,
  rows,
  onEdit,
}: {
  config: PageConfig;
  rows: DataRow[];
  onEdit: (row: DataRow) => void;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead><tr>{config.columns.map((column) => <th key={column.key}>{column.label}</th>)}<th className="action-heading"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} onClick={() => onEdit(row)} tabIndex={0} onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onEdit(row);
              }
            }}>
              {config.columns.map((column, index) => (
                <td key={column.key}>
                  {column.key === config.statusKey
                    ? <span className={`status-badge ${statusClass(row[column.key] ?? "")}`}>{row[column.key] || "Not set"}</span>
                    : index === 0
                      ? <span className="primary-cell">{row[column.key] || "Not set"}</span>
                      : <span className={index === 1 ? "secondary-cell" : ""}>{row[column.key] || "—"}</span>}
                </td>
              ))}
              <td className="row-action"><button className="row-edit" onClick={(event) => { event.stopPropagation(); onEdit(row); }}>Edit</button><span aria-hidden="true">→</span></td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td className="empty-table" colSpan={config.columns.length + 1}><strong>No matching records</strong><span>Try changing your search or status filter.</span></td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function statusClass(status: string) {
  const value = status.toLowerCase();
  if (["available", "active", "completed", "confirmed", "complete", "in stock"].includes(value)) return "status-positive";
  if (["reserved", "processing", "scheduled", "invited", "low stock"].includes(value)) return "status-pending";
  if (["sold", "suspended", "cancelled", "review needed", "reschedule"].includes(value)) return "status-muted";
  if (value === "new") return "status-blue";
  if (value === "follow-up") return "status-orange";
  return "status-neutral";
}

function RecordDialog({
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
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={dialogRef} className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-heading">
          <div><p className="eyebrow">{row ? "RECORD DETAILS" : "NEW RECORD"}</p><h2 id="dialog-title">{row ? "Edit record" : config.actionLabel}</h2></div>
          <button className="icon-button dialog-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <form onSubmit={submit}>
          <div className="dialog-fields">
            {config.fields.map((field) => (
              <label className="form-field" key={field.key}>
                <span>{field.label}</span>
                <input value={values[field.key] ?? ""} placeholder={field.placeholder} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} />
              </label>
            ))}
            {config.statuses && <label className="form-field"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}>{config.statuses.map((item) => <option key={item}>{item}</option>)}</select></label>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">{row ? "Save changes" : "Create record"}</button></div>
        </form>
      </section>
    </div>
  );
}

export default function Home() {
  const [activePage, setActivePage] = useState<PageKey>("overview");
  const rows = useSyncExternalStore(subscribeToRows, getRowsSnapshot, () => initialRows);
  const [signedIn, setSignedIn] = useState(true);
  const [userName, setUserName] = useState("Jordan");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<DataRow | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [tablePage, setTablePage] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);
  const pageSize = 5;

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
    const matchesStatus = statusFilter === "All statuses" || !config?.statusKey || row[config.statusKey] === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const pageRows = visibleRows.slice((tablePage - 1) * pageSize, tablePage * pageSize);
  const firstVisibleRow = visibleRows.length === 0 ? 0 : (tablePage - 1) * pageSize + 1;
  const lastVisibleRow = Math.min(tablePage * pageSize, visibleRows.length);
  const profileName = userName === "Jordan" ? "Jordan Ramirez" : userName;
  const profileInitials = userName === "Jordan" ? "JR" : userName.slice(0, 2).toUpperCase();

  function navigate(page: PageKey) {
    setActivePage(page);
    setSearch("");
    setStatusFilter("All statuses");
    setTablePage(1);
    setSidebarOpen(false);
  }

  function exportRows() {
    if (!config) return;
    const csvRows = [config.columns.map((column) => column.label), ...visibleRows.map((row) => config.columns.map((column) => row[column.key] ?? ""))];
    const csv = csvRows.map((line) => line.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")).join("\r\n");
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
      ...(rows.vehicles ?? []).map((row) => inventoryConfig.columns.map((column) => row[column.key] ?? "")),
    ];
    const csv = csvRows.map((line) => line.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "vehicles.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Your vehicle export is ready.");
  }

  function saveRecord(values: Record<string, string>, status: string) {
    if (!config) return;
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

  if (!signedIn) {
    return <Login onLogin={(name) => { setUserName(name); setSignedIn(true); setNotice(`Welcome, ${name}.`); }} />;
  }

  return (
    <main className="app-shell">
      {sidebarOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <a className="brand-lockup" href="#" onClick={(event) => { event.preventDefault(); navigate("overview"); }}>
          <span className="toyota-mark">T</span><span className="brand-name">TOYOTA<small>DEALER MANAGEMENT</small></span>
        </a>
        <button className="dealer-switcher" onClick={() => setNotice("You are viewing North District Toyota.")}>
          <span className="dealer-avatar">N</span><span className="dealer-name">North District<small>Dealership workspace</small></span><span className="switch-chevron">⌄</span>
        </button>
        <nav className="side-navigation" aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.group}>
              <p>{group.group}</p>
              {group.items.map((item) => (
                <button className={`nav-item ${activePage === item.key ? "nav-item-active" : ""}`} key={item.key} onClick={() => navigate(item.key)}>
                  <span className="nav-glyph" aria-hidden="true">{item.glyph}</span><span>{item.label}</span>
                  {item.key === "test-drives" && <span className="nav-count">3</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="help-card" onClick={() => setNotice("For workspace help, contact your dealership administrator.")}><span className="help-icon">?</span><div><strong>Need a hand?</strong><span>Visit the help center</span></div><span className="help-arrow">↗</span></button>
          <button className="profile-button" onClick={() => setSignedIn(false)}>
            <span className="profile-avatar">{profileInitials}</span>
            <span className="profile-info"><strong>{profileName}</strong><small>Administrator</small></span>
            <span className="profile-menu">···</span>
          </button>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><span /><span /><span /></button>
          <div className="breadcrumbs"><span>North District</span><span className="crumb-slash">/</span><strong>{activePage === "overview" ? "Overview" : config?.title}</strong></div>
          <div className="topbar-actions">
            <label className="global-search"><span aria-hidden="true">⌕</span><input ref={searchRef} aria-label="Search current page" placeholder="Search anything..." value={search} onChange={(event) => { setSearch(event.target.value); setTablePage(1); }} /><kbd>⌘ K</kbd></label>
            <button className="top-icon-button" aria-label="Help" onClick={() => setNotice("Help center is available through your administrator.")}>?</button>
            <button className="notification-button" aria-label="Notifications, 2 unread" onClick={() => setNotice("You have 2 unread notifications.")}>♧<span /></button>
            <button className="top-profile" aria-label={`Signed in as ${userName}`} onClick={() => setSignedIn(false)}>{profileInitials}</button>
          </div>
        </header>

        <div className="content-area">
          {activePage === "overview" ? (
            <Dashboard userName={userName} onNavigate={navigate} onExportInventory={exportInventory} recentActivity={rows.activity ?? []} />
          ) : config ? (
            <section className="records-page">
              <div className="records-heading">
                <div><p className="eyebrow">DEALERSHIP WORKSPACE</p><h1>{config.title}</h1><p>{config.description}</p></div>
                {config.actionLabel && <button className="button button-primary" onClick={() => { setEditingRow(null); setDialogOpen(true); }}><span className="plus-mark">+</span>{config.actionLabel}</button>}
              </div>
              {activePage === "reports" ? (
                <Reports onNavigate={navigate} />
              ) : (
                <div className="records-panel">
                  <div className="records-toolbar">
                    <div className="record-count">{visibleRows.length} records</div>
                    <div className="table-tools">
                      <label className="table-search"><span>⌕</span><input aria-label={`Search ${config.title}`} placeholder="Search records" value={search} onChange={(event) => { setSearch(event.target.value); setTablePage(1); }} /></label>
                      {config.statusKey && <select className="filter-select" aria-label="Filter by status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setTablePage(1); }}><option>All statuses</option>{config.statuses?.map((status) => <option key={status}>{status}</option>)}</select>}
                      <button className="button button-outline export-button" onClick={exportRows}><span>↓</span> Export</button>
                    </div>
                  </div>
                  <RecordTable config={config} rows={pageRows} onEdit={(row) => { setEditingRow(row); setDialogOpen(true); }} />
                  <div className="table-footer">
                    <span>Showing {firstVisibleRow}–{lastVisibleRow} of {visibleRows.length} matching records</span>
                    <div>
                      <button disabled={tablePage <= 1} aria-label="Previous page" onClick={() => setTablePage((page) => Math.max(1, page - 1))}>‹</button>
                      <span className="page-number" aria-live="polite">{tablePage} / {pageCount}</span>
                      <button disabled={tablePage >= pageCount} aria-label="Next page" onClick={() => setTablePage((page) => Math.min(pageCount, page + 1))}>›</button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          ) : null}
          <footer className="page-footer"><span>© 2025 Toyota Dealership Management</span><span><button className="footer-action" onClick={() => setNotice("For workspace help, contact your dealership administrator.")}>Support</button><button className="footer-action" onClick={() => setNotice("Privacy information is managed by your dealership.")}>Privacy</button><span>Demo workspace</span></span></footer>
        </div>
      </section>

      {dialogOpen && config && <RecordDialog config={config} row={editingRow} onClose={() => { setDialogOpen(false); setEditingRow(null); }} onSave={saveRecord} />}
      {notice && <div className="toast" role="status"><span className="toast-check">✓</span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification">×</button></div>}
    </main>
  );
}

function Reports({ onNavigate }: { onNavigate: (page: PageKey) => void }) {
  return (
    <div className="reports-content">
      <div className="report-period"><span>Reporting period</span><span className="period-label">November 2025</span></div>
      <div className="report-stat-grid">
        <article className="report-stat"><span>Total sales</span><strong>$1,240,850</strong><small className="metric-change">+6.8% from October</small></article>
        <article className="report-stat"><span>Vehicles sold</span><strong>42</strong><small className="metric-change">+12.5% from October</small></article>
        <article className="report-stat"><span>Active customers</span><strong>188</strong><small className="metric-change">+8.2% from October</small></article>
        <article className="report-stat"><span>Vehicles listed</span><strong>128</strong><small className="metric-change">+4.1% from October</small></article>
      </div>
      <div className="report-panels">
        <article className="panel report-chart">
          <div className="panel-heading"><div><h2>Monthly sales</h2><p>Sales volume for the last six months</p></div><span className="chart-legend"><i /> Sales</span></div>
          <div className="report-bars">{[48, 64, 54, 72, 66, 92].map((height, index) => <div className="report-bar-column" key={salesBars[index].month}><span style={{ height: `${height}%` }} /><small>{salesBars[index].month}</small></div>)}</div>
        </article>
        <article className="panel report-source">
          <div className="panel-heading"><div><h2>Sales by model</h2><p>Units sold this month</p></div></div>
          <div className="model-sales-list"><div><span>RAV4</span><strong>14</strong><i style={{ width: "78%" }} /></div><div><span>Camry</span><strong>11</strong><i style={{ width: "62%" }} /></div><div><span>Tacoma</span><strong>8</strong><i style={{ width: "46%" }} /></div><div><span>Other models</span><strong>9</strong><i style={{ width: "51%" }} /></div></div>
        </article>
      </div>
      <button className="text-link report-link" onClick={() => onNavigate("sales")}>Review sales transactions <span>→</span></button>
    </div>
  );
}
