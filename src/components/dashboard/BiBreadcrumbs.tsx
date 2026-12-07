import type {
  InventorySlice,
  ProductSlice,
  TimeSlice,
} from "@/lib/analytics/sales-series";

export type CrumbStep = {
  label: string;
  active?: boolean;
  onClick?: () => void;
};

export function timeCrumbs(
  slice: TimeSlice,
  onSelect: (next: TimeSlice) => void,
): CrumbStep[] {
  const steps: CrumbStep[] = [
    {
      label: "All years",
      active: slice.year == null,
      onClick: () => onSelect({}),
    },
  ];
  if (slice.year != null) {
    const year = slice.year;
    steps.push({
      label: String(year),
      active: slice.quarter == null && slice.month == null,
      onClick: () => onSelect({ year }),
    });
  }
  if (slice.year != null && slice.quarter != null) {
    const { year, quarter } = slice;
    steps.push({
      label: `Q${quarter}`,
      active: slice.month == null,
      onClick: () => onSelect({ year, quarter }),
    });
  }
  if (slice.year != null && slice.month != null) {
    steps.push({
      label: new Date(slice.year, slice.month, 1).toLocaleDateString("en-US", {
        month: "short",
      }),
      active: true,
    });
  }
  return steps;
}

export function productCrumbs(
  slice: ProductSlice,
  onSelect: (next: ProductSlice) => void,
): CrumbStep[] {
  const steps: CrumbStep[] = [
    {
      label: "All types",
      active: !slice.category,
      onClick: () => onSelect({}),
    },
  ];
  if (slice.category) {
    const category = slice.category;
    steps.push({
      label: category,
      active: !slice.model,
      onClick: () => onSelect({ category }),
    });
  }
  if (slice.category && slice.model) {
    const { category, model } = slice;
    steps.push({
      label: model,
      active: !slice.vehicle,
      onClick: () => onSelect({ category, model }),
    });
  }
  if (slice.vehicle) {
    steps.push({ label: slice.vehicle, active: true });
  }
  return steps;
}

export function inventoryCrumbs(
  slice: InventorySlice,
  onSelect: (next: InventorySlice) => void,
): CrumbStep[] {
  const steps: CrumbStep[] = [
    {
      label: "All statuses",
      active: !slice.status,
      onClick: () => onSelect({}),
    },
  ];
  if (slice.status) {
    const status = slice.status;
    steps.push({
      label: status,
      active: !slice.model,
      onClick: () => onSelect({ status }),
    });
  }
  if (slice.model) {
    steps.push({ label: slice.model, active: true });
  }
  return steps;
}

export default function BiBreadcrumbs({
  groups,
  hasActiveSlice,
  onRollUp,
  onReset,
  onExport,
  exportLabel = "Export slice",
}: {
  groups: { title: string; steps: CrumbStep[] }[];
  hasActiveSlice: boolean;
  onRollUp?: () => void;
  onReset: () => void;
  onExport?: () => void;
  exportLabel?: string;
}) {
  return (
    <div className="bezel-shell">
      <div className="bezel-core bi-bar" role="region" aria-label="Business intelligence hierarchy">
        <div className="bi-groups">
          {groups.map((group) => (
            <div className="bi-group" key={group.title}>
              <span className="bi-group-label">{group.title}</span>
              <nav className="bi-crumbs" aria-label={`${group.title} drill path`}>
                {group.steps.map((step, index) => (
                  <span className="bi-crumb-item" key={`${group.title}-${step.label}-${index}`}>
                    {index > 0 && <span className="bi-sep" aria-hidden="true">›</span>}
                    {step.active || !step.onClick ? (
                      <span className="bi-crumb-current">{step.label}</span>
                    ) : (
                      <button type="button" className="bi-crumb-btn" onClick={step.onClick}>
                        {step.label}
                      </button>
                    )}
                  </span>
                ))}
              </nav>
            </div>
          ))}
        </div>
        <div className="bi-actions">
          {hasActiveSlice && onRollUp && (
            <button type="button" className="button button-outline bi-btn" onClick={onRollUp}>
              ↑ Roll up
            </button>
          )}
          {hasActiveSlice && (
            <button type="button" className="button button-outline bi-btn" onClick={onReset}>
              Reset
            </button>
          )}
          {onExport && (
            <button type="button" className="button button-outline bi-btn" onClick={onExport}>
              ↓ {exportLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
