import type { Profile } from "../../shared/quality";
import { Badge, Notice } from "../ui/kit";

const TYPE_LABEL = { number: "Number", date: "Date", email: "Email", phone: "Phone", text: "Text", empty: "Empty" };

export default function HealthReport({ profile, compact }: { profile: Profile; compact?: boolean }) {
  const tone = profile.grade === "Good" ? "green" : profile.grade === "Needs attention" ? "amber" : "red";
  const metrics = [
    ["Rows", profile.rows],
    ["Columns", profile.columns],
    ["Duplicate rows", profile.duplicateRows],
    ["Missing values", profile.missingCells],
    ["Type inconsistencies", profile.inconsistentValues],
    ["Untidy spacing", profile.untrimmedValues],
  ] as const;
  return (
    <div className="space-y-4" aria-live="polite">
      <div className="card card-pad flex flex-wrap items-center gap-5">
        <div className="relative grid h-24 w-24 shrink-0 place-items-center" role="img" aria-label={`Data quality score ${profile.score} out of 100`}>
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgb(var(--surface-3))" strokeWidth="3" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke={tone === "green" ? "rgb(var(--emerald))" : tone === "amber" ? "rgb(var(--warning))" : "rgb(var(--error))"} strokeWidth="3" strokeDasharray={`${profile.score} 100`} strokeLinecap="round" pathLength={100} />
          </svg>
          <span className="text-2xl font-bold tabular-nums">{profile.score}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">Data quality <Badge tone={tone}>{profile.grade}</Badge></p>
          <ul className="mt-2 space-y-1 text-sm text-ink-2">
            {profile.summary.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map(([label, value]) => (
          <div key={label} className="card p-3">
            <dt className="text-2xs font-semibold uppercase tracking-wide text-ink-3">{label}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums">{value.toLocaleString("en-ZA")}</dd>
          </div>
        ))}
      </dl>
      {!compact ? (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Column by column results</caption>
              <thead><tr><th scope="col">Column</th><th scope="col">Detected type</th><th scope="col" className="num">Missing</th><th scope="col" className="num">Inconsistent</th><th scope="col" className="num">Unique</th><th scope="col">Examples</th></tr></thead>
              <tbody>
                {profile.fields.map((field, i) => (
                  <tr key={i}>
                    <th scope="row" className="!normal-case !text-sm !font-semibold !tracking-normal !text-ink">{field.name}</th>
                    <td>{TYPE_LABEL[field.type]}</td>
                    <td className={`num ${field.missing ? "text-[rgb(var(--warning))]" : ""}`}>{field.missing}</td>
                    <td className={`num ${field.inconsistent ? "text-[rgb(var(--error))]" : ""}`}>{field.inconsistent}</td>
                    <td className="num">{field.unique}</td>
                    <td className="max-w-56 truncate text-ink-3" title={field.examples.join(", ")}>{field.examples.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      <Notice tone="info">The score is a guide based on missing values, duplicates, mixed types and spacing. Review the details before relying on the data.</Notice>
    </div>
  );
}
