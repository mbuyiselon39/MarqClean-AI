/** The data cleaning tools as tabs. The active tool is kept in the URL hash. */
import { lazy, Suspense } from "react";
import { navigate, useLocation } from "../lib/router";
import { PageLoading, Tabs } from "../ui/kit";
import CleanerStudio from "./CleanerStudio";

const LeadCleaner = lazy(() => import("./tools/LeadCleaner"));
const Converter = lazy(() => import("./tools/Converter"));
const Formulas = lazy(() => import("./tools/Formulas"));
const BankStatements = lazy(() => import("./tools/BankStatements"));

export const CLEANING_TOOLS = [
  { key: "clean", label: "Clean and check", hint: "Health check, cleaning rules and a report." },
  { key: "leads", label: "Lead list cleaner", hint: "Names, companies, industries, emails and phones." },
  { key: "converter", label: "CSV to Excel", hint: "Text to columns, and Excel back to text." },
  { key: "formulas", label: "Formulas and totals", hint: "Totals with real formulas and number formats." },
  { key: "bank", label: "Bank statements", hint: "PDF statements to Excel, CSV and QIF." },
] as const;

type ToolKey = (typeof CLEANING_TOOLS)[number]["key"];

export default function CleaningWorkbench({ basePath }: { basePath: string }) {
  const { hash } = useLocation();
  const requested = new URLSearchParams(hash.replace(/^#/, "")).get("tool");
  const active: ToolKey = CLEANING_TOOLS.find((t) => t.key === requested)?.key ?? "clean";
  const current = CLEANING_TOOLS.find((t) => t.key === active)!;

  return (
    <div className="space-y-4">
      <Tabs label="Cleaning tools" value={active} onChange={(key) => navigate(`${basePath}#tool=${key}`, { replace: true })} tabs={CLEANING_TOOLS.map((t) => ({ key: t.key, label: t.label }))} />
      <p className="text-sm text-ink-3">{current.hint}</p>
      <Suspense fallback={<PageLoading />}>
        {active === "clean" ? <CleanerStudio /> : active === "leads" ? <LeadCleaner /> : active === "converter" ? <Converter /> : active === "formulas" ? <Formulas /> : <BankStatements />}
      </Suspense>
    </div>
  );
}
