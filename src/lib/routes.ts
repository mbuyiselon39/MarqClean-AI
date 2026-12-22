/** Addresses that moved or were retired. Kept free of UI imports so it can be tested. */
import { RETIRED_TOOL_PAGES } from "../content/tool-links";

/** Old routes that still get visits from search results and bookmarks. */
const ALIASES: Record<string, string> = {
  cleaner: "/data-cleaner#tool=leads",
  "quick-data-csv-cleaner": "/data-cleaner#tool=leads",
  "csv-studio": "/data-cleaner#tool=leads",
  "commabot-studio": "/data-cleaner#tool=leads",
  "sort-subtotal-automation": "/excel-automation",
  "client-funds": "/excel-automation",
  "bank-ledger-x": "/reconciliation-hub",
  "free-excel-academy": "/excel-academy",
};

/** Legal and company pages rendered from content/legal.ts. */
export const CONTENT_ROUTES = ["about", "privacy", "terms", "cookies", "contact", "accessibility"] as const;

export function decodePath(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Where old or retired addresses should go now, if anywhere. */
export function redirectFor(pathname: string, search: string, hash: string): string | null {
  // Early versions used hash routes such as #/reconciliation-hub.
  if (hash.startsWith("#/")) return `/${hash.slice(2)}`;
  const route = decodePath(pathname).replace(/^\/+|\/+$/g, "").toLowerCase();
  if (route === "index.html") return `/${search}${hash}`;
  if (route === "") {
    if (hash === "#cleaner") return "/data-cleaner";
    if (hash === "#free-tools") return "/tools";
    if (hash === "#workflow") return "/#how-it-works";
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(ALIASES, route)) return ALIASES[route];
  if ((RETIRED_TOOL_PAGES as string[]).includes(route)) return "/tools";
  return null;
}
