import NavigationIcon from "@/components/layout/NavigationIcon";
import { formatMoney, parseAmount } from "@/lib/config/format";
import type { DataRow, PageConfig } from "@/types/dealership";

function summaryValue(config: PageConfig, label: string, rows: DataRow[]) {
  const countStatus = (status: string) =>
    rows.filter(
      (row) =>
        row[config.statusKey ?? "status"]?.toLowerCase() ===
        status.toLowerCase(),
    ).length;

  if (config.title === "Vehicles") {
    if (label === "Total vehicles") return String(rows.length);
    return String(countStatus(label));
  }
  if (config.title === "Units inventory") {
    if (label === "Total units") {
      return String(
        rows.reduce(
          (total, row) =>
            total + parseAmount(row.available) + parseAmount(row.reserved),
          0,
        ),
      );
    }
    if (label === "Available units") {
      return String(
        rows.reduce((total, row) => total + parseAmount(row.available), 0),
      );
    }
    if (label === "Reserved units") {
      return String(
        rows.reduce((total, row) => total + parseAmount(row.reserved), 0),
      );
    }
    return String(countStatus(label));
  }
  if (config.title === "Customers") {
    if (label === "Total customers") return String(rows.length);
    return String(countStatus(label));
  }
  if (config.title === "Sales & transactions") {
    const completed = rows.filter(
      (row) => row.status?.toLowerCase() === "completed",
    );
    const revenue = completed.reduce(
      (total, row) => total + parseAmount(row.amount),
      0,
    );
    if (label === "Total revenue") return formatMoney(revenue);
    if (label === "Completed sales") return String(completed.length);
    if (label === "Pending transactions") {
      return String(
        rows.filter((row) =>
          ["pending", "processing"].includes(row.status?.toLowerCase() ?? ""),
        ).length,
      );
    }
    return formatMoney(
      completed.length ? Math.round(revenue / completed.length) : 0,
    );
  }
  if (config.title === "Staff & access") {
    if (label === "Total staff") return String(rows.length);
    if (label === "Active") return String(countStatus("Active"));
    if (label === "Roles") {
      return String(new Set(rows.map((row) => row.role).filter(Boolean)).size);
    }
    return String(countStatus("Invited"));
  }
  if (config.title === "Activity monitor") {
    if (label === "Total activities") return String(rows.length);
    if (label === "Today") {
      return String(rows.filter((row) => row.date === "Today").length);
    }
    if (label === "Active users") {
      return String(new Set(rows.map((row) => row.user).filter(Boolean)).size);
    }
    return String(countStatus("Review needed"));
  }
  if (config.title === "Test drives") {
    if (label === "Total test drives") return String(rows.length);
    return String(countStatus(label));
  }
  if (config.title === "Inquiries & services") {
    if (label === "Total entries") return String(rows.length);
    if (label === "Car inquiries") {
      return String(rows.filter((row) => row.type === "Car inquiry").length);
    }
    if (label === "Service & repair") {
      return String(rows.filter((row) => row.type === "Service & repair").length);
    }
    return String(countStatus(label));
  }
  return String(rows.length);
}

export default function RecordSummary({
  config,
  rows,
}: {
  config: PageConfig;
  rows: DataRow[];
}) {
  if (!config.summaryStats?.length) return null;

  return (
    <section
      className="record-summary-grid"
      aria-label={`${config.title} summary`}
    >
      {config.summaryStats.map((stat) => (
        <div className="bezel-shell" key={stat.label}>
          <article className="bezel-core record-summary-card">
            <div className="record-summary-icon">
              <NavigationIcon name={stat.icon} />
            </div>
            <span>{stat.label}</span>
            <strong>{stat.value ?? summaryValue(config, stat.label, rows)}</strong>
            <small>{stat.note}</small>
          </article>
        </div>
      ))}
    </section>
  );
}
