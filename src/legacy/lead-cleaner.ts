/**
 * Lead-list cleaning engine, extracted unchanged from the original App.tsx.
 * Deterministic: header aliases, casing, phone/website repair, industry tagging,
 * duplicate-email flags.
 */
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { parsePhoneNumberFromString } from "libphonenumber-js";

export type RawRow = Record<string, unknown>;
export type CleanRow = Record<string, string>;

type IndustryMatch = {
  industry: string;
  confidence: "High" | "Medium" | "Needs review";
};

export type CleanStats = {
  totalRows: number;
  cleanedRows: number;
  headerFixes: number;
  fieldRepairs: number;
  industriesAdded: number;
  missingFlags: number;
  duplicates: number;
};

export type CleanResult = {
  fileName: string;
  rows: CleanRow[];
  headers: string[];
  stats: CleanStats;
  originalHeaders: string[];
};

const PRIORITY_HEADERS = [
  "First Name",
  "Last Name",
  "Full Name",
  "Email",
  "Phone",
  "Company",
  "Job Title",
  "Industry",
  "Industry Confidence",
  "Website",
  "City",
  "State",
  "Country",
  "Data Quality Notes",
];

const HEADER_ALIASES: Record<string, string> = {
  firstname: "First Name",
  first: "First Name",
  fname: "First Name",
  lastname: "Last Name",
  last: "Last Name",
  lname: "Last Name",
  fullname: "Full Name",
  name: "Full Name",
  contactname: "Full Name",
  leadname: "Full Name",
  lead: "Full Name",
  prospectname: "Full Name",
  email: "Email",
  emailaddress: "Email",
  "e-mail": "Email",
  mail: "Email",
  phone: "Phone",
  phonenumber: "Phone",
  mobile: "Phone",
  telephone: "Phone",
  tel: "Phone",
  company: "Company",
  companyname: "Company",
  account: "Company",
  accountname: "Company",
  organization: "Company",
  organisation: "Company",
  business: "Company",
  title: "Job Title",
  jobtitle: "Job Title",
  role: "Job Title",
  position: "Job Title",
  industry: "Industry",
  sector: "Industry",
  vertical: "Industry",
  category: "Industry",
  website: "Website",
  web: "Website",
  url: "Website",
  domain: "Website",
  city: "City",
  town: "City",
  state: "State",
  province: "State",
  region: "State",
  country: "Country",
};

const ACRONYMS = new Set([
  "AI",
  "API",
  "B2B",
  "B2C",
  "CEO",
  "CFO",
  "CMO",
  "COO",
  "CRM",
  "CSV",
  "HR",
  "IT",
  "LLC",
  "PPC",
  "SaaS",
  "SEO",
  "UK",
  "USA",
  "UX",
]);

const INDUSTRY_RULES = [
  {
    industry: "Software and SaaS",
    terms: ["software", "saas", "cloud", "crm", "platform", "ai", "automation", "data", "app", "tech"],
  },
  {
    industry: "Marketing and Advertising",
    terms: ["marketing", "advertising", "media", "seo", "ppc", "creative", "brand", "agency", "growth"],
  },
  {
    industry: "Financial Services",
    terms: ["bank", "finance", "fintech", "insurance", "wealth", "capital", "loan", "payments", "credit"],
  },
  {
    industry: "Healthcare",
    terms: ["health", "medical", "clinic", "pharma", "hospital", "dental", "wellness", "care"],
  },
  {
    industry: "Retail and Ecommerce",
    terms: ["retail", "shop", "store", "commerce", "ecommerce", "fashion", "consumer", "marketplace"],
  },
  {
    industry: "Education",
    terms: ["school", "university", "college", "education", "learning", "academy", "training"],
  },
  {
    industry: "Real Estate",
    terms: ["real estate", "property", "broker", "mortgage", "homes", "leasing", "realtor"],
  },
  {
    industry: "Manufacturing",
    terms: ["manufacturing", "industrial", "factory", "machinery", "engineering", "materials"],
  },
  {
    industry: "Professional Services",
    terms: ["consulting", "legal", "law", "accounting", "advisory", "services", "partner"],
  },
  {
    industry: "Hospitality and Travel",
    terms: ["hotel", "travel", "restaurant", "tourism", "hospitality", "resort", "food"],
  },
  {
    industry: "Logistics and Transportation",
    terms: ["logistics", "transport", "freight", "shipping", "fleet", "delivery", "supply chain"],
  },
  {
    industry: "Nonprofit",
    terms: ["nonprofit", "charity", "foundation", "association", "ngo", "community"],
  },
];

