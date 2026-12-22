/**
 * Text-to-columns, styled-workbook and bank-statement engines, extracted unchanged
 * from the original App.tsx.
 */
import { strToU8, zipSync } from "fflate";
import { sanitizeCell, type CleanRow } from "./lead-cleaner";

export type DelimiterOption = "tab" | "semicolon" | "comma" | "space" | "other";
export type TextQualifier = "\"" | "'" | "";
export type ColumnType = "numeric" | "currency" | "percent" | "date" | "text";
export type AggregateType = "sum" | "average" | "count" | "min" | "max";
export type AggregateChoice = AggregateType | "none";

export type WizardSettings = {
  delimiters: Record<DelimiterOption, boolean>;
  otherChar: string;
  treatConsecutiveAsOne: boolean;
  textQualifier: TextQualifier;
};

const DELIMITER_CHAR_MAP: Record<Exclude<DelimiterOption, "other">, string> = {
  tab: "\t",
  semicolon: ";",
  comma: ",",
  space: " ",
};

export const DEFAULT_WIZARD_SETTINGS: WizardSettings = {
  delimiters: { tab: false, semicolon: false, comma: true, space: false, other: false },
  otherChar: "",
  treatConsecutiveAsOne: false,
  textQualifier: "\"",
};

export const AGGREGATE_LABELS: Record<AggregateChoice, string> = {
  none: "No calculation",
  sum: "Sum",
  average: "Average",
  count: "Count",
  min: "Minimum",
  max: "Maximum",
};

const STYLE_DEFAULT = 0;
const STYLE_HEADER = 1;
const STYLE_BAND = 2;
const STYLE_NUMBER = 3;
const STYLE_CURRENCY = 4;
const STYLE_PERCENT = 5;
const STYLE_DATE = 6;
const STYLE_TOTAL_LABEL = 7;
const STYLE_TOTAL_NUMBER = 8;
const STYLE_TOTAL_CURRENCY = 9;

export function createConvertedFileName(fileName: string, extension: string) {
  const baseName = fileName.replace(/\.[^.]+$/, "") || "converted-data";
  return `${baseName}-marqclean.${extension}`;
}

export type BankTransaction = {
  date: string;
  description: string;
  amount: string;
  balance: string;
};

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

export function normalizeStatementDate(raw: string): string {
  const value = raw.trim();

  let match = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (match) return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;

  match = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    let year = match[3];
    if (year.length === 2) year = Number(year) > 60 ? `19${year}` : `20${year}`;
    return `${year}-${month}-${day}`;
  }

  match = value.match(/^(\d{1,2})[\s-]([A-Za-z]{3,})[\s-](\d{2,4})$/);
  if (match) {
    const month = MONTHS[match[2].slice(0, 3).toLowerCase()];
    if (month) {
      let year = match[3];
      if (year.length === 2) year = `20${year}`;
      return `${year}-${month}-${match[1].padStart(2, "0")}`;
    }
  }

  match = value.match(/^([A-Za-z]{3,})[\s-](\d{1,2}),?[\s-](\d{2,4})$/);
  if (match) {
    const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
    if (month) {
      let year = match[3];
      if (year.length === 2) year = `20${year}`;
      return `${year}-${month}-${match[2].padStart(2, "0")}`;
    }
  }

  return value;
}

