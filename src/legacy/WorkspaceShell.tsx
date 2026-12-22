/**
 * Chrome shared by the preserved tools: the site header, page header and the
 * tool sidebar. Styling lives in src/styles/legacy.css.
 */
import { useEffect, useState, type ReactNode } from "react";
import { navigate } from "../lib/router";
import SiteHeader from "../site/SiteHeader";
import Logo from "../ui/Logo";

/** The new site header is fixed, so keep the tool content below it. */
export function GlobalHeader() {
  return (
    <>
      <SiteHeader />
      <div className="h-16" aria-hidden="true" />
    </>
  );
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    down: <path d="m6 9 6 6 6-6" />,
    grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    clean: <><path d="M4 7h16M7 4v16M4 17h16" /><path d="m15 15 5 5" /></>,
    formula: <><path d="M5 5h14v14H5z" /><path d="m8 9 3 3-3 3M13 15h3" /></>,
    reconcile: <><path d="M7 7h10l-2.5-2.5M17 17H7l2.5 2.5" /><path d="M17 7a5 5 0 0 1 0 10M7 17A5 5 0 0 1 7 7" /></>,
    toolbox: <><path d="M4 8h16v12H4z" /><path d="M8 8V5h8v3M9 13h6" /></>,
    academy: <><path d="m4 7 8-4 8 4-8 4-8-4Z" /><path d="M6 9v6c3 3 9 3 12 0V9M20 8v6" /></>,
    chart: <><path d="M4 19V5M4 19h16" /><path d="m7 15 4-4 3 2 5-7" /></>,
    document: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
    settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="M4 12H2m20 0h-2M12 4V2m0 20v-2m5.7-14.3 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    book: <><path d="M4 5a3 3 0 0 1 3-3h13v18H7a3 3 0 0 0-3 3V5Z" /><path d="M7 20h13" /></>,
  };
  return <svg {...common}>{paths[name] ?? paths.grid}</svg>;
}

type WorkspaceTool<T extends string> = { key: T; label: string; blurb: string; icon: string; category?: string };

function toolIcon(key: string, _fallback: string) {
  if (/formula|dax|function/i.test(key)) return "formula";
  if (/reconcil|comparison|match|verify/i.test(key)) return "reconcile";
  if (/bank|statement/i.test(key)) return "document";
  if (/extract|web/i.test(key)) return "document";
  if (/chart|explorer|predict|clarity|model|analysis/i.test(key)) return "chart";
  if (/academy|lesson/i.test(key)) return "academy";
  if (/setting|admin/i.test(key)) return "settings";
  return "clean";
}

function workspaceGroups(tools: Array<WorkspaceTool<string>>) {
  const keys = tools.map((t) => t.key).join(" ");
  const academy = /curriculum|functions|cheat-sheet/.test(keys);
  if (academy) return [{ name: "Learn", items: tools }];
  if (/power-query|data-model|dax-reference|timesheet|extract/.test(keys)) {
    const dataPreparation = tools.filter((t) => /functions|power-query|data-model|dax-reference|merge|dedupe|fuzzy|clarity/.test(t.key));
    const analysis = tools.filter((t) => /explorer|predict/.test(t.key));
    const extraction = tools.filter((t) => /extract|timesheet/.test(t.key));
    return [
      { name: "Data preparation", items: dataPreparation },
      { name: "Analysis", items: analysis },
      { name: "Extraction", items: extraction },
    ].filter((g) => g.items.length);
  }
  const verification = tools.filter((t) => !/compliance|reporting|administration/.test(t.key));
  const compliance = tools.filter((t) => /compliance|documents/.test(t.key));
  const reporting = tools.filter((t) => /dashboard|reporting/.test(t.key));
  const administration = tools.filter((t) => /administration|sheet-manager/.test(t.key));
  return [
    { name: "Verification", items: verification },
    { name: "Compliance", items: compliance },
    { name: "Reporting", items: reporting },
    { name: "Administration", items: administration },
  ].filter((g) => g.items.length);
}

function SidebarIcon({ name }: { name: string }) { return <span className="ws-sidebar-icon"><Icon name={name} size={20} /></span>; }

