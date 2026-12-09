import {
  createClient,
  type SupabaseClient,
  type RealtimeChannel,
} from "@supabase/supabase-js";
import { formatMoney } from "@/lib/config/format";
import {
  readablePagesForDepartment,
  resolveDepartment,
  type Department,
} from "@/lib/config/roles";
import { resolveAuthMode } from "@/lib/supabase/auth-mode";
import {
  buildLiveMaps,
  isMissingTableError,
  mutateLiveRow,
  optStr,
  removeLiveRow,
  verifyStaffSignIn,
  ymd,
  type RawRow,
} from "@/lib/supabase/live-helpers";
import type { DataRow, PageKey } from "@/types/dealership";

type Rows = Partial<Record<PageKey, DataRow[]>>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const sb: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const live = sb !== null;
const authMode = resolveAuthMode(live, process.env.NODE_ENV);
export const demoMode = authMode === "demo";
export const authUnavailable = authMode === "unavailable";

const money = (n: unknown) => (n == null ? "—" : formatMoney(Number(n), 2));
const maps = buildLiveMaps(money);

// ---------- store (same shape the UI already subscribes to) ----------
const ACTIVITY_LIMIT = 500;
let sessionVersion = 0;
let activeDepartment: Department = "Management";
let rawByPage: Partial<Record<PageKey, RawRow[]>> = {};
let rows: Rows = {};
let missingInquiriesTable = false;
export const isInquiriesTableMissing = () => missingInquiriesTable;
const subs = new Set<() => void>();
export const getLiveRows = () => rows;
export const subscribeLive = (l: () => void) => {
  subs.add(l);
  return () => {
    subs.delete(l);
  };
};
const notify = () => subs.forEach((l) => l());

function salesCountByName(salesRows: RawRow[]) {
  const counts = new Map<string, number>();
  salesRows.forEach((s) => {
    const k = String(s.customer_name ?? "")
      .trim()
      .toLowerCase();
    counts.set(k, (counts.get(k) ?? 0) + 1);
  });
  return counts;
}

function rebuildPages(pages: PageKey[]) {
  const salesByName = salesCountByName(rawByPage.sales ?? []);
  const next: Rows = { ...rows };
  pages.forEach((p) => {
    next[p] = (rawByPage[p] ?? []).map((r) => maps[p]!.from(r, { salesByName }));
  });
  rows = next;
  notify();
}

// shortcut: non-activity tables load full sets for single-dealership volumes; move to server pagination and a sales summary RPC before ~5,000 rows.
async function fetchPage(page: PageKey) {
  const m = maps[page]!;
  const query = sb!.from(m.table).select(m.columns).order(m.order, { ascending: false });
  const res = page === "activity" ? await query.limit(ACTIVITY_LIMIT) : await query;
  if (res.error) {
    // Allow sign-in and core pages to load before the Inquiries & services SQL migration is applied.
    if (page === "inquiries-services" && isMissingTableError(res.error)) {
      missingInquiriesTable = true;
      return [];
    }
    throw new Error(res.error.message);
  }
  if (page === "inquiries-services") missingInquiriesTable = false;
  return (res.data ?? []) as unknown as RawRow[];
}

export async function refreshRows(
  onlyPages?: PageKey[],
  department: Department = activeDepartment,
) {
  const version = sessionVersion;
  const allowedPages = readablePagesForDepartment(department);
  const pages = onlyPages
    ? onlyPages.filter((page) => allowedPages.includes(page))
    : allowedPages;
  if (!pages.length) return;
  const raw = await Promise.all(pages.map(fetchPage));
  if (version !== sessionVersion) return;
  pages.forEach((p, i) => {
    rawByPage[p] = raw[i];
  });
  const toRebuild = new Set(pages);
  if (toRebuild.has("sales") && rawByPage.customers) toRebuild.add("customers");
  rebuildPages(Array.from(toRebuild));
}