export function normalizeStatementAmount(raw: string): string {
  let value = raw.trim();
  if (!value) return "";

  let negative = false;
  if (/^\(.*\)$/.test(value)) {
    negative = true;
    value = value.slice(1, -1);
  }
  if (/-\s*$/.test(value) || /^-/.test(value) || /\bDR\b/i.test(value)) negative = true;
  if (/\bCR\b/i.test(value)) negative = false;

  value = value.replace(/[^\d.,-]/g, "").replace(/(?!^)-/g, "");
  if (!value) return "";

  const comma = value.lastIndexOf(",");
  const dot = value.lastIndexOf(".");
  const hasComma = comma >= 0;
  const hasDot = dot >= 0;

  if (hasComma && hasDot) {
    // The rightmost separator is the decimal separator.
    if (comma > dot) value = value.replace(/\./g, "").replace(",", ".");
    else value = value.replace(/,/g, "");
  } else if (hasComma) {
    const decimals = value.length - comma - 1;
    value = decimals === 1 || decimals === 2 ? value.replace(",", ".") : value.replace(/,/g, "");
  } else if (hasDot) {
    const decimals = value.length - dot - 1;
    value = decimals === 1 || decimals === 2 ? value : value.replace(/\./g, "");
  }

  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return (negative ? -Math.abs(number) : number).toFixed(2);
}
const STATEMENT_DATE_PATTERN = /(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}[\s-][A-Za-z]{3,}[\s-]\d{2,4}|[A-Za-z]{3,}[\s-]\d{1,2},?[\s-]\d{2,4})/;
const AMOUNT_TOKEN = /-?\(?[\d.,]+\)?(?:\s?(?:CR|DR))?/gi;

export function extractBankTransactions(text: string): BankTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const transactions: BankTransaction[] = [];

  for (const line of lines) {
    const dateMatch = line.match(STATEMENT_DATE_PATTERN);
    if (!dateMatch) continue;

    const date = normalizeStatementDate(dateMatch[0]);
    const remainder = line.slice((dateMatch.index ?? 0) + dateMatch[0].length).trim();
    const tokenMatches = [...remainder.matchAll(AMOUNT_TOKEN)].map((match) => ({
      token: match[0],
      index: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
    }));
    if (!tokenMatches.length) continue;

    const lastToken = tokenMatches[tokenMatches.length - 1];
    const trailing = remainder.slice(lastToken.end).trim();
    // Only the numeric suffix of a statement line can contain amount/balance.
    // This prevents values embedded in descriptions such as "POS PURCHASE 1234"
    // from becoming financial amounts.
    if (trailing && !/^(?:CR|DR)$/i.test(trailing)) continue;

    const suffix: typeof tokenMatches = [lastToken];
    for (let i = tokenMatches.length - 2; i >= 0; i -= 1) {
      const current = tokenMatches[i];
      const next = suffix[0];
      const between = remainder.slice(current.end, next.index);
      if (!/^\s*$/.test(between)) break;
      suffix.unshift(current);
      if (suffix.length === 2) break;
    }

    const amountToken = suffix.length === 2 ? suffix[0] : suffix[0];
    const balanceToken = suffix.length === 2 ? suffix[1] : undefined;

    const descriptionEnd = amountToken.index;
    const description = remainder.slice(0, descriptionEnd).replace(/[.\-\s]+$/, "").trim();
    const amount = normalizeStatementAmount(amountToken.token);
    const balance = balanceToken ? normalizeStatementAmount(balanceToken.token) : "";

    if (!amount && !balance) continue;
    transactions.push({
      date,
      description: description || "Transaction",
      amount,
      balance,
    });
  }

  return transactions;
}

export function bankTransactionsToMatrix(transactions: BankTransaction[]): string[][] {
  const header = ["Date", "Description", "Amount", "Balance"];
  const rows = transactions.map((transaction) => [transaction.date, transaction.description, transaction.amount, transaction.balance]);
  return [header, ...rows];
}

export function bankTransactionsToQif(transactions: BankTransaction[]): string {
  const lines: string[] = ["!Type:Bank"];

  transactions.forEach((transaction) => {
    lines.push(`D${transaction.date}`);
    lines.push(`T${transaction.amount || "0.00"}`);
    lines.push(`P${transaction.description}`);
    lines.push("^");
  });

  return lines.join("\n");
}

