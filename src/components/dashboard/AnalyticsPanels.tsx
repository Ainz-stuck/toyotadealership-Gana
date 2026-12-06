import type {
  InventoryModelHealth,
  ModelRevenue,
  PipelineBucket,
} from "@/lib/analytics/sales-series";
import { formatMoney } from "@/lib/config/format";

export function ModelStockList({
  models,
}: {
  models: InventoryModelHealth[];
}) {
  const maxModelTotal = Math.max(1, ...models.map((m) => m.total));

  return (
    <div className="vehicle-snapshot-list">
      {models.map((item) => (
        <div className="vehicle-snapshot-row" key={item.id}>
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
        </div>
      ))}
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
  title = "Top models by revenue",
  subtitle = "Share of non-cancelled vehicle sales",
  onAction,
  actionLabel,
  className = "",
}: {
  topModels: ModelRevenue[];
  title?: string;
  subtitle?: string;
  onAction?: () => void;
  actionLabel?: string;
  className?: string;
}) {
  return (
    <div className="bezel-shell">
      <article className={`bezel-core admin-panel ${className}`.trim()}>
        <div className="admin-panel-heading">
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          {onAction && actionLabel && (
            <button className="text-link" type="button" onClick={onAction}>
              {actionLabel}
            </button>
          )}
        </div>
        <div className="model-revenue-list">
          {topModels.map((item) => (
            <div className="model-revenue-row" key={item.model}>
              <div className="model-revenue-meta">
                <strong>{item.model}</strong>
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
            </div>
          ))}
          {!topModels.length && (
            <p className="dashboard-empty">No sales data is available.</p>
          )}
        </div>
      </article>
    </div>
  );
}
