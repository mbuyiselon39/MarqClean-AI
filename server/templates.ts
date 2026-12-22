/** The eight Excel templates, with working formulas and clearly-marked sample rows. */
import { templateBySlug } from "../shared/templates";
import { buildXlsx, excelDate, S, type Cell, type Sheet, type StyleId } from "../shared/xlsx";

const ROWS = 100;
const header = (labels: string[]): Cell[] => labels.map((v) => ({ v, s: S.header }));
const title = (v: string): Cell[] => [{ v, s: S.title }];
const note = (v: string): Cell[] => [{ v, s: S.note }];
const input = (v: string | number | null, s: StyleId = S.input): Cell => ({ v, s });
const money = (v: number | null): Cell => ({ v, s: S.inputMoney });
const date = (iso: string | null): Cell => ({ v: iso ? excelDate(iso) : null, s: S.inputDate });
const calc = (f: string, s: StyleId = S.none): Cell => ({ f, s });

/** Table with `ROWS` input rows: sample values first, then blank but formatted. */
function table(headers: string[], widths: number[], sample: Cell[][], blank: (row: number) => Cell[], name: string, lists?: Sheet["lists"]): Sheet {
  const rows: Cell[][] = [header(headers)];
  for (let i = 0; i < ROWS; i++) {
    const r = i + 2;
    const template = blank(r);
    const values = sample[i];
    rows.push(template.map((cell, c) => (typeof cell === "object" && cell && cell.f ? cell : values?.[c] ?? cell)));
  }
  return { name, widths, rows, freeze: 1, lists };
}

const howTo = (name: string, steps: string[]): Sheet => ({
  name: "How to use",
  widths: [96],
  rows: [title(name), note("MarqClean AI template. Blue cells are for your input; other cells calculate."), [], ...steps.map((s, i) => [`${i + 1}. ${s}`] as Cell[]), [], note("Example rows are sample data. Delete or overwrite them before use.")],
});

function actionSheet(name = "Action Tracker") {
  return table(
    ["Action", "Owner", "Priority", "Status", "Due date", "Completed on", "Days left", "Flag"],
    [44, 18, 12, 14, 14, 14, 11, 12],
    [[input("Send supplier statements"), input("Sam"), input("High"), input("In progress"), date("2027-01-15"), date(null)],
      [input("Update stock sheet"), input("Lerato"), input("Normal"), input("Not started"), date("2027-01-29"), date(null)]],
    (r) => [input(null), input(null), input(null), input(null), date(null), date(null),
      calc(`IF(OR(E${r}="",D${r}="Done"),"",E${r}-TODAY())`, S.int),
      calc(`IF(A${r}="","",IF(D${r}="Done","Done",IF(AND(E${r}<>"",E${r}<TODAY()),"OVERDUE",IF(AND(E${r}<>"",E${r}-TODAY()<=3),"Due soon","On track"))))`)],
    name,
    [{ range: `C2:C${ROWS + 1}`, values: ["Low", "Normal", "High", "Urgent"] }, { range: `D2:D${ROWS + 1}`, values: ["Not started", "In progress", "Blocked", "Done"] }],
  );
}

function paymentsSheet(name = "Payments", party = "Customer or supplier") {
  return table(
    ["Invoice #", party, "Invoice date", "Due date", "Amount", "Paid", "Balance", "Status", "Days overdue"],
    [14, 30, 14, 14, 15, 15, 15, 12, 13],
    [[input("INV-1001"), input("Karoo Supplies"), date("2026-11-02"), date("2026-12-02"), money(4320), money(0)],
      [input("INV-1002"), input("Highveld Print"), date("2026-12-10"), date("2027-01-09"), money(1150.5), money(500)],
      [input("INV-1003"), input("Cape Cloud"), date("2026-12-01"), date("2026-12-31"), money(899), money(899)]],
    (r) => [input(null), input(null), date(null), date(null), money(null), money(null),
      calc(`IF(E${r}="","",E${r}-F${r})`, S.money),
      calc(`IF(E${r}="","",IF(G${r}<=0,"Paid",IF(TODAY()>D${r},"Overdue","Due")))`),
      calc(`IF(H${r}="Overdue",TODAY()-D${r},"")`, S.int)],
    name,
  );
}

