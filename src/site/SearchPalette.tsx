import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { TEMPLATES } from "../../shared/templates";
import { navigate } from "../lib/router";
import { useSession } from "../lib/session";
import { PRODUCT_LINKS, RESOURCE_LINKS, SOLUTION_LINKS } from "./nav";

type Entry = { group: string; label: string; description: string; path: string };

const APP_PAGES: Entry[] = [
  ["Overview", "/app"], ["Clean data", "/app/cleaning"], ["Reconcile", "/app/reconciliation"], ["Reports", "/app/reports"],
  ["Trackers", "/app/trackers"], ["My files", "/app/files"], ["Projects", "/app/projects"], ["Tasks", "/app/tasks"],
  ["Time", "/app/time"], ["Service desk", "/app/tickets"], ["Clients", "/app/clients"], ["Deals", "/app/deals"],
  ["Invoices", "/app/invoices"], ["Forms", "/app/forms"], ["Subscription", "/app/subscription"], ["Billing", "/app/billing"],
  ["Settings", "/app/settings"], ["Support", "/app/support"],
].map(([label, path]) => ({ group: "Your workspace", label, description: "Dashboard", path }));

const PAGES: Entry[] = [
  { group: "Pages", label: "Pricing", description: "Plans and prices in rand.", path: "/pricing" },
  { group: "Pages", label: "Contact", description: "Get in touch with the team.", path: "/contact" },
  { group: "Pages", label: "About", description: "Who builds MarqClean AI.", path: "/about" },
  { group: "Pages", label: "Privacy Policy", description: "How your data is handled.", path: "/privacy" },
];

const LEARNING: Entry[] = [
  { group: "Learn", label: "Excel formula cheat sheet", description: "Every function from the course.", path: "/excel-learning/formula-cheat-sheet" },
  { group: "Learn", label: "Lookup functions", description: "VLOOKUP, XLOOKUP, INDEX and MATCH.", path: "/excel-learning/lookup-functions" },
  { group: "Learn", label: "Data cleaning in Excel", description: "Duplicates, blanks, TRIM and validation.", path: "/excel-learning/data-cleaning" },
  { group: "Tools", label: "Bank statement converter", description: "PDF statements to Excel, CSV and QIF.", path: "/data-cleaner#tool=bank" },
  { group: "Tools", label: "CSV to Excel", description: "Split delimited text into columns.", path: "/data-cleaner#tool=converter" },
  { group: "Tools", label: "Remove duplicates", description: "Detect and remove duplicate records.", path: "/data-toolbox#toolbox=dedupe" },
  { group: "Tools", label: "Merge spreadsheets", description: "Combine several files into one.", path: "/data-toolbox#toolbox=merge" },
];

export default function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useSession();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const entries = useMemo<Entry[]>(
    () => [
      ...(user ? APP_PAGES : []),
      ...PRODUCT_LINKS.map((i) => ({ group: "Product", ...i })),
      ...PAGES,
      ...LEARNING,
      ...TEMPLATES.map((t) => ({ group: "Templates", label: t.name, description: t.summary, path: `/templates#${t.slug}` })),
      ...SOLUTION_LINKS.map((i) => ({ group: "Solutions", ...i })),
      ...RESOURCE_LINKS.map((i) => ({ group: "Resources", ...i })),
    ],
    [user],
  );
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? entries.filter((e) => `${e.label} ${e.description} ${e.group}`.toLowerCase().includes(q)) : entries).slice(0, 40);
  }, [entries, query]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      setQuery("");
      setCursor(0);
      node.showModal();
      input.current?.focus();
    }
    if (!open && node.open) node.close();
  }, [open]);

  const choose = (entry: Entry) => {
    onClose();
    navigate(entry.path);
  };

  if (!open) return null;
  return (
    <dialog ref={dialog} onClose={onClose} aria-label="Search MarqClean AI" className="m-auto mt-[10vh] w-[calc(100%-1.5rem)] max-w-xl rounded-lg border border-line bg-surface p-0 text-ink shadow-4 backdrop:bg-[rgb(2_6_23/.55)]">
      <div className="flex items-center gap-2 border-b border-line px-4">
        <Search className="h-4 w-4 text-ink-3" aria-hidden="true" />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, results.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
            if (e.key === "Enter" && results[cursor]) { e.preventDefault(); choose(results[cursor]); }
          }}
          placeholder="Search tools, templates and lessons"
          aria-label="Search"
          aria-controls="search-results"
          className="min-h-12 w-full bg-transparent text-sm outline-none"
        />
        <kbd className="rounded border border-line px-1.5 text-2xs text-ink-3">ESC</kbd>
      </div>
      <ul id="search-results" className="max-h-[55vh] overflow-y-auto p-2">
        {results.length === 0 ? <li className="p-3 text-sm text-ink-3">Nothing matches “{query}”.</li> : null}
        {results.map((entry, index) => (
          <li key={`${entry.group}-${entry.label}`}>
            {index === 0 || results[index - 1].group !== entry.group ? <p className="px-3 pb-1 pt-2 text-2xs font-bold uppercase tracking-wider text-ink-3">{entry.group}</p> : null}
            <button
              type="button"
              ref={(node) => { if (index === cursor) node?.scrollIntoView({ block: "nearest" }); }}
              className={`flex w-full flex-col rounded-md px-3 py-2 text-left ${index === cursor ? "bg-accent-tint" : ""}`}
              onMouseEnter={() => setCursor(index)}
              onClick={() => choose(entry)}
            >
              <span className="text-sm font-semibold">{entry.label}</span>
              <span className="text-xs text-ink-3">{entry.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
