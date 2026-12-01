import {
  createClient,
  type SupabaseClient,
  type RealtimeChannel,
} from "@supabase/supabase-js";
import type { DataRow, PageKey, SavedView } from "./dealership";
import { formatMoney } from "./format";

type Rows = Partial<Record<PageKey, DataRow[]>>;
type R = Record<string, any>;
type Ctx = { salesByName: Map<string, number> };
type Mapper = {
  table: string;
  order: string;
  from: (r: R, c: Ctx) => DataRow;
  to?: (v: Record<string, string>, isNew: boolean) => R;
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const sb: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const live = sb !== null;

// ---------- formatting helpers (DB values <-> the strings the UI uses) ----------
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const asDate = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00` : s);
const fmt = (s?: string | null) =>
  s
    ? asDate(s).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
const money = (n: unknown) => (n == null ? "—" : formatMoney(Number(n), 2));
const num = (s?: string) => {
  const n = parseFloat(String(s ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const toIso = (s?: string) => {
  const d = new Date(s ?? "");
  return s && !isNaN(+d) ? ymd(d) : null;
};
const contactOf = (r: R) => r.email ?? r.phone ?? "";
const contactPatch = (c?: string) => {
  const v = (c ?? "").trim();
  return v.includes("@") ? { email: v } : v ? { phone: v } : {};
};
const CATS = ["SUV", "Sedan", "Pickup", "MPV", "Hatchback", "Van", "Other"];
const cat = (s?: string) => {
  const t = (s ?? "").trim().toLowerCase();
  return /truck|pick/.test(t)
    ? "Pickup"
    : (CATS.find((c) => c.toLowerCase() === t) ?? "Other");
};
function parseWhen(s: string) {
  const i = s.indexOf(",");
  const d = (i < 0 ? s : s.slice(0, i)).trim();
  const t = i < 0 ? "" : s.slice(i + 1).trim();
  if (/^today$/i.test(d))
    return { preferred_date: ymd(new Date()), preferred_time: t || null };
  const dt = new Date(`${d} ${new Date().getFullYear()}`);
  return d && !isNaN(+dt)
    ? { preferred_date: ymd(dt), preferred_time: t || null }
    : { preferred_date: null, preferred_time: s.trim() || null };
}
const when = (r: R) =>
  [
    r.preferred_date
      ? asDate(r.preferred_date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })
      : "",
    r.preferred_time ?? "",
  ]
    .filter(Boolean)
    .join(", ") || "—";

// ---------- one mapper per admin page ----------
const maps: Partial<Record<PageKey, Mapper>> = {
  vehicles: {
    table: "vehicles",
    order: "updated_at",
    from: (r) => ({
      id: r.id,
      vehicle: r.model,
      stock: r.stock_no ?? "",
      type: r.category,
      status: r.status,
      price: money(r.price),
      updated: fmt(r.updated_at),
    }),
    to: (v, isNew) => ({
      model: v.vehicle,
      stock_no: v.stock?.trim() || null,
      category: cat(v.type),
      price: num(v.price),
      status: v.status,
      ...(isNew ? { year: new Date().getFullYear() } : {}),
    }),
  },
  units: {
    table: "units",
    order: "updated_at",
    from: (r) => ({
      id: r.id,
      model: r.model,
      year: String(r.year),
      available: String(r.available),
      reserved: String(r.reserved),
      status: r.status,
      updated: fmt(r.updated_at),
    }),
    to: (v) => ({
      model: v.model,
      year: parseInt(v.year) || new Date().getFullYear(),
      available: parseInt(v.available) || 0,
      reserved: parseInt(v.reserved) || 0,
      status: v.status,
    }),
  },
  customers: {
    table: "customers",
    order: "created_at",
    from: (r, c) => {
      const n =
        c.salesByName.get(
          `${r.first_name} ${r.last_name}`.trim().toLowerCase(),
        ) ?? 0;
      return {
        id: r.id,
        customer: `${r.first_name} ${r.last_name}`.trim(),
        contact: contactOf(r),
        location: [r.city, r.province].filter(Boolean).join(", "),
        status: r.status,
        lastVisit: fmt(r.last_visit),
        purchases: n ? `${n} vehicle${n > 1 ? "s" : ""}` : "None",
      };
    },
    to: (v) => {
      const [first, ...rest] = (v.customer ?? "").trim().split(/\s+/);
      const [city, ...prov] = (v.location ?? "")
        .split(",")
        .map((s) => s.trim());
      return {
        first_name: first || "Unknown",
        last_name: rest.join(" "),
        ...contactPatch(v.contact),
        city: city || null,
        province: prov.join(", ") || null,
        status: v.status,
        last_visit: toIso(v.lastVisit),
      };
    },
  },
  sales: {
    table: "sales",
    order: "created_at",
    from: (r) => ({
      id: r.id,
      reference: r.reference,
      customer: r.customer_name,
      vehicle: r.vehicle_name,
      date: fmt(r.sale_date),
      dateIso: r.sale_date,
      status: r.status,
      amount: money(r.amount),
    }),
    to: (v) => ({
      reference: v.reference,
      customer_name: v.customer,
      vehicle_name: v.vehicle,
      ...(toIso(v.date) ? { sale_date: toIso(v.date) } : {}),
      status: v.status,
      amount: num(v.amount) ?? 0,
    }),
  },
  staff: {
    table: "staff",
    order: "created_at",
    from: (r) => ({
      id: r.id,
      staff: r.full_name,
      email: r.email,
      role: r.role,
      department: r.department ?? "",
      status: r.status,
      lastActive: fmt(r.last_active),
    }),
    to: (v) => ({
      full_name: v.staff,
      email: (v.email ?? "").trim().toLowerCase(),
      role: v.role || "Sales advisor",
      department: v.department || null,
      status: v.status,
    }),
  },
  activity: {
    table: "activity_log",
    order: "created_at",
    from: (r) => {
      const d = new Date(r.created_at);
      const today = ymd(d) === ymd(new Date());
      return {
        id: r.id,
        action: r.action,
        user: r.actor_name,
        area: r.area,
        date: today ? "Today" : fmt(r.created_at),
        time: d.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),
        status: r.status,
      };
    },
  },
  "test-drives": {
    table: "test_drives",
    order: "created_at",
    from: (r) => ({
      id: r.id,
      customer: r.customer_name,
      vehicle: r.vehicle_name,
      date: when(r),
      advisor: r.advisor_name ?? "Unassigned",
      status: r.status,
      contact: contactOf(r),
    }),
    to: (v) => ({
      customer_name: v.customer,
      vehicle_name: v.vehicle,
      ...parseWhen(v.date ?? ""),
      advisor_name: v.advisor && v.advisor !== "Unassigned" ? v.advisor : null,
      ...contactPatch(v.contact),
      status: v.status,
    }),
  },
};

// ---------- store (same shape the UI already subscribes to) ----------
let rows: Rows = {};
const subs = new Set<() => void>();
export const getLiveRows = () => rows;
export const subscribeLive = (l: () => void) => {
  subs.add(l);
  return () => {
    subs.delete(l);
  };
};
const notify = () => subs.forEach((l) => l());

export async function refreshRows() {
  const pages = Object.keys(maps) as PageKey[];
  const raw = await Promise.all(
    pages.map((p) =>
      sb!
        .from(maps[p]!.table)
        .select("*")
        .order(maps[p]!.order, { ascending: false }),
    ),
  );
  const byPage = new Map<PageKey, R[]>();
  raw.forEach((res, i) => {
    if (res.error) throw new Error(res.error.message);
    byPage.set(pages[i], res.data ?? []);
  });
  const salesByName = new Map<string, number>();
  (byPage.get("sales") ?? []).forEach((s) => {
    const k = String(s.customer_name ?? "")
      .trim()
      .toLowerCase();
    salesByName.set(k, (salesByName.get(k) ?? 0) + 1);
  });
  const next: Rows = {};
  pages.forEach((p) => {
    next[p] = (byPage.get(p) ?? []).map((r) => ({
      ...maps[p]!.from(r, { salesByName }),
      archivedAt: p === "activity" ? "" : String(r.archived_at ?? ""),
    }));
  });
  rows = next;
  notify();
}

// ---------- realtime: new test drives / customers appear without refreshing ----------
let channel: RealtimeChannel | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const queue = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    refreshRows().catch(console.error);
  }, 300);
};
async function startLive() {
  await refreshRows();
  if (channel) return;
  let c = sb!.channel("admin-live");
  for (const t of [
    "test_drives",
    "customers",
    "vehicles",
    "sales",
    "units",
    "staff",
    "activity_log",
  ])
    c = c.on(
      "postgres_changes",
      { event: "*", schema: "public", table: t },
      queue,
    );
  channel = c.subscribe();
}

// ---------- saving ----------
const friendly = (m: string) =>
  /duplicate key/i.test(m)
    ? "That value already exists (email, stock number and reference must be unique)."
    : /row-level security|permission denied/i.test(m)
      ? "You don't have permission to do that."
      : m;

export async function saveRow(page: PageKey, row: DataRow, isNew: boolean) {
  const m = maps[page];
  if (!m?.to)
    throw new Error(
      "This page is read-only. Activity is recorded automatically.",
    );
  const payload = m.to(row, isNew);
  const { error } = isNew
    ? await sb!.from(m.table).insert(payload)
    : await sb!.from(m.table).update(payload).eq("id", row.id);
  if (error) throw new Error(friendly(error.message));
  await refreshRows();
}

export async function importRows(page: PageKey, rowsToImport: DataRow[]) {
  const m = maps[page];
  if (!m?.to) throw new Error("This page does not support CSV imports.");
  if (!rowsToImport.length) return;
  const { error } = await sb!
    .from(m.table)
    .insert(rowsToImport.map((row) => m.to!(row, true)));
  if (error) throw new Error(friendly(error.message));
  await refreshRows();
}

export async function setRowsArchived(
  page: PageKey,
  ids: string[],
  archived: boolean,
) {
  const m = maps[page];
  if (!m?.to) throw new Error("This page does not support archiving.");
  if (!ids.length) return;
  const { error } = await sb!
    .from(m.table)
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .in("id", ids);
  if (error) throw new Error(friendly(error.message));
  await refreshRows();
}

export async function setRowsStatus(
  page: PageKey,
  ids: string[],
  status: string,
) {
  const m = maps[page];
  if (!m?.to || page === "activity") {
    throw new Error("This page does not support bulk status changes.");
  }
  if (!ids.length) return;
  const { error } = await sb!
    .from(m.table)
    .update({ status })
    .in("id", ids);
  if (error) throw new Error(friendly(error.message));
  await refreshRows();
}

export async function getSavedViews(page: PageKey): Promise<SavedView[]> {
  const { data, error } = await sb!
    .from("admin_saved_views")
    .select("id, name, page_key, search_query, status_filter, show_archived")
    .eq("page_key", page)
    .order("created_at", { ascending: true });
  if (error) throw new Error(friendly(error.message));
  return (data ?? []).map((view) => ({
    id: view.id,
    name: view.name,
    page: view.page_key,
    search: view.search_query,
    status: view.status_filter,
    showArchived: view.show_archived,
  }));
}

export async function saveSavedView(
  page: PageKey,
  name: string,
  search: string,
  status: string,
  showArchived: boolean,
): Promise<SavedView> {
  const { data, error } = await sb!
    .from("admin_saved_views")
    .insert({
      page_key: page,
      name,
      search_query: search,
      status_filter: status,
      show_archived: showArchived,
    })
    .select("id, name, page_key, search_query, status_filter, show_archived")
    .single();
  if (error) throw new Error(friendly(error.message));
  return {
    id: data.id,
    name: data.name,
    page: data.page_key,
    search: data.search_query,
    status: data.status_filter,
    showArchived: data.show_archived,
  };
}

export async function deleteSavedView(id: string) {
  const { error } = await sb!
    .from("admin_saved_views")
    .delete()
    .eq("id", id);
  if (error) throw new Error(friendly(error.message));
}

// ---------- staff auth ----------
export type StaffUser = { name: string; role: string };
async function currentStaff(): Promise<StaffUser | null> {
  const { data: u } = await sb!.auth.getUser();
  if (!u.user) return null;
  const { data } = await sb!
    .from("staff")
    .select("full_name, role")
    .eq("user_id", u.user.id)
    .eq("status", "Active")
    .maybeSingle();
  return data ? { name: data.full_name as string, role: data.role as string } : null;
}
export async function staffSignIn(
  email: string,
  password: string,
): Promise<StaffUser> {
  const { error } = await sb!.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  const staff = await currentStaff();
  if (!staff) {
    await sb!.auth.signOut();
    throw new Error("This account doesn't have staff access.");
  }
  await startLive();
  return staff;
}
export async function restoreStaff(): Promise<StaffUser | null> {
  if (!sb) return null;
  const staff = await currentStaff();
  if (staff) await startLive();
  return staff;
}
export async function signOutStaff() {
  if (!sb) return;
  if (channel) {
    await sb.removeChannel(channel);
    channel = null;
  }
  rows = {};
  notify();
  await sb.auth.signOut();
}
