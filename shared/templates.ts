/** Catalogue copy for the Excel templates. The workbooks are built in server/templates.ts. */
export type TemplateInfo = { slug: string; name: string; category: string; summary: string; sheets: string[]; features: string[] };

export const TEMPLATES: TemplateInfo[] = [
  { slug: "operations-manager-toolkit", name: "Operations Manager Excel Toolkit", category: "Operations",
    summary: "An action log, KPI scorecard, supplier payments and meeting log in one workbook.",
    sheets: ["How to use", "Action Tracker", "KPI Scorecard", "Supplier Payments", "Meeting Log"],
    features: ["Overdue flags", "Target versus actual status", "Balance formulas"] },
  { slug: "payment-tracking", name: "Payment Tracking", category: "Finance",
    summary: "See who owes what, what is overdue and by how many days.",
    sheets: ["How to use", "Payments", "Summary"], features: ["Balance and status formulas", "Days overdue", "Totals by status"] },
  { slug: "invoice-management", name: "Invoice Management", category: "Finance",
    summary: "An invoice register with VAT, a printable invoice and business settings.",
    sheets: ["How to use", "Register", "Invoice", "Settings"], features: ["VAT calculation", "Paid and overdue status", "Print-ready invoice"] },
  { slug: "reconciliation", name: "Reconciliation", category: "Finance",
    summary: "Match bank lines to ledger entries by reference and amount, and see what is left over.",
    sheets: ["How to use", "Bank", "Ledger", "Summary"], features: ["COUNTIFS matching", "Unmatched totals", "Difference check"] },
  { slug: "business-expense-tracker", name: "Business Expense Tracker", category: "Finance",
    summary: "Capture expenses with categories and VAT, then review spend by category and month.",
    sheets: ["How to use", "Expenses", "Summary"], features: ["Category drop-down", "VAT portion", "Monthly totals"] },
  { slug: "task-action-tracker", name: "Task and Action Tracker", category: "Operations",
    summary: "Owners, priorities, due dates and a live count of open and overdue actions.",
    sheets: ["How to use", "Actions", "Summary"], features: ["Priority and status lists", "Days remaining", "Overdue flag"] },
  { slug: "management-reporting", name: "Management Reporting", category: "Reporting",
    summary: "A 12-month actual versus budget pack with gross margin and variance.",
    sheets: ["How to use", "Monthly Input", "Management Report"], features: ["Variance formulas", "Margin percentages", "Year-to-date totals"] },
  { slug: "small-business-dashboard", name: "Small Business Dashboard", category: "Reporting",
    summary: "Sales, expenses, cash and debtors on one page, with simple in-cell charts.",
    sheets: ["How to use", "Data", "Dashboard"], features: ["Headline KPIs", "In-cell bar charts", "Best month lookup"] },
];

export const templateBySlug = (slug: string) => TEMPLATES.find((t) => t.slug === slug);
