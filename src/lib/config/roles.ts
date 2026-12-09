import type { PageKey } from "../../types/dealership";

export const DEPARTMENTS = [
  "Management",
  "Sales",
  "Inventory",
  "Service",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

type AccessRule = {
  landing: PageKey;
  read: readonly PageKey[];
  write: readonly PageKey[];
};

const ALL_PAGES: readonly PageKey[] = [
  "overview",
  "vehicles",
  "units",
  "customers",
  "sales",
  "test-drives",
  "inquiries-services",
  "reports",
  "staff",
  "activity",
];

const DATA_WRITE_PAGES: readonly PageKey[] = [
  "vehicles",
  "units",
  "customers",
  "sales",
  "test-drives",
  "inquiries-services",
  "staff",
];

export const ROLE_MATRIX: Record<Department, AccessRule> = {
  Management: {
    landing: "overview",
    read: ALL_PAGES,
    write: DATA_WRITE_PAGES,
  },
  Sales: {
    landing: "sales",
    read: ["sales", "customers", "test-drives", "vehicles", "units"],
    write: ["sales", "customers", "test-drives"],
  },
  Inventory: {
    landing: "units",
    read: ["units", "vehicles"],
    write: ["units", "vehicles"],
  },
  Service: {
    landing: "inquiries-services",
    read: ["inquiries-services", "vehicles", "customers"],
    write: ["inquiries-services"],
  },
};

export const DEMO_ROLE_TITLES: Record<Department, string> = {
  Management: "Owner",
  Sales: "Sales manager",
  Inventory: "Inventory specialist",
  Service: "Service advisor",
};

/** Maps raw staff department, access_level, or job role into one of the 4 system departments. */
export function resolveDepartment(
  department?: string | null,
  accessLevel?: string | null,
  role?: string | null,
): Department {
  if ((accessLevel ?? "").trim().toLowerCase() === "admin") {
    return "Management";
  }
  const normalized = (department ?? "").trim().toLowerCase();
  const match = DEPARTMENTS.find((d) => d.toLowerCase() === normalized);
  if (match) return match;

  const job = (role ?? "").trim().toLowerCase();
  if (/inventory|stock|unit/.test(job)) return "Inventory";
  if (/service|repair|advisor|mechanic/.test(job)) return "Service";
  return "Sales";
}

export function defaultPageForDepartment(department: Department): PageKey {
  return ROLE_MATRIX[department].landing;
}

export function canReadPage(department: Department, page: PageKey): boolean {
  return ROLE_MATRIX[department].read.includes(page);
}

export function canWritePage(
  department: Department,
  page: PageKey,
  isLive: boolean,
): boolean {
  if (page === "activity") return !isLive && department === "Management";
  return ROLE_MATRIX[department].write.includes(page);
}

export function readablePagesForDepartment(department: Department): PageKey[] {
  return ROLE_MATRIX[department].read.filter(
    (page) => page !== "overview" && page !== "reports",
  );
}

/** Prevents the signed-in Management user from deactivating or demoting their own account. */
export function staffSelfEditError(
  isOwnRow: boolean,
  status: string,
  department?: string | null,
): string {
  if (!isOwnRow) return "";
  if (status !== "Active") {
    return "Your active signed-in staff account cannot be deactivated.";
  }
  if ((department ?? "").trim().toLowerCase() !== "management") {
    return "Your active Management account cannot be moved to another department.";
  }
  return "";
}
