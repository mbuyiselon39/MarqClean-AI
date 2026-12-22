/** Where each tool landing page sends people, and the pages that are retired. */
import type { ToolPageKey } from "./seo-tools";

/** These pages described features the product does not have; they redirect to the tools directory. */
export const RETIRED_TOOL_PAGES: ToolPageKey[] = [
  "ai-csv-editor-assistant",
  "gpt-for-spreadsheets",
  "ai-document-generator",
  "ai-business-analyst",
  "csv-to-json-converter",
  "csv-to-xml-converter",
];

const clean = "/data-cleaner#tool=clean";
const leads = "/data-cleaner#tool=leads";
const bank = "/data-cleaner#tool=bank";
const toolbox = (key: string) => `/data-toolbox#toolbox=${key}`;
const recon = (key: string) => `/reconciliation-hub#recon=${key}`;

export const TOOL_TARGETS: Partial<Record<ToolPageKey, string>> = {
  "clean-csv-file-online": clean,
  "csv-to-excel-cleaner": "/data-cleaner#tool=converter",
  "excel-data-cleaner-for-marketers": leads,
  "lead-list-cleaner": leads,
  "remove-duplicates-from-csv": clean,
  "fix-csv-capitalization": clean,
  "categorize-company-industries-csv": leads,
  "crm-data-cleanup-tool": leads,
  "email-list-data-cleaner": leads,
  "microsoft-excel-lead-cleaner": leads,
  "csv-statistics-and-charts": toolbox("explorer"),
  "bank-statement-converter": bank,
  "pdf-to-excel-converter": bank,
  "pdf-bank-statement-to-csv": bank,
  "data-reconciliation-tool": "/reconciliation-hub#recon=reconciliation",
  "excel-file-comparison": recon("comparison"),
  "document-validation-tool": recon("documents"),
  "pdf-vs-excel-verification": recon("mailing"),
  "mailing-list-verification": recon("mailing"),
  "merge-spreadsheets": toolbox("merge"),
  "remove-duplicates-excel": toolbox("dedupe"),
  "fuzzy-name-matching": toolbox("fuzzy"),
  "web-scraping-to-excel": toolbox("extract"),
  "timesheet-tool": toolbox("timesheet"),
  "advanced-excel-functions": toolbox("functions"),
  "xlookup-online": toolbox("functions"),
  "sumifs-countifs-tool": toolbox("functions"),
};
