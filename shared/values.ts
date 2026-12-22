/** Parsing of the messy amounts and dates found in business exports. */

/** "R 1 234,50", "1,234.50", "(35.00)", "35.00-", "1.234,50" → number, or null. */
export function parseAmount(raw: string): number | null {
  let s = String(raw ?? "").trim();
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
  if (/(^|\s)dr\.?$/i.test(s)) { sign = -1; s = s.replace(/dr\.?$/i, ""); }
  s = s.replace(/cr\.?$/i, "").replace(/^(zar|usd|eur|gbp|r|\$|€|£)\s*/i, "").replace(/\s*(zar|usd|eur|gbp)$/i, "").replace(/[\s\u00a0']/g, "");
  if (s.endsWith("-")) { sign = -sign; s = s.slice(0, -1); }
  if (s.startsWith("-")) { sign = -sign; s = s.slice(1); }
  s = s.replace(/^(r|\$|€|£)/i, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  let decimal = "";
  if (lastDot >= 0 && lastComma >= 0) decimal = lastDot > lastComma ? "." : ",";
  else if (lastComma >= 0) decimal = /,\d{1,2}$/.test(s) && s.indexOf(",") === lastComma ? "," : "";
  else if (lastDot >= 0) decimal = s.indexOf(".") === lastDot ? "." : "";
  const thousands = decimal === "," ? /\./g : decimal === "." ? /,/g : /[.,]/g;
  s = s.replace(thousands, "");
  if (decimal === ",") s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? sign * n : null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Returns yyyy-mm-dd for common day-first (South African) and ISO formats. */
export function parseDate(raw: string): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let y: number, m: number, d: number;
  let match: RegExpMatchArray | null;
  if ((match = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/))) [y, m, d] = [+match[1], +match[2], +match[3]];
  else if ((match = s.match(/^(\d{4})(\d{2})(\d{2})$/))) [y, m, d] = [+match[1], +match[2], +match[3]];
  else if ((match = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/))) {
    [d, m, y] = [+match[1], +match[2], +match[3]];
    if (m > 12 && d <= 12) [d, m] = [m, d];
  } else if ((match = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3,9})[\s-,]*(\d{2}|\d{4})$/))) {
    d = +match[1];
    m = MONTHS.indexOf(match[2].slice(0, 3).toLowerCase()) + 1;
    y = +match[3];
  } else return null;
  if (y < 100) y += y >= 70 ? 1900 : 2000;
  if (!m || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate() || y < 1900 || y > 2200) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export const daysBetween = (a: string, b: string) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 86400_000);
