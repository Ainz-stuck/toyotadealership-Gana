import NavigationIcon from "@/components/layout/NavigationIcon";
import { summaryValue } from "@/lib/analytics/sales-series";
import { formatMoney } from "@/lib/config/format";
import type { DataRow, PageConfig, PageKey } from "@/types/dealership";

export default function RecordSummary({
  page,
  config,
  rows,
}: {
  page: PageKey;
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
            <strong>{summaryValue(page, config, stat.label, rows, formatMoney)}</strong>
            <small>{stat.note}</small>
          </article>
        </div>
      ))}
    </section>
  );
}
