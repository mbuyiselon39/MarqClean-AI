import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { planByKey, type Plan, type PlanKey } from "../../shared/plans";
import { api } from "./api";

export type Me = {
  user: { id: string; email: string; name: string; emailVerified: boolean; isPlatformAdmin: boolean } | null;
  org?: { id: string; name: string; industry: string | null; currency: string };
  orgs?: { id: string; name: string; role: string }[];
  role?: "owner" | "admin" | "member" | "viewer";
  plan?: PlanKey;
  subscription?: { status: string; plan: PlanKey; periodEnd: number | null; cancelAtPeriodEnd: boolean; provider: string } | null;
  usage?: { runs: number; reports: number; trackers: number; members: number; projects: number };
  config?: { email: boolean; payments: "live" | "sandbox" | null; backend?: boolean };
  devLink?: string;
};

type Session = {
  me: Me | null;
  loading: boolean;
  /** False when the API or database is not available in this deployment. */
  backend: boolean;
  user: Me["user"];
  plan: Plan;
  canWrite: boolean;
  isAdmin: boolean;
  refresh: () => Promise<void>;
  setMe: (me: Me) => void;
};

const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setState] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [backend, setBackend] = useState(true);

  const setMe = useCallback((next: Me) => setState((prev) => ({ ...next, config: next.config ?? prev?.config })), []);

  const refresh = useCallback(async () => {
    try {
      const data = await api<Me>("/auth/me");
      setState(data);
      setBackend(data.config?.backend !== false);
    } catch {
      setBackend(false);
      setState({ user: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<Session>(
    () => ({
      me,
      loading,
      backend,
      user: me?.user ?? null,
      plan: planByKey(me?.plan ?? "free"),
      canWrite: Boolean(me?.role && me.role !== "viewer"),
      isAdmin: me?.role === "owner" || me?.role === "admin",
      refresh,
      setMe,
    }),
    [me, loading, backend, refresh, setMe],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("SessionProvider is missing");
  return value;
}
