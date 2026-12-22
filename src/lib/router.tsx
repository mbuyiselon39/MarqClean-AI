/**
 * Minimal history router. The preserved tools navigate with pushState plus a
 * synthetic popstate, so that is the contract every link here follows too.
 */
import { useEffect, useState, type AnchorHTMLAttributes } from "react";

export type AppLocation = { pathname: string; search: string; hash: string };

const read = (): AppLocation => ({ pathname: window.location.pathname, search: window.location.search, hash: window.location.hash });

export function useLocation() {
  const [location, setLocation] = useState(read);
  useEffect(() => {
    const sync = () => setLocation((current) => {
      const next = read();
      return next.pathname === current.pathname && next.search === current.search && next.hash === current.hash ? current : next;
    });
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  return location;
}

export function scrollToAnchor(id: string, attempts = 12) {
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  else if (attempts > 0) window.setTimeout(() => scrollToAnchor(id, attempts - 1), 60);
}

export function navigate(to: string, options: { replace?: boolean } = {}) {
  const url = new URL(to, window.location.href);
  if (url.origin !== window.location.origin) {
    window.location.assign(url.href);
    return;
  }
  const samePath = url.pathname === window.location.pathname;
  window.history[options.replace ? "replaceState" : "pushState"]({}, "", url.pathname + url.search + url.hash);
  window.dispatchEvent(new PopStateEvent("popstate"));
  // Hashes such as #toolbox=merge are tool state, not anchors.
  if (url.hash && !url.hash.includes("=") && !url.hash.startsWith("#/")) scrollToAnchor(decodeURIComponent(url.hash.slice(1)));
  else if (!samePath) window.scrollTo({ top: 0 });
}

export function Link({ to, onClick, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      href={to}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === "_blank") return;
        event.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
