/** Application shell: session, redirects for old addresses and page routing. */
import { lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from "react";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, setPageMeta } from "./seo";
import { navigate, scrollToAnchor, useLocation } from "./src/lib/router";
import { CONTENT_ROUTES, decodePath, redirectFor } from "./src/lib/routes";
import { SessionProvider } from "./src/lib/session";
import Home from "./src/pages/Home";
import MarketingLayout from "./src/site/MarketingLayout";
import { PageLoading, ToastProvider } from "./src/ui/kit";

const Pricing = lazy(() => import("./src/pages/Pricing"));
const Automation = lazy(() => import("./src/pages/Automation"));
const Templates = lazy(() => import("./src/pages/Templates"));
const Contact = lazy(() => import("./src/pages/Contact"));
const Tools = lazy(() => import("./src/pages/Tools"));
const SlugPage = lazy(() => import("./src/pages/SlugPage"));
const SolutionRoute = lazy(() => import("./src/pages/SlugPage").then((m) => ({ default: m.SolutionRoute })));
const misc = () => import("./src/pages/Misc");
const DataCleanerPage = lazy(() => misc().then((m) => ({ default: m.DataCleanerPage })));
const HealthCheckPage = lazy(() => misc().then((m) => ({ default: m.HealthCheckPage })));
const SavingsCalculatorPage = lazy(() => misc().then((m) => ({ default: m.SavingsCalculatorPage })));
const ContentPage = lazy(() => misc().then((m) => ({ default: m.ContentPage })));
const NotFoundPage = lazy(() => misc().then((m) => ({ default: m.NotFoundPage })));
const auth = () => import("./src/pages/Auth");
const LoginPage = lazy(() => auth().then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => auth().then((m) => ({ default: m.SignupPage })));
const ForgotPage = lazy(() => auth().then((m) => ({ default: m.ForgotPage })));
const ResetPage = lazy(() => auth().then((m) => ({ default: m.ResetPage })));
const VerifyPage = lazy(() => auth().then((m) => ({ default: m.VerifyPage })));
const InvitePage = lazy(() => auth().then((m) => ({ default: m.InvitePage })));
const Shell = lazy(() => import("./src/pages/app/Shell"));
const Admin = lazy(() => import("./src/pages/Admin"));
const PortalPage = lazy(() => import("./src/pages/Public").then((m) => ({ default: m.PortalPage })));
const PublicForm = lazy(() => import("./src/pages/Public").then((m) => ({ default: m.PublicForm })));

// Preserved tools
const ReconciliationHub = lazy(() => import("./src/legacy/ReconciliationHub"));
const DataToolbox = lazy(() => import("./src/legacy/DataToolbox"));
const ClientFunds = lazy(() => import("./src/legacy/ClientFunds"));
const AcademyHub = lazy(() => import("./src/legacy/AcademyHub"));
const ExcelLearning = lazy(() => import("./src/legacy/ExcelLearning"));

const PRODUCT = "MarqClean AI";

/** Titles and descriptions for fixed pages. Other pages set their own. */
const META: Record<string, { title: string; description: string; noindex?: boolean; keywords?: string }> = {
  "": { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION },
  pricing: { title: `Pricing in Rand | ${PRODUCT}`, description: "Free, Starter, Business, Professional and Enterprise plans for data cleaning, reconciliation, reporting and business records, priced in South African rand." },
  templates: { title: `Excel Templates with Working Formulas | ${PRODUCT}`, description: "Download Excel templates for payment tracking, invoices, reconciliation, expenses, tasks and management reporting." },
  automation: { title: `Custom Business Automation in South Africa | ${PRODUCT}`, description: "Tell us about a repetitive spreadsheet or admin process. Vertex Stream Technologies scopes and builds the automation." },
  contact: { title: `Contact and support | ${PRODUCT}`, description: "Get help with MarqClean AI, ask for a paid plan, or request custom automation." },
  tools: { title: `Free Data and Excel Tools | ${PRODUCT}`, description: "Browser-based tools for cleaning CSV and Excel files, removing duplicates, converting PDF statements and reconciling records." },
  "data-cleaner": { title: `Online Data Cleaner for CSV and Excel | ${PRODUCT}`, description: "Clean lead lists and spreadsheets, remove duplicates, fix formats and convert files. Processing happens in your browser." },
  "health-check": { title: `Free Spreadsheet Data Health Check | ${PRODUCT}`, description: "Upload a CSV or Excel file to find duplicates, missing values and inconsistent formats, with a data quality summary." },
  "savings-calculator": { title: `Manual Work Savings Calculator | ${PRODUCT}`, description: "Estimate how many hours and how much money repetitive spreadsheet work costs your business each year." },
  "reconciliation-hub": {
    title: "Reconciliation Hub | Data Matching, Verification and Exception Reporting",
    description: "Reconcile client, account and banking datasets across Excel, CSV and PDF files, including bank statement and ledger reconciliation with exception reporting.",
    keywords: "reconciliation hub, data reconciliation, client reconciliation, account matching, Excel reconciliation, CSV reconciliation, exception reporting",
  },
  "data-toolbox": {
    title: "Data Toolbox | Excel, CSV, Validation and Data Quality Tools",
    description: "Advanced Excel, CSV and data utilities for validation, formatting, merging, deduplication and quality checks.",
    keywords: "data toolbox, data validation tools, Excel utilities, CSV utilities, data transformation, data quality tools",
  },
  "excel-automation": {
    title: "Excel Automation | Sorting, Subtotals, Formulas and Spreadsheet Processing",
    description: "Automate Excel sorting, subtotals, number formatting, formula handling and workbook generation in your browser.",
    keywords: "Excel automation, Excel sorting automation, Excel subtotal automation, workbook automation",
  },
  "excel-academy": {
    title: "Free Excel Academy | Learn Excel Formulas, Functions and Shortcuts",
    description: "A free, structured Excel course with guided lessons, a searchable function reference and a printable cheat sheet.",
    keywords: "learn Excel, free Excel course, Excel functions, Excel formulas, Excel shortcuts, Excel cheat sheet",
  },
  login: { title: `Sign in | ${PRODUCT}`, description: "Sign in to your MarqClean AI workspace.", noindex: true },
  signup: { title: `Create your account | ${PRODUCT}`, description: "Create a free MarqClean AI workspace for your business.", noindex: true },
  "forgot-password": { title: `Reset your password | ${PRODUCT}`, description: "Request a password reset link.", noindex: true },
  "reset-password": { title: `Choose a new password | ${PRODUCT}`, description: "Choose a new password.", noindex: true },
  "verify-email": { title: `Confirm your email | ${PRODUCT}`, description: "Confirm your email address.", noindex: true },
  invite: { title: `Workspace invitation | ${PRODUCT}`, description: "Join a MarqClean AI workspace.", noindex: true },
  portal: { title: `Client portal | ${PRODUCT}`, description: "Projects, requests and invoices shared with you.", noindex: true },
  app: { title: `Dashboard | ${PRODUCT}`, description: "Your MarqClean AI workspace.", noindex: true },
  admin: { title: `Platform admin | ${PRODUCT}`, description: "Administration for MarqClean AI.", noindex: true },
  forms: { title: `Form | ${PRODUCT}`, description: "Send your details.", noindex: true },
};

