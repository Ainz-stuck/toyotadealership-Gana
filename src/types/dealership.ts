export type PageKey =
  | "overview"
  | "vehicles"
  | "units"
  | "customers"
  | "sales"
  | "reports"
  | "staff"
  | "activity"
  | "test-drives"
  | "inquiries-services";

export type NavigationIcon =
  | "overview"
  | "vehicles"
  | "inventory"
  | "customers"
  | "sales"
  | "test-drives"
  | "inquiries"
  | "reports"
  | "staff"
  | "activity"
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
  type?: "text" | "number" | "email" | "date";
  options?: string[];
  required?: boolean;
  min?: number;
  max?: number;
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
