import { useMemo, useState } from "react";
import type { DashboardAnalytics } from "@/lib/analytics/sales-series";
import { formatCompactMoney, formatMoney } from "@/lib/config/format";

type SalesPerformanceChartProps = {
  analytics: DashboardAnalytics;
  months: 3 | 6 | 12;
  onMonthsChange: (months: 3 | 6 | 12) => void;
  metric: "revenue" | "deals";
  onMetricChange: (metric: "revenue" | "deals") => void;
};

export function formatDeltaLabel(delta: number | null) {
  if (delta === null) return "Baseline period";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta}% vs prior`;
}

export default function SalesPerformanceChart({
  analytics,
  months,
  onMonthsChange,
  metric,
  onMetricChange,
}: SalesPerformanceChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const chartMax = useMemo(() => {
    const values = analytics.series.flatMap((p) =>
      metric === "revenue"
        ? [p.currentRevenue, p.previousRevenue]
        : [p.currentDeals, p.previousDeals],
    );
    return Math.max(metric === "revenue" ? 1 : 4, ...values);
  }, [analytics.series, metric]);

  const yTicks = useMemo(
    () =>
      [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
        const value = Math.round(chartMax * ratio);
        return metric === "revenue" ? formatCompactMoney(value) : String(value);
      }),
    [chartMax, metric],
  );

  const activeDelta =
    metric === "revenue" ? analytics.revenueDeltaPct : analytics.dealsDeltaPct;
  const activePoint =
    hoveredIndex !== null ? (analytics.series[hoveredIndex] ?? null) : null;

  return (
    <div className="bezel-shell">
      <article className="bezel-core admin-panel sales-performance">
        <div className="admin-panel-heading sales-panel-header">
          <div>
            <div className="panel-title-row">
              <h2>Sales performance</h2>
              <span
                className={`delta-pill ${
                  activeDelta === null
                    ? "delta-neutral"
                    : activeDelta >= 0
                      ? "delta-positive"
                      : "delta-negative"
                }`}
              >
                {formatDeltaLabel(activeDelta)}
              </span>
            </div>
            <p>
              {metric === "revenue"
                ? `${formatMoney(analytics.periodRevenue)} closed`
                : `${analytics.periodDeals} completed deals`}{" "}
              over the last {months} months vs prior {months} months
            </p>
          </div>
          <div className="chart-toolbar">
            <div
              className="segmented-control"
              role="group"
              aria-label="Chart metric"
            >
              <button
                type="button"
                className={metric === "revenue" ? "is-active" : ""}
                onClick={() => onMetricChange("revenue")}
              >
                Revenue
              </button>
              <button
                type="button"
                className={metric === "deals" ? "is-active" : ""}
                onClick={() => onMetricChange("deals")}
              >
                Deals
              </button>
            </div>
            <div
              className="segmented-control"
              role="group"
              aria-label="Chart period"
            >
              {([3, 6, 12] as const).map((windowMonths) => (
                <button
                  key={windowMonths}
                  type="button"
                  className={months === windowMonths ? "is-active" : ""}
                  onClick={() => {
                    onMonthsChange(windowMonths);
                    setHoveredIndex(null);
                  }}
                >
                  {windowMonths}M
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sales-chart-subbar">
          <div className="sales-chart-legend">
            <span>
              <i className="legend-current" /> Current period
            </span>
            <span>
              <i className="legend-previous" /> Prior period
            </span>
          </div>
          <div className="chart-readout" aria-live="polite">
            {activePoint ? (
              <>
                <strong>{activePoint.month}</strong>
                <span>
                  Current:{" "}
                  {metric === "revenue"
                    ? formatMoney(activePoint.currentRevenue)
                    : `${activePoint.currentDeals} deals`}
                </span>
                <span>
                  Prior:{" "}
                  {metric === "revenue"
                    ? formatMoney(activePoint.previousRevenue)
                    : `${activePoint.previousDeals} deals`}
                </span>
              </>
            ) : (
              <span>Hover or focus any month for breakdown</span>
            )}
          </div>
        </div>

        <div
          className="sales-chart"
          role="region"
          aria-label={`Monthly ${metric} comparison for the last ${months} months`}
        >
          <div className="sales-chart-grid" aria-hidden="true">
            {yTicks.map((tick, index) => (
              <span key={`${tick}-${index}`}>{tick}</span>
            ))}
          </div>
          <div
            className="sales-chart-columns"
            data-months={months}
            style={{
              gridTemplateColumns: `repeat(${months}, minmax(0, 1fr))`,
            }}
          >
            {analytics.series.map((point, index) => {
              const curVal =
                metric === "revenue" ? point.currentRevenue : point.currentDeals;
              const prevVal =
                metric === "revenue"
                  ? point.previousRevenue
                  : point.previousDeals;
              const curHeight = chartMax ? (curVal / chartMax) * 100 : 0;
              const prevHeight = chartMax ? (prevVal / chartMax) * 100 : 0;
              const isFocused = hoveredIndex === index;

              return (
                <div
                  key={`${point.month}-${index}`}
                  className={`sales-chart-month ${isFocused ? "is-hovered" : ""}`}
                  tabIndex={0}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex(null)}
                  aria-label={`${point.month}: current ${formatMoney(point.currentRevenue)} (${point.currentDeals} deals), prior ${formatMoney(point.previousRevenue)} (${point.previousDeals} deals)`}
                >
                  {isFocused && (
                    <div
                      className={`chart-tooltip ${
                        index === 0
                          ? "align-left"
                          : index === analytics.series.length - 1
                            ? "align-right"
                            : ""
                      }`}
                      role="status"
                    >
                      <strong>{point.month}</strong>
                      <div>
                        <span>Current</span>
                        <b>
                          {formatMoney(point.currentRevenue)} ·{" "}
                          {point.currentDeals}
                        </b>
                      </div>
                      <div>
                        <span>Prior</span>
                        <b>
                          {formatMoney(point.previousRevenue)} ·{" "}
                          {point.previousDeals}
                        </b>
                      </div>
                    </div>
                  )}
                  <div className="sales-bar-pair">
                    <span
                      className="sales-bar sales-bar-previous"
                      style={{
                        height: `${prevHeight}%`,
                        minHeight: prevVal > 0 ? 4 : 0,
                      }}
                    />
                    <span
                      className="sales-bar sales-bar-current"
                      style={{
                        height: `${curHeight}%`,
                        minHeight: curVal > 0 ? 4 : 0,
                      }}
                    />
                  </div>
                  <span className="sales-month-label">{point.month}</span>
                </div>
              );
            })}
          </div>
        </div>
      </article>
    </div>
  );
}
