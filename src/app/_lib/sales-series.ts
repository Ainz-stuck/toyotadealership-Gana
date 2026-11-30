import type { DataRow } from "./dealership";
import { parseAmount } from "./format";

export type SeriesPoint = { month: string; current: number; previous: number };

const toDate = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00` : s);

// Completed-sale revenue per calendar month for the last `months` months, next to
// the `months` months before that. Values are scaled 0-100 against the highest bar.
export function buildSalesSeries(
  sales: DataRow[],
  months: number,
  now = new Date(),
): SeriesPoint[] {
  const revenue = new Map<string, number>();
  for (const sale of sales) {
    if (sale.status !== "Completed") continue;
    const d = toDate(sale.dateIso ?? sale.date ?? "");
    if (isNaN(+d)) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    revenue.set(key, (revenue.get(key) ?? 0) + parseAmount(sale.amount));
  }
  const monthAt = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    return { d, value: revenue.get(`${d.getFullYear()}-${d.getMonth()}`) ?? 0 };
  };
  const raw = Array.from({ length: months }, (_, i) => {
    const offset = months - 1 - i;
    const cur = monthAt(offset);
    const prev = monthAt(offset + months);
    return {
      month: cur.d.toLocaleDateString("en-US", { month: "short" }),
      cur: cur.value,
      prev: prev.value,
    };
  });
  const max = Math.max(1, ...raw.flatMap((p) => [p.cur, p.prev]));
  return raw.map((p) => ({
    month: p.month,
    current: Math.round((p.cur / max) * 100),
    previous: Math.round((p.prev / max) * 100),
  }));
}
