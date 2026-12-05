import { live, getLiveRows, subscribeLive } from "@/app/_lib/dealership-live";
import { formatMoney } from "./format";
import type {
  DataRow,
  NavigationIcon as NavigationIconName,
  PageConfig,
  PageKey,
} from "./dealership";

const MAX_MODEL_YEAR = new Date().getFullYear() + 1;

export const navigation: {
  group: string;
  items: { key: PageKey; label: string; glyph: NavigationIconName }[];
}[] = [
  {
    group: "Main menu",
    items: [
      { key: "overview", label: "Dashboard", glyph: "overview" },
      { key: "vehicles", label: "Vehicles", glyph: "vehicles" },
      { key: "customers", label: "Customers", glyph: "customers" },
      { key: "sales", label: "Sales & transactions", glyph: "sales" },
      { key: "units", label: "Inventory", glyph: "inventory" },
      { key: "test-drives", label: "Test drives", glyph: "test-drives" },
    ],
  },
  {
    group: "Management",
    items: [
      { key: "reports", label: "Reports", glyph: "reports" },
      { key: "staff", label: "Staff & access", glyph: "staff" },
      { key: "activity", label: "Activity monitoring", glyph: "activity" },
    ],
  },
];

export const pageConfig: Partial<Record<PageKey, PageConfig>> = {
  reports: {
    title: "Reports",
    description: "Understand performance across your dealership.",
    columns: [],
    fields: [],
  },
  vehicles: {
    title: "Vehicles",
    description:
      "Manage dealership vehicles, specifications, pricing, and availability.",
    tableTitle: "Vehicle catalog",
    summaryStats: [
      {
        label: "Total vehicles",
        note: "Across dealership inventory",
        icon: "vehicles",
      },
      { label: "Available", note: "Ready for sale", icon: "inventory" },
      { label: "Reserved", note: "Allocated to customers", icon: "sales" },
      { label: "In service", note: "Under maintenance", icon: "activity" },
    ],
    columns: [
      { key: "vehicle", label: "Vehicle" },
      { key: "stock", label: "Stock no." },
      { key: "type", label: "Body type" },
      { key: "status", label: "Status" },
      { key: "price", label: "Price" },
      { key: "updated", label: "Last updated" },
    ],
    fields: [
      {
        key: "vehicle",
        label: "Vehicle name",
        placeholder: "e.g. RAV4 Hybrid XSE",
      },
      {
        key: "year",
        label: "Model year",
        placeholder: "e.g. 2026",
        type: "number",
        required: false,
        min: 1990,
        max: MAX_MODEL_YEAR,
      },
      { key: "stock", label: "Stock number", placeholder: "e.g. TY-2408" },
      { key: "type", label: "Body type", placeholder: "SUV, sedan, truck..." },
      { key: "price", label: "Listed price", placeholder: "e.g. 38,450" },
    ],
    statusKey: "status",
    dateKey: "updated",
    statuses: ["Available", "Reserved", "In service", "Sold"],
    actionLabel: "Add vehicle",
  },
  units: {
    title: "Units inventory",
    description: "Track dealership stock levels and allocation.",
    tableTitle: "Inventory list",
    summaryStats: [
      { label: "Total units", note: "Across all models", icon: "inventory" },
      { label: "Available units", note: "Ready for sale", icon: "vehicles" },
      {
        label: "Reserved units",
        note: "Allocated to customers",
        icon: "sales",
      },
      {
        label: "On order",
        note: "Models awaiting delivery",
        icon: "test-drives",
      },
      { label: "Low stock", note: "Models to review", icon: "activity" },
    ],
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
      {
        key: "year",
        label: "Model year",
        placeholder: "e.g. 2025",
        type: "number",
        min: 1990,
        max: MAX_MODEL_YEAR,
      },
      {
        key: "available",
        label: "Available units",
        placeholder: "e.g. 12",
        type: "number",
        min: 0,
      },
      {
        key: "reserved",
        label: "Reserved units",
        placeholder: "e.g. 3",
        type: "number",
        min: 0,
      },
    ],
    statusKey: "status",
    dateKey: "updated",
    statuses: ["In stock", "Low stock", "On order"],
    actionLabel: "Add units",
  },
  customers: {
    title: "Customers",
    description: "Manage customer profiles, inquiries, and dealership visits.",
    tableTitle: "Customer directory",
    summaryStats: [
      {
        label: "Total customers",
        note: "All dealership records",
        icon: "customers",
      },
      { label: "Active", note: "Current customer records", icon: "customers" },
      { label: "New", note: "Recently added records", icon: "activity" },
      { label: "Follow-up", note: "Awaiting contact", icon: "sales" },
    ],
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
      {
        key: "contact",
        label: "Email or phone",
        placeholder: "name@example.com",
        required: false,
      },
      {
        key: "location",
        label: "Location",
        placeholder: "City or branch",
        required: false,
      },
      {
        key: "lastVisit",
        label: "Last visit",
        placeholder: "e.g. Dec 4, 2026",
        type: "date",
        required: false,
      },
    ],
    statusKey: "status",
    dateKey: "lastVisit",
    statuses: ["Active", "New", "Follow-up"],
    actionLabel: "Add customer",
  },
  sales: {
    title: "Sales & transactions",
    description: "Review completed sales and transactions in progress.",
    tableTitle: "Transaction history",
    summaryStats: [
      {
        label: "Total revenue",
        note: "From completed transactions",
        icon: "sales",
      },
      {
        label: "Completed sales",
        note: "Listed transactions",
        icon: "vehicles",
      },
      {
        label: "Pending transactions",
        note: "Require attention",
        icon: "activity",
      },
      {
        label: "Average sale",
        note: "Per completed transaction",
        icon: "reports",
      },
    ],
    columns: [
      { key: "reference", label: "Reference" },
      { key: "customer", label: "Customer" },
      { key: "vehicle", label: "Vehicle" },
      { key: "date", label: "Date" },
      { key: "status", label: "Status" },
      { key: "amount", label: "Amount" },
    ],
    fields: [
      {
        key: "reference",
        label: "Reference number",
        placeholder: "e.g. SO-10842",
      },
      { key: "customer", label: "Customer", placeholder: "Customer name" },
      { key: "vehicle", label: "Vehicle", placeholder: "Vehicle model" },
      {
        key: "date",
        label: "Sale date",
        placeholder: "e.g. Nov 28, 2026",
        type: "date",
        required: false,
      },
      { key: "amount", label: "Sale amount", placeholder: "e.g. 34,250" },
    ],
    statusKey: "status",
    dateKey: "date",
    statuses: ["Completed", "Processing", "Pending", "Cancelled"],
    actionLabel: "Add transaction",
  },
  staff: {
    title: "Staff & access",
    description: "Manage dealership team members and their workspace roles.",
    tableTitle: "Staff directory",
    summaryStats: [
      { label: "Total staff", note: "In the directory", icon: "staff" },
      { label: "Active", note: "With current access", icon: "customers" },
      { label: "Roles", note: "Across departments", icon: "reports" },
      { label: "Invited", note: "Awaiting acceptance", icon: "activity" },
    ],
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
      {
        key: "email",
        label: "Email",
        placeholder: "name@dealership.com",
        type: "email",
      },
      { key: "role", label: "Role", placeholder: "Sales manager, advisor..." },
      {
        key: "department",
        label: "Department",
        placeholder: "Sales, service...",
        required: false,
      },
    ],
    statusKey: "status",
    dateKey: "lastActive",
    statuses: ["Active", "Invited", "Suspended"],
    actionLabel: "Add team member",
  },
  activity: {
    title: "Activity monitor",
    description: "A recent record of changes made across this workspace.",
    tableTitle: "Activity log",
    summaryStats: [
      {
        label: "Total activities",
        note: "Recorded in this workspace",
        icon: "activity",
      },
      { label: "Today", note: "Actions recorded", icon: "reports" },
      {
        label: "Active users",
        note: "Members in the activity log",
        icon: "staff",
      },
      { label: "Review needed", note: "Actions to verify", icon: "sales" },
    ],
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
    tableTitle: "Test drive bookings",
    summaryStats: [
      {
        label: "Total test drives",
        note: "Bookings in this workspace",
        icon: "test-drives",
      },
      { label: "Confirmed", note: "Ready to go", icon: "customers" },
      { label: "Scheduled", note: "Awaiting confirmation", icon: "activity" },
      { label: "Reschedule", note: "Needs a new time", icon: "reports" },
    ],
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
      {
        key: "date",
        label: "Date & time",
        placeholder: "e.g. Nov 29, 1:30 PM",
      },
      {
        key: "advisor",
        label: "Advisor",
        placeholder: "Team member",
        required: false,
      },
      {
        key: "contact",
        label: "Contact",
        placeholder: "Email or phone",
        required: false,
      },
    ],
    statusKey: "status",
    dateKey: "date",
    statuses: ["Scheduled", "Confirmed", "Completed", "Reschedule"],
    actionLabel: "Schedule a drive",
  },
};

