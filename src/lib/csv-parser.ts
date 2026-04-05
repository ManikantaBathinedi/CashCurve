import type { TransactionCategory } from "./types";

// ── CSV Parsing ──

export interface CsvRow {
  [column: string]: string;
}

export interface ParsedCsv {
  headers: string[];
  rows: CsvRow[];
}

/** Parse raw CSV text into headers + row objects. Handles quoted fields and various delimiters. */
export function parseCsvText(text: string): ParsedCsv {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return { headers: [], rows: [] };

  // Detect delimiter (comma, semicolon, tab)
  const firstLine = lines[0];
  const delim =
    firstLine.split("\t").length > firstLine.split(",").length
      ? "\t"
      : firstLine.split(";").length > firstLine.split(",").length
        ? ";"
        : ",";

  const headers = parseRow(firstLine, delim).map((h) => h.trim());
  const rows: CsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = parseRow(line, delim);
    const row: CsvRow = {};
    headers.forEach((h, idx) => {
      row[h] = (values[idx] || "").trim();
    });
    rows.push(row);
  }

  return { headers, rows };
}

/** Parse a single CSV row handling quoted values */
function parseRow(line: string, delim: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

// ── Column Mapping ──

export interface ColumnMapping {
  date: string;
  description: string;
  amount: string;
  /** Optional: some banks split debit/credit into two columns */
  debit?: string;
  credit?: string;
  category?: string;
}

/** Auto-detect column mapping by analyzing header names */
export function autoDetectMapping(headers: string[]): Partial<ColumnMapping> {
  const mapping: Partial<ColumnMapping> = {};
  const lower = headers.map((h) => h.toLowerCase());

  // Date detection
  const datePatterns = ["date", "transaction date", "posted date", "posting date", "txn date", "value date"];
  const dateIdx = lower.findIndex((h) => datePatterns.some((p) => h.includes(p)));
  if (dateIdx >= 0) mapping.date = headers[dateIdx];

  // Description detection
  const descPatterns = ["description", "memo", "narrative", "details", "particulars", "transaction", "name", "payee"];
  const descIdx = lower.findIndex((h) => descPatterns.some((p) => h.includes(p)) && !h.includes("date"));
  if (descIdx >= 0) mapping.description = headers[descIdx];

  // Amount detection (single column)
  const amtPatterns = ["amount", "transaction amount", "value"];
  const amtIdx = lower.findIndex((h) => amtPatterns.some((p) => h === p || h.includes(p)) && !h.includes("date"));
  if (amtIdx >= 0) mapping.amount = headers[amtIdx];

  // Debit/Credit split detection
  const debitIdx = lower.findIndex((h) => h.includes("debit") || h.includes("withdrawal") || h.includes("dr"));
  const creditIdx = lower.findIndex((h) => h.includes("credit") || h.includes("deposit") || h.includes("cr"));
  if (debitIdx >= 0) mapping.debit = headers[debitIdx];
  if (creditIdx >= 0) mapping.credit = headers[creditIdx];

  // Category detection
  const catIdx = lower.findIndex((h) => h.includes("category") || h.includes("type") || h.includes("label"));
  if (catIdx >= 0) mapping.category = headers[catIdx];

  return mapping;
}

// ── Category Auto-Classification ──

const CATEGORY_KEYWORDS: Record<TransactionCategory, string[]> = {
  Housing: ["rent", "mortgage", "hoa", "property", "real estate", "apartment", "lease"],
  "Food & Dining": ["grocery", "restaurant", "uber eats", "doordash", "grubhub", "mcdonalds", "starbucks", "coffee", "food", "dining", "pizza", "chipotle", "whole foods", "trader joe", "swiggy", "zomato"],
  Transport: ["uber", "lyft", "parking", "toll", "transit", "metro", "subway", "bus", "ola", "rapido", "cab", "auto"],
  Fuel: ["gas station", "fuel", "petrol", "diesel", "bp", "shell", "indian oil", "hp petrol"],
  Shopping: ["amazon", "target", "walmart", "costco", "ebay", "clothing", "shoe", "mall", "flipkart", "myntra"],
  Subscriptions: ["netflix", "spotify", "hulu", "disney", "apple", "google", "youtube", "adobe", "microsoft", "subscription", "membership", "prime"],
  Utilities: ["electric", "water", "gas bill", "internet", "phone", "mobile", "verizon", "at&t", "comcast", "airtel", "jio"],
  Healthcare: ["doctor", "hospital", "health", "dental", "vision", "gym", "fitness"],
  Medicines: ["pharmacy", "medicine", "medical", "chemist", "drug store", "apollo pharmacy", "netmeds", "pharmeasy", "1mg"],
  Insurance: ["insurance", "lic", "policy premium", "term plan", "health insurance", "car insurance", "life insurance"],
  "Personal Care": ["salon", "spa", "haircut", "beauty", "grooming", "skincare", "cosmetics"],
  "EMI / Loan": ["emi", "loan", "installment", "repayment", "equated monthly"],
  Entertainment: ["movie", "concert", "theater", "game", "bowling", "amusement", "ticket"],
  Education: ["tuition", "university", "course", "udemy", "coursera", "book", "school", "college"],
  Salary: ["salary", "payroll", "paycheck", "wages"],
  Freelance: ["freelance", "consulting", "gig", "side hustle", "contract work"],
  Dividends: ["dividend", "distribution", "payout"],
  Interest: ["interest earned", "interest credit", "fd interest", "savings interest", "rd interest"],
  "Rental Income": ["rent received", "rental income", "tenant"],
  "Other Income": ["deposit", "refund", "reimbursement", "cashback", "bonus", "gift"],
  Transfer: ["transfer", "zelle", "venmo", "paypal", "wire", "ach"],
  Other: [],
};

export function classifyTransaction(description: string): TransactionCategory {
  const lower = description.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (category === "Other") continue;
    if (keywords.some((kw) => lower.includes(kw))) {
      return category as TransactionCategory;
    }
  }
  return "Other";
}