type View = { element: ReactNode; marketing?: boolean };

function viewFor(segments: string[]): View {
  const [route = "", second] = segments;
  switch (route) {
    case "": return { element: <Home />, marketing: true };
    case "pricing": return { element: <Pricing />, marketing: true };
    case "automation": return { element: <Automation />, marketing: true };
    case "templates": return { element: <Templates />, marketing: true };
    case "contact": return { element: <Contact />, marketing: true };
    case "tools": return { element: <Tools />, marketing: true };
    case "data-cleaner": return { element: <DataCleanerPage />, marketing: true };
    case "health-check": return { element: <HealthCheckPage />, marketing: true };
    case "savings-calculator": return { element: <SavingsCalculatorPage />, marketing: true };
    case "solutions": return { element: <SolutionRoute slug={second?.toLowerCase() ?? ""} />, marketing: true };
    case "login": return { element: <LoginPage /> };
    case "signup": return { element: <SignupPage /> };
    case "forgot-password": return { element: <ForgotPage /> };
    case "reset-password": return { element: <ResetPage /> };
    case "verify-email": return { element: <VerifyPage /> };
    case "invite": return { element: <InvitePage token={second ?? ""} /> };
    case "portal": return { element: <PortalPage token={second ?? ""} /> };
    case "forms": return { element: <PublicForm id={second ?? ""} /> };
    case "app": return { element: <Shell /> };
    case "admin": return { element: <Admin /> };
    case "reconciliation-hub": return { element: <ReconciliationHub />, marketing: true };
    case "data-toolbox": return { element: <DataToolbox />, marketing: true };
    case "excel-automation": return { element: <ClientFunds />, marketing: true };
    case "excel-academy": return { element: <AcademyHub />, marketing: true };
    case "excel-learning": return { element: <ExcelLearning />, marketing: true };
    default:
      if ((CONTENT_ROUTES as readonly string[]).includes(route) && !second) return { element: <ContentPage key={route} page={route as (typeof CONTENT_ROUTES)[number]} />, marketing: true };
      if (!second) return { element: <SlugPage key={route} slug={route} />, marketing: true };
      return { element: <NotFoundPage />, marketing: true };
  }
}

function Router() {
  const { pathname, search, hash } = useLocation();
  const redirect = redirectFor(pathname, search, hash);
  const segments = decodePath(pathname).split("/").filter(Boolean);
  const route = (segments[0] ?? "").toLowerCase();

  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [redirect]);

  // A layout effect, so pages that set a more specific title in their own effects win.
  useLayoutEffect(() => {
    const meta = META[route];
    if (meta && !redirect) setPageMeta({ ...meta, path: route ? `/${route}` : "/" });
  }, [route, redirect]);

  // Honour anchors such as /#pricing when the page is opened directly.
  useEffect(() => {
    if (window.location.hash && !window.location.hash.includes("=")) scrollToAnchor(decodePath(window.location.hash.slice(1)), 40);
  }, []);

  if (redirect) return <PageLoading />;
  const view = viewFor([route, ...segments.slice(1)]);
  return (
    <Suspense fallback={<PageLoading />}>
      {view.marketing ? (
        <MarketingLayout>
          <Suspense fallback={<PageLoading />}>{view.element}</Suspense>
        </MarketingLayout>
      ) : (
        view.element
      )}
    </Suspense>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <ToastProvider>
        <Router />
      </ToastProvider>
    </SessionProvider>
  );
}