// ---------- realtime: new test drives / customers appear without refreshing ----------
let channel: RealtimeChannel | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const pendingPages = new Set<PageKey>();
const queue = (page: PageKey) => {
  pendingPages.add(page);
  clearTimeout(timer);
  timer = setTimeout(() => {
    const pages = Array.from(pendingPages);
    pendingPages.clear();
    refreshRows(pages).catch(console.error);
  }, 300);
};
async function startLive(department: Department) {
  activeDepartment = department;
  sessionVersion += 1;
  await refreshRows(undefined, department);
  if (channel) return;
  const allowedPages = readablePagesForDepartment(department);
  let c = sb!.channel("admin-live");
  const tablePages: [string, PageKey][] = [
    ["test_drives", "test-drives"],
    ["customers", "customers"],
    ["vehicles", "vehicles"],
    ["sales", "sales"],
    ["units", "units"],
    ["staff", "staff"],
    ["activity_log", "activity"],
    ["inquiries_services", "inquiries-services"],
  ];
  for (const [table, page] of tablePages) {
    if (!allowedPages.includes(page)) continue;
    c = c.on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      () => queue(page),
    );
  }
  channel = c.subscribe();
}

// ---------- saving & deleting ----------
function applyPageMutation(page: PageKey) {
  rebuildPages(
    page === "sales" && rawByPage.customers ? [page, "customers"] : [page],
  );
}

export async function saveRow(page: PageKey, row: DataRow, isNew: boolean) {
  const saved = await mutateLiveRow(
    maps[page],
    row,
    isNew,
    async (table, payload, columns) => {
      const res = isNew
        ? await sb!.from(table).insert(payload).select(columns)
        : await sb!.from(table).update(payload).eq("id", row.id).select(columns);
      return { data: res.data as unknown as RawRow[] | null, error: res.error };
    },
  );
  rawByPage[page] = isNew
    ? [saved, ...(rawByPage[page] ?? [])]
    : (rawByPage[page] ?? []).map((item) =>
        String(item.id) === row.id ? saved : item,
      );
  applyPageMutation(page);
  if (page === "vehicles") {
    void refreshRows(["units"]).catch(console.error);
  }
}

export async function deleteRow(page: PageKey, id: string) {
  await removeLiveRow(maps[page], async (table) =>
    sb!.from(table).delete().eq("id", id).select("id"),
  );
  rawByPage[page] = (rawByPage[page] ?? []).filter(
    (item) => String(item.id) !== id,
  );
  applyPageMutation(page);
  if (page === "vehicles") {
    void refreshRows(["units"]).catch(console.error);
  }
}

// ---------- staff auth ----------
export type StaffUser = {
  id?: string;
  name: string;
  role: string;
  department: Department;
  lastActive?: string | null;
};
async function currentStaff(): Promise<StaffUser | null> {
  const { data: u, error: authError } = await sb!.auth.getUser();
  if (authError?.name === "AuthSessionMissingError") return null;
  if (authError) throw new Error(authError.message);
  if (!u.user) return null;
  const { data, error } = await sb!
    .from("staff")
    .select("id, full_name, role, department, access_level, last_active")
    .eq("user_id", u.user.id)
    .eq("status", "Active")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const role = String(data.role ?? "");
  return {
    id: String(data.id),
    name: String(data.full_name ?? ""),
    role,
    department: resolveDepartment(
      optStr(data.department),
      optStr(data.access_level),
      role,
    ),
    lastActive: typeof data.last_active === "string" ? data.last_active : null,
  };
}
export async function staffSignIn(
  email: string,
  password: string,
): Promise<StaffUser> {
  const { error } = await sb!.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  let signedStaff: StaffUser | null = null;
  return verifyStaffSignIn(
    async () => {
      signedStaff = await currentStaff();
      if (signedStaff?.id && signedStaff.lastActive?.slice(0, 10) !== ymd(new Date())) {
        const { error: activeError } = await sb!.rpc("touch_staff_last_active");
        if (activeError) {
          console.error("Could not update staff activity timestamp.", activeError);
        }
      }
      return signedStaff;
    },
    () => startLive(signedStaff?.department ?? "Sales"),
    () => sb!.auth.signOut(),
  );
}
export async function restoreStaff(): Promise<StaffUser | null> {
  if (!sb) return null;
  const staff = await currentStaff();
  if (!staff) {
    const { error } = await sb.auth.signOut();
    if (error) throw new Error(error.message);
    return null;
  }
  await startLive(staff.department);
  return staff;
}
export async function signOutStaff() {
  if (!sb) return;
  activeDepartment = "Management";
  sessionVersion += 1;
  clearTimeout(timer);
  pendingPages.clear();
  if (channel) {
    await sb.removeChannel(channel);
    channel = null;
  }
  rawByPage = {};
  rows = {};
  missingInquiriesTable = false;
  notify();
  await sb.auth.signOut();
}
