/**
 * Tool switcher for the Reconciliation Hub and Data Toolbox: a select on small
 * screens, a sticky list beside the tool on large ones.
 */
export default function ToolNav<T extends string>({ label, tools, active, onSelect }: { label: string; tools: Array<{ key: T; label: string; blurb: string }>; active: T; onSelect: (key: T) => void }) {
  const current = tools.find((tool) => tool.key === active);
  return (
    <div>
      <div className="lg:hidden">
        <label className="field-label" htmlFor="tool-picker">{label}</label>
        <select id="tool-picker" className="input" value={active} onChange={(e) => onSelect(e.target.value as T)}>
          {tools.map((tool) => <option key={tool.key} value={tool.key}>{tool.label}</option>)}
        </select>
        {current ? <p className="field-help">{current.blurb}</p> : null}
      </div>

      <nav className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto" aria-label={label}>
        <ul className="space-y-0.5">
          {tools.map((tool) => {
            const selected = tool.key === active;
            return (
              <li key={tool.key}>
                <button
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => onSelect(tool.key)}
                  className={`w-full rounded-md border-l-2 px-3 py-2 text-left ${selected ? "border-accent bg-accent-tint" : "border-transparent hover:bg-surface-2"}`}
                >
                  <span className={`block text-sm font-semibold leading-5 ${selected ? "text-link" : "text-ink-2"}`}>{tool.label}</span>
                  {selected ? <span className="mt-1 block text-xs leading-4 text-ink-3">{tool.blurb}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
