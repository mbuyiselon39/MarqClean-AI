import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import Logo from "../ui/Logo";
import ThemeButton from "../ui/ThemeButton";
import { Link, useLocation } from "../lib/router";
import { useSession } from "../lib/session";
import { PRODUCT_LINKS, RESOURCE_LINKS, SOLUTION_LINKS, type NavItem } from "./nav";
import SearchPalette from "./SearchPalette";

const MENUS = [
  { key: "product", label: "Product", items: PRODUCT_LINKS },
  { key: "solutions", label: "Solutions", items: SOLUTION_LINKS },
  { key: "resources", label: "Resources", items: RESOURCE_LINKS },
] as const;

const isActive = (items: readonly NavItem[], pathname: string) => items.some((i) => i.path !== "/#features" && (pathname === i.path || pathname.startsWith(`${i.path}/`)));

export default function SiteHeader() {
  const { pathname } = useLocation();
  const { user, loading, backend } = useSession();
  const [menu, setMenu] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setMenu(null);
    setMobile(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes((event.target as HTMLElement)?.tagName ?? "");
      if (((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearch(true);
      }
      if (event.key === "Escape") {
        setMenu(null);
        setMobile(false);
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!nav.current?.contains(event.target as Node)) setMenu(null);
    };
    // The preserved tools raise these events from their sidebars.
    const openSearch = () => setSearch(true);
    const openTools = () => setMenu("product");
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("marqclean:open-command-palette", openSearch);
    window.addEventListener("marqclean:open-workspaces", openTools);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("marqclean:open-command-palette", openSearch);
      window.removeEventListener("marqclean:open-workspaces", openTools);
      window.clearTimeout(closeTimer.current);
    };
  }, []);

  const hover = (key: string | null) => {
    window.clearTimeout(closeTimer.current);
    if (key) setMenu(key);
    else closeTimer.current = window.setTimeout(() => setMenu(null), 180);
  };

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">Skip to content</a>
      <header className="no-print fixed inset-x-0 top-0 z-50 border-b border-line bg-[rgb(var(--surface)/.92)] backdrop-blur">
        <nav ref={nav} className="container-page flex h-16 items-center gap-2" aria-label="Primary">
          <Link to="/" className="mr-2 shrink-0" aria-label="MarqClean AI home">
            <span className="min-[360px]:hidden"><Logo markOnly /></span>
            <span className="hidden min-[360px]:block"><Logo /></span>
          </Link>
          <div className="hidden flex-1 items-center gap-1 lg:flex">
            {MENUS.map((m) => (
              <div key={m.key} className="relative" onMouseEnter={() => hover(m.key)} onMouseLeave={() => hover(null)}>
                <button
                  type="button"
                  className={`btn btn-ghost btn-sm !font-medium ${isActive(m.items, pathname) ? "text-ink" : ""}`}
                  aria-expanded={menu === m.key}
                  aria-controls={`menu-${m.key}`}
                  onClick={() => setMenu(menu === m.key ? null : m.key)}
                >
                  {m.label}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${menu === m.key ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {menu === m.key ? (
                  <div id={`menu-${m.key}`} className="absolute left-0 top-full z-50 w-[36rem] pt-2">
                    <ul className="card grid grid-cols-2 gap-1 p-2 shadow-3">
                      {m.items.map((item) => (
                        <li key={item.path}>
                          <Link to={item.path} className="flex gap-3 rounded-md p-2.5 hover:bg-surface-2" onClick={() => setMenu(null)} aria-current={pathname === item.path ? "page" : undefined}>
                            <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold">{item.label}</span>
                              <span className="block text-xs text-ink-3">{item.description}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ))}
            <Link to="/pricing" className={`btn btn-ghost btn-sm !font-medium ${pathname === "/pricing" ? "bg-surface-2 text-ink" : ""}`} aria-current={pathname === "/pricing" ? "page" : undefined}>Pricing</Link>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" className="btn btn-ghost btn-sm btn-icon hidden min-[400px]:inline-flex" onClick={() => setSearch(true)} aria-label="Search (Ctrl K)" title="Search (Ctrl K)">
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="hidden sm:contents"><ThemeButton /></span>
            {loading ? (
              <span className="hidden h-8 w-32 sm:block" aria-hidden="true" />
            ) : user ? (
              <Link to="/app" className="btn btn-primary btn-sm">Dashboard</Link>
            ) : !backend ? (
              <Link to="/data-cleaner" className="btn btn-primary btn-sm">Try free</Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">Sign in</Link>
                <Link to="/signup" className="btn btn-primary btn-sm">Try free</Link>
              </>
            )}
            <button type="button" className="btn btn-ghost btn-sm btn-icon lg:hidden" aria-label={mobile ? "Close menu" : "Open menu"} aria-expanded={mobile} aria-controls="mobile-menu" onClick={() => setMobile((v) => !v)}>
              {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>
        {mobile ? (
          <div id="mobile-menu" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-surface px-4 pb-6 lg:hidden">
            {MENUS.map((m) => (
              <details key={m.key} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-sm font-semibold">
                  {m.label}
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <ul className="pb-2">
                  {m.items.map((item) => (
                    <li key={item.path}>
                      <Link to={item.path} className="flex items-center gap-3 rounded-md py-2 text-sm text-ink-2" onClick={() => setMobile(false)}>
                        <item.icon className="h-4 w-4 text-accent" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            <Link to="/pricing" className="block border-b border-line py-3 text-sm font-semibold" onClick={() => setMobile(false)}>Pricing</Link>
            {!user && backend ? <Link to="/login" className="block border-b border-line py-3 text-sm font-semibold" onClick={() => setMobile(false)}>Sign in</Link> : null}
            <div className="flex items-center gap-2 pt-4 sm:hidden">
              <button type="button" className="btn btn-secondary flex-1" onClick={() => { setMobile(false); setSearch(true); }}>
                <Search className="h-4 w-4" aria-hidden="true" />Search
              </button>
              <ThemeButton />
            </div>
          </div>
        ) : null}
      </header>
      <SearchPalette open={search} onClose={() => setSearch(false)} />
    </>
  );
}
