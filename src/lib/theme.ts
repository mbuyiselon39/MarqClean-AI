import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";

const KEY = "marqclean:theme";

function stored(): ThemePreference {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function apply(preference: ThemePreference) {
  const dark = preference === "dark" || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(stored);
  useEffect(() => {
    apply(preference);
    try {
      window.localStorage.setItem(KEY, preference);
    } catch {
      // Storage can be blocked; the choice then lasts for this visit only.
    }
    if (preference !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => apply("system");
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [preference]);
  const next: Record<ThemePreference, ThemePreference> = { system: "light", light: "dark", dark: "system" };
  return { preference, cycle: () => setPreference((p) => next[p]) };
}
