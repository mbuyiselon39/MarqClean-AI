/** Sales pages for the main customer groups. */
export type Solution = {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  lead: string;
  pains: string[];
  helps: [string, string][];
  templates: string[];
  plan: "starter" | "business" | "professional";
  planReason: string;
};

export const SOLUTIONS: Solution[] = [
  {
    slug: "small-businesses",
    title: "Small business automation that saves your evenings",
    seoTitle: "Small Business Automation Software | MarqClean AI",
    description: "Clean customer lists, match bank statements and track who owes you money. Small business automation in rand, built in South Africa.",
    lead: "Keep sales, payments and admin in order without hiring another pair of hands.",
    pains: ["Customer lists full of duplicates and typos", "Month end spent ticking off bank lines", "Invoices that go unpaid because nobody is watching", "No clear view of cash coming in and going out"],
    helps: [
      ["Clean once, reuse everywhere", "Fix names, emails, phone numbers and dates before you import them into your systems."],
      ["Match your bank in minutes", "Compare statements with your sales register and see only the exceptions."],
      ["Chase what is due", "Raise invoices, record payments and see overdue amounts at a glance."],
    ],
    templates: ["small-business-dashboard", "payment-tracking", "business-expense-tracker", "invoice-management"],
    plan: "starter",
    planReason: "Cleaning, basic reconciliation and standard reports for an owner or admin.",
  },
  {
    slug: "accountants",
    title: "Excel reconciliation software for accountants and bookkeepers",
    seoTitle: "Excel Reconciliation Software for Accountants | MarqClean AI",
    description: "Automated reconciliation of bank statements, ledgers and supplier accounts, with differences and missing items listed for review.",
    lead: "Spend month end on the exceptions, not on finding them.",
    pains: ["Statements in PDF, ledgers in Excel, nothing lines up", "References typed differently on each side", "Repeating the same clean-up for every client", "Evidence of the reconciliation scattered in email"],
    helps: [
      ["Statements to spreadsheets", "Convert digital PDF statements to Excel, CSV or QIF."],
      ["Rules you can defend", "Match on reference, amount tolerance and date window, and export the report with every difference."],
      ["A record of every run", "Save each run and its report in your workspace history."],
    ],
    templates: ["reconciliation", "payment-tracking", "management-reporting"],
    plan: "business",
    planReason: "Tolerance and date rules, suggested matches and saved projects.",
  },
  {
    slug: "operations-teams",
    title: "Operations management tools for busy teams",
    seoTitle: "Operations Management Tools and Workflow Software | MarqClean AI",
    description: "Track projects, requests, actions and reporting in one place, with spreadsheet automation for the data behind them.",
    lead: "See what is late, who owns it and what needs a decision.",
    pains: ["Actions lost in meeting notes and inboxes", "Weekly reports rebuilt by hand", "Requests with no owner or due date", "Data from different systems that disagrees"],
    helps: [
      ["One action log", "Projects and tasks with owners, priorities and due dates."],
      ["A service desk for requests", "Log, assign and resolve internal or client requests."],
      ["Reports from real data", "Clean exports and keep a history of each run."],
    ],
    templates: ["operations-manager-toolkit", "task-action-tracker", "management-reporting"],
    plan: "professional",
    planReason: "Team accounts, forms for requests, higher limits and priority support.",
  },
  {
    slug: "admin-services",
    title: "Serve every client consistently",
    seoTitle: "Spreadsheet Automation for Admin Service Providers | MarqClean AI",
    description: "Virtual assistants and admin providers can clean client data, track work and time, and share progress through a client portal.",
    lead: "Standard processes across clients, with proof of the work you did.",
    pains: ["Every client sends data in a different shape", "Hours that are hard to account for", "Clients asking for updates by message", "Quality depending on who did the job"],
    helps: [
      ["Repeatable cleaning", "Apply the same checks to every client file and keep the report."],
      ["Time and invoices", "Log billable hours per project and turn them into invoices."],
      ["A client portal", "Share project status and service requests without sharing your whole workspace."],
    ],
    templates: ["task-action-tracker", "invoice-management", "operations-manager-toolkit"],
    plan: "professional",
    planReason: "Team members, client portal and higher record limits.",
  },
  {
    slug: "retail",
    title: "Data cleaning for retail businesses",
    seoTitle: "Retail Data Cleaning and Reconciliation | MarqClean AI",
    description: "Reconcile till and card settlements, tidy supplier and stock lists and report on sales without rebuilding spreadsheets.",
    lead: "Know what was sold, what was banked and what you owe.",
    pains: ["Card settlements that do not match till totals", "Supplier price lists in every format", "Stock sheets with duplicated codes", "Sales reports that arrive too late to act on"],
    helps: [
      ["Settlement matching", "Compare till exports with bank deposits, allowing for small fees."],
      ["Tidy product lists", "Remove duplicate codes and standardise prices and dates."],
      ["A dashboard workbook", "An Excel template with sales, expenses, cash and debtors on one page."],
    ],
    templates: ["small-business-dashboard", "reconciliation", "business-expense-tracker"],
    plan: "business",
    planReason: "Advanced matching, larger files and dashboards.",
  },
  {
    slug: "professional-services",
    title: "Time, projects and billing for professional services",
    seoTitle: "Business Reporting Software for Professional Services | MarqClean AI",
    description: "Run projects, capture time, invoice clients and follow your sales pipeline, with data tools for the spreadsheets in between.",
    lead: "Turn work done into invoices and keep clients informed.",
    pains: ["Unbilled time", "Projects drifting past their dates", "Proposals nobody follows up", "Reporting assembled the night before"],
    helps: [
      ["Projects and time", "Tasks, due dates and billable hours in one place."],
      ["Pipeline", "Track deals from enquiry to won, with next steps."],
      ["Invoicing", "Invoice from time entries and record what has been paid."],
    ],
    templates: ["invoice-management", "management-reporting", "task-action-tracker"],
    plan: "business",
    planReason: "Saved projects, dashboards and client portal.",
  },
];

export const solutionBySlug = (slug: string) => SOLUTIONS.find((s) => s.slug === slug);