export const SAMPLE_ROWS: RawRow[] = [
  {
    "contact name": "  aLEx   JOHNSON ",
    "E-mail": "ALEX.JOHNSON@GROWTHLOOP.COM ",
    Organization: "growthloop saas llc",
    Role: "vp demand generation",
    URL: "growthloop.com",
    City: "new york",
  },
  {
    firstname: "maria",
    lastname: "de la cruz",
    mail: " maria@northstarclinic.org",
    phone: "(415) 555-0198",
    companyname: "northstar health clinic",
    title: "chief marketing officer",
    industry: "",
  },
  {
    Name: "Jordan Smith",
    Email: "jordan@marketnest.agency",
    Company: "marketnest creative agency",
    Phone: "555.710.4420",
    Website: "https://marketnest.agency",
    State: "ca",
  },
  {
    Lead: "Priya Kapoor",
    BadColumn: "priya@homewisebroker.com",
    account: "homewise property brokers",
    jobtitle: "paid media manager",
    phone_number: "+1 212 555 0187",
  },
];

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeCell(value: unknown) {
  return String(value ?? "")
    .replace(/\uFEFF/g, "")
    .replace(/[\t\n\r]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function aliasKey(header: string) {
  return header.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function smartTitleCase(input: string) {
  return sanitizeCell(input)
    .toLowerCase()
    .split(" ")
    .map((word) => {
      const compact = word.replace(/[^a-z0-9]/gi, "").toUpperCase();
      const acronym = Array.from(ACRONYMS).find((item) => item.toUpperCase() === compact);

      if (acronym) return word.replace(compact.toLowerCase(), acronym);
      if (["and", "or", "of", "the", "in", "for", "to", "de", "la", "von"].includes(word)) return word;

      return word
        .split("-")
        .map((segment) =>
          segment
            .split("'")
            .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : part))
            .join("'")
        )
        .join("-");
    })
    .join(" ")
    .replace(/\b(Llc|Inc|Ltd|Co)\b/g, (match) => match.toUpperCase());
}

function titleCasePerson(input: string) {
  return smartTitleCase(input)
    .split(" ")
    .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");
}

function normalizeHeader(header: string, index: number) {
  const cleaned = sanitizeCell(header);
  const key = aliasKey(cleaned);

  if (HEADER_ALIASES[key]) return HEADER_ALIASES[key];
  if (!cleaned) return `Column ${index + 1}`;

  return smartTitleCase(cleaned.replace(/[_-]+/g, " "));
}

function isLikelyPhone(value: string) {
  const candidate = sanitizeCell(value);
  if (!candidate || !/[0-9]/.test(candidate) || !/^[+()\d\s.-]+(?:\s*(?:ext|x)\s*\d+)?$/i.test(candidate)) return false;
  const parsed = parsePhoneNumberFromString(candidate, { defaultCountry: "ZA", extract: false });
  return Boolean(parsed?.isPossible());
}

function formatPhone(value: string) {
  const candidate = sanitizeCell(value);
  const parsed = parsePhoneNumberFromString(candidate, { defaultCountry: "ZA", extract: false });
  if (!parsed || !parsed.isPossible()) return candidate;
  return parsed.formatInternational();
}

function cleanWebsite(value: string) {
  const candidate = sanitizeCell(value);
  if (!candidate) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`);
    // URL normalisation lowercases only the hostname; pathname/query casing is
    // preserved because many web servers treat paths as case-sensitive.
    return url.toString();
  } catch {
    return candidate;
  }
}

function splitName(fullName: string) {
  const parts = titleCasePerson(fullName).split(" ").filter(Boolean);

  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

function detectIndustry(row: CleanRow): IndustryMatch {
  const evidence = [row.Industry, row.Company, row.Website, row["Job Title"]].join(" ").toLowerCase();
  const match = INDUSTRY_RULES.find((rule) => rule.terms.some((term) => evidence.includes(term)));

  if (match) {
    return {
      industry: match.industry,
      confidence: row.Industry ? "High" : "Medium",
    };
  }

  return {
    industry: row.Industry ? smartTitleCase(row.Industry) : "General Business",
    confidence: row.Industry ? "Medium" : "Needs review",
  };
}

function addNote(row: CleanRow, note: string) {
  const existing = row["Data Quality Notes"];
  row["Data Quality Notes"] = existing ? `${existing}; ${note}` : note;
}

export function createDownloadName(fileName: string, extension: "csv" | "xlsx") {
  const baseName = fileName.replace(/\.[^.]+$/, "") || "marketing-leads";
  return `${baseName}-marqclean-clean.${extension}`;
}

export function isBlankRawRow(row: RawRow) {
  return Object.values(row).every((value) => !sanitizeCell(value));
}

export function cleanDataset(inputRows: RawRow[], fileName: string): CleanResult {
  const usableRows = inputRows.filter((row) => !isBlankRawRow(row));
  const originalHeaders = Array.from(new Set(usableRows.flatMap((row) => Object.keys(row))));
  const stats: CleanStats = {
    totalRows: usableRows.length,
    cleanedRows: 0,
    headerFixes: 0,
    fieldRepairs: 0,
    industriesAdded: 0,
    missingFlags: 0,
    duplicates: 0,
  };

  const rows = usableRows
    .map((rawRow) => {
      const cleanRow: CleanRow = {};

      Object.entries(rawRow).forEach(([rawHeader, rawValue], index) => {
        const value = sanitizeCell(rawValue);
        const normalizedHeader = normalizeHeader(rawHeader, index);
        if (normalizedHeader !== sanitizeCell(rawHeader)) stats.headerFixes += 1;
        if (!value) return;

        let cleanedValue = value;
        switch (normalizedHeader) {
          case "Email":
            cleanedValue = value.toLowerCase();
            if (cleanedValue !== value) stats.fieldRepairs += 1;
            break;
          case "Phone":
            if (isLikelyPhone(value)) {
              cleanedValue = formatPhone(value);
              if (cleanedValue !== value) stats.fieldRepairs += 1;
            } else {
              addNote(cleanRow, "Phone needs review");
            }
            break;
          case "Website":
            cleanedValue = cleanWebsite(value);
            if (cleanedValue !== value) stats.fieldRepairs += 1;
            break;
          case "Full Name":
          case "First Name":
          case "Last Name":
            cleanedValue = titleCasePerson(value);
            if (cleanedValue !== value) stats.fieldRepairs += 1;
            break;
          case "Company":
          case "Job Title":
          case "City":
          case "State":
          case "Country":
          case "Industry":
            cleanedValue = smartTitleCase(value);
            if (cleanedValue !== value) stats.fieldRepairs += 1;
            break;
          default:
            break;
        }

        if (!cleanRow[normalizedHeader]) cleanRow[normalizedHeader] = cleanedValue;
      });

      if (cleanRow["Full Name"]) {
        const fullName = titleCasePerson(cleanRow["Full Name"]);
        const split = splitName(fullName);
        cleanRow["Full Name"] = fullName;
        cleanRow["First Name"] = cleanRow["First Name"] || split.firstName;
        cleanRow["Last Name"] = cleanRow["Last Name"] || split.lastName;
      } else if (cleanRow["First Name"] || cleanRow["Last Name"]) {
        cleanRow["First Name"] = titleCasePerson(cleanRow["First Name"] ?? "");
        cleanRow["Last Name"] = titleCasePerson(cleanRow["Last Name"] ?? "");
        cleanRow["Full Name"] = `${cleanRow["First Name"]} ${cleanRow["Last Name"]}`.trim();
      }

      const industry = detectIndustry(cleanRow);
      if (!cleanRow.Industry) stats.industriesAdded += 1;
      cleanRow.Industry = industry.industry;
      cleanRow["Industry Confidence"] = industry.confidence;

      if (!cleanRow.Email) {
        addNote(cleanRow, "Missing email");
        stats.missingFlags += 1;
      } else if (!emailPattern.test(cleanRow.Email)) {
        addNote(cleanRow, "Email needs review");
        stats.missingFlags += 1;
      }
      if (!cleanRow["Full Name"]) {
        addNote(cleanRow, "Missing contact name");
        stats.missingFlags += 1;
      }
      if (!cleanRow.Company) {
        addNote(cleanRow, "Missing company");
        stats.missingFlags += 1;
      }
      if (!cleanRow["Data Quality Notes"]) cleanRow["Data Quality Notes"] = "Ready for outreach";
      return cleanRow;
    })
    .filter((row) => Object.values(row).some(Boolean));

  const emailCounts = rows.reduce<Record<string, number>>((accumulator, row) => {
    if (row.Email) accumulator[row.Email] = (accumulator[row.Email] ?? 0) + 1;
    return accumulator;
  }, {});

  rows.forEach((row) => {
    if (row.Email && emailCounts[row.Email] > 1) {
      addNote(row, "Duplicate email");
      stats.duplicates += 1;
    }
  });

  stats.cleanedRows = rows.length;
  const discoveredHeaders = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const headers = [
    ...PRIORITY_HEADERS.filter((header) => discoveredHeaders.includes(header)),
    ...discoveredHeaders.filter((header) => !PRIORITY_HEADERS.includes(header)),
  ];
  return { fileName, rows, headers, stats, originalHeaders };
}

export function decodeDelimitedText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.slice(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.slice(2));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export async function parseCsvFile(file: File) {
  return new Promise<RawRow[]>((resolve, reject) => {
    file.arrayBuffer().then((buffer) => {
      const text = decodeDelimitedText(new Uint8Array(buffer));
      Papa.parse<RawRow>(text, {
        header: true,
        delimiter: "",
        skipEmptyLines: "greedy",
        transformHeader: (header) => sanitizeCell(header),
        complete: (result) => {
          const blockingError = result.errors.find((parseError) => parseError.code !== "UndetectableDelimiter");
          if (blockingError) {
            reject(new Error(`CSV parsing failed: ${blockingError.message}`));
            return;
          }
          if (!result.data.length) {
            reject(new Error("The CSV file did not contain readable rows."));
            return;
          }
          resolve(result.data);
        },
        error: (error: Error) => reject(error),
      });
    }).catch(reject);
  });
}

function isExcelDateFormat(format: unknown): boolean {
  if (typeof format !== "string" || !format) return false;
  const cleaned = format.replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "").replace(/\\./g, "");
  return /(^|[^a-z])(?:d{1,4}|m{1,4}|y{2,4})(?:[^a-z]|$)/i.test(cleaned);
}

function excelSerialToIsoDate(serial: number): string {
  const epoch = Date.UTC(1899, 11, 30);
  const date = new Date(epoch + Math.round(serial) * 86400000);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export async function readWorkbookMatrix(file: File): Promise<string[][]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: "array", dense: true, cellDates: true, raw: true, dateNF: "yyyy-mm-dd",
  });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The Excel workbook does not contain a readable worksheet.");
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: true });
  return matrix.map((row, rowIndex) => row.map((value, columnIndex) => {
    if (value instanceof Date) return excelSerialToIsoDate(value.getTime() / 86400000 + 25569);
    if (typeof value === "number") {
      const cell = sheet[XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex })];
      if (cell && isExcelDateFormat(cell.z)) return excelSerialToIsoDate(value);
    }
    return sanitizeCell(value);
  }));
}

export async function parseExcelFile(file: File) {
  const table = await readWorkbookMatrix(file);
  const headerRowIndex = table.findIndex((row) => row.some((value) => sanitizeCell(value)));
  if (headerRowIndex === -1) throw new Error("The Excel worksheet is empty.");

  const maxColumns = table.reduce((max, row) => Math.max(max, row.length), 0);
  const headers = Array.from({ length: maxColumns || 1 }, (_, index) => sanitizeCell(table[headerRowIndex][index]) || `Column ${index + 1}`);

  return table.slice(headerRowIndex + 1).map((row) =>
    headers.reduce<RawRow>((record, header, index) => {
      record[header] = sanitizeCell(row[index]);
      return record;
    }, {})
  );
}

export async function readFileMatrix(file: File): Promise<string[][]> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "xlsx" || extension === "xls") return readWorkbookMatrix(file);
  const text = decodeDelimitedText(new Uint8Array(await file.arrayBuffer()));
  const parsed = Papa.parse<string[]>(text, { delimiter: "", skipEmptyLines: "greedy" });
  return (parsed.data as string[][]).filter((row) => row.some((value) => sanitizeCell(value)));
}
