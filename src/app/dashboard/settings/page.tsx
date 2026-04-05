"use client";

import { useState, useEffect, useCallback } from "react";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { CsvImportDialog } from "@/components/csv-import-dialog";
import { RecurringTemplatesDialog } from "@/components/recurring-templates-dialog";
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { useData } from "@/lib/store";
import { useTour } from "@/lib/tour";
import { CURRENCIES } from "@/lib/currency";
import {
  DollarSign,
  Palette,
  Download,
  Upload,
  Shield,
  Bell,
  Moon,
  Sun,
  Monitor,
  Trash2,
  Check,
  Search,
  Sparkles,
  Banknote,
  CalendarDays,
  Clock,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Smartphone,
  ServerOff,
  Brain,
} from "lucide-react";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { accounts, transactions, goals, alerts, currency, setCurrencyCode, salarySettings, updateSalarySettings, reminderSettings, updateReminderSettings, aiSettings, updateAiSettings, exportAllData, importAllData } = useData();
  const { replayTour } = useTour();
  const [exported, setExported] = useState(false);
  const [importStatus, setImportStatus] = useState<"idle" | "success" | "error">("idle");
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();
  const [currencySearch, setCurrencySearch] = useState("");

  // Salary form state
  const [salaryEnabled, setSalaryEnabled] = useState(salarySettings.enabled);
  const [salaryAmount, setSalaryAmount] = useState(salarySettings.amount ? String(salarySettings.amount) : "");
  const [salaryDay, setSalaryDay] = useState(String(salarySettings.dayOfMonth));
  const [salarySaved, setSalarySaved] = useState(false);

  // Reminder state
  const [reminderEnabled, setReminderEnabled] = useState(reminderSettings.enabled);
  const [reminderTime, setReminderTime] = useState(reminderSettings.timeLabel);

  // AI state
  const [aiEnabled, setAiEnabled] = useState(aiSettings.enabled);

  // Sync when settings load
  useEffect(() => {
    setSalaryEnabled(salarySettings.enabled);
    setSalaryAmount(salarySettings.amount ? String(salarySettings.amount) : "");
    setSalaryDay(String(salarySettings.dayOfMonth));
    setReminderEnabled(reminderSettings.enabled);
    setReminderTime(reminderSettings.timeLabel);
  }, [salarySettings, reminderSettings]);

  const handleSalary = useCallback(() => {
    const amt = parseFloat(salaryAmount) || 0;
    const day = Math.min(Math.max(parseInt(salaryDay) || 1, 1), 28);
    updateSalarySettings({ enabled: salaryEnabled, amount: amt, dayOfMonth: day });
    setSalarySaved(true);
    setTimeout(() => setSalarySaved(false), 2000);
  }, [salaryEnabled, salaryAmount, salaryDay, updateSalarySettings]);

  const handleReminderToggle = useCallback(() => {
    const next = !reminderEnabled;
    setReminderEnabled(next);
    updateReminderSettings({ enabled: next, timeLabel: reminderTime });
    if (next && typeof window !== "undefined" && "Notification" in window) {
      Notification.requestPermission();
    }
  }, [reminderEnabled, reminderTime, updateReminderSettings]);

  const filteredCurrencies = CURRENCIES.filter(
    (c) =>
      c.name.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.code.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.symbol.includes(currencySearch)
  );

  function handleExport() {
    const json = exportAllData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashcurve-export-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    try { localStorage.setItem("cashcurve-exported", Date.now().toString()); } catch {}
    setExported(true);
    setTimeout(() => setExported(false), 2000);
  }

  function handleResetData() {
    confirmDelete(
      "Reset All Data",
      "This will permanently delete ALL your financial data and reload with demo data. This cannot be undone. Consider exporting your data first.",
      () => {
        if (typeof window !== "undefined") {
          localStorage.removeItem("cashcurve-data");
          localStorage.removeItem("cashcurve-prefs");
          window.location.reload();
        }
      }
    );
  }

  function handleImportJson() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const ok = importAllData(text);
        setImportStatus(ok ? "success" : "error");
        setTimeout(() => setImportStatus("idle"), 3000);
      } catch {
        setImportStatus("error");
        setTimeout(() => setImportStatus("idle"), 3000);
      }
    };
    input.click();
  }

  const themes = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <>
    <StaggerContainer className="max-w-2xl space-y-8">
      <StaggerItem>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">
            Preferences, profile, and configuration.
          </p>
        </div>
      </StaggerItem>

      {/* Theme */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-chart-4/15 flex items-center justify-center">
              <Palette className="h-5 w-5 text-chart-4" />
            </div>
            <div>
              <CardTitle>Appearance</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Choose your preferred theme
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {themes.map((t) => {
                const isActive = theme === t.value;
                return (
                  <button
                    key={t.value}
                    onClick={() => setTheme(t.value)}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-all ${
                      isActive
                        ? "border-chart-2 bg-chart-2/15 ring-1 ring-chart-2/30"
                        : "hover:bg-accent"
                    }`}
                  >
                    <t.icon className={`h-5 w-5 ${isActive ? "text-chart-2" : "text-muted-foreground"}`} />
                    <span className={`text-sm font-medium ${isActive ? "text-chart-2" : ""}`}>
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Data & Security */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-caution/15 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-caution" />
            </div>
            <div>
              <CardTitle>Currency</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Currently using <span className="font-medium">{currency.symbol} {currency.code}</span> — {currency.name}
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search currencies..."
                value={currencySearch}
                onChange={(e) => setCurrencySearch(e.target.value)}
                className="pl-9"
                aria-label="Search currencies"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[280px] overflow-y-auto pr-1">
              {filteredCurrencies.map((c) => {
                const isActive = currency.code === c.code;
                return (
                  <button
                    key={c.code}
                    onClick={() => setCurrencyCode(c.code)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-all text-sm ${
                      isActive
                        ? "border-chart-2 bg-chart-2/15 ring-1 ring-chart-2/30"
                        : "hover:bg-accent"
                    }`}
                  >
                    <span className={`font-mono font-bold text-base ${isActive ? "text-chart-2" : "text-muted-foreground"}`}>
                      {c.symbol}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-xs font-medium truncate ${isActive ? "text-chart-2" : ""}`}>{c.code}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{c.name}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground mt-2 px-1">
              Changing currency only updates the display symbol. Existing amounts are not converted.
            </p>
          </CardContent>
        </Card>
      </StaggerItem>
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-safe/15 flex items-center justify-center">
              <Banknote className="h-5 w-5 text-safe" />
            </div>
            <div>
              <CardTitle>Expected Monthly Income</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Your approximate monthly take-home pay — used as a <strong>baseline for forecasting</strong>.
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-chart-2/20 bg-chart-2/15 px-3 py-2.5">
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground">How it works:</strong> This is your estimated take-home pay used to predict future cash flow.
                When you log actual salary each month (via Income &amp; Flow), that exact amount is used instead.
                Your real take-home varies due to tax, PF, bonuses, deductions — so log the actual amount when it arrives for best accuracy.
              </p>
            </div>
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Enable Expected Income</p>
                  <p className="text-xs text-muted-foreground">Set a baseline so forecasts work even before you log this month&apos;s salary</p>
                </div>
              </div>
              <button
                onClick={() => {
                  const next = !salaryEnabled;
                  setSalaryEnabled(next);
                  if (!next) updateSalarySettings({ ...salarySettings, enabled: false });
                }}
                role="switch"
                aria-checked={salaryEnabled}
                aria-label="Enable expected income"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${salaryEnabled ? "bg-chart-2" : "bg-muted"}`}
              >
                <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${salaryEnabled ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>
            {salaryEnabled && (
              <div className="px-3 space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Banknote className="h-3.5 w-3.5 text-muted-foreground" />
                  Expected Take-Home ({currency.symbol})
                </label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="e.g. 50000"
                  value={salaryAmount}
                  onChange={(e) => setSalaryAmount(e.target.value)}
                />
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                  Pay Day (1-28)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="28"
                  placeholder="1"
                  value={salaryDay}
                  onChange={(e) => setSalaryDay(e.target.value)}
                />
                <Button className="w-full gap-2" onClick={handleSalary}>
                  {salarySaved ? <><Check className="h-3.5 w-3.5" /> Saved</> : "Save Expected Income"}
                </Button>
                <p className="text-[11px] text-muted-foreground text-center">
                  This is a fallback estimate. Log your actual salary each month via Income &amp; Flow for precise forecasts.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Daily Reminder */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-chart-2/15 flex items-center justify-center">
              <Bell className="h-5 w-5 text-chart-2" />
            </div>
            <div>
              <CardTitle>Daily Reminder</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Get a gentle nudge to log your expenses and stay on track.
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Enable Daily Reminder</p>
                  <p className="text-xs text-muted-foreground">Browser notification to log today&apos;s expenses</p>
                </div>
              </div>
              <button
                onClick={handleReminderToggle}
                role="switch"
                aria-checked={reminderEnabled}
                aria-label="Enable daily reminder"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${reminderEnabled ? "bg-chart-2" : "bg-muted"}`}
              >
                <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${reminderEnabled ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>
            {reminderEnabled && (
              <div className="px-3 space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  Reminder Time
                </label>
                <Input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => {
                    setReminderTime(e.target.value);
                    updateReminderSettings({ enabled: true, timeLabel: e.target.value });
                  }}
                />
                <p className="text-[11px] text-muted-foreground">
                  You&apos;ll get a browser notification at this time. Keep CashCurve open in a tab.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* AI Assistant */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5 border-primary/20">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/15 flex items-center justify-center">
              <Brain className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <CardTitle>AI Assistant</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Power up Ask CashCurve with OpenAI for smarter, more natural responses.
              </p>
            </div>
            {aiEnabled && (
              <Badge variant="outline" className="border-safe/30 bg-safe/15 text-safe text-xs">Active</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Enable AI Mode</p>
                  <p className="text-xs text-muted-foreground">Use AI for conversational financial advice</p>
                </div>
              </div>
              <button
                onClick={() => {
                  const next = !aiEnabled;
                  setAiEnabled(next);
                  updateAiSettings({ ...aiSettings, enabled: next });
                }}
                role="switch"
                aria-checked={aiEnabled}
                aria-label="Enable AI mode"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${aiEnabled ? "bg-primary" : "bg-muted"}`}
              >
                <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${aiEnabled ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>
            {aiEnabled && (
              <div className="px-3 space-y-3">
                <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-foreground">How it works:</p>
                  <p>• Your financial data is sent to OpenAI (GPT-4o mini) via the server to answer questions conversationally</p>
                  <p>• AI is grounded to your data — it can only discuss your finances</p>
                  <p>• API key is stored securely on the server (never exposed to the browser)</p>
                  <p>• Without AI, the built-in rule engine still works perfectly</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Privacy & Trust */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5 border-safe/20">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-safe/15 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-safe" />
            </div>
            <div>
              <CardTitle>Your Data is Safe</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                We take your financial privacy seriously.
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { icon: Lock, title: "100% Local Storage", desc: "All your data stays on your device. Nothing is sent to any server — ever." },
              { icon: ServerOff, title: "No Server, No Cloud", desc: "CashCurve runs entirely in your browser. There is no backend, no database, no cloud sync." },
              { icon: Smartphone, title: "No SMS or Bank Access", desc: "We never read your messages, connect to your bank, or access any app on your phone." },
              { icon: EyeOff, title: "No Tracking or Analytics", desc: "No ads, no tracking pixels, no third-party scripts. Your finances are nobody else's business." },
              { icon: Eye, title: "Open & Transparent", desc: "You can export or delete all your data anytime. You own it completely." },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3 rounded-lg px-3 py-2.5">
                <div className="h-8 w-8 rounded-lg bg-safe/15 flex items-center justify-center shrink-0 mt-0.5">
                  <item.icon className="h-4 w-4 text-safe" />
                </div>
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Data & Security (original) */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-safe/15 flex items-center justify-center">
              <Shield className="h-5 w-5 text-safe" />
            </div>
            <div>
              <CardTitle>Data & Security</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Privacy, exports, and account security
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Download className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Export Data</p>
                  <p className="text-xs text-muted-foreground">
                    Download all your data as JSON
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleExport}>
                {exported ? <><Check className="h-3 w-3 mr-1" /> Done</> : "Export"}
              </Button>
            </div>
            <Separator className="mx-3" />
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Upload className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Import CSV</p>
                  <p className="text-xs text-muted-foreground">
                    Upload a bank statement — parsed in your browser
                  </p>
                </div>
              </div>
              <CsvImportDialog />
            </div>
            <Separator className="mx-3" />
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Upload className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Restore JSON Backup</p>
                  <p className="text-xs text-muted-foreground">
                    Import a previously exported CashCurve backup
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleImportJson}>
                {importStatus === "success" ? <><Check className="h-3 w-3 mr-1" /> Restored</> : importStatus === "error" ? "Failed" : "Import"}
              </Button>
            </div>
            <Separator className="mx-3" />
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Bell className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Recurring Templates</p>
                  <p className="text-xs text-muted-foreground">
                    Manage recurring bills and auto-generated expenses
                  </p>
                </div>
              </div>
              <RecurringTemplatesDialog />
            </div>
            <Separator className="mx-3" />
            <div className="flex items-center justify-between rounded-lg px-3 py-3">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
                  <Shield className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Storage</p>
                  <p className="text-xs text-muted-foreground">
                    All data stored locally in your browser
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="border-safe/30 bg-safe/15 text-safe text-xs">
                Local-first
              </Badge>
            </div>
            <Separator className="mx-3" />
            <div className="flex items-center justify-between rounded-lg border border-risk/20 bg-risk/5 px-3 py-3 mt-2">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-risk/15 flex items-center justify-center">
                  <Trash2 className="h-4 w-4 text-risk" />
                </div>
                <div>
                  <p className="text-sm font-medium text-risk">Reset All Data</p>
                  <p className="text-xs text-muted-foreground">
                    Clear everything and start fresh with demo data
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" className="text-risk border-risk/30 hover:bg-risk/10" onClick={handleResetData}>
                Reset
              </Button>
            </div>
            <Separator className="mx-3" />
            <div className="flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-chart-2/15 flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-chart-2" />
                </div>
                <div>
                  <p className="text-sm font-medium">Replay Tour</p>
                  <p className="text-xs text-muted-foreground">
                    Walk through the app features again
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={replayTour}>
                Replay
              </Button>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>
    </StaggerContainer>
    <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </>
  );
}
