/** Landing page preview: what cleaning and reconciliation do to sample data. */
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { DEMO_CLEANED, DEMO_HEADERS, DEMO_INPUT, DEMO_MATCHES, DEMO_STATS, type DemoStatus } from "../content/home-demo";
import { Link } from "../lib/router";

const TONE: Record<DemoStatus, string> = {
  Matched: "badge-green",
  Difference: "badge-amber",
  Repeated: "badge-red",
  "Not on statement": "badge-red",
};

const segment = (active: boolean) =>
  `rounded-sm px-3 py-1 text-xs font-semibold ${active ? "bg-surface text-ink shadow-1" : "text-ink-3 hover:text-ink"}`;

// Phones get tighter cells so that no column is clipped by the card.
const cell = "px-1.5 py-2 first:pl-3 last:pr-3 sm:px-2 sm:first:pl-4 sm:last:pr-4";

// The amount is dropped below 640px and the date as well on the narrowest phones.
const column = (i: number) => (i === 3 ? "hidden text-right sm:table-cell" : i === 2 ? "max-sm:pr-3 max-[359px]:hidden" : "");

function CleanView() {
  const [after, setAfter] = useState(true);
  const rows = after ? DEMO_CLEANED : DEMO_INPUT;
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <p className="text-xs text-ink-3">{after ? "Changed values are highlighted" : "As exported from two systems"}</p>
        <div className="flex gap-0.5 rounded-sm bg-surface-2 p-0.5" role="group" aria-label="Show data">
          <button type="button" className={segment(!after)} aria-pressed={!after} onClick={() => setAfter(false)}>Before</button>
          <button type="button" className={segment(after)} aria-pressed={after} onClick={() => setAfter(true)}>After</button>
        </div>
      </div>
      <table className="w-full border-t border-line text-left text-xs sm:text-sm">
        <thead>
          <tr className="text-2xs uppercase tracking-wider text-ink-3">
            {DEMO_HEADERS.map((header, i) => (
              <th key={header} scope="col" className={`${cell} font-semibold ${column(i)}`}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((row, r) => {
            const duplicate = !after && r === 3;
            return (
              <tr key={r} className={`h-10 border-t border-line ${duplicate ? "bg-error-tint" : ""}`}>
                {row.map((value, c) => (
                  <td
                    key={c}
                    className={`${cell} whitespace-pre ${column(c)} ${after && value !== DEMO_INPUT[r][c] ? "font-medium text-success" : ""}`}
                  >
                    {value}
                  </td>
                ))}
              </tr>
            );
          })}
          {after ? (
            <tr className="h-10 border-t border-line text-ink-3">
              <td className={cell} colSpan={4}>Duplicate of row 1 removed</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <Footer
        summary={`${DEMO_STATS.changedCells} values fixed · ${DEMO_STATS.removedDuplicates} duplicate removed`}
        to="/data-cleaner#tool=clean"
        label="Clean your file"
      />
    </>
  );
}

function ReconcileView() {
  return (
    <>
      <p className="px-4 py-3 text-xs text-ink-3">Bank statement compared with the ledger, by reference</p>
      <table className="w-full border-t border-line text-left text-xs sm:text-sm">
        <thead>
          <tr className="text-2xs uppercase tracking-wider text-ink-3">
            <th scope="col" className={`${cell} font-semibold`}>Reference</th>
            <th scope="col" className={`${cell} text-right font-semibold`}>Bank</th>
            <th scope="col" className={`${cell} text-right font-semibold max-sm:pr-3`}>Ledger</th>
            <th scope="col" className={`${cell} hidden text-right font-semibold sm:table-cell`}>Result</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {DEMO_MATCHES.map((row) => (
            <tr key={row.reference} className="h-10 border-t border-line">
              <td className={`${cell} whitespace-nowrap font-semibold`}>
                {row.reference}
                <span className="mt-1 block sm:hidden"><span className={`badge ${TONE[row.status]}`}>{row.status}</span></span>
              </td>
              <td className={`${cell} text-right`}>{row.bank}</td>
              <td className={`${cell} text-right max-sm:pr-3`}>{row.ledger}</td>
              <td className={`${cell} hidden text-right sm:table-cell`}><span className={`badge ${TONE[row.status]}`}>{row.status}</span></td>
            </tr>
          ))}
          <tr className="h-10 border-t border-line text-ink-3">
            <td className={cell} colSpan={4}>Repeated references are never matched automatically</td>
          </tr>
        </tbody>
      </table>
      <Footer summary="1 matched · 3 to review" to="/reconciliation-hub" label="Reconcile your files" />
    </>
  );
}

function Footer({ summary, to, label }: { summary: string; to: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2/60 px-4 py-3">
      <p className="text-xs font-semibold">{summary}</p>
      <Link to={to} className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline">
        {label}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

const TABS = [["clean", "Clean"], ["reconcile", "Reconcile"]] as const;

export default function HeroDemo() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("clean");
  return (
    <div className="card animate-rise overflow-hidden text-ink shadow-4">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3">
        <div className="flex gap-1" role="group" aria-label="Example">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 px-3 py-3 text-sm font-semibold ${tab === key ? "border-accent text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="badge">Sample data</span>
      </div>
      {tab === "clean" ? <CleanView /> : <ReconcileView />}
    </div>
  );
}