const range = (col: string) => `${col}$2:${col}$${ROWS + 1}`;

function summaryByStatus(sheet: string): Sheet {
  return {
    name: "Summary", widths: [26, 18, 18],
    rows: [title("Payment summary"), [], header(["Measure", "Count", "Amount"]),
      ["Total invoiced", calc(`COUNT('${sheet}'!${range("E")})`, S.int), calc(`SUM('${sheet}'!${range("E")})`, S.money)],
      ["Outstanding", calc(`COUNTIF('${sheet}'!${range("H")},"Due")+COUNTIF('${sheet}'!${range("H")},"Overdue")`, S.int), calc(`SUM('${sheet}'!${range("G")})`, S.money)],
      ["Overdue", calc(`COUNTIF('${sheet}'!${range("H")},"Overdue")`, S.int), calc(`SUMIF('${sheet}'!${range("H")},"Overdue",'${sheet}'!${range("G")})`, S.money)],
      ["Paid in full", calc(`COUNTIF('${sheet}'!${range("H")},"Paid")`, S.int), calc(`SUMIF('${sheet}'!${range("H")},"Paid",'${sheet}'!${range("E")})`, S.money)],
    ],
  };
}

function toolkit(): Sheet[] {
  const kpis: [string, number, number][] = [["Orders fulfilled on time %", 0.95, 0.91], ["Customer complaints", 5, 3], ["Stock accuracy %", 0.98, 0.99]];
  return [
    howTo("Operations Manager Excel Toolkit", ["Log actions with owners and due dates.", "Set KPI targets and capture actuals; choose whether higher is better.", "Track supplier invoices and payments.", "Record meeting decisions and link them to actions."]),
    actionSheet(),
    table(["KPI", "Better if", "Target", "Actual", "Status", "Comment"], [36, 12, 12, 12, 12, 40],
      kpis.map(([k, t, a], i) => [input(k), input(i === 1 ? "Lower" : "Higher"), input(t, i === 1 ? S.input : S.inputPercent), input(a, i === 1 ? S.input : S.inputPercent), null, input(null)] as Cell[]),
      (r) => [input(null), input(null), input(null), input(null), calc(`IF(OR(C${r}="",D${r}=""),"",IF(IF(B${r}="Lower",D${r}<=C${r},D${r}>=C${r}),"On target","Below"))`), input(null)],
      "KPI Scorecard", [{ range: `B2:B${ROWS + 1}`, values: ["Higher", "Lower"] }]),
    paymentsSheet("Supplier Payments", "Supplier"),
    table(["Date", "Meeting", "Decision", "Owner", "Follow-up date"], [14, 28, 60, 16, 16],
      [[date("2026-12-14"), input("Weekly operations"), input("Move stock count to Fridays"), input("Lerato"), date("2026-12-18")]],
      () => [date(null), input(null), input(null), input(null), date(null)], "Meeting Log"),
  ];
}

