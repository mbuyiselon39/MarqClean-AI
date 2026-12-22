/**
 * Plans, prices and limits. One source of truth for the pricing page, the
 * dashboard and server-side enforcement. Prices are in ZAR cents.
 *
 * The R-prices come from the product specification. The numeric limits are
 * working defaults: change them here and both client and server follow.
 */
export type PlanKey = "free" | "starter" | "business" | "professional" | "enterprise";

export type Limits = {
  rowsPerRun: number;
  runsPerMonth: number;
  savedReports: number;
  trackers: number;
  members: number;
  recordsPerType: number;
  projects: number;
};

export type Feature = "advancedTools" | "savedProjects" | "dashboards" | "team" | "clientPortal" | "advancedWorkflows" | "prioritySupport";

export type Plan = {
  key: PlanKey;
  name: string;
  priceCents: number | null;
  summary: string;
  highlights: string[];
  limits: Limits;
  features: Feature[];
};

const UNLIMITED = 1_000_000_000;

export const PLANS: Plan[] = [
  {
    key: "free",
    name: "Free",
    priceCents: 0,
    summary: "Explore with sample data and limited processing.",
    highlights: ["Demo workspace with sample data", "Up to 500 rows per saved run", "10 saved runs a month", "All free browser tools"],
    limits: { rowsPerRun: 500, runsPerMonth: 10, savedReports: 3, trackers: 1, members: 1, recordsPerType: 25, projects: 2 },
    features: [],
  },
  {
    key: "starter",
    name: "Starter",
    priceCents: 19900,
    summary: "For owners and admins cleaning and reconciling every month.",
    highlights: ["Data cleaning", "Basic reconciliation", "Standard reports", "Up to 10,000 rows per run", "100 saved runs a month"],
    limits: { rowsPerRun: 10_000, runsPerMonth: 100, savedReports: 50, trackers: 5, members: 1, recordsPerType: 250, projects: 10 },
    features: [],
  },
  {
    key: "business",
    name: "Business",
    priceCents: 59900,
    summary: "For teams that need dashboards and saved projects.",
    highlights: ["Advanced cleaning and reconciliation", "Dashboards and insights", "Saved projects and client portal", "Up to 100,000 rows per run", "3 team members"],
    limits: { rowsPerRun: 100_000, runsPerMonth: 1_000, savedReports: 500, trackers: 25, members: 3, recordsPerType: 5_000, projects: 100 },
    features: ["advancedTools", "savedProjects", "dashboards", "clientPortal", "team"],
  },
  {
    key: "professional",
    name: "Professional",
    priceCents: 149900,
    summary: "For operations teams with higher volumes and workflows.",
    highlights: ["Team accounts (15 members)", "Higher limits: 500,000 rows", "Priority support", "Advanced workflows and forms"],
    limits: { rowsPerRun: 500_000, runsPerMonth: 10_000, savedReports: 5_000, trackers: 100, members: 15, recordsPerType: 50_000, projects: 500 },
    features: ["advancedTools", "savedProjects", "dashboards", "clientPortal", "team", "advancedWorkflows", "prioritySupport"],
  },
  {
    key: "enterprise",
    name: "Enterprise",
    priceCents: null,
    summary: "Larger or unusual needs, agreed in a contract with you.",
    highlights: ["Limits set by contract", "Implementation support", "Custom integrations, scoped with you", "Custom permissions, scoped with you", "Service level agreement"],
    limits: { rowsPerRun: UNLIMITED, runsPerMonth: UNLIMITED, savedReports: UNLIMITED, trackers: UNLIMITED, members: UNLIMITED, recordsPerType: UNLIMITED, projects: UNLIMITED },
    features: ["advancedTools", "savedProjects", "dashboards", "clientPortal", "team", "advancedWorkflows", "prioritySupport"],
  },
];

export const planByKey = (key: string): Plan => PLANS.find((p) => p.key === key) ?? PLANS[0];

export const PAID_PLAN_KEYS: PlanKey[] = ["starter", "business", "professional"];

/** Plans a visitor can ask for through the plan request form. */
export const ENQUIRY_PLAN_KEYS: PlanKey[] = [...PAID_PLAN_KEYS, "enterprise"];

/** Whole rand in the style used for prices and estimates, for example R1,499. */
export const formatRand = (rand: number) => `R${rand.toLocaleString("en-ZA", { maximumFractionDigits: 0 }).replace(/\s/g, ",")}`;

export const formatPlanPrice = (cents: number | null) => (cents === null ? "Custom" : formatRand(cents / 100));

/** Plan limits written the way the plan highlights write them, for example 100,000. */
export const formatLimit = (n: number) => n.toLocaleString("en-US");

export const FEATURE_LABELS: Record<Feature, string> = {
  advancedTools: "Advanced cleaning and reconciliation rules",
  savedProjects: "Saved projects",
  dashboards: "Dashboards and insights",
  team: "Team members",
  clientPortal: "Client portal",
  advancedWorkflows: "Advanced workflows",
  prioritySupport: "Priority support",
};
