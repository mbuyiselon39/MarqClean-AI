/**
 * Static data for the landing page preview, kept static so the page does not
 * load the cleaning engine. tests/home-demo.test.ts runs the same input through
 * the real engine and fails if this ever stops matching it.
 */

export const DEMO_HEADERS = ["Customer", "Phone", "Invoice date", "Amount"];

export const DEMO_INPUT = [
  ["thandi NKOSI", "0825550101", "03/11/2026", "R 1 250,00"],
  ["  pieter  botha", "+27835550102", "2026-11-04", "980"],
  ["AISHA PATEL", "084-555-0103", "5 Nov 2026", "2,400.50"],
  ["thandi nkosi ", "082 555 0101", "03-11-2026", "R1250"],
];

export const DEMO_CLEANED = [
  ["Thandi Nkosi", "+27 82 555 0101", "2026-11-03", "1250.00"],
  ["Pieter Botha", "+27 83 555 0102", "2026-11-04", "980.00"],
  ["Aisha Patel", "+27 84 555 0103", "2026-11-05", "2400.50"],
];

export const DEMO_STATS = { changedCells: 15, removedDuplicates: 1 };

export const DEMO_BANK = [
  ["2026-11-02", "INV-1001", "4600.00"],
  ["2026-11-03", "INV-1005", "875.00"],
  ["2026-11-05", "INV-1007", "3200.00"],
  ["2026-11-06", "INV-1007", "3200.00"],
];

export const DEMO_LEDGER = [
  ["2026-11-02", "INV-1001", "4600.00"],
  ["2026-11-03", "INV-1005", "857.00"],
  ["2026-11-05", "INV-1007", "3200.00"],
  ["2026-11-10", "INV-1009", "1150.00"],
];

export type DemoStatus = "Matched" | "Difference" | "Repeated" | "Not on statement";

export const DEMO_MATCHES: { reference: string; bank: string; ledger: string; status: DemoStatus }[] = [
  { reference: "INV-1001", bank: "4,600.00", ledger: "4,600.00", status: "Matched" },
  { reference: "INV-1005", bank: "875.00", ledger: "857.00", status: "Difference" },
  { reference: "INV-1007", bank: "3,200.00 ×2", ledger: "3,200.00", status: "Repeated" },
  { reference: "INV-1009", bank: "–", ledger: "1,150.00", status: "Not on statement" },
];