export const initialRows: Partial<Record<PageKey, DataRow[]>> = {
  vehicles: [
    {
      id: "v1",
      vehicle: "RAV4 Hybrid XSE",
      stock: "TY-2408",
      type: "SUV",
      status: "Available",
      price: formatMoney(38450),
      updated: "Today",
    },
    {
      id: "v2",
      vehicle: "Camry XLE",
      stock: "TY-2396",
      type: "Sedan",
      status: "Reserved",
      price: formatMoney(34120),
      updated: "Today",
    },
    {
      id: "v3",
      vehicle: "Tacoma TRD Sport",
      stock: "TY-2388",
      type: "Truck",
      status: "Available",
      price: formatMoney(42890),
      updated: "Yesterday",
    },
    {
      id: "v4",
      vehicle: "Corolla Cross LE",
      stock: "TY-2371",
      type: "SUV",
      status: "In service",
      price: formatMoney(27650),
      updated: "Nov 25, 2025",
    },
    {
      id: "v5",
      vehicle: "Prius Limited",
      stock: "TY-2364",
      type: "Hatchback",
      status: "Available",
      price: formatMoney(36280),
      updated: "Nov 24, 2025",
    },
    {
      id: "v6",
      vehicle: "Highlander Hybrid",
      stock: "TY-2352",
      type: "SUV",
      status: "Sold",
      price: formatMoney(46790),
      updated: "Nov 22, 2025",
    },
  ],
  units: [
    {
      id: "u1",
      model: "RAV4",
      year: "2025",
      available: "18",
      reserved: "6",
      status: "In stock",
      updated: "Today",
    },
    {
      id: "u2",
      model: "Camry",
      year: "2025",
      available: "12",
      reserved: "4",
      status: "In stock",
      updated: "Today",
    },
    {
      id: "u3",
      model: "Tacoma",
      year: "2025",
      available: "4",
      reserved: "8",
      status: "Low stock",
      updated: "Yesterday",
    },
    {
      id: "u4",
      model: "Corolla Cross",
      year: "2025",
      available: "9",
      reserved: "2",
      status: "In stock",
      updated: "Nov 25, 2025",
    },
    {
      id: "u5",
      model: "Prius",
      year: "2025",
      available: "0",
      reserved: "5",
      status: "On order",
      updated: "Nov 24, 2025",
    },
  ],
  customers: [
    {
      id: "c1",
      customer: "Emily Carter",
      contact: "emily.carter@email.com",
      location: "North District",
      status: "Active",
      lastVisit: "Today",
      purchases: "2 vehicles",
    },
    {
      id: "c2",
      customer: "Marcus Lee",
      contact: "marcus.lee@email.com",
      location: "Westside",
      status: "Follow-up",
      lastVisit: "Yesterday",
      purchases: "1 vehicle",
    },
    {
      id: "c3",
      customer: "Sophia Nguyen",
      contact: "sophia.nguyen@email.com",
      location: "Downtown",
      status: "New",
      lastVisit: "Nov 26, 2025",
      purchases: "No purchases",
    },
    {
      id: "c4",
      customer: "Daniel Brooks",
      contact: "daniel.brooks@email.com",
      location: "North District",
      status: "Active",
      lastVisit: "Nov 24, 2025",
      purchases: "3 vehicles",
    },
    {
      id: "c5",
      customer: "Ava Patel",
      contact: "ava.patel@email.com",
      location: "Eastside",
      status: "Active",
      lastVisit: "Nov 22, 2025",
      purchases: "1 vehicle",
    },
  ],
  sales: [
    {
      id: "s1",
      reference: "SO-10842",
      customer: "Emily Carter",
      vehicle: "RAV4 Hybrid XSE",
      date: "Dec 2, 2026",
      status: "Completed",
      amount: formatMoney(38450),
    },
    {
      id: "s2",
      reference: "SO-10841",
      customer: "Marcus Lee",
      vehicle: "Camry XLE",
      date: "Nov 28, 2026",
      status: "Processing",
      amount: formatMoney(34120),
    },
    {
      id: "s3",
      reference: "SO-10839",
      customer: "Daniel Brooks",
      vehicle: "Tacoma TRD Sport",
      date: "Nov 19, 2026",
      status: "Completed",
      amount: formatMoney(42890),
    },
    {
      id: "s4",
      reference: "SO-10835",
      customer: "Ava Patel",
      vehicle: "Prius Limited",
      date: "Oct 26, 2026",
      status: "Pending",
      amount: formatMoney(36280),
    },
    {
      id: "s5",
      reference: "SO-10832",
      customer: "Owen Miller",
      vehicle: "Corolla Cross LE",
      date: "Oct 14, 2026",
      status: "Completed",
      amount: formatMoney(27650),
    },
    {
      id: "s6",
      reference: "SO-10828",
      customer: "Sophia Nguyen",
      vehicle: "Highlander Hybrid",
      date: "Sep 18, 2026",
      status: "Completed",
      amount: formatMoney(46790),
    },
    {
      id: "s7",
      reference: "SO-10821",
      customer: "Emily Carter",
      vehicle: "RAV4 Hybrid XSE",
      date: "Aug 11, 2026",
      status: "Completed",
      amount: formatMoney(38450),
    },
    {
      id: "s8",
      reference: "SO-10814",
      customer: "Daniel Brooks",
      vehicle: "Camry XLE",
      date: "Jul 22, 2026",
      status: "Completed",
      amount: formatMoney(34120),
    },
    {
      id: "s9",
      reference: "SO-10805",
      customer: "Marcus Lee",
      vehicle: "Tacoma TRD Sport",
      date: "May 16, 2026",
      status: "Completed",
      amount: formatMoney(42890),
    },
  ],
  staff: [
    {
      id: "st1",
      staff: "Jordan Ramirez",
      email: "j.ramirez@toyota.com",
      role: "Sales manager",
      department: "Sales",
      status: "Active",
      lastActive: "Now",
    },
    {
      id: "st2",
      staff: "Taylor Kim",
      email: "t.kim@toyota.com",
      role: "Sales advisor",
      department: "Sales",
      status: "Active",
      lastActive: "12 min ago",
    },
    {
      id: "st3",
      staff: "Morgan Ellis",
      email: "m.ellis@toyota.com",
      role: "Service advisor",
      department: "Service",
      status: "Active",
      lastActive: "1 hr ago",
    },
    {
      id: "st4",
      staff: "Casey Johnson",
      email: "c.johnson@toyota.com",
      role: "Inventory specialist",
      department: "Inventory",
      status: "Invited",
      lastActive: "Not active",
    },
  ],
  activity: [
    {
      id: "a1",
      action: "Updated vehicle price",
      user: "Jordan Ramirez",
      area: "Vehicles",
      date: "Today",
      time: "10:42 AM",
      status: "Complete",
    },
    {
      id: "a2",
      action: "Added a new customer",
      user: "Taylor Kim",
      area: "Customers",
      date: "Today",
      time: "10:18 AM",
      status: "Complete",
    },
    {
      id: "a3",
      action: "Reserved a vehicle",
      user: "Jordan Ramirez",
      area: "Sales",
      date: "Today",
      time: "9:56 AM",
      status: "Complete",
    },
    {
      id: "a4",
      action: "Changed access role",
      user: "Jordan Ramirez",
      area: "Staff",
      date: "Yesterday",
      time: "4:32 PM",
      status: "Review needed",
    },
    {
      id: "a5",
      action: "Confirmed a test drive",
      user: "Morgan Ellis",
      area: "Test drives",
      date: "Yesterday",
      time: "3:07 PM",
      status: "Complete",
    },
  ],
  "test-drives": [
    {
      id: "td1",
      customer: "Sophia Nguyen",
      vehicle: "RAV4 Hybrid XSE",
      date: "Today, 1:30 PM",
      advisor: "Taylor Kim",
      status: "Confirmed",
      contact: "sophia.nguyen@email.com",
    },
    {
      id: "td2",
      customer: "Marcus Lee",
      vehicle: "Camry XLE",
      date: "Today, 3:00 PM",
      advisor: "Jordan Ramirez",
      status: "Scheduled",
      contact: "marcus.lee@email.com",
    },
    {
      id: "td3",
      customer: "Ava Patel",
      vehicle: "Prius Limited",
      date: "Tomorrow, 10:00 AM",
      advisor: "Taylor Kim",
      status: "Scheduled",
      contact: "ava.patel@email.com",
    },
    {
      id: "td4",
      customer: "Owen Miller",
      vehicle: "Tacoma TRD Sport",
      date: "Nov 29, 11:30 AM",
      advisor: "Jordan Ramirez",
      status: "Reschedule",
      contact: "owen.miller@email.com",
    },
  ],
};

