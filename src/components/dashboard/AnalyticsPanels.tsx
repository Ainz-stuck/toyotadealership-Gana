import type {
  InventoryBreakdownRow,
  InventoryModelHealth,
  InventorySlice,
  ModelRevenue,
  PipelineBucket,
  ProductBreakdownRow,
  ProductSlice,
} from "@/lib/analytics/sales-series";
import { formatMoney } from "@/lib/config/format";

export function ModelStockList({
  models,
  onSelectModel,
}: {
  models: InventoryModelHealth[];
  onSelectModel?: (model: string) => void;
}) {
  const maxModelTotal = Math.max(1, ...models.map((m) => m.total));

  return (
    <div className="vehicle-snapshot-list">
      {models.map((item) => {
        const content = (
          <>
            <div className="snapshot-model-label">
              <span>{item.model}</span>
              {item.year && <small>{item.year}</small>}
            </div>
            <div className="snapshot-track stacked" aria-hidden="true">
              <i
                className="bar-available"
                style={{
                  width: `${(item.available / maxModelTotal) * 100}%`,
                }}
              />
              <i
                className="bar-reserved"
                style={{
                  width: `${(item.reserved / maxModelTotal) * 100}%`,
                }}
              />
            </div>
            <strong>
              {item.available}/{item.total}
            </strong>
          </>
        );

        return onSelectModel ? (
          <button
            type="button"
            className="vehicle-snapshot-row is-drillable"
            key={item.id}
            onClick={() => onSelectModel(item.model)}
          >
            {content}
          </button>
        ) : (
          <div className="vehicle-snapshot-row" key={item.id}>
            {content}
          </div>
        );
      })}
      {!models.length && (
        <p className="dashboard-empty">No inventory records are available.</p>
      )}
    </div>
  );
}

