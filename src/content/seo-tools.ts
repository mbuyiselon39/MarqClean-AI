/** SEO landing-page content, preserved from the original site. */
export type ToolPageKey =
  | "clean-csv-file-online"
  | "csv-to-excel-cleaner"
  | "excel-data-cleaner-for-marketers"
  | "lead-list-cleaner"
  | "remove-duplicates-from-csv"
  | "fix-csv-capitalization"
  | "categorize-company-industries-csv"
  | "crm-data-cleanup-tool"
  | "email-list-data-cleaner"
  | "microsoft-excel-lead-cleaner"
  | "csv-to-json-converter"
  | "csv-to-xml-converter"
  | "ai-csv-editor-assistant"
  | "csv-statistics-and-charts"
  | "gpt-for-spreadsheets"
  | "ai-document-generator"
  | "ai-business-analyst"
  | "bank-statement-converter"
  | "pdf-to-excel-converter"
  | "pdf-bank-statement-to-csv"
  | "data-reconciliation-tool"
  | "excel-file-comparison"
  | "document-validation-tool"
  | "pdf-vs-excel-verification"
  | "mailing-list-verification"
  | "merge-spreadsheets"
  | "remove-duplicates-excel"
  | "fuzzy-name-matching"
  | "web-scraping-to-excel"
  | "timesheet-tool"
  | "advanced-excel-functions"
  | "xlookup-online"
  | "sumifs-countifs-tool";

export type SeoToolPage = {
  slug: ToolPageKey;
  category: string;
  cardTitle: string;
  icon: string;
  title: string;
  h1: string;
  description: string;
  keyword: string;
  h2: string;
  sections: Array<{
    h3: string;
    body: string;
  }>;
};

const PRODUCT_NAME = "MarqClean AI";

