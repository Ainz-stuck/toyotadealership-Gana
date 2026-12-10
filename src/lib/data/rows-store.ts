import { initialRows } from "@/lib/data/demo-seed";
import { getLiveRows, live, subscribeLive } from "@/lib/supabase/client";
import type { DataRow, PageKey } from "@/types/dealership";

const ROWS_KEY = "toyota-dealership-rows-v5";

function getStoredRows(): Partial<Record<PageKey, DataRow[]>> {
  try {
    const stored = window.localStorage.getItem(ROWS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return { ...initialRows, ...(parsed as Partial<Record<PageKey, DataRow[]>>) };
      }
    }
  } catch (error) {
    console.error("Could not load saved dealership records.", error);
  }
  return initialRows;
}

let cachedRows: Partial<Record<PageKey, DataRow[]>> | null = null;
const rowSubscribers = new Set<() => void>();
const emptyRows: Partial<Record<PageKey, DataRow[]>> = {};

export function getServerRows(): Partial<Record<PageKey, DataRow[]>> {
  return live ? emptyRows : initialRows;
}

export function getRowsSnapshot(): Partial<Record<PageKey, DataRow[]>> {
  if (live) return getLiveRows();
  if (typeof window === "undefined") return initialRows;
  if (!cachedRows) cachedRows = getStoredRows();
  return cachedRows;
}

export function subscribeToRows(listener: () => void): () => void {
  if (live) return subscribeLive(listener);
  rowSubscribers.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === ROWS_KEY) {
      cachedRows = null;
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    rowSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function updateRows(
  updater: (
    current: Partial<Record<PageKey, DataRow[]>>,
  ) => Partial<Record<PageKey, DataRow[]>>,
): void {
  const next = updater(getRowsSnapshot());
  window.localStorage.setItem(ROWS_KEY, JSON.stringify(next));
  cachedRows = next;
  rowSubscribers.forEach((listener) => listener());
}