function getStoredRows(): Partial<Record<PageKey, DataRow[]>> {
  try {
    const stored = window.localStorage.getItem("toyota-dealership-rows");
    if (stored)
      return JSON.parse(stored) as Partial<Record<PageKey, DataRow[]>>;
  } catch (error) {
    console.error("Could not load saved dealership records.", error);
  }
  return initialRows;
}

let cachedRows: Partial<Record<PageKey, DataRow[]>> | null = null;

const rowSubscribers = new Set<() => void>();

const emptyRows: Partial<Record<PageKey, DataRow[]>> = {};
export function getServerRows(): Partial<Record<PageKey, DataRow[]>> {
  return live ? emptyRows : initialRows;
}

export function getRowsSnapshot(): Partial<Record<PageKey, DataRow[]>> {
  if (live) return getLiveRows();
  if (typeof window === "undefined") return initialRows;
  if (!cachedRows) cachedRows = getStoredRows();
  return cachedRows;
}

export function subscribeToRows(listener: () => void): () => void {
  if (live) return subscribeLive(listener);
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

export function updateRows(
  updater: (
    current: Partial<Record<PageKey, DataRow[]>>,
  ) => Partial<Record<PageKey, DataRow[]>>,
): void {
  const next = updater(getRowsSnapshot());
  window.localStorage.setItem("toyota-dealership-rows", JSON.stringify(next));
  cachedRows = next;
  rowSubscribers.forEach((listener) => listener());
}
