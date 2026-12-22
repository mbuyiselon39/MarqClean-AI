import { useId, useState } from "react";
import { formatRand } from "../../shared/plans";
import { number } from "../lib/format";
import { Link } from "../lib/router";

const WEEKS_PER_YEAR = 48;

export default function SavingsCalculator() {
  const [hours, setHours] = useState(10);
  const [cost, setCost] = useState(180);
  const [saved, setSaved] = useState(50);
  const hoursId = useId();
  const costId = useId();
  const savedId = useId();
  const yearly = hours * cost * WEEKS_PER_YEAR * (saved / 100);
  const hoursYear = hours * WEEKS_PER_YEAR * (saved / 100);
  const clamp = (v: string, max: number) => Math.min(max, Math.max(0, Number(v) || 0));

  return (
    <div className="card grid gap-0 overflow-hidden lg:grid-cols-[1.1fr_.9fr]">
      <div className="space-y-6 p-6 sm:p-8">
        <div>
          <label className="field-label" htmlFor={hoursId}>Hours of manual spreadsheet and admin work each week</label>
          <div className="flex items-center gap-3">
            <input id={hoursId} type="range" min={1} max={80} value={Math.min(hours, 80)} onChange={(e) => setHours(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
            <input aria-label="Weekly hours" type="number" min={0} max={2000} className="input input-sm !w-24 text-right" value={hours} onChange={(e) => setHours(clamp(e.target.value, 2000))} />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor={costId}>Average hourly cost of the people doing it (R)</label>
          <input id={costId} type="number" min={0} step={10} className="input" value={cost} onChange={(e) => setCost(clamp(e.target.value, 100_000))} />
        </div>
        <div>
          <label className="field-label" htmlFor={savedId}>Share of that time you expect to save: <strong className="text-ink">{saved}%</strong></label>
          <input id={savedId} type="range" min={5} max={90} step={5} value={saved} onChange={(e) => setSaved(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
        </div>
      </div>
      <div className="flex flex-col justify-center gap-4 bg-navy p-6 text-slate-300 sm:p-8" aria-live="polite">
        <div>
          <p className="text-sm">Estimated monthly saving</p>
          <p className="text-4xl font-bold text-white tabular-nums">{formatRand(yearly / 12)}</p>
        </div>
        <div>
          <p className="text-sm">Estimated annual saving</p>
          <p className="text-2xl font-bold text-emerald tabular-nums">{formatRand(yearly)}</p>
          <p className="mt-1 text-sm">About {number(hoursYear)} hours a year.</p>
        </div>
        <p className="text-xs text-slate-400">An estimate from your own inputs, using {WEEKS_PER_YEAR} working weeks a year. Actual savings depend on your process.</p>
        <Link to="/automation" className="btn btn-primary self-start">Discuss your process</Link>
      </div>
    </div>
  );
}