/** Parse an amount string — handles parentheses for negatives, currency symbols, commas */
export function parseAmount(raw: string): number {
  if (!raw) return 0;
  let s = raw.trim();
  // Detect parentheses = negative: (123.45) → -123.45
  const isParenNeg = s.startsWith("(") && s.endsWith(")");
  if (isParenNeg) s = s.slice(1, -1);
  // Strip currency symbols and whitespace
  s = s.replace(/[^\d.\-,]/g, "");
  // Handle European format: 1.234,56 → 1234.56
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      // European: dots are thousands, comma is decimal
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      // US: commas are thousands
      s = s.replace(/,/g, "");
    }
  } else if (s.includes(",")) {
    // Could be either thousands separator or decimal — check position
    const parts = s.split(",");
    if (parts[parts.length - 1].length === 2) {
      // Likely decimal: 123,45
      s = s.replace(",", ".");
    } else {
      // Likely thousands: 1,234
      s = s.replace(/,/g, "");
    }
  }
  const num = parseFloat(s);
  if (isNaN(num)) return 0;
  return isParenNeg ? -Math.abs(num) : num;
}

/** Parse a date string in various common formats */
export function parseDate(raw: string): string | null {
  if (!raw) return null;
  const s = raw.trim();

  // Try native Date parse first (handles ISO, "Mar 15 2026", etc.)
  const native = new Date(s);
  if (!isNaN(native.getTime()) && native.getFullYear() > 1990) {
    return native.toISOString();
  }

  // Handle DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmyMatch) {
    const [, p1, p2, p3] = dmyMatch;
    const year = p3.length === 2 ? 2000 + parseInt(p3) : parseInt(p3);
    // Heuristic: if first number > 12, it's DD/MM/YYYY
    if (parseInt(p1) > 12) {
      const d = new Date(year, parseInt(p2) - 1, parseInt(p1));
      if (!isNaN(d.getTime())) return d.toISOString();
    }
    // Try MM/DD/YYYY first (US format)
    const usDate = new Date(year, parseInt(p1) - 1, parseInt(p2));
    if (!isNaN(usDate.getTime())) return usDate.toISOString();
    // Fall back to DD/MM/YYYY
    const euDate = new Date(year, parseInt(p2) - 1, parseInt(p1));
    if (!isNaN(euDate.getTime())) return euDate.toISOString();
  }

  return null;
}

// ── Recurring Template Type ──

export interface RecurringTemplate {
  id: string;
  description: string;
  amount: number;
  category: TransactionCategory;
  accountId: string;
  dayOfMonth: number; // 1-28
  isActive: boolean;
  createdAt: string;
}
