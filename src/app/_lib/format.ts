// Currency/locale come from env so nothing money-related is hardcoded.
// Set NEXT_PUBLIC_CURRENCY (ISO code, e.g. PHP, USD) and NEXT_PUBLIC_LOCALE in .env.local.
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY ?? "PHP";
export const LOCALE = process.env.NEXT_PUBLIC_LOCALE ?? "en-PH";

export function formatMoney(value: number, maxDigits = 0): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  }).format(value);
}

export function formatCompactMoney(value: number): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: CURRENCY,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

// "₱1,298,000" / "PHP 1,298,000.50" -> number
export const parseAmount = (value = ""): number =>
  Number(value.replace(/[^\d.-]/g, "")) || 0;
