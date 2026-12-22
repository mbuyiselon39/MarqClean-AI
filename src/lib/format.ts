const locale = "en-ZA";

export function money(value: number, currency = "ZAR", decimals = 2) {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
  } catch {
    return `${currency} ${value.toFixed(decimals)}`;
  }
}

export const cents = (value: number, currency = "ZAR") => money(value / 100, currency);

export const number = (value: number, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);

/** Accepts epoch milliseconds or a yyyy-mm-dd string. */
export function date(value: number | string | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "number" ? new Date(value) : new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

export function dateTime(value: number) {
  return new Date(value).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export const today = () => new Date().toLocaleDateString("en-CA");

export const fileSize = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export const plural = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