export function DealPipelineCard({
  pipeline,
  subtitle = "Status mix by volume and share",
  onAction,
  actionLabel,
}: {
  pipeline: PipelineBucket[];
  subtitle?: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="bezel-shell">
      <article className="bezel-core admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Deal pipeline</h2>
            <p>{subtitle}</p>
          </div>
          {onAction && actionLabel && (
            <button className="text-link" type="button" onClick={onAction}>
              {actionLabel}
            </button>
          )}
        </div>
        <div className="pipeline-list">
          {pipeline.map((bucket) => (
            <div className="pipeline-row" key={bucket.status}>
              <div className="pipeline-row-head">
                <span className={`pipeline-dot tone-${bucket.tone}`} />
                <strong>{bucket.status}</strong>
                <span className="pipeline-count">
                  {bucket.count} ({bucket.sharePct}%)
                </span>
                <b className="pipeline-amount">{formatMoney(bucket.revenue)}</b>
              </div>
              <div className="snapshot-track" aria-hidden="true">
                <i
                  className={`pipeline-fill tone-${bucket.tone}`}
                  style={{ width: `${bucket.sharePct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}

export function TopModelsCard({
  topModels,
  breakdown,
  productSlice = {},
  onDrillProduct,
  onRollUpProduct,
  title = "Top models by revenue",
  subtitle = "Share of non-cancelled vehicle sales",
  onAction,
  actionLabel,
  className = "",
}: {
  topModels: ModelRevenue[];
  breakdown?: ProductBreakdownRow[];
  productSlice?: ProductSlice;
  onDrillProduct?: (next: ProductSlice) => void;
  onRollUpProduct?: () => void;
  title?: string;
  subtitle?: string;
  onAction?: () => void;
  actionLabel?: string;
  className?: string;
}) {
  const rows: ProductBreakdownRow[] =
    breakdown ??
    topModels.map((item) => ({
      key: item.model,
      label: item.model,
      deals: item.deals,
      revenue: item.revenue,
      sharePct: item.sharePct,
      nextSlice: null,
    }));

  const dynamicTitle = productSlice.model
    ? `Trims in ${productSlice.model}`
    : productSlice.category
      ? `Models in ${productSlice.category}`
      : breakdown
        ? "Sales by body type"
        : title;
  const dynamicSubtitle = breakdown
    ? productSlice.vehicle
      ? "Filtered to selected vehicle trim"
      : productSlice.model
        ? "Click a trim to scope to exact vehicle"
        : productSlice.category
          ? "Click a model line to drill down"
          : "Click a body type to drill into models"
    : subtitle;
  const canRollUp = Boolean(
    onRollUpProduct &&
      (productSlice.category || productSlice.model || productSlice.vehicle),
  );

  return (
    <div className="bezel-shell">
      <article className={`bezel-core admin-panel ${className}`.trim()}>
        <div className="admin-panel-heading">
          <div>
            <h2>{dynamicTitle}</h2>
            <p>{dynamicSubtitle}</p>
          </div>
          <div className="panel-heading-actions">
            {canRollUp && (
              <button
                className="text-link"
                type="button"
                onClick={onRollUpProduct}
              >
                ↑ Roll up
              </button>
            )}
            {onAction && actionLabel && (
              <button className="text-link" type="button" onClick={onAction}>
                {actionLabel}
              </button>
            )}
          </div>
        </div>
        <div className="model-revenue-list">
          {rows.map((item) => {
            const canDrill = Boolean(item.nextSlice && onDrillProduct);
            const inner = (
              <>
                <div className="model-revenue-meta">
                  <strong>
                    {item.label}
                    {canDrill && <span className="drill-cue"> ›</span>}
                  </strong>
                  <small>
                    {item.deals} {item.deals === 1 ? "deal" : "deals"} ·{" "}
                    {item.sharePct}%
                  </small>
                </div>
                <div className="snapshot-track" aria-hidden="true">
                  <i style={{ width: `${item.sharePct}%` }} />
                </div>
                <b className="model-revenue-value">
                  {formatMoney(item.revenue)}
                </b>
              </>
            );
            return canDrill ? (
              <button
                type="button"
                className="model-revenue-row is-drillable"
                key={item.key}
                onClick={() =>
                  item.nextSlice && onDrillProduct?.(item.nextSlice)
                }
              >
                {inner}
              </button>
            ) : (
              <div className="model-revenue-row" key={item.key}>
                {inner}
              </div>
            );
          })}
          {!rows.length && (
            <p className="dashboard-empty">No sales data is available.</p>
          )}
        </div>
      </article>
    </div>
  );
}

export function InventoryHierarchyCard({
  rows,
  slice,
  onDrill,
  onRollUp,
}: {
  rows: InventoryBreakdownRow[];
  slice: InventorySlice;
  onDrill: (next: InventorySlice) => void;
  onRollUp: () => void;
}) {
  const canRollUp = Boolean(slice.status || slice.model);
  return (
    <div className="bezel-shell">
      <article className="bezel-core admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>
              {slice.status ? `Models marked ${slice.status}` : "Inventory by status"}
            </h2>
            <p>
              {slice.model
                ? `Scoped to ${slice.model}`
                : slice.status
                  ? "Click a model to scope catalog & stock"
                  : "Click a stock status to drill into models"}
            </p>
          </div>
          {canRollUp && (
            <button className="text-link" type="button" onClick={onRollUp}>
              ↑ Roll up
            </button>
          )}
        </div>
        <div className="model-revenue-list">
          {rows.map((item) => {
            const canDrill = Boolean(item.nextSlice);
            const inner = (
              <>
                <div className="model-revenue-meta">
                  <strong>
                    {item.label}
                    {canDrill && <span className="drill-cue"> ›</span>}
                  </strong>
                  <small>
                    {item.modelsCount} {item.modelsCount === 1 ? "line" : "lines"} ·{" "}
                    {item.available} ready · {item.reserved} reserved
                  </small>
                </div>
                <div className="snapshot-track" aria-hidden="true">
                  <i style={{ width: `${item.utilizationPct}%` }} />
                </div>
                <b className="model-revenue-value">{item.total} units</b>
              </>
            );
            return canDrill ? (
              <button
                type="button"
                className="model-revenue-row is-drillable"
                key={item.key}
                onClick={() => item.nextSlice && onDrill(item.nextSlice)}
              >
                {inner}
              </button>
            ) : (
              <div className="model-revenue-row" key={item.key}>
                {inner}
              </div>
            );
          })}
          {!rows.length && (
            <p className="dashboard-empty">No inventory records are available.</p>
          )}
        </div>
      </article>
    </div>
  );
}