export const SEO_TOOL_PAGES: Record<ToolPageKey, SeoToolPage> = {
  "clean-csv-file-online": {
    slug: "clean-csv-file-online",
    category: "Cleaners",
    cardTitle: "CSV File Cleaner",
    icon: "tool",
    title: `Free Clean CSV File Online | ${PRODUCT_NAME}`,
    h1: "Free Clean CSV File Online for Marketing Lead Lists",
    description:
      "Clean CSV files online for free with MarqClean AI. Fix messy lead lists, standardize spreadsheet columns, repair capitalization, and export clean CSV or Excel files.",
    keyword: "clean CSV file online",
    h2: "A free CSV cleaner for fast, accurate marketing data cleanup",
    sections: [
      {
        h3: "Upload a messy CSV file",
        body: "Drop in a lead list from a CRM, ad platform, event export, or spreadsheet vendor. The same MarqClean AI cleaning engine validates rows, normalizes headers, and prepares a clean preview before export.",
      },
      {
        h3: "Fix common CSV formatting problems",
        body: "The free CSV cleaner repairs name casing, company formatting, email placement, phone formatting, website fields, missing data notes, and campaign-ready industry categories.",
      },
      {
        h3: "Download clean CSV or Excel",
        body: "Export your cleaned spreadsheet as a normal Excel workbook or CSV file for CRM import, segmentation, email outreach, Microsoft 365 reporting, and marketing automation.",
      },
    ],
  },
  "csv-to-excel-cleaner": {
    slug: "csv-to-excel-cleaner",
    category: "Converters",
    cardTitle: "CSV to Excel Cleaner",
    icon: "tool",
    title: `Free CSV to Excel Cleaner | ${PRODUCT_NAME}`,
    h1: "Free CSV to Excel Cleaner for Marketers",
    description:
      "Convert CSV lead lists into clean Excel files for free. MarqClean AI formats names, columns, emails, phones, companies, and industries before XLSX export.",
    keyword: "CSV to Excel cleaner",
    h2: "Convert messy CSV lead lists into clean Excel workbooks",
    sections: [
      {
        h3: "CSV input with Excel-ready output",
        body: "Use the browser-based upload workflow to parse CSV rows, clean marketer-specific lead data, and download a professional XLSX workbook with readable columns.",
      },
      {
        h3: "Built for Microsoft 365 workflows",
        body: "Cleaned files are designed for Excel, Microsoft 365 reporting, CRM imports, spreadsheet QA, and campaign operations where consistent fields matter.",
      },
      {
        h3: "No signup and no payment required",
        body: "The core CSV to Excel cleaner is free to use and runs in your browser, helping teams avoid repetitive spreadsheet cleanup before marketing activation.",
      },
    ],
  },
  "excel-data-cleaner-for-marketers": {
    slug: "excel-data-cleaner-for-marketers",
    category: "Cleaners",
    cardTitle: "Excel Data Cleaner",
    icon: "tool",
    title: `Free Excel Data Cleaner for Marketers | ${PRODUCT_NAME}`,
    h1: "Free Excel Data Cleaner for Marketers",
    description:
      "Clean Excel lead lists for free. Standardize names, columns, emails, phones, company fields, and industries before campaign launch.",
    keyword: "Excel data cleaner for marketers",
    h2: "Clean Excel marketing spreadsheets without manual formatting",
    sections: [
      {
        h3: "Repair marketer-specific spreadsheet fields",
        body: "MarqClean AI focuses on lead list fields that growth teams use every day, including full name, first name, last name, email, phone, company, job title, website, city, state, and industry.",
      },
      {
        h3: "Prepare outreach-ready data",
        body: "The cleaner flags missing names, companies, emails, and duplicate email records so marketers can review issues before uploading data to campaign systems.",
      },
      {
        h3: "Export a clean Excel workbook",
        body: "Download an XLSX file that is simple to open, review, share, and import into the tools your marketing team already uses.",
      },
    ],
  },
  "lead-list-cleaner": {
    slug: "lead-list-cleaner",
    category: "Cleaners",
    cardTitle: "Marketing Lead List & CSV Cleaner",
    icon: "tool",
    title: `Free Lead List Cleaner | ${PRODUCT_NAME}`,
    h1: "Free Lead List Cleaner for CRM and Email Campaigns",
    description:
      "Clean marketing lead lists for free. Fix messy CSV and Excel files, improve CRM imports, and prepare outreach-ready spreadsheet data.",
    keyword: "lead list cleaner",
    h2: "Turn messy lead lists into CRM-ready campaign data",
    sections: [
      {
        h3: "Clean contacts before CRM import",
        body: "Format lead names, companies, job titles, emails, phones, websites, and locations before sending data into HubSpot, Salesforce, Mailchimp, or internal spreadsheets.",
      },
      {
        h3: "Reduce manual data entry",
        body: "The workflow replaces repetitive spreadsheet edits with a single upload, preview, and download process that can be reused across campaigns.",
      },
      {
        h3: "Free for global marketing teams",
        body: "Use MarqClean AI as a free lead list cleaner for agencies, startups, consultants, sales teams, nonprofit campaigns, and enterprise marketing operations.",
      },
    ],
  },
  "remove-duplicates-from-csv": {
    slug: "remove-duplicates-from-csv",
    category: "Cleaners",
    cardTitle: "CSV Duplicate Remover",
    icon: "tool",
    title: `Free Remove Duplicates from CSV Tool | ${PRODUCT_NAME}`,
    h1: "Free Remove Duplicates from CSV Tool for Lead Lists",
    description:
      "Find duplicate email records in CSV and Excel lead lists for free. Clean outreach data and export campaign-ready files.",
    keyword: "remove duplicates from CSV",
    h2: "Detect duplicate email records while cleaning CSV files",
    sections: [
      {
        h3: "Duplicate detection for marketing records",
        body: "MarqClean AI checks repeated email addresses and marks duplicate rows in the data quality notes so marketers can review records before outreach.",
      },
      {
        h3: "Avoid campaign waste",
        body: "Cleaner lead lists help reduce repeated sends, messy CRM imports, inaccurate reporting, and poor personalization caused by duplicate contact records.",
      },
      {
        h3: "Export after review",
        body: "Download the cleaned CSV or Excel file after duplicates are flagged, formatted, and prepared for your CRM or marketing automation workflow.",
      },
    ],
  },
  "fix-csv-capitalization": {
    slug: "fix-csv-capitalization",
    category: "Formatters",
    cardTitle: "CSV Capitalization Fixer",
    icon: "tool",
    title: `Free Fix CSV Capitalization Tool | ${PRODUCT_NAME}`,
    h1: "Free Fix CSV Capitalization Tool for Names and Companies",
    description:
      "Fix CSV capitalization for free. Standardize contact names, company names, job titles, cities, states, and countries in marketing lead lists.",
    keyword: "fix CSV capitalization",
    h2: "Fix capitalization issues in CSV and Excel lead data",
    sections: [
      {
        h3: "Clean names and companies",
        body: "The cleaner applies readable capitalization to names, job titles, company names, cities, states, and countries while preserving common marketing acronyms.",
      },
      {
        h3: "Improve personalization",
        body: "Better capitalization helps subject lines, email greetings, CRM records, and sales handoffs look more professional and less automated.",
      },
      {
        h3: "Download formatted files",
        body: "Export clean CSV or Excel output after capitalization, header mapping, field detection, and data quality notes are applied.",
      },
    ],
  },
  "categorize-company-industries-csv": {
    slug: "categorize-company-industries-csv",
    category: "Formatters",
    cardTitle: "Company Industry Categorizer",
    icon: "tool",
    title: `Free Categorize Company Industries from CSV | ${PRODUCT_NAME}`,
    h1: "Free Categorize Company Industries from CSV",
    description:
      "Categorize company industries in CSV and Excel lead lists for free. Enrich marketing data for segmentation, personalization, and reporting.",
    keyword: "categorize company industries CSV",
    h2: "Add campaign-friendly industry categories to lead lists",
    sections: [
      {
        h3: "Industry enrichment for segmentation",
        body: "MarqClean AI reviews company, website, existing industry, and job title evidence to add practical categories like SaaS, healthcare, finance, ecommerce, real estate, and marketing services.",
      },
      {
        h3: "Confidence labels included",
        body: "Each categorized record includes an industry confidence field so teams can filter high-confidence segments or review uncertain matches.",
      },
      {
        h3: "Built for marketing campaigns",
        body: "Industry categories help marketers personalize copy, build audience segments, route leads, and improve spreadsheet reporting without manual tagging.",
      },
    ],
  },
  "crm-data-cleanup-tool": {
    slug: "crm-data-cleanup-tool",
    category: "Cleaners",
    cardTitle: "CRM Data Cleanup Tool",
    icon: "tool",
    title: `Free CRM Data Cleanup Tool | ${PRODUCT_NAME}`,
    h1: "Free CRM Data Cleanup Tool for CSV and Excel Imports",
    description:
      "Clean CRM import files for free. Format CSV and Excel lead data, repair columns, flag missing fields, and export CRM-ready spreadsheets.",
    keyword: "CRM data cleanup tool",
    h2: "Prepare cleaner CRM import files before upload",
    sections: [
      {
        h3: "Standardize common CRM fields",
        body: "Map messy headers into practical fields such as first name, last name, full name, email, phone, company, job title, industry, website, city, state, and country.",
      },
      {
        h3: "Reduce import errors",
        body: "By fixing field placement and flagging missing outreach data, MarqClean AI helps teams catch avoidable issues before CRM import.",
      },
      {
        h3: "Export clean CRM-ready files",
        body: "Download a clean CSV or Excel file that is easier to review, enrich, segment, and import into your CRM platform.",
      },
    ],
  },
  "email-list-data-cleaner": {
    slug: "email-list-data-cleaner",
    category: "Cleaners",
    cardTitle: "Email List Cleaner",
    icon: "tool",
    title: `Free Email List Data Cleaner | ${PRODUCT_NAME}`,
    h1: "Free Email List Data Cleaner for Marketing Campaigns",
    description:
      "Clean email list data for free. Fix contact fields, standardize names and companies, identify missing emails, and export clean CSV or Excel files.",
    keyword: "email list data cleaner",
    h2: "Clean email campaign lists before personalization and sending",
    sections: [
      {
        h3: "Fix contacts and campaign fields",
        body: "Clean common email marketing fields including contact name, email address, phone, company, job title, website, location, and industry category.",
      },
      {
        h3: "Flag data quality issues",
        body: "Missing emails, missing contact names, missing companies, and duplicate email addresses are marked in data quality notes for quick review.",
      },
      {
        h3: "Download for outreach tools",
        body: "Export clean lists for email platforms, CRM segments, outreach tools, Microsoft Excel, Google Sheets imports, and marketing reports.",
      },
    ],
  },
  "microsoft-excel-lead-cleaner": {
    slug: "microsoft-excel-lead-cleaner",
    category: "Cleaners",
    cardTitle: "Excel Lead Cleaner",
    icon: "tool",
    title: `Free Microsoft Excel Lead Cleaner | ${PRODUCT_NAME}`,
    h1: "Free Microsoft Excel Lead Cleaner for Marketing Teams",
    description:
      "Clean Excel lead lists for free. MarqClean AI prepares Microsoft Excel-ready marketing spreadsheets from messy CSV and XLSX files.",
    keyword: "Microsoft Excel lead cleaner",
    h2: "Create cleaner Excel lead files for Microsoft 365 workflows",
    sections: [
      {
        h3: "Excel-friendly export",
        body: "Download a normal XLSX workbook with clean headers, readable columns, formatted values, industry enrichment, and data quality notes.",
      },
      {
        h3: "Built for spreadsheet operators",
        body: "The workflow supports marketing coordinators, agency teams, campaign managers, analysts, and operators who rely on Excel for lead list QA.",
      },
      {
        h3: "Text stays text",
        body: "Columns are sized to their headers and every value is written as text, so phone numbers and account codes keep their leading zeros when the workbook opens in Excel.",
      },
    ],
  },
  "csv-to-json-converter": {
    slug: "csv-to-json-converter",
    category: "Converters",
    cardTitle: "CSV to JSON Converter",
    icon: "tool",
    title: `Free CSV to JSON Converter | ${PRODUCT_NAME}`,
    h1: "Free CSV to JSON Converter Online",
    description:
      "Convert CSV and Excel files to JSON for free in your browser. Upload data and download clean JSON for APIs, apps, and integrations.",
    keyword: "CSV to JSON converter",
    h2: "Turn spreadsheet rows into structured JSON",
    sections: [
      {
        h3: "Upload CSV, TXT, or Excel",
        body: "MarqClean AI reads your header row and converts each record into a JSON object with matching keys, ready for developers and integrations.",
      },
      {
        h3: "Clean before you convert",
        body: "Remove duplicates, drop empty rows, trim whitespace, and sort data before exporting so your JSON payload stays tidy.",
      },
      {
        h3: "Download JSON instantly",
        body: "Export formatted JSON in the browser with no signup, no payment, and no server upload of your data.",
      },
    ],
  },
  "csv-to-xml-converter": {
    slug: "csv-to-xml-converter",
    category: "Converters",
    cardTitle: "CSV to XML Converter",
    icon: "tool",
    title: `Free CSV to XML Converter | ${PRODUCT_NAME}`,
    h1: "Free CSV to XML Converter Online",
    description:
      "Convert CSV and Excel files to XML for free. Generate clean XML records from spreadsheet data for legacy systems and integrations.",
    keyword: "CSV to XML converter",
    h2: "Convert spreadsheet data into portable XML",
    sections: [
      {
        h3: "Structured record output",
        body: "Each row becomes an XML record with safe element names derived from your headers, making the output easy to import into other systems.",
      },
      {
        h3: "Prepare data first",
        body: "Use the built-in cleaning tools to remove duplicates, filter rows, and standardize values before you generate XML.",
      },
      {
        h3: "Valid, well-formed XML",
        body: "Special characters are escaped and element names are sanitized automatically, so the output parses cleanly in legacy systems, ETL tools, and XML validators without manual fixes.",
      },
    ],
  },
  "ai-csv-editor-assistant": {
    slug: "ai-csv-editor-assistant",
    category: "AI Tools",
    cardTitle: "AI CSV Editor",
    icon: "tool",
    title: `Free AI CSV Editor and Assistant | ${PRODUCT_NAME}`,
    h1: "Free AI CSV Editor and Data Assistant",
    description:
      "Talk to your CSV data in plain English. Clean, transform, summarize, and analyze spreadsheets for free with the MarqClean AI data assistant.",
    keyword: "AI CSV editor",
    h2: "Chat with your spreadsheet to clean and analyze data",
    sections: [
      {
        h3: "Natural language commands",
        body: "Type commands like remove empty rows, remove duplicates, sum of amount, sort by date, or summarize, and the assistant performs the task.",
      },
      {
        h3: "Instant transformations",
        body: "Cleaning and analysis commands update the live spreadsheet preview so you can review changes before you export.",
      },
      {
        h3: "No formulas required",
        body: "MarqClean AI makes data analysis accessible for operations, finance, compliance, and data teams without complex spreadsheet formulas.",
      },
    ],
  },
  "csv-statistics-and-charts": {
    slug: "csv-statistics-and-charts",
    category: "Data Modelling",
    cardTitle: "CSV Statistics & Charts",
    icon: "tool",
    title: `Free CSV Statistics and Charts Tool | ${PRODUCT_NAME}`,
    h1: "Free CSV Statistics and Charts",
    description:
      "Explore CSV and Excel files for free. Filter rows, see how values are distributed in any column and calculate totals and averages.",
    keyword: "CSV statistics and charts",
    h2: "Summarise and explore spreadsheet data",
    sections: [
      {
        h3: "Column distributions",
        body: "The Data Explorer shows bar charts of the most common values in any column and lets you filter rows before exporting them.",
      },
      {
        h3: "Totals and statistics",
        body: "The function workspace calculates sum, average, minimum, maximum, median, standard deviation and counts for the columns you choose.",
      },
      {
        h3: "Quality at a glance",
        body: "The data health check counts rows, columns, duplicates and missing values so you know what needs fixing before you analyse.",
      },
    ],
  },
  "gpt-for-spreadsheets": {
    slug: "gpt-for-spreadsheets",
    category: "AI Tools",
    cardTitle: "GPT for Spreadsheets",
    icon: "tool",
    title: `Free GPT for Spreadsheets Bulk Tools | ${PRODUCT_NAME}`,
    h1: "Free GPT for Spreadsheets Bulk Data Tools",
    description:
      "Apply AI style bulk operations to every row of a CSV or Excel file for free. Extract, classify, summarize, and reformat columns without formulas.",
    keyword: "GPT for spreadsheets",
    h2: "Process every row in one click with bulk column operations",
    sections: [
      {
        h3: "Bulk column operations",
        body: "Extract emails, phone numbers, numbers, and domains, or reformat text with title case, uppercase, and lowercase across an entire column.",
      },
      {
        h3: "Classify and summarize rows",
        body: "Classify sentiment and length, summarize long text, and count words for every row, then add the result as a new column.",
      },
      {
        h3: "No API key required",
        body: "The bulk tools run locally in your browser using rule-based logic, so you can process data quickly and privately for free.",
      },
    ],
  },
  "ai-document-generator": {
    slug: "ai-document-generator",
    category: "AI Tools",
    cardTitle: "AI Document Generator",
    icon: "tool",
    title: `Free AI Document Generator from CSV | ${PRODUCT_NAME}`,
    h1: "Free AI Document Generator from Spreadsheet Data",
    description:
      "Generate personalized documents from CSV and Excel data for free. Use templates with placeholders to create outreach emails, letters, and notes.",
    keyword: "AI document generator",
    h2: "Turn spreadsheet rows into personalized documents",
    sections: [
      {
        h3: "Template placeholders",
        body: "Use fields like name, company, email, and industry as placeholders, and the generator fills a document for every row of your data.",
      },
      {
        h3: "Ready-made and custom templates",
        body: "Choose outreach emails, cover letters, invoice notes, or onboarding messages, or write your own custom template.",
      },
      {
        h3: "Export in one click",
        body: "Preview the first document and download all generated documents as a single text file for review and sending.",
      },
    ],
  },
  "ai-business-analyst": {
    slug: "ai-business-analyst",
    category: "AI Tools",
    cardTitle: "AI Business Analyst",
    icon: "tool",
    title: `Free AI Business Analyst Artefacts | ${PRODUCT_NAME}`,
    h1: "Free AI Business Analyst Document Generator",
    description:
      "Generate business analyst artefacts from your data for free. Create requirements documents, test cases, data dictionaries, and user stories.",
    keyword: "AI business analyst",
    h2: "Generate BA artefacts from your dataset structure",
    sections: [
      {
        h3: "Requirements and user stories",
        body: "Produce a business requirements document and user stories derived from your dataset fields and record counts.",
      },
      {
        h3: "Test cases and data dictionary",
        body: "Generate test cases per column and a data dictionary that documents field types, population, unique values, and samples.",
      },
      {
        h3: "Documentation you can export",
        body: "Download each artefact as a text file to support planning, QA, onboarding, and stakeholder review.",
      },
    ],
  },
  "bank-statement-converter": {
    slug: "bank-statement-converter",
    category: "Converters",
    cardTitle: "Bank Statement Converter",
    icon: "tool",
    title: `Free Bank Statement Converter to Excel | ${PRODUCT_NAME}`,
    h1: "Free Bank Statement Converter to Excel, CSV, and QIF",
    description:
      "Convert PDF bank statements into clean Excel, CSV, and QIF files for free. Extract dates, descriptions, amounts, and balances for accounting.",
    keyword: "bank statement converter",
    h2: "Turn PDF bank statements into import-ready spreadsheets",
    sections: [
      {
        h3: "Digital PDF or pasted text",
        body: "Upload a digital PDF statement or paste statement text and the converter detects transaction dates, descriptions, amounts, and balances. Check the preview against your statement before you use the output.",
      },
      {
        h3: "Normalized and accounting-ready",
        body: "Dates and amounts are standardized so the output imports cleanly into QuickBooks, Xero, Sage, Excel, and other tools that read Excel, CSV, or QIF.",
      },
      {
        h3: "Also exports QIF for Quicken",
        body: "Alongside Excel and CSV, the converter can output QIF for direct import into Quicken and other personal finance software, which the Excel-only and CSV-only converters do not support.",
      },
    ],
  },
  "pdf-to-excel-converter": {
    slug: "pdf-to-excel-converter",
    category: "Converters",
    cardTitle: "PDF to Excel Converter",
    icon: "tool",
    title: `Free PDF to Excel Converter for Statements | ${PRODUCT_NAME}`,
    h1: "Free PDF to Excel Converter for Bank Statements",
    description:
      "Convert PDF statements to Excel for free. Extract every transaction into clean spreadsheet rows ready for reporting and reconciliation.",
    keyword: "PDF to Excel converter",
    h2: "Extract transactions from PDF into a clean Excel file",
    sections: [
      {
        h3: "Structured transaction rows",
        body: "The converter reads PDF text, groups it into lines, and structures each transaction into date, description, amount, and balance columns.",
      },
      {
        h3: "Clean Excel output",
        body: "Download a formatted Excel workbook with a frozen header, autofilter, and normalized values ready for accounting work.",
      },
      {
        h3: "Handles multi-page statements",
        body: "Transactions spanning multiple statement pages are combined into a single continuous table, so a 12-page PDF becomes one clean Excel sheet instead of 12 separate exports.",
      },
    ],
  },
  "pdf-bank-statement-to-csv": {
    slug: "pdf-bank-statement-to-csv",
    category: "Converters",
    cardTitle: "PDF Bank Statement to CSV",
    icon: "tool",
    title: `Free PDF Bank Statement to CSV | ${PRODUCT_NAME}`,
    h1: "Free PDF Bank Statement to CSV Converter",
    description:
      "Convert PDF bank statements to CSV for free. Turn transactions into a clean CSV file for spreadsheets, imports, and analysis.",
    keyword: "PDF bank statement to CSV",
    h2: "Export bank statement transactions as clean CSV",
    sections: [
      {
        h3: "Simple CSV export",
        body: "Extract transactions from a PDF or pasted statement text and download a tidy CSV with standardized dates and amounts.",
      },
      {
        h3: "Ready for any tool",
        body: "Use the CSV in Excel, Google Sheets, accounting software, or your own data pipeline for reconciliation and reporting.",
      },
      {
        h3: "Minimal, script-friendly output",
        body: "CSV has no formatting overhead, which makes it the simplest format to feed into scripts, database imports, or automated pipelines that don't need Excel-specific formatting.",
      },
    ],
  },
  "data-reconciliation-tool": {
    slug: "data-reconciliation-tool",
    category: "Reconciliation",
    cardTitle: "Data Reconciliation Tool",
    icon: "tool",
    title: `Free Data Reconciliation Tool | ${PRODUCT_NAME}`,
    h1: "Free Data Reconciliation and Validation Tool",
    description:
      "Reconcile Excel, CSV, PDF, and Word files for free. Auto-detect fields, run reconciliation macros, and download colour-coded Excel reports with exceptions and data quality checks.",
    keyword: "data reconciliation tool",
    h2: "Reconcile and validate records across files without technical skills",
    sections: [
      {
        h3: "Any file, one dataset",
        body: "Upload Excel, CSV, PDF, or Word files and the platform extracts and normalizes them into a common structured dataset before comparison.",
      },
      {
        h3: "Exact, fuzzy, and standardized matching",
        body: "Compare selected fields with exact, fuzzy, near-address, and formatting-insensitive matching to find matches, partial matches, mismatches, and missing values.",
      },
      {
        h3: "Colour-coded Excel reports",
        body: "Download a workbook with summary, detailed reconciliation, exceptions-only, and data quality sheets, all colour-coded for fast review.",
      },
    ],
  },
  "excel-file-comparison": {
    slug: "excel-file-comparison",
    category: "Reconciliation",
    cardTitle: "Excel & CSV File Comparison",
    icon: "tool",
    title: `Free Excel File Comparison Tool | ${PRODUCT_NAME}`,
    h1: "Free Excel and CSV File Comparison Tool",
    description:
      "Compare two Excel or CSV files for free. Detect matches, differences, missing values, and duplicates, then export a colour-coded reconciliation report.",
    keyword: "Excel file comparison",
    h2: "Compare spreadsheets and highlight every difference",
    sections: [
      {
        h3: "Auto field mapping",
        body: "The tool detects columns, headings, and likely field mappings automatically, and lets you adjust the mapping before comparing.",
      },
      {
        h3: "Record-level results",
        body: "See field-level source and target values with a clear status for every record, including partial matches that need review.",
      },
      {
        h3: "High-volume ready",
        body: "Compare thousands of records in the browser and export professional Excel reports for audit and sign-off.",
      },
    ],
  },
  "document-validation-tool": {
    slug: "document-validation-tool",
    category: "Reconciliation",
    cardTitle: "Document Validation Tool",
    icon: "tool",
    title: `Free Document Validation Tool | ${PRODUCT_NAME}`,
    h1: "Free Document Validation and Data Quality Tool",
    description:
      "Validate documents and data for free. Compare a file with your reference data and check missing values, invalid emails and postal codes, and duplicates across Excel, CSV, PDF, and Word files.",
    keyword: "document validation tool",
    h2: "Validate data quality and compliance fields in seconds",
    sections: [
      {
        h3: "Compliance and KYC fields",
        body: "Upload your document and a reference file, then compare identity, address, contact, banking, and account fields such as ID numbers, tax numbers, and postal codes.",
      },
      {
        h3: "Data quality checks",
        body: "Missing values, invalid emails, invalid postal codes, SA ID numbers that are not 13 digits and duplicate keys are listed in a data quality report.",
      },
      {
        h3: "Private and free",
        body: "All extraction and validation runs in your browser with no data stored on servers, so sensitive documents stay on your device.",
      },
    ],
  },
  "pdf-vs-excel-verification": {
    slug: "pdf-vs-excel-verification",
    category: "Reconciliation",
    cardTitle: "PDF vs Excel Verification",
    icon: "tool",
    title: `Free PDF vs Excel Verification | ${PRODUCT_NAME}`,
    h1: "Free PDF vs Excel Data Verification",
    description:
      "Verify unstructured PDF client data against structured Excel master data for free. Extract, map, and compare names, addresses, and postal codes with colour-coded reports.",
    keyword: "PDF vs Excel verification",
    h2: "Compare extracted PDF records against Excel master rows",
    sections: [
      {
        h3: "Structure the PDF automatically",
        body: "Free-text PDF records are structured into full name, title, address lines, and postal code, then mapped to your Excel columns.",
      },
      {
        h3: "Name, address, and postal matching",
        body: "Exact, case-insensitive, title-removal, and fuzzy matching handle real-world differences between PDF text and Excel fields.",
      },
      {
        h3: "Audit-ready Excel report",
        body: "Download a six-sheet workbook with executive summary, detailed verification, exceptions, PDF extraction output, master data, and data quality.",
      },
    ],
  },
  "mailing-list-verification": {
    slug: "mailing-list-verification",
    category: "Reconciliation",
    cardTitle: "Mailing List Verification",
    icon: "tool",
    title: `Free Mailing List Verification Tool | ${PRODUCT_NAME}`,
    h1: "Free Mailing List Verification Against Excel Master Data",
    description:
      "Verify PDF mailing lists against Excel master data for free. Check shareholder mailing records, addresses, postal codes, email, and campaign types.",
    keyword: "mailing list verification",
    h2: "Check client mailing data for financial and investor services",
    sections: [
      {
        h3: "Built for transfer secretarial teams",
        body: "Verify shareholder mailing data, issuer, addresses, and campaign types against a structured Excel master file.",
      },
      {
        h3: "Campaign and contact validation",
        body: "Flag Email campaigns with missing emails, Post campaigns with incomplete addresses, and invalid or scientific-notation cell numbers.",
      },
      {
        h3: "Colour-coded exceptions",
        body: "Green, blue, red, and orange results highlight exact matches, partial matches, mismatches, and missing data for fast review.",
      },
    ],
  },
  "merge-spreadsheets": {
    slug: "merge-spreadsheets",
    category: "Formatters",
    cardTitle: "Spreadsheet Merger",
    icon: "tool",
    title: `Free Merge Spreadsheets Tool | ${PRODUCT_NAME}`,
    h1: "Free Merge Spreadsheets and Combine CSV Files",
    description:
      "Merge and combine two CSV or Excel files for free. Append rows with smart column alignment or join files on a key column, then export Excel or CSV.",
    keyword: "merge spreadsheets",
    h2: "Combine CSV and Excel files with smart column matching",
    sections: [
      { h3: "Append or join", body: "Stack rows from two files, automatically aligning matching columns even if the files have a different number of columns, or join a second file on a shared key column the way a VLOOKUP or database join would." },
      { h3: "Smart column matching", body: "Columns are matched by header name rather than position, so files exported in a different column order still combine correctly instead of mixing unrelated fields together." },
      { h3: "Handles mismatched schemas", body: "If one file has a column the others don't, it's kept and filled with blanks for the rows that lack it, rather than the merge failing or silently dropping data." },
    ],
  },
  "remove-duplicates-excel": {
    slug: "remove-duplicates-excel",
    category: "Cleaners",
    cardTitle: "Excel Duplicate Remover",
    icon: "tool",
    title: `Free Remove Duplicates in Excel | ${PRODUCT_NAME}`,
    h1: "Free Remove Duplicates in Excel and CSV",
    description:
      "Remove duplicate rows in Excel and CSV files for free. Deduplicate by selected columns and find near-duplicate records with fuzzy matching.",
    keyword: "remove duplicates in excel",
    h2: "Remove exact duplicates and find near-duplicates",
    sections: [
      { h3: "Column-based dedupe", body: "Remove duplicates based on the whole row, or only the key columns you choose, such as email or account number, so records that differ only in an unrelated field still get flagged correctly." },
      { h3: "Fuzzy duplicate finder", body: "Detect near-duplicate names and records that aren't identical character-for-character, like \"Jon Smith\" and \"John Smith\" in the column you choose, using similarity scoring instead of an exact match." },
      { h3: "Near-duplicates are listed for review", body: "Each likely pair is shown with its similarity score. Nothing is deleted for you, so you can confirm real duplicates and skip coincidental near-matches." },
    ],
  },
  "fuzzy-name-matching": {
    slug: "fuzzy-name-matching",
    category: "Reconciliation",
    cardTitle: "Fuzzy Name & Address Matching",
    icon: "tool",
    title: `Free Fuzzy Name Matching Tool | ${PRODUCT_NAME}`,
    h1: "Free Fuzzy Name and Address Matching",
    description:
      "Similarity-based searching and matching for names and addresses. Free fuzzy matching for data cleansing, record linking, and compliance screening.",
    keyword: "fuzzy name matching",
    h2: "Match names and addresses beyond exact string metrics",
    sections: [
      { h3: "Approximate matching", body: "Find records that are highly similar but not identical, such as misspelled names, transposed initials, or abbreviated titles, improving match precision and recall over an exact-string comparison." },
      { h3: "Compliance-grade logic", body: "Standardisation and similarity scoring reduce false positives and missed matches in screening workflows, where both a missed real match and a false flag carry real cost." },
      { h3: "Tunable match threshold", body: "Adjust how strict the similarity scoring is, so you can trade off catching more potential matches against reviewing more false positives, depending on the workflow." },
    ],
  },
  "web-scraping-to-excel": {
    slug: "web-scraping-to-excel",
    category: "Converters",
    cardTitle: "Web Table Extractor",
    icon: "tool",
    title: `Free Web Table to Excel Extractor | ${PRODUCT_NAME}`,
    h1: "Free Web Table and List to Excel Extractor",
    description:
      "Turn web tables and lists into structured spreadsheets for free. Paste HTML and export clean Excel or CSV data, no code required.",
    keyword: "web scraping to excel",
    h2: "Convert web data into structured spreadsheets",
    sections: [
      { h3: "No-code extraction", body: "Paste the HTML of a web table or list, and the tool structures it into rows and columns automatically, without needing to know CSS selectors or write a scraping script." },
      { h3: "Export anywhere", body: "Download the extracted data as Excel or CSV for analysis, CRM import, competitor tracking, or reporting, ready to open directly rather than needing further cleanup." },
      { h3: "Handles messy markup", body: "Nested tags, inconsistent spacing, and mixed formatting inside table cells are stripped down to plain text automatically, so the extracted columns are usable, not cluttered with leftover HTML." },
    ],
  },
  "timesheet-tool": {
    slug: "timesheet-tool",
    category: "Data Modelling",
    cardTitle: "Timesheet & Billable Hours Tracker",
    icon: "tool",
    title: `Free Timesheet Tool and Time Tracker | ${PRODUCT_NAME}`,
    h1: "Free Timesheet Tool and Billable Hours Tracker",
    description:
      "Track hours across projects and generate billable time reports for free. Build a timesheet and export a clean Excel report.",
    keyword: "timesheet tool",
    h2: "Log hours and export billable time reports",
    sections: [
      { h3: "Project time tracking", body: "Record date, project, task, hours, and billable status for every entry. Entries are not saved in the browser, so export the workbook before you close the page." },
      { h3: "Instant summaries", body: "See total, billable, and non-billable hours update live as you type, so you can spot an under-logged week before it becomes a billing problem." },
      { h3: "Client-ready Excel export", body: "Download the entries as an Excel workbook with date, project, task, hours and billable columns, ready to attach to an invoice." },
    ],
  },
  "advanced-excel-functions": {
    slug: "advanced-excel-functions",
    category: "Excel Formulas",
    cardTitle: "Advanced Excel Functions",
    icon: "tool",
    title: `Free Advanced Excel Functions Tool | ${PRODUCT_NAME}`,
    h1: "Free Advanced Excel Functions and Formula Engine",
    description:
      "Run 35+ advanced Excel functions online for free: XLOOKUP, VLOOKUP, INDEX MATCH, SUMIFS, COUNTIFS, AVERAGEIFS, SUMPRODUCT, FILTER, UNIQUE, SORT, IF, IFS, SWITCH, LEFT, MID, TEXTSPLIT, DATEDIF, NETWORKDAYS, RANK, PERCENTILE, LET, XNPV, XIRR, PMT, and IPMT. Get results in seconds.",
    keyword: "advanced excel functions",
    h2: "Turn a basic spreadsheet into a data analysis engine",
    sections: [
      { h3: "Pick or type an action", body: "Choose a function from a dropdown or type what you want in plain English, and the tool runs it automatically on your data." },
      { h3: "Every essential function", body: "Lookup and reference, conditional maths, statistics, text, date and time, logical, dynamic arrays, and financial modelling functions are all included." },
      { h3: "See the Excel formula", body: "Each result shows the equivalent Excel formula so you can reuse it in your own workbook, plus export derived tables." },
    ],
  },
  "xlookup-online": {
    slug: "xlookup-online",
    category: "Lookups",
    cardTitle: "XLOOKUP & INDEX MATCH Generator",
    icon: "tool",
    title: `Free XLOOKUP and INDEX MATCH Online | ${PRODUCT_NAME}`,
    h1: "Free XLOOKUP and INDEX MATCH Online Tool",
    description:
      "Run XLOOKUP and INDEX MATCH online for free. Search columns left or right, return values from anywhere in a table, and set a default when no match is found.",
    keyword: "XLOOKUP online",
    h2: "Multidirectional lookups without writing formulas",
    sections: [
      { h3: "Left or right lookups", body: "Unlike VLOOKUP, which only searches left to right, XLOOKUP searches in either direction and returns any column you choose, so the lookup column no longer has to sit to the left of the result." },
      { h3: "INDEX and MATCH", body: "Look up values anywhere in a table regardless of column position, with a default value when no match exists instead of a raw #N/A error breaking the rest of a report." },
      { h3: "See exactly which rows matched", body: "Results show which source row each match came from, so you can verify the lookup logic worked correctly before trusting it in a larger workbook." },
    ],
  },
  "sumifs-countifs-tool": {
    slug: "sumifs-countifs-tool",
    category: "Excel Formulas",
    cardTitle: "SUMIFS, COUNTIFS & FILTER Tool",
    icon: "tool",
    title: `Free SUMIFS and COUNTIFS Tool | ${PRODUCT_NAME}`,
    h1: "Free SUMIFS, COUNTIFS, and FILTER Tool",
    description:
      "Run SUMIFS, COUNTIFS, SUMPRODUCT, FILTER, UNIQUE, and SORT online for free. Apply multiple criteria and extract data subsets in seconds.",
    keyword: "SUMIFS COUNTIFS tool",
    h2: "Conditional calculations and dynamic arrays online",
    sections: [
      { h3: "Multi-criteria maths", body: "Sum or count across multiple columns with several conditions at once, for example total sales for one region in one month, without nesting several IF statements to get there." },
      { h3: "Dynamic arrays", body: "Use FILTER, UNIQUE, and SORT to extract, deduplicate, and order data subsets automatically, producing a live-feeling result table instead of a static one-off calculation." },
      { h3: "Weighted totals with SUMPRODUCT", body: "SUMPRODUCT multiplies columns row by row before summing, which is the standard way to calculate weighted averages, revenue from price times quantity, or other conditional sums that a plain SUM can't express." },
    ],
  },
};