function invoiceManagement(): Sheet[] {
  const register = table(
    ["Invoice #", "Client", "Issue date", "Due date", "Subtotal", "VAT", "Total", "Paid on", "Status"],
    [14, 30, 14, 14, 15, 14, 15, 14, 12],
    [[input("INV-2001"), input("Karoo Supplies"), date("2026-12-01"), null, money(6000), null, null, date(null)],
      [input("INV-2002"), input("Lumen Advisory"), date("2026-11-03"), null, money(12500), null, null, date("2026-11-28")]],
    (r) => [input(null), input(null), date(null),
      calc(`IF(C${r}="","",C${r}+Settings!$B$5)`, S.date), money(null),
      calc(`IF(E${r}="","",ROUND(E${r}*Settings!$B$4,2))`, S.money),
      calc(`IF(E${r}="","",E${r}+F${r})`, S.money), date(null),
      calc(`IF(E${r}="","",IF(H${r}<>"","Paid",IF(TODAY()>D${r},"Overdue","Open")))`)],
    "Register",
  );
  const invoice: Sheet = {
    name: "Invoice", widths: [48, 10, 16, 16],
    rows: [
      [calc("Settings!B1", S.title)], [calc("Settings!B2", S.note)], [calc(`"VAT number: "&Settings!B3`, S.note)], [],
      [{ v: "TAX INVOICE", s: S.title }], ["Invoice number", input("INV-2001")], ["Bill to", calc(`IFERROR(VLOOKUP(B6,Register!A:B,2,FALSE),"")`)],
      ["Date", calc(`IFERROR(VLOOKUP(B6,Register!A:C,3,FALSE),"")`, S.date)], [],
      header(["Description", "Qty", "Unit price", "Amount"]),
      ...Array.from({ length: 10 }, (_, i) => {
        const r = 11 + i;
        return [input(i === 0 ? "Services rendered" : null), input(i === 0 ? 1 : null), money(i === 0 ? 6000 : null), calc(`IF(B${r}="","",B${r}*C${r})`, S.money)] as Cell[];
      }),
      [null, null, { v: "Subtotal", s: S.bold }, calc("SUM(D11:D20)", S.totalMoney)],
      [null, null, { v: "VAT", s: S.bold }, calc("ROUND(D21*Settings!B4,2)", S.totalMoney)],
      [null, null, { v: "Total", s: S.bold }, calc("D21+D22", S.totalMoney)],
      [], [calc("Settings!B6", S.note)],
    ],
  };
  const settings: Sheet = {
    name: "Settings", widths: [24, 48],
    rows: [["Business name", input("Your Business (Pty) Ltd")], ["Address", input("1 Example Road, Johannesburg")], ["VAT number", input("4000000000")],
      ["VAT rate", input(0.15, S.inputPercent)], ["Payment terms (days)", input(30)], ["Banking details", input("Bank, account number and reference")]],
  };
  return [howTo("Invoice Management", ["Fill in Settings once.", "Capture every invoice in the Register.", "Enter an invoice number on the Invoice sheet to print it.", "Add the paid date when money arrives."]), register, invoice, settings];
}

function reconciliation(): Sheet[] {
  const side = (name: string, other: string, sample: [string, string, string, number][]) =>
    table(["Date", "Reference", "Description", "Amount", "Result"], [14, 18, 40, 16, 20],
      sample.map(([d, ref, desc, amt]) => [date(d), input(ref), input(desc), money(amt)]),
      (r) => [date(null), input(null), input(null), money(null),
        calc(`IF(D${r}="","",IF(COUNTIFS(${other}!$B$2:$B$${ROWS + 1},B${r},${other}!$D$2:$D$${ROWS + 1},D${r})=0,IF(COUNTIF(${other}!$B$2:$B$${ROWS + 1},B${r})>0,"Amount differs","Not in ${other.toLowerCase()}"),IF(COUNTIFS($B$2:$B$${ROWS + 1},B${r},$D$2:$D$${ROWS + 1},D${r})>1,"Possible duplicate","Matched")))`)],
      name);
  return [
    howTo("Reconciliation", ["Paste bank lines into Bank and ledger lines into Ledger.", "Use the same reference format on both sides.", "Review every row that is not Matched.", "The Summary shows whether totals agree."]),
    side("Bank", "Ledger", [["2026-12-01", "INV-1001", "Karoo Supplies", 4320], ["2026-12-03", "INV-1002", "Highveld Print", 1150.5], ["2026-12-04", "FEES", "Bank charges", -35]]),
    side("Ledger", "Bank", [["2026-12-01", "INV-1001", "Karoo Supplies", 4320], ["2026-12-03", "INV-1002", "Highveld Print", 1105.5]]),
    { name: "Summary", widths: [30, 18, 18], rows: [title("Reconciliation summary"), [], header(["Measure", "Bank", "Ledger"]),
      ["Total", calc(`SUM(Bank!${range("D")})`, S.money), calc(`SUM(Ledger!${range("D")})`, S.money)],
      ["Lines not matched", calc(`SUMPRODUCT((Bank!${range("D")}<>"")*(Bank!${range("E")}<>"Matched"))`, S.int), calc(`SUMPRODUCT((Ledger!${range("D")}<>"")*(Ledger!${range("E")}<>"Matched"))`, S.int)],
      ["Difference (bank minus ledger)", calc("B4-C4", S.totalMoney)],
    ] },
  ];
}

const CATEGORIES = ["Travel", "Fuel", "Office", "Software", "Marketing", "Utilities", "Salaries", "Professional fees", "Other"];

