/** Fictional sample data for trying the tools without uploading anything. */
import type { Table } from "../lib/files";

const table = (name: string, headers: string[], rows: string[][]): Table => ({ name, size: JSON.stringify(rows).length, kind: "csv", headers, rows });

export const SAMPLE_CUSTOMERS = table(
  "sample-customers.csv",
  ["Customer name", "Email", "Phone", "City", "Invoice date", "Amount"],
  [
    ["thandi nkosi", "THANDI@example.co.za ", "082 555 0101", "Johannesburg", "03/11/2026", "R 1,250.00"],
    ["Pieter van Wyk", "pieter@example.co.za", "+27 83 555 0102", "Pretoria", "2026-11-04", "980"],
    ["  Aisha Patel", "aisha.patel@example.co.za", "0845550103", "Durban", "5 Nov 2026", "2 400,50"],
    ["Pieter van Wyk", "pieter@example.co.za", "+27 83 555 0102", "Pretoria", "2026-11-04", "980"],
    ["SIPHO DLAMINI", "sipho@example", "n/a", "cape town", "07/11/2026", "R3 100"],
    ["Lerato Mokoena", "", "011 555 0105", "Johannesburg", "", "450.00"],
    ["", "", "", "", "", ""],
    ["John  Smith", "john.smith@example.com", "21 555 0106", "Cape Town", "09-11-2026", "R 1,100.00"],
    ["Nomsa Khumalo", "nomsa@example.co.za", "072 555 0107", "Polokwane", "2026/11/10", "pending"],
    ["thandi nkosi", "THANDI@example.co.za ", "082 555 0101", "Johannesburg", "03/11/2026", "R 1,250.00"],
  ],
);

export const SAMPLE_BANK = table(
  "sample-bank-statement.csv",
  ["Date", "Reference", "Description", "Amount"],
  [
    ["2026-11-02", "INV-1001", "EFT Thandi Trading", "4600.00"],
    ["2026-11-03", "INV-1002", "EFT Patel Stores", "1150.00"],
    ["2026-11-05", "INV-1003", "Card settlement", "2300.00"],
    ["2026-11-09", "INV-1005", "EFT Khumalo Foods", "875.00"],
    ["2026-11-10", "DEP 7781", "Cash deposit", "500.00"],
    ["2026-11-12", "INV-1007", "EFT Mokoena Spares", "3200.00"],
    ["2026-11-12", "INV-1007", "EFT Mokoena Spares", "3200.00"],
    ["2026-11-20", "INV-1009", "EFT van Wyk", "1999.99"],
    ["2026-11-25", "FEE", "Bank charges", "-145.00"],
  ],
);

export const SAMPLE_LEDGER = table(
  "sample-ledger.csv",
  ["Document no", "Invoice date", "Customer", "Total"],
  [
    ["INV1001", "02/11/2026", "Thandi Trading", "4 600,00"],
    ["INV1002", "03/11/2026", "Patel Stores", "1 150,00"],
    ["INV1003", "04/11/2026", "Walk-in card sales", "2 300,00"],
    ["INV1004", "06/11/2026", "Dlamini Motors", "640,00"],
    ["INV1005", "09/11/2026", "Khumalo Foods", "857,00"],
    ["INV1006", "10/11/2026", "Counter cash", "500,00"],
    ["INV1007", "12/11/2026", "Mokoena Spares", "3 200,00"],
    ["INV1009", "20/11/2026", "Van Wyk Attorneys", "2 000,00"],
  ],
);