export function ToolLaunchpad<T extends string>({ tools, active, onSelect }: { tools: Array<WorkspaceTool<T>>; active: T; onSelect: (key: T) => void }) {
  const [collapsed, setCollapsed] = useState(() => { try { return window.localStorage.getItem("marqclean:workspace-sidebar") === "collapsed"; } catch { return false; } });
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => { try { window.localStorage.setItem("marqclean:workspace-sidebar", collapsed ? "collapsed" : "expanded"); } catch {} }, [collapsed]);
  useEffect(() => { document.body.classList.toggle("ws-drawer-open", drawerOpen); return () => document.body.classList.remove("ws-drawer-open"); }, [drawerOpen]);
  useEffect(() => {
    if (!drawerOpen) return;
    const sidebar = document.querySelector<HTMLElement>(".ws-sidebar.is-open");
    requestAnimationFrame(() => sidebar?.querySelector<HTMLElement>("button, a")?.focus());
    const trap = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setDrawerOpen(false); return; }
      if (event.key !== "Tab" || !sidebar) return;
      const focusables = Array.from(sidebar.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled])'));
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [drawerOpen]);
  const groups = workspaceGroups(tools);
  const choose = (key: T) => { onSelect(key); setDrawerOpen(false); };
  const sidebar = <aside className={`ws-sidebar ${collapsed ? "is-collapsed" : ""} ${drawerOpen ? "is-open" : ""}`} aria-label="Workspace navigation">
    <div className="ws-sidebar__scroll">
      <div className="ws-sidebar__switcher">
        <div className="ws-sidebar__workspace-mark"><Logo markOnly label="MarqClean AI" /></div>
        <div className="ws-sidebar__workspace-copy"><strong>{/functions|power-query|data-model|extract|timesheet/.test(String(active)) ? "Data Toolbox" : /dashboard|bank|mailing|comparison|cleansing|reconciliation|compliance|documents|reporting|administration|sheet-manager/.test(String(active)) ? "Reconciliation Hub" : "Workspace"}</strong><small>Current workspace</small></div>
        <button type="button" className="ws-sidebar__switcher-button" aria-label="Open workspaces" onClick={() => window.dispatchEvent(new CustomEvent("marqclean:open-workspaces"))}><Icon name="down" size={16} /></button>
      </div>
      <div className="ws-sidebar__collapse-row"><button type="button" className="ws-sidebar__collapse" aria-expanded={!collapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((v) => !v)}><Icon name="chevron" size={18} /></button></div>
      <div className="ws-radio-nav" role="radiogroup" aria-label="Workspace tools">{groups.map((group) => <section className="ws-sidebar__group ws-radio-nav__group" key={group.name}><div className="ws-sidebar__label">{group.name}</div>{group.items.map((tool) => <button type="button" role="radio" aria-checked={active === tool.key} tabIndex={active === tool.key ? 0 : -1} key={tool.key} className={`ws-sidebar__item ${active === tool.key ? "is-active" : ""}`} onClick={() => choose(tool.key as T)} onKeyDown={(event) => { if (["ArrowDown","ArrowRight","ArrowUp","ArrowLeft"].includes(event.key)) { event.preventDefault(); const items = Array.from(event.currentTarget.closest(".ws-radio-nav")?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []); const index = items.indexOf(event.currentTarget); const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1; const next = items[(index + delta + items.length) % items.length]; next?.focus(); next?.click(); } }} aria-current={active === tool.key ? "page" : undefined} title={collapsed ? tool.label : undefined}><SidebarIcon name={toolIcon(tool.key, tool.icon)} /><span className="ws-sidebar__item-copy"><strong>{tool.label}</strong><small>{tool.blurb}</small></span></button>)}</section>)}</div>
    </div>
    <div className="ws-sidebar__footer"><div className="ws-sidebar__local"><span className="ws-local-dot" /><span><strong>Runs locally</strong><small>Files never leave your browser</small></span></div><a href="/contact" onClick={(e) => { e.preventDefault(); navigate("/contact"); setDrawerOpen(false); }}>Help & feedback</a></div>
  </aside>;
  return <><button type="button" className="ws-drawer-menu" aria-label="Open workspace menu" onClick={() => setDrawerOpen(true)}><Icon name="menu" size={18} /> <span>Menu</span></button><div className="ws-sidebar-backdrop" aria-hidden={!drawerOpen} onClick={() => setDrawerOpen(false)} />{sidebar}</>;
}

export function PageHeader({ workspace, title, description, actions, onBack }: { workspace: string; title: string; description: string; actions?: ReactNode; onBack?: () => void }) {
  const goBack = () => {
    if (onBack) return onBack();
    if (window.history.length > 1 && document.referrer.includes(window.location.host)) window.history.back();
    else navigate("/");
  };
  return <div className="ws-page-header"><div className="ws-page-header__back"><button type="button" onClick={goBack}><Icon name="arrow" size={17} /> Back</button><nav aria-label="Breadcrumb"><a href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>Home</a><span>/</span><span>{workspace}</span><span>/</span><strong>{title}</strong></nav></div><div className="ws-page-header__row"><div><h1>{workspace}</h1><p>{description}</p></div>{actions ? <div className="ws-page-header__actions">{actions}</div> : null}</div></div>;
}

