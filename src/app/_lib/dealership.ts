export type PageKey =
  | "overview"
  | "vehicles"
  | "units"
  | "customers"
  | "sales"
  | "reports"
  | "staff"
  | "activity"
  | "test-drives";

export type NavigationIcon =
  | "overview"
  | "vehicles"
  | "inventory"
  | "customers"
  | "sales"
  | "test-drives"
  | "reports"
  | "staff"
  | "activity"
  | "search"
  | "bell";

export type DataRow = Record<string, string> & { id: string };

export type Column = {
  key: string;
  label: string;
};

export type Field = {
  key: string;
  label: string;
  placeholder: string;
};

export type SummaryStat = {
  label: string;
  value?: string;
  note: string;
  icon: NavigationIcon;
};

export type PageConfig = {
  title: string;
  description: string;
  tableTitle?: string;
  summaryStats?: SummaryStat[];
  columns: Column[];
  fields: Field[];
  statusKey?: string;
  dateKey?: string;
  statuses?: string[];
  actionLabel?: string;
};

export const salesBars = [
  { month: "Jun", value: 42 },
  { month: "Jul", value: 58 },
  { month: "Aug", value: 49 },
  { month: "Sep", value: 73 },
  { month: "Oct", value: 64 },
  { month: "Nov", value: 88 },
];