function expenses(): Sheet[] {
  const list = table(["Date", "Category", "Vendor", "Description", "Amount (incl.)", "VAT invoice?", "VAT portion", "Paid by"], [14, 18, 24, 34, 16, 13, 14, 14],
    [[date("2026-12-02"), input("Fuel"), input("Engen"), input("Delivery vehicle"), money(950), input("Yes")],
      [date("2026-12-05"), input("Software"), input("Cloud tools"), input("Monthly licence"), money(449), input("Yes")],
      [date("2026-11-21"), input("Office"), input("Stationers"), input("Printer paper"), money(230), input("No")]],
    (r) => [date(null), input(null), input(null), input(null), money(null), input(null), calc(`IF(E${r}="","",IF(F${r}="Yes",ROUND(E${r}*15/115,2),0))`, S.money), input(null)],
    "Expenses", [{ range: `B2:B${ROWS + 1}`, values: CATEGORIES }, { range: `F2:F${ROWS + 1}`, values: ["Yes", "No"] }]);
  const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}-01`);
  const summary: Sheet = { name: "Summary", widths: [22, 18, 18], rows: [
    title("Spend summary"), [], header(["Category", "Amount", "VAT portion"]),
    ...CATEGORIES.map((c, i) => [c, calc(`SUMIF(Expenses!${range("B")},A${4 + i},Expenses!${range("E")})`, S.money), calc(`SUMIF(Expenses!${range("B")},A${4 + i},Expenses!${range("G")})`, S.money)] as Cell[]),
    [{ v: "Total", s: S.bold }, calc(`SUM(B4:B${3 + CATEGORIES.length})`, S.totalMoney), calc(`SUM(C4:C${3 + CATEGORIES.length})`, S.totalMoney)],
    [], header(["Month starting", "Amount"]),
    ...months.map((m) => {
      const r = 6 + CATEGORIES.length + months.indexOf(m) + 1;
      return [{ v: excelDate(m), s: S.date }, calc(`SUMIFS(Expenses!${range("E")},Expenses!${range("A")},">="&A${r},Expenses!${range("A")},"<"&EDATE(A${r},1))`, S.money)] as Cell[];
    }),
  ] };
  return [howTo("Business Expense Tracker", ["Capture each expense with a category.", "Mark whether you hold a valid VAT invoice.", "Review the Summary sheet monthly."]), list, summary];
}

function tasks(): Sheet[] {
  const statuses = ["Not started", "In progress", "Blocked", "Done"];
  return [
    howTo("Task and Action Tracker", ["Add actions with one owner each.", "Keep status current in your weekly meeting.", "Filter the Flag column to see overdue work."]),
    actionSheet("Actions"),
    { name: "Summary", widths: [22, 12], rows: [title("Action summary"), [], header(["Status", "Count"]),
      ...statuses.map((s, i) => [s, calc(`COUNTIF(Actions!${range("D")},A${4 + i})`, S.int)] as Cell[]),
      ["Overdue", calc(`COUNTIF(Actions!${range("H")},"OVERDUE")`, S.int)], ["Due in 3 days", calc(`COUNTIF(Actions!${range("H")},"Due soon")`, S.int)],
    ] },
  ];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function managementReport(): Sheet[] {
  const data: Sheet = { name: "Monthly Input", widths: [10, 16, 16, 16, 16, 16, 16], freeze: 1, rows: [
    header(["Month", "Revenue", "Revenue budget", "Cost of sales", "COS budget", "Operating costs", "Opex budget"]),
    ...MONTHS.map((m, i) => [m, money(i < 3 ? 120000 + i * 8000 : null), money(125000 + i * 5000), money(i < 3 ? 70000 + i * 3000 : null), money(72000 + i * 2500), money(i < 3 ? 28000 + i * 500 : null), money(29000)] as Cell[]),
  ] };
  const report: Sheet = { name: "Management Report", widths: [10, 16, 16, 14, 16, 14, 16, 14], freeze: 3, rows: [
    title("Management report"), note("Actual versus budget. Blank months have no actuals yet."),
    header(["Month", "Revenue", "Variance", "Gross margin %", "Operating profit", "Net margin %", "Budget profit", "Variance"]),
    ...MONTHS.map((m, i) => {
      const s = i + 2, r = i + 4, x = `'Monthly Input'!`;
      return [m,
        calc(`IF(${x}B${s}="","",${x}B${s})`, S.money),
        calc(`IF(B${r}="","",B${r}-${x}C${s})`, S.money),
        calc(`IF(N(B${r})=0,"",(B${r}-${x}D${s})/B${r})`, S.percent),
        calc(`IF(B${r}="","",B${r}-${x}D${s}-${x}F${s})`, S.money),
        calc(`IF(N(B${r})=0,"",E${r}/B${r})`, S.percent),
        calc(`${x}C${s}-${x}E${s}-${x}G${s}`, S.money),
        calc(`IF(E${r}="","",E${r}-G${r})`, S.money)] as Cell[];
    }),
    [{ v: "YTD", s: S.bold }, calc("SUM(B4:B15)", S.totalMoney), calc("SUM(C4:C15)", S.totalMoney), null, calc("SUM(E4:E15)", S.totalMoney), calc(`IF(B16=0,"",E16/B16)`, S.percent), calc(`SUMIF(B4:B15,">0",G4:G15)`, S.totalMoney), calc("E16-G16", S.totalMoney)],
  ] };
  return [howTo("Management Reporting", ["Capture budgets for the year on Monthly Input.", "Add actuals as each month closes.", "Share the Management Report sheet."]), data, report];
}

function dashboard(): Sheet[] {
  const data: Sheet = { name: "Data", widths: [10, 16, 16, 16, 16, 16], freeze: 1, rows: [
    header(["Month", "Sales", "Expenses", "Cash at month end", "Debtors", "Creditors"]),
    ...MONTHS.map((m, i) => [m, money(i < 6 ? 90000 + ((i * 37) % 7) * 6000 : null), money(i < 6 ? 62000 + ((i * 23) % 5) * 4000 : null), money(i < 6 ? 45000 + i * 6000 : null), money(i < 6 ? 30000 - i * 1200 : null), money(i < 6 ? 18000 + i * 700 : null)] as Cell[]),
  ] };
  // MATCH on a huge number returns the position of the last captured month.
  const last = (col: string) => `IFERROR(INDEX(Data!${col}2:${col}13,MATCH(9^99,Data!${col}2:${col}13,1)),0)`;
  const dash: Sheet = { name: "Dashboard", widths: [22, 18, 44], rows: [
    title("Business dashboard"), [],
    header(["Headline", "Value"]),
    ["Sales to date", calc("SUM(Data!B2:B13)", S.money)],
    ["Expenses to date", calc("SUM(Data!C2:C13)", S.money)],
    ["Operating surplus", calc("B4-B5", S.totalMoney)],
    ["Surplus margin", calc(`IF(B4=0,"",B6/B4)`, S.percent)],
    ["Cash (latest)", calc(last("D"), S.money)],
    ["Debtors (latest)", calc(last("E"), S.money)],
    ["Creditors (latest)", calc(last("F"), S.money)],
    ["Best sales month", calc(`IFERROR(INDEX(Data!A2:A13,MATCH(MAX(Data!B2:B13),Data!B2:B13,0)),"")`)],
    [], header(["Month", "Sales", "Chart"]),
    ...MONTHS.map((m, i) => [m, calc(`IF(Data!B${i + 2}="","",Data!B${i + 2})`, S.money), calc(`IF(B${14 + i}="","",REPT("█",ROUND(B${14 + i}/MAX($B$14:$B$25)*30,0)))`)] as Cell[]),
  ] };
  return [howTo("Small Business Dashboard", ["Enter month-end figures on the Data sheet.", "The Dashboard updates automatically.", "Print the Dashboard for your monthly review."]), data, dash];
}

const BUILDERS: Record<string, () => Sheet[]> = {
  "operations-manager-toolkit": toolkit,
  "payment-tracking": () => [howTo("Payment Tracking", ["Capture each invoice with its due date.", "Record payments in the Paid column.", "Filter Status for overdue items."]), paymentsSheet(), summaryByStatus("Payments")],
  "invoice-management": invoiceManagement,
  reconciliation,
  "business-expense-tracker": expenses,
  "task-action-tracker": tasks,
  "management-reporting": managementReport,
  "small-business-dashboard": dashboard,
};

export function buildTemplate(slug: string) {
  const info = templateBySlug(slug);
  const builder = BUILDERS[slug];
  return info && builder ? buildXlsx(builder()) : null;
}
