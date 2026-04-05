export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "CHF", symbol: "CHF", name: "Swiss Franc" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  { code: "KRW", symbol: "₩", name: "South Korean Won" },
  { code: "MXN", symbol: "MX$", name: "Mexican Peso" },
  { code: "BRL", symbol: "R$", name: "Brazilian Real" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
  { code: "HKD", symbol: "HK$", name: "Hong Kong Dollar" },
  { code: "SEK", symbol: "kr", name: "Swedish Krona" },
  { code: "NOK", symbol: "kr", name: "Norwegian Krone" },
  { code: "DKK", symbol: "kr", name: "Danish Krone" },
  { code: "PLN", symbol: "zł", name: "Polish Zloty" },
  { code: "THB", symbol: "฿", name: "Thai Baht" },
  { code: "ZAR", symbol: "R", name: "South African Rand" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
  { code: "SAR", symbol: "﷼", name: "Saudi Riyal" },
  { code: "TRY", symbol: "₺", name: "Turkish Lira" },
  { code: "RUB", symbol: "₽", name: "Russian Ruble" },
  { code: "NZD", symbol: "NZ$", name: "New Zealand Dollar" },
  { code: "TWD", symbol: "NT$", name: "Taiwan Dollar" },
  { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah" },
  { code: "PHP", symbol: "₱", name: "Philippine Peso" },
  { code: "MYR", symbol: "RM", name: "Malaysian Ringgit" },
  { code: "VND", symbol: "₫", name: "Vietnamese Dong" },
  { code: "COP", symbol: "COL$", name: "Colombian Peso" },
  { code: "ARS", symbol: "AR$", name: "Argentine Peso" },
  { code: "CLP", symbol: "CL$", name: "Chilean Peso" },
  { code: "PEN", symbol: "S/.", name: "Peruvian Sol" },
  { code: "EGP", symbol: "E£", name: "Egyptian Pound" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira" },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  { code: "PKR", symbol: "Rs", name: "Pakistani Rupee" },
  { code: "BDT", symbol: "৳", name: "Bangladeshi Taka" },
  { code: "LKR", symbol: "Rs", name: "Sri Lankan Rupee" },
  { code: "ILS", symbol: "₪", name: "Israeli Shekel" },
  { code: "RON", symbol: "lei", name: "Romanian Leu" },
  { code: "CZK", symbol: "Kč", name: "Czech Koruna" },
  { code: "HUF", symbol: "Ft", name: "Hungarian Forint" },
  { code: "UAH", symbol: "₴", name: "Ukrainian Hryvnia" },
  { code: "QAR", symbol: "QR", name: "Qatari Riyal" },
  { code: "KWD", symbol: "KD", name: "Kuwaiti Dinar" },
  { code: "BHD", symbol: "BD", name: "Bahraini Dinar" },
  { code: "OMR", symbol: "OMR", name: "Omani Rial" },
];

export function getCurrency(code: string): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

const PREFS_KEY = "cashcurve-prefs";

// ── Generic prefs helpers ──
function loadPrefs(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function savePrefs(prefs: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch { /* QuotaExceededError — silently fail */ }
}

// ── Currency ──
export function loadCurrencyCode(): string {
  const prefs = loadPrefs();
  return (prefs.currencyCode as string) || "USD";
}

export function saveCurrencyCode(code: string) {
  const prefs = loadPrefs();
  prefs.currencyCode = code;
  savePrefs(prefs);
}

// ── Salary settings ──
export interface SalarySettings {
  enabled: boolean;
  amount: number;
  dayOfMonth: number; // 1-31
}

export function loadSalarySettings(): SalarySettings {
  const prefs = loadPrefs();
  const s = prefs.salary as SalarySettings | undefined;
  return s ?? { enabled: false, amount: 0, dayOfMonth: 1 };
}

export function saveSalarySettings(s: SalarySettings) {
  const prefs = loadPrefs();
  prefs.salary = s;
  savePrefs(prefs);
}

// ── Daily reminder ──
export interface ReminderSettings {
  enabled: boolean;
  timeLabel: string; // "20:00" display only — actual scheduling uses this
}

export function loadReminderSettings(): ReminderSettings {
  const prefs = loadPrefs();
  const r = prefs.reminder as ReminderSettings | undefined;
  return r ?? { enabled: true, timeLabel: "20:00" };
}

export function saveReminderSettings(r: ReminderSettings) {
  const prefs = loadPrefs();
  prefs.reminder = r;
  savePrefs(prefs);
}

// ── User profile ──
export interface UserProfile {
  name: string;
  email: string;
  createdAt: string; // ISO
}

export function loadUserProfile(): UserProfile | null {
  const prefs = loadPrefs();
  return (prefs.userProfile as UserProfile) ?? null;
}

export function saveUserProfile(p: UserProfile) {
  const prefs = loadPrefs();
  prefs.userProfile = p;
  savePrefs(prefs);
}

export function clearUserProfile() {
  const prefs = loadPrefs();
  delete prefs.userProfile;
  savePrefs(prefs);
}

// ── AI settings ──
export interface AiSettings {
  enabled: boolean;
}

export function loadAiSettings(): AiSettings {
  const prefs = loadPrefs();
  const s = prefs.ai as AiSettings | undefined;
  return s ?? { enabled: false };
}

export function saveAiSettings(s: AiSettings) {
  const prefs = loadPrefs();
  prefs.ai = s;
  savePrefs(prefs);
}

// ── Full export/import ──
export function exportAllPrefs(): Record<string, unknown> {
  return loadPrefs();
}

export function importAllPrefs(prefs: Record<string, unknown>) {
  savePrefs(prefs);
}
