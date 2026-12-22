import {
  BarChart3, BookOpen, Calculator, FileSpreadsheet, GitCompareArrows, GraduationCap, HeartPulse, LayoutTemplate,
  Sparkles, Store, Briefcase, Building2, Users, ClipboardList, Handshake, Wrench, Workflow, FolderKanban,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; path: string; description: string; icon: LucideIcon };

export const PRODUCT_LINKS: NavItem[] = [
  { label: "Data cleaning", path: "/data-cleaner", description: "Fix messy CSV and Excel files.", icon: Sparkles },
  { label: "Reconciliation", path: "/reconciliation-hub", description: "Match statements, ledgers and lists.", icon: GitCompareArrows },
  { label: "Excel automation", path: "/excel-automation", description: "Sorting, subtotals and formulas.", icon: FileSpreadsheet },
  { label: "Data Toolbox", path: "/data-toolbox", description: "Merge, dedupe, explore and extract.", icon: Wrench },
  { label: "Business workspace", path: "/#features", description: "Projects, service desk, CRM and billing.", icon: FolderKanban },
  { label: "Excel templates", path: "/templates", description: "Trackers and reports ready to use.", icon: LayoutTemplate },
];

export const SOLUTION_LINKS: NavItem[] = [
  { label: "Small businesses", path: "/solutions/small-businesses", description: "Sales, payments and admin in order.", icon: Store },
  { label: "Accountants and bookkeepers", path: "/solutions/accountants", description: "Faster month end reconciliations.", icon: Calculator },
  { label: "Operations teams", path: "/solutions/operations-teams", description: "Track work, exceptions and reporting.", icon: Workflow },
  { label: "Admin service providers", path: "/solutions/admin-services", description: "Serve several clients consistently.", icon: ClipboardList },
  { label: "Retail businesses", path: "/solutions/retail", description: "Stock, supplier and till data.", icon: Building2 },
  { label: "Professional services", path: "/solutions/professional-services", description: "Time, projects and invoices.", icon: Briefcase },
  { label: "Automation services", path: "/automation", description: "We build the workflow for you.", icon: Handshake },
];

export const RESOURCE_LINKS: NavItem[] = [
  { label: "Data health check", path: "/health-check", description: "Score a spreadsheet in seconds.", icon: HeartPulse },
  { label: "Savings calculator", path: "/savings-calculator", description: "Estimate the cost of manual work.", icon: BarChart3 },
  { label: "Free tools", path: "/tools", description: "Every free spreadsheet tool.", icon: Wrench },
  { label: "Excel for Data Analysis", path: "/excel-learning", description: "A 10-lesson course with workbooks.", icon: BookOpen },
  { label: "Excel Academy", path: "/excel-academy", description: "Lessons, functions and cheat sheet.", icon: GraduationCap },
  { label: "Professional services", path: "/services", description: "Excel, modelling and reporting work.", icon: Users },
];
