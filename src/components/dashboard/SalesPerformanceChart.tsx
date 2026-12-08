import { useMemo, useState } from "react";
import {
  levelForTimeSlice,
  summarizeChartSeries,
  type DashboardAnalytics,
  type TimeSlice,
} from "@/lib/analytics/sales-series";
import { formatCompactMoney, formatMoney } from "@/lib/config/format";

type SalesPerformanceChartProps = {
  analytics: DashboardAnalytics;
  months: 3 | 6 | 12;
  onMonthsChange: (months: 3 | 6 | 12) => void;
  metric: "revenue" | "deals";
  onMetricChange: (metric: "revenue" | "deals") => void;
  useDrillSeries?: boolean;
  onToggleDrillSeries?: (enabled: boolean) => void;
  timeSlice?: TimeSlice;
  onDrillTime?: (next: TimeSlice) => void;
  onRollUpTime?: () => void;
};

export function formatDeltaLabel(delta: number | null) {
  if (delta === null) return "Baseline period";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta}% vs prior`;
}

const levelSubtitle: Record<string, string> = {
  year: "Click any year bar to drill into quarters",
  quarter: "Quarters vs prior year · click a bar for months",
  month: "Months vs prior year · click a bar for days",
  day: "Daily breakdown vs prior month",
};

export default function SalesPerformanceChart({
  analytics,
  months,
  onMonthsChange,
  metric,
  onMetricChange,
  useDrillSeries = false,
  onToggleDrillSeries,
  timeSlice = {},
  onDrillTime,
  onRollUpTime,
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
  const drillLevel = levelForTimeSlice(timeSlice);
  const isYearRoot = useDrillSeries && drillLevel === "year";
  const intervalUnit = useDrillSeries ? drillLevel : "month";
  const summary = useMemo(
    () => summarizeChartSeries(analytics.series, metric, isYearRoot),
    [analytics.series, metric, isYearRoot],
  );
  const formatMetric = (value: number) =>
    metric === "revenue"
      ? formatCompactMoney(value)
      : `${value} ${value === 1 ? "deal" : "deals"}`;
  const netPrefix =
    summary.netDelta > 0 ? "+" : summary.netDelta < 0 ? "−" : "";
  const canRollUp =
    timeSlice.year != null ||
    timeSlice.quarter != null ||
    timeSlice.month != null;
  const columnCount = Math.max(1, analytics.series.length);
  const edgeSpan = columnCount > 12 ? 3 : 1;

  function drillTo(next: TimeSlice | null | undefined) {
    if (!next || !onDrillTime) return;
    onDrillTime(next);
    setHoveredIndex(null);
  }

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
              {useDrillSeries
                ? `· ${levelSubtitle[drillLevel]}`
                : `over the last ${months} months · click any month for days`}
            </p>
          </div>
          <div className="chart-toolbar">
            {canRollUp && onRollUpTime && (
              <button
                type="button"
                className="button button-outline bi-btn"
                onClick={() => {
                  onRollUpTime();
                  setHoveredIndex(null);
                }}
              >
                ↑ Roll up
              </button>
            )}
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
              {onToggleDrillSeries && (
                <button
                  type="button"
                  className={useDrillSeries ? "is-active" : ""}
                  onClick={() => {
                    onToggleDrillSeries(true);
                    setHoveredIndex(null);
                  }}
                >
                  BI Drill
                </button>
              )}
              {([3, 6, 12] as const).map((windowMonths) => (
                <button
                  key={windowMonths}
                  type="button"
                  className={
                    !useDrillSeries && months === windowMonths ? "is-active" : ""
                  }
                  onClick={() => {
                    onToggleDrillSeries?.(false);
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
              <span>Hover or click a bar to drill down</span>
            )}
          </div>
        </div>

        <div
          className="sales-chart"
          role="region"
          aria-label={`Sales ${metric} comparison`}
        >
          <div className="sales-chart-grid" aria-hidden="true">
            {yTicks.map((tick, index) => (
              <span key={`${tick}-${index}`}>{tick}</span>
            ))}
          </div>
          <div
            className="sales-chart-columns"
            data-months={columnCount}
            data-dense={columnCount > 12 ? "true" : undefined}
            style={{
              gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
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
              const canDrill = Boolean(point.nextSlice && onDrillTime);

              return (
                <div
                  key={`${point.month}-${index}`}
                  className={`sales-chart-month ${isFocused ? "is-hovered" : ""} ${canDrill ? "is-drillable" : ""}`}
                  role={canDrill ? "button" : undefined}
                  tabIndex={0}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex(null)}
                  onClick={() => drillTo(point.nextSlice)}
                  onKeyDown={(event) => {
                    if (
                      (event.key === "Enter" || event.key === " ") &&
                      canDrill
                    ) {
                      event.preventDefault();
                      drillTo(point.nextSlice);
                    }
                  }}
                  aria-label={`${point.month}: current ${formatMoney(point.currentRevenue)} (${point.currentDeals} deals), prior ${formatMoney(point.previousRevenue)} (${point.previousDeals} deals)${canDrill ? ". Click to drill down." : ""}`}
                >
                  {isFocused && (
                    <div
                      className={`chart-tooltip ${
                        index < edgeSpan
                          ? "align-left"
                          : index >= columnCount - edgeSpan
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

        <div className="sales-chart-footer" aria-label="Period summary">
          <div className="sales-chart-stat">
            <span>Peak {intervalUnit}</span>
            <strong>
              {summary.peakLabel
                ? `${summary.peakLabel} · ${formatMetric(summary.peakValue)}`
                : "No closed sales"}
            </strong>
          </div>
          <div className="sales-chart-stat">
            <span>Prior period</span>
            <strong>{formatMetric(summary.previousTotal)}</strong>
          </div>
          <div className="sales-chart-stat">
            <span>Net variance</span>
            <strong
              className={
                summary.netDelta > 0
                  ? "stat-positive"
                  : summary.netDelta < 0
                    ? "stat-negative"
                    : ""
              }
            >
              {netPrefix}
              {formatMetric(Math.abs(summary.netDelta))}
            </strong>
          </div>
          <div className="sales-chart-stat">
            <span>Avg / {intervalUnit}</span>
            <strong>{formatMetric(summary.avgPerInterval)}</strong>
          </div>
        </div>
      </article>
    </div>
  );
}