export function columnIndexToReference(index: number) {
  let dividend = index + 1;
  let reference = "";
  while (dividend > 0) {
    const modulo = (dividend - 1) % 26;
    reference = String.fromCharCode(65 + modulo) + reference;
    dividend = Math.floor((dividend - 1) / 26);
  }
  return reference;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getActiveDelimiterChars(settings: WizardSettings): string[] {
  const chars: string[] = [];

  (Object.keys(settings.delimiters) as DelimiterOption[]).forEach((key) => {
    if (!settings.delimiters[key]) return;

    if (key === "other") {
      if (settings.otherChar) chars.push(settings.otherChar);
    } else {
      chars.push(DELIMITER_CHAR_MAP[key]);
    }
  });

  return chars;
}

function parseSingleDelimited(text: string, delimiter: string, qualifier: TextQualifier, treatConsecutiveAsOne: boolean): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };

  const pushRow = () => {
    pushField();
    if (treatConsecutiveAsOne) row = row.filter((value) => value !== "");
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (inQuotes) {
      if (qualifier && char === qualifier) {
        if (next === qualifier) {
          field += qualifier;
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (qualifier && char === qualifier) {
      inQuotes = true;
      continue;
    }

    if (char === delimiter) {
      pushField();
      continue;
    }

    if (char === "\r") {
      if (next === "\n") index += 1;
      pushRow();
      continue;
    }

    if (char === "\n") {
      pushRow();
      continue;
    }

    field += char;
  }

  if (field.length > 0 || row.length > 0) pushRow();

  return rows.filter((cells) => cells.some((value) => value.length > 0));
}

function parseMultiDelimited(text: string, chars: string[], treatConsecutiveAsOne: boolean): string[][] {
  const escaped = chars.map(escapeRegExp).join("");
  const pattern = treatConsecutiveAsOne ? `[${escaped}]+` : `[${escaped}]`;
  const regex = new RegExp(pattern);

  return text
    .split(/\r\n|\r|\n/)
    .map((line) => line.split(regex))
    .filter((cells) => cells.some((value) => value.trim().length > 0));
}

export function parseWithWizardSettings(text: string, settings: WizardSettings): string[][] {
  const chars = getActiveDelimiterChars(settings);

  if (!chars.length) {
    return text
      .split(/\r\n|\r|\n/)
      .filter((line) => line.length > 0)
      .map((line) => [line]);
  }

  if (chars.length === 1) {
    return parseSingleDelimited(text, chars[0], settings.textQualifier, settings.treatConsecutiveAsOne);
  }

  return parseMultiDelimited(text, chars, settings.treatConsecutiveAsOne);
}

export function matrixToDelimitedText(matrix: string[][], delimiter: string, qualifier: TextQualifier) {
  const quote = qualifier || '"';

  return matrix
    .map((row) =>
      row
        .map((value) => {
          const needsQuoting = Boolean(qualifier) && (value.includes(delimiter) || value.includes(quote) || /[\r\n]/.test(value));

          if (!needsQuoting) return value;

          return `${quote}${value.split(quote).join(quote + quote)}${quote}`;
        })
        .join(delimiter)
    )
    .join("\r\n");
}

export function detectColumnType(values: string[]): ColumnType {
  const nonEmpty = values.map(sanitizeCell).filter(Boolean);

  if (!nonEmpty.length) return "text";

  const currencyCount = nonEmpty.filter((value) => /^[$€£]\s?-?[\d,]+(\.\d+)?$/.test(value)).length;
  const percentCount = nonEmpty.filter((value) => /^-?[\d,]+(\.\d+)?\s?%$/.test(value)).length;
  const dateCount = nonEmpty.filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(value)).length;
  const numericCount = nonEmpty.filter((value) => /^-?[\d,]+(\.\d+)?$/.test(value.replace(/[$€£%]/g, ""))).length;
  const ratio = (count: number) => count / nonEmpty.length;

  if (ratio(currencyCount) >= 0.7) return "currency";
  if (ratio(percentCount) >= 0.7) return "percent";
  if (ratio(dateCount) >= 0.7) return "date";
  if (ratio(numericCount) >= 0.7) return "numeric";

  return "text";
}

function parseNumericValue(raw: string) {
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  const value = parseFloat(cleaned);

  return Number.isFinite(value) ? value : 0;
}

function parseDateSerial(raw: string) {
  const parsed = Date.parse(raw);

  if (Number.isNaN(parsed)) return null;

  const excelEpoch = Date.UTC(1899, 11, 30);

  return Math.round((parsed - excelEpoch) / 86400000);
}

function computeAggregateValue(aggregate: AggregateType, values: number[]) {
  const finiteValues = values.filter((value) => Number.isFinite(value));

  if (!finiteValues.length) return 0;

  switch (aggregate) {
    case "sum":
      return finiteValues.reduce((total, value) => total + value, 0);
    case "average":
      return finiteValues.reduce((total, value) => total + value, 0) / finiteValues.length;
    case "count":
      return finiteValues.length;
    case "min":
      return finiteValues.reduce((minimum, value) => Math.min(minimum, value), Number.POSITIVE_INFINITY);
    case "max":
      return finiteValues.reduce((max, value) => Math.max(max, value), -Infinity);
    default:
      return 0;
  }
}

function numericStyleFor(type: ColumnType) {
  if (type === "currency") return STYLE_CURRENCY;
  if (type === "percent") return STYLE_PERCENT;
  if (type === "date") return STYLE_DATE;
  if (type === "numeric") return STYLE_NUMBER;

  return STYLE_DEFAULT;
}

function totalsStyleFor(type: ColumnType) {
  return type === "currency" ? STYLE_TOTAL_CURRENCY : STYLE_TOTAL_NUMBER;
}

function cellXml(ref: string, options: { text?: string; number?: number; formula?: string; style: number }) {
  if (options.formula !== undefined) {
    const cachedValue = options.number !== undefined ? `<v>${options.number}</v>` : "";
    return `<c r="${ref}" s="${options.style}"><f>${escapeXml(options.formula)}</f>${cachedValue}</c>`;
  }

  if (options.number !== undefined) {
    return `<c r="${ref}" s="${options.style}"><v>${options.number}</v></c>`;
  }

  const text = options.text ?? "";

  if (!text) return `<c r="${ref}" s="${options.style}"/>`;

  return `<c r="${ref}" t="inlineStr" s="${options.style}"><is><t>${escapeXml(text)}</t></is></c>`;
}

const STYLED_STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/><color rgb="FF0F172A"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF0F172A"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF94A3B8"/></top><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="1" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="4" fontId="2" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="164" fontId="2" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/></cellXfs></styleSheet>`;

export function buildStyledWorkbook(matrix: string[][], options?: { aggregates?: Record<number, AggregateChoice>; sheetName?: string }) {
  const headers = matrix[0] ?? [];
  const dataRows = matrix.slice(1);
  const columnCount = dataRows.reduce((max, row) => Math.max(max, row.length), Math.max(headers.length, 1));
  const columnTypes = Array.from({ length: columnCount }, (_, columnIndex) =>
    detectColumnType(dataRows.map((row) => row[columnIndex] ?? ""))
  );
  const aggregates = options?.aggregates ?? {};
  const sheetName = (options?.sheetName ?? "Sheet1").slice(0, 31);

  const headerCells = Array.from({ length: columnCount }, (_, columnIndex) =>
    cellXml(`${columnIndexToReference(columnIndex)}1`, { text: headers[columnIndex] ?? `Column ${columnIndex + 1}`, style: STYLE_HEADER })
  ).join("");
  const rowsXml = [`<row r="1">${headerCells}</row>`];

  dataRows.forEach((row, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const isBand = rowIndex % 2 === 1;
    const cells = Array.from({ length: columnCount }, (_, columnIndex) => {
      const ref = `${columnIndexToReference(columnIndex)}${rowNumber}`;
      const rawValue = sanitizeCell(row[columnIndex] ?? "");
      const type = columnTypes[columnIndex];

      if (type === "text" || !rawValue) {
        return cellXml(ref, { text: rawValue, style: isBand ? STYLE_BAND : STYLE_DEFAULT });
      }

      if (type === "date") {
        const serial = parseDateSerial(rawValue);
        if (serial === null) return cellXml(ref, { text: rawValue, style: isBand ? STYLE_BAND : STYLE_DEFAULT });
        return cellXml(ref, { number: serial, style: STYLE_DATE });
      }

      const numericValue = parseNumericValue(rawValue) / (type === "percent" ? 100 : 1);
      return cellXml(ref, { number: numericValue, style: numericStyleFor(type) });
    }).join("");

    rowsXml.push(`<row r="${rowNumber}">${cells}</row>`);
  });

  const hasAggregates = Object.values(aggregates).some((value) => value && value !== "none");
  let totalsRowXml = "";

  if (hasAggregates) {
    const totalsRowNumber = dataRows.length + 2;
    const totalCells = Array.from({ length: columnCount }, (_, columnIndex) => {
      const ref = `${columnIndexToReference(columnIndex)}${totalsRowNumber}`;
      const aggregate = aggregates[columnIndex];

      if (!aggregate || aggregate === "none") {
        return columnIndex === 0
          ? cellXml(ref, { text: "Total", style: STYLE_TOTAL_LABEL })
          : cellXml(ref, { text: "", style: STYLE_TOTAL_LABEL });
      }

      const columnLetter = columnIndexToReference(columnIndex);
      const formulaName = { sum: "SUM", average: "AVERAGE", count: "COUNT", min: "MIN", max: "MAX" }[aggregate];
      const formula = `${formulaName}(${columnLetter}2:${columnLetter}${dataRows.length + 1})`;
      const values = dataRows.map((row) => parseNumericValue(sanitizeCell(row[columnIndex] ?? "")));
      const cached = computeAggregateValue(aggregate, values);

      return cellXml(ref, { formula, number: cached, style: totalsStyleFor(columnTypes[columnIndex]) });
    }).join("");

    totalsRowXml = `<row r="${totalsRowNumber}">${totalCells}</row>`;
  }

  const totalRowCount = dataRows.length + 1 + (hasAggregates ? 1 : 0);
  const lastColumnRef = columnIndexToReference(columnCount - 1);
  const dimensionRef = `A1:${lastColumnRef}${totalRowCount}`;
  const columnWidthXml = Array.from({ length: columnCount }, (_, index) => {
    const width = Math.min(Math.max((headers[index] ?? "").length + 4, 12), 40);
    return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
  }).join("");

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="${dimensionRef}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columnWidthXml}</cols><sheetData>${rowsXml.join("") + totalsRowXml}</sheetData><autoFilter ref="A1:${lastColumnRef}1"/></worksheet>`;
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><calcPr calcId="0" fullCalcOnLoad="1"/><sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;

  return zipSync({
    "[Content_Types].xml": strToU8(contentTypes),
    "_rels/.rels": strToU8(rootRels),
    "xl/workbook.xml": strToU8(workbookXml),
    "xl/_rels/workbook.xml.rels": strToU8(workbookRels),
    "xl/styles.xml": strToU8(STYLED_STYLES_XML),
    "xl/worksheets/sheet1.xml": strToU8(sheetXml),
  });
}

export function createExcelWorkbook(rows: CleanRow[], headers: string[]) {
  const allRows = [headers, ...rows.map((row) => headers.map((header) => row[header] ?? ""))];
  const sheetRows = allRows
    .map((row, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cells = row
        .map((value, columnIndex) => {
          const cellReference = `${columnIndexToReference(columnIndex)}${rowNumber}`;
          return `<c r="${cellReference}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
        })
        .join("");

      return `<row r="${rowNumber}">${cells}</row>`;
    })
    .join("");

  const columnWidthXml = headers
    .map((header, index) => `<col min="${index + 1}" max="${index + 1}" width="${Math.min(Math.max(header.length + 3, 14), 34)}" customWidth="1"/>`)
    .join("");
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${columnWidthXml}</cols><sheetData>${sheetRows}</sheetData></worksheet>`;
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Clean Leads" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`;

  return zipSync({
    "[Content_Types].xml": strToU8(contentTypes),
    "_rels/.rels": strToU8(rootRels),
    "xl/workbook.xml": strToU8(workbookXml),
    "xl/_rels/workbook.xml.rels": strToU8(workbookRels),
    "xl/styles.xml": strToU8(stylesXml),
    "xl/worksheets/sheet1.xml": strToU8(sheetXml),
  });
}
