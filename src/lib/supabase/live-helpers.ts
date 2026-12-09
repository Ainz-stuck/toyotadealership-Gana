import type { DataRow, Field, PageKey } from "../../types/dealership";

export type RawRow = Record<string, unknown>;
export type Ctx = { salesByName: Map<string, number> };
export type Mapper = {
  table: string;
  order: string;
  columns: string;
  from: (r: RawRow, c: Ctx) => DataRow;
  to?: (v: Record<string, string>, isNew: boolean) => RawRow;
};

export const str = (v: unknown) => (v == null ? "" : String(v));
export const optStr = (v: unknown) => (typeof v === "string" ? v : null);

/** Returns the next unused TY-<YY><seq> stock number, skipping existing ones case-insensitively. */
export function defaultStockNumber(
  year?: number,
  existingStocks: readonly (string | null | undefined)[] = [],
) {
  const validYear =
    typeof year === "number" && Number.isFinite(year) && year >= 1990
      ? Math.trunc(year)
      : new Date().getFullYear();
  const prefix = `TY-${String(validYear).slice(-2)}`;
  const taken = new Set(
    existingStocks.map((s) => (s ?? "").trim().toLowerCase()).filter(Boolean),
  );
  for (let seq = 1; ; seq += 1) {
    const candidate = `${prefix}${String(seq).padStart(2, "0")}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/** Recomputes affected demo Inventory rows from vehicles when a vehicle is added, edited, or deleted. */
export function syncVehicleUnits(
  units: readonly DataRow[],
  vehicles: readonly DataRow[],
  affectedModels: readonly (string | undefined)[],
): DataRow[] {
  const keys = Array.from(
    new Set(
      affectedModels
        .map((m) => (m ?? "").trim().toLowerCase())
        .filter(Boolean),
    ),
  );
  if (!keys.length) return [...units];
  const nextUnits = [...units];
  for (const key of keys) {
    const matching = vehicles.filter(
      (v) => (v.vehicle ?? "").trim().toLowerCase() === key,
    );
    const idx = nextUnits.findIndex(
      (u) => (u.model ?? "").trim().toLowerCase() === key,
    );
    if (!matching.length) {
      if (idx >= 0) nextUnits.splice(idx, 1);
      continue;
    }
    const available = matching.filter((v) => v.status === "Available").length;
    const reserved = matching.filter((v) => v.status === "Reserved").length;
    const maxYear = Math.max(
      ...matching
        .map((v) => parseInt(v.year ?? "", 10))
        .filter(Number.isFinite),
    );
    const existing = idx >= 0 ? nextUnits[idx] : undefined;
    const row: DataRow = {
      id: existing?.id ?? `units-${Date.now()}-${key}`,
      model: (matching[0].vehicle ?? "").trim() || existing?.model?.trim() || "",
      year: String(
        Number.isFinite(maxYear)
          ? maxYear
          : parseInt(existing?.year ?? "", 10) || new Date().getFullYear(),
      ),
      available: String(available),
      reserved: String(reserved),
      status:
        available > 1 ? "In stock" : available === 1 ? "Low stock" : "On order",
      updated: "Today",
    };
    if (idx >= 0) nextUnits[idx] = row;
    else nextUnits.unshift(row);
  }
  return nextUnits;
}

/** Recomputes each customer's Purchases label from the current sales list (for demo mode). */
export function syncCustomerPurchases(
  customers: readonly DataRow[],
  sales: readonly DataRow[],
): DataRow[] {
  const counts = new Map<string, number>();
  for (const sale of sales) {
    const name = (sale.customer ?? "").trim().toLowerCase();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return customers.map((customer) => {
    const n = counts.get((customer.customer ?? "").trim().toLowerCase()) ?? 0;
    return {
      ...customer,
      purchases: n ? `${n} vehicle${n > 1 ? "s" : ""}` : "None",
    };
  });
}

export function statusClass(status: string) {
  const value = status.toLowerCase();
  if (["available", "active", "completed", "confirmed", "complete", "in stock"].includes(value)) {
    return "status-positive";
  }
  if (["reserved", "processing", "scheduled", "invited", "low stock", "on order", "in progress"].includes(value)) {
    return "status-pending";
  }
  if (["sold", "suspended", "cancelled", "review needed", "reschedule"].includes(value)) {
    return "status-muted";
  }
  if (value === "new") return "status-blue";
  if (["follow-up", "waiting parts"].includes(value)) return "status-orange";
  return "status-neutral";
}

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) =>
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

export const num = (s?: string) => {
  const n = parseFloat(String(s ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export const toIso = (s?: string, now = new Date()) => {
  const v = (s ?? "").trim();
  if (!v) return null;
  if (/^today$/i.test(v)) return ymd(now);
  if (/^yesterday$/i.test(v)) {
    return ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  }
  const d = asDate(v);
  return !isNaN(+d) ? ymd(d) : null;
};

export const isMissingTableError = (error: {
  code?: string;
  message?: string;
}) =>
  error.code === "PGRST205" ||
  /could not find the table|does not exist/i.test(error.message ?? "");

export const friendlyDbError = (message: string) =>
  /duplicate key/i.test(message)
    ? "That value already exists (email, stock number and reference must be unique)."
    : /foreign key|violates foreign key/i.test(message)
      ? "This record is referenced by other records and cannot be deleted yet."
      : /row-level security|permission denied/i.test(message)
        ? "You don't have permission to do that."
        : /inquiries_services/i.test(message) && isMissingTableError({ message })
          ? "Run 20261207_inquiries_services.sql in the Supabase SQL Editor to enable Inquiries & services."
          : message;

export async function mutateLiveRow(
  m: Mapper | undefined,
  row: Record<string, string>,
  isNew: boolean,
  run: (
    table: string,
    payload: RawRow,
    columns: string,
  ) => Promise<{ data: RawRow[] | null; error: { message: string } | null }>,
): Promise<RawRow> {
  if (!m?.to) {
    throw new Error(
      "This page is read-only. Activity is recorded automatically.",
    );
  }
  const payload = m.to(row, isNew);
  const { data, error } = await run(m.table, payload, m.columns);
  if (error) throw new Error(friendlyDbError(error.message));
  if (!data?.length) {
    throw new Error(
      `This record could not be ${isNew ? "created" : "updated"} (you may lack permission or it was already removed).`,
    );
  }
  return data[0];
}

export async function removeLiveRow(
  m: Mapper | undefined,
  run: (
    table: string,
  ) => Promise<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<void> {
  if (!m?.to) {
    throw new Error(
      "This page is read-only. Activity is recorded automatically.",
    );
  }
  const { data, error } = await run(m.table);
  if (error) throw new Error(friendlyDbError(error.message));
  if (!data?.length) {
    throw new Error(
      "This record could not be deleted (you may lack permission or it was already removed).",
    );
  }
}

export async function verifyStaffSignIn<T>(
  loadStaff: () => Promise<T | null>,
  onVerified: () => Promise<void>,
  signOut: () => Promise<{ error: { message: string } | null }>,
): Promise<T> {
  try {
    const staff = await loadStaff();
    if (!staff) throw new Error("This account doesn't have staff access.");
    await onVerified();
    return staff;
  } catch (error) {
    const { error: signOutError } = await signOut();
    if (signOutError) {
      console.error("Could not clear the rejected staff session.", signOutError);
      throw new Error(
        "Sign-in failed and the session could not be cleared. Contact an administrator.",
      );
    }
    throw error;
  }
}

export function validateFields(fields: Field[], values: Record<string, string>) {
  for (const field of fields) {
    const raw = (values[field.key] ?? "").trim();
    if (field.required !== false && !raw) {
      return "Complete all required fields before saving.";
    }
    if (!raw) continue;
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      return `Enter a valid ${field.label.toLowerCase()}.`;
    }
    if (field.type === "date" && !toIso(raw)) {
      return `Enter a valid ${field.label.toLowerCase()} (e.g. Nov 28, 2026).`;
    }
    if (field.options?.length && !field.options.includes(raw)) {
      return `Select a valid ${field.label.toLowerCase()}.`;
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

export const contactOf = (r: RawRow) => str(r.email ?? r.phone);

export const contactPatch = (c?: string) => {
  const v = (c ?? "").trim();
  if (!v) return { email: null, phone: null };
  return v.includes("@") ? { email: v, phone: null } : { email: null, phone: v };
};

const CATS = ["SUV", "Sedan", "Pickup", "MPV", "Hatchback", "Van", "Other"];
export const cat = (s?: string) => {
  const t = (s ?? "").trim().toLowerCase();
  return /truck|pick/.test(t)
    ? "Pickup"
    : (CATS.find((c) => c.toLowerCase() === t) ?? "Other");
};

export function parseWhen(s: string, now = new Date()) {
  const i = s.indexOf(",");
  const d = (i < 0 ? s : s.slice(0, i)).trim();
  const t = i < 0 ? "" : s.slice(i + 1).trim();
  if (/^today$/i.test(d))
    return { preferred_date: ymd(now), preferred_time: t || null };
  const parsed =
    d && !isNaN(+new Date(d))
      ? new Date(
          /\b\d{4}\b/.test(d)
            ? d.length === 10
              ? `${d}T00:00:00`
              : d
            : `${d} ${now.getFullYear()}`,
        )
      : null;
  return parsed && !isNaN(+parsed)
    ? { preferred_date: ymd(parsed), preferred_time: t || null }
    : { preferred_date: null, preferred_time: s.trim() || null };
}

export const when = (r: RawRow) => {
  const prefDate = optStr(r.preferred_date);
  return (
    [
      prefDate
        ? asDate(prefDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })
        : "",
      str(r.preferred_time),
    ]
      .filter(Boolean)
      .join(", ") || "—"
  );
};

export function buildLiveMaps(
  money: (n: unknown) => string,
): Partial<Record<PageKey, Mapper>> {
  return {
    vehicles: {
      table: "vehicles",
      order: "updated_at",
      columns: "id, model, year, stock_no, category, status, price, updated_at",
      from: (r) => ({
        id: str(r.id),
        vehicle: str(r.model),
        year: str(r.year),
        stock: str(r.stock_no),
        type: str(r.category),
        status: str(r.status),
        price: money(r.price),
        updated: fmt(optStr(r.updated_at)),
      }),
      to: (v, isNew) => {
        const yr = parseInt(v.year ?? "", 10);
        return {
          model: v.vehicle,
          stock_no: v.stock?.trim() || null,
          category: cat(v.type),
          price: num(v.price),
          status: v.status,
          ...(Number.isFinite(yr)
            ? { year: yr }
            : isNew
              ? { year: new Date().getFullYear() }
              : {}),
        };
      },
    },
    units: {
      table: "units",
      order: "updated_at",
      columns: "id, model, year, available, reserved, status, updated_at",
      from: (r) => ({
        id: str(r.id),
        model: str(r.model),
        year: str(r.year),
        available: str(r.available),
        reserved: str(r.reserved),
        status: str(r.status),
        updated: fmt(optStr(r.updated_at)),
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
      columns: "id, first_name, last_name, email, phone, city, province, status, last_visit",
      from: (r, c) => {
        const fullName = `${str(r.first_name)} ${str(r.last_name)}`.trim();
        const n = c.salesByName.get(fullName.toLowerCase()) ?? 0;
        return {
          id: str(r.id),
          customer: fullName,
          contact: contactOf(r),
          location: [r.city, r.province].filter(Boolean).join(", "),
          status: str(r.status),
          lastVisit: fmt(optStr(r.last_visit)),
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
      columns: "id, reference, customer_name, vehicle_name, sale_date, status, amount",
      from: (r) => ({
        id: str(r.id),
        reference: str(r.reference),
        customer: str(r.customer_name),
        vehicle: str(r.vehicle_name),
        date: fmt(optStr(r.sale_date)),
        dateIso: str(r.sale_date),
        status: str(r.status),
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
      columns: "id, full_name, email, role, department, status, last_active",
      from: (r) => ({
        id: str(r.id),
        staff: str(r.full_name),
        email: str(r.email),
        role: str(r.role),
        department: str(r.department),
        status: str(r.status),
        lastActive: fmt(optStr(r.last_active)),
      }),
      to: (v) => {
        // shortcut: mirrors resolveDepartment in roles.ts so node --experimental-strip-types --test can import without extensionless relative imports; unify when Node and tsconfig share .ts extensions.
        const rawDept = (v.department ?? "").trim().toLowerCase();
        const dept =
          (["Management", "Sales", "Inventory", "Service"] as const).find(
            (d) => d.toLowerCase() === rawDept,
          ) ?? "Sales";
        return {
          full_name: v.staff,
          email: (v.email ?? "").trim().toLowerCase(),
          role: v.role || "Sales advisor",
          department: dept,
          access_level: dept === "Management" ? "admin" : "staff",
          status: v.status,
        };
      },
    },
    activity: {
      table: "activity_log",
      order: "created_at",
      columns: "id, action, actor_name, area, created_at, status",
      from: (r) => {
        const createdAt = optStr(r.created_at);
        const d = new Date(createdAt ?? "");
        const valid = !isNaN(+d);
        const today = valid && ymd(d) === ymd(new Date());
        return {
          id: str(r.id),
          action: str(r.action),
          user: str(r.actor_name),
          area: str(r.area),
          date: today ? "Today" : fmt(valid ? createdAt : null),
          time: valid
            ? d.toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
              })
            : "—",
          status: str(r.status),
        };
      },
    },
    "test-drives": {
      table: "test_drives",
      order: "created_at",
      columns:
        "id, customer_name, vehicle_name, preferred_date, preferred_time, advisor_name, email, phone, status",
      from: (r) => ({
        id: str(r.id),
        customer: str(r.customer_name),
        vehicle: str(r.vehicle_name),
        date: when(r),
        advisor: optStr(r.advisor_name) ?? "Unassigned",
        status: str(r.status),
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
    "inquiries-services": {
      table: "inquiries_services",
      order: "created_at",
      columns:
        "id, customer_name, vehicle_name, category, details, email, phone, service_date, status",
      from: (r) => ({
        id: str(r.id),
        customer: str(r.customer_name),
        vehicle: str(r.vehicle_name),
        type: str(r.category) || "Car inquiry",
        details: str(r.details),
        contact: contactOf(r),
        date: fmt(optStr(r.service_date)),
        status: str(r.status),
      }),
      to: (v) => ({
        customer_name: v.customer,
        vehicle_name: v.vehicle,
        category: v.type || "Car inquiry",
        details: v.details,
        ...contactPatch(v.contact),
        service_date: toIso(v.date),
        status: v.status,
      }),
    },
  };
}
